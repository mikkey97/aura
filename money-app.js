(function () {
'use strict';
/* ==========================================================================
   UI CORE — store (state + persistence + undo), shared helpers and widgets.
   ========================================================================== */
const { html, render, Component, useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect } = htmPreact;
const E = FinanceEngine;
/* DOM root: the document when standalone, a shadow root when embedded in AURA. */
let ROOT = document;
let EMBED = null; // set when mounted inside AURA
const $id = id => ROOT.getElementById(id);
const $q = sel => ROOT.querySelector(sel);
const $qa = sel => ROOT.querySelectorAll(sel);
const evTarget = e => (e.composedPath && e.composedPath()[0]) || e.target;
const isEl = x => x && typeof x.closest === 'function';
/** True when the person is already typing somewhere — never steal focus then. */
const userIsTyping = () => { const a = ROOT.activeElement || document.activeElement; return !!(a && a.matches && a.matches('input, select, textarea, [contenteditable]')); };
const { Money: M, D } = E;
const fmt = (c, o) => M.format(c, o);
const accName = E.accName;
/* A credit card Mike deleted (closed): hidden from the Money tab and the pickers, history kept. */
const isClosed = id => !!((store.state && store.state.accounts || []).find(a => a.id === id) || {}).closed;
const cardIds = () => E.ACCOUNT_DEFS.filter(a => a.kind === 'credit').map(a => a.id);
const openCards = () => cardIds().filter(id => !isClosed(id));
/* The account that pays a card by default: the first cash account it's connected to. */
const payFromOf = id => { const a = ((store.state && store.state.accounts) || []).find(x => x.id === id) || {}; return (a.connects || []).find(c => E.isCash(c)) || null; };
const EXTRA_COLORS = ['#0B6E4F', '#B45309', '#0891B2', '#9333EA', '#64748B', '#D9263B'];
const colorOf = k => SERIES_HEX[k] || EXTRA_COLORS[Math.max(0, cardIds().concat(E.ACCOUNT_DEFS.filter(a => a.custom).map(a => a.id)).indexOf(k)) % EXTRA_COLORS.length];
const shortName = id => (E.ACCOUNT_DEFS.find(a => a.id === id) || {}).short || id;
const reducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };

/* ---------------- Store ---------------- */
const store = {
  state: null, L: null, ready: false, mode: 'real', adapter: null, storageError: null,
  undoStack: [], busy: false, usedSubmissions: new Set(), listeners: new Set(), flowListeners: new Set(),
  toasts: [], ui: {},
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { for (const fn of this.listeners) fn(); },
  uiMeta() { return this.state.meta.find(m => m.id === 'ui') || {}; },
  settings() { return E.settingsOf(this.state); },
  today() { const o = this.uiMeta().dateOverride; return o && D.valid(o) ? o : D.fromLocal(); },
  recompute() { this.L = E.ledger(this.state, { today: this.today() }); },

  async boot(mode) {
    this.ready = false; this.emit();
    this.mode = mode;
    lsSet('orbit-mode', mode);
    this.undoStack = [];
    const name = mode === 'demo' ? 'orbit-ledger-demo' : 'orbit-ledger';
    if (this.stopWatch) { this.stopWatch(); this.stopWatch = null; }
    this.storageError = null;
    let adapter = null;
    if (EMBED && mode === 'real') {
      // Inside AURA: records sync privately to the signed-in AURA (Firebase) account.
      try { adapter = await EMBED.getCloud(); } catch (_) { adapter = null; }
      if (!adapter) { this.storageError = 'Sign in to AURA to see and save your finances here. Nothing you enter now will be kept.'; adapter = LedgerStorage.memoryAdapter(); }
      await adapter.open();
    } else {
      adapter = LedgerStorage.idbAdapter(name);
      try { await adapter.open(); }
      catch (e) { this.storageError = `${e.message || e}. Changes will last only until this page closes. Export a backup to keep them.`; adapter = LedgerStorage.memoryAdapter(); await adapter.open(); }
    }
    this.adapter = adapter;
    let loaded = null;
    try { loaded = await adapter.load(); } catch (e) { this.storageError = `Could not read saved data: ${e.message || e}`; }
    let state = LedgerStorage.normalize(loaded);
    if (mode === 'demo' && !loaded) {
      state = LedgerStorage.normalize(DemoData.build(D.fromLocal()));
      try { await adapter.replaceAll(state); } catch (_) {}
    }
    this.state = state;
    this.recompute();
    this.ready = true;
    this.emit();
    if (mode === 'real' && !this.storageError) setTimeout(() => this.migrateBuckets(), 600);
    if (adapter.watch) this.stopWatch = adapter.watch(remote => {
      if (this.busy) return;
      this.state = LedgerStorage.normalize(remote);
      this.undoStack = [];
      this.recompute(); this.emit();
      this.toast('Updated with changes from your other device');
    }, st => { this.syncStatus = st; });
  },
  /** One-time: move trip entries (France) from Upcoming expenses into Savings buckets. */
  async migrateBuckets() {
    try {
      if (!this.state || this.busy) return;
      const ui = this.uiMeta();
      if (ui.bucketsMigrated) return;
      const targets = this.L.commitments.filter(c => c.status === 'active' && !c.bucket && !c.removed && /france/i.test(c.name));
      const commitments = targets.map(v => { const raw = this.state.commitments.find(x => x.id === v.id); return { ...raw, bucket: true, budget: v.total, tripDate: raw.dueDate || null, dueDate: null, schedule: null }; });
      const cs = { put: { meta: [{ ...ui, id: 'ui', bucketsMigrated: true }], ...(commitments.length ? { commitments } : {}) }, del: {} };
      await this.dispatch(cs, commitments.length ? `Moved ${targets.map(t => t.name).join(', ')} to Savings buckets (in Wealthfront)` : 'Savings buckets ready', { silent: !commitments.length, noUndo: !commitments.length });
    } catch (_) {}
  },
  /** After a sync conflict, adopt the newest saved version. */
  async reloadFromStorage() {
    try { const st = await this.adapter.load(); this.state = LedgerStorage.normalize(st); this.undoStack = []; this.recompute(); this.emit(); } catch (_) {}
  },

  /** Commit a change set atomically, then update memory. Returns true on success. */
  async dispatch(cs, label, opts = {}) {
    if (this.busy) return false;
    if (opts.submissionId) {
      if (this.usedSubmissions.has(opts.submissionId)) return false;
      this.usedSubmissions.add(opts.submissionId);
    }
    this.busy = true;
    try {
      const inverse = E.invertChangeSet(this.state, cs);
      await this.adapter.commit(cs);
      const before = this.L;
      this.state = E.applyChangeSet(this.state, cs);
      this.recompute();
      if (!opts.noUndo) { this.undoStack.push({ label, inverse, at: Date.now() }); if (this.undoStack.length > 20) this.undoStack.shift(); }
      this.emit();
      if (!opts.silent) this.toast(label, { undo: !opts.noUndo });
      this.flow(cs, before);
      return true;
    } catch (e) {
      if (opts.submissionId) this.usedSubmissions.delete(opts.submissionId);
      this.toast(`Nothing was saved: ${e.message || e}`, { error: true });
      if (LedgerStorage.SyncConflict && e instanceof LedgerStorage.SyncConflict) { this.busy = false; await this.reloadFromStorage(); }
      return false;
    } finally { this.busy = false; }
  },
  async undo() {
    const last = this.undoStack[this.undoStack.length - 1];
    if (!last || this.busy) return;
    this.busy = true;
    try {
      await this.adapter.commit(last.inverse);
      this.state = E.applyChangeSet(this.state, last.inverse);
      this.undoStack.pop();
      this.recompute();
      this.emit();
      this.toast(`Undone: ${last.label}`);
    } catch (e) { this.toast(`Undo failed, nothing changed: ${e.message || e}`, { error: true }); if (LedgerStorage.SyncConflict && e instanceof LedgerStorage.SyncConflict) { this.busy = false; await this.reloadFromStorage(); } }
    finally { this.busy = false; }
  },
  async replaceAll(state, label) {
    this.busy = true;
    try {
      await this.adapter.replaceAll(state);
      this.state = LedgerStorage.normalize(state);
      this.undoStack = [];
      this.recompute(); this.emit();
      this.toast(label);
      return true;
    } catch (e) { this.toast(`Nothing was changed: ${e.message || e}`, { error: true }); return false; }
    finally { this.busy = false; }
  },
  async saveUi(patch) {
    const ui = { ...this.uiMeta(), ...patch, id: 'ui' };
    this.state = E.applyChangeSet(this.state, { put: { meta: [ui] } });
    this.recompute(); this.emit();
    try { await this.adapter.commit({ put: { meta: [ui] } }); } catch (_) {}
  },
  toast(msg, o = {}) {
    const t = { id: Math.random().toString(36).slice(2), msg, ...o };
    this.toasts = [...this.toasts, t].slice(-2); this.emit();
    setTimeout(() => { this.toasts = this.toasts.filter(x => x.id !== t.id); this.emit(); }, o.error ? 7000 : 5200);
  },
  flow(cs, before) {
    const txs = (cs.put && cs.put.transactions) || [];
    const events = [];
    const isB = id => { const c = ((cs.put && cs.put.commitments) || []).find(x => x.id === id) || (this.state.commitments || []).find(x => x.id === id); return !!(c && c.bucket); };
    for (const t of txs) {
      if (t.type === 'income') events.push({ from: 'income', to: t.to });
      else if (t.type === 'transfer' || t.type === 'cc_payment') events.push({ from: t.from, to: t.to });
      else if (t.type === 'expense') events.push(t.commitmentId ? { from: t.from, to: isB(t.commitmentId) ? 'wealthfront' : 'upcoming' } : { from: t.from, to: 'center' });
      else if (t.type.startsWith('commit')) events.push({ ripple: isB(t.commitmentId) ? 'wealthfront' : 'upcoming' });
      else if (t.type === 'debt_settle') events.push({ from: 'debt', to: t.account });
      else if (t.type.startsWith('debt')) events.push({ ripple: 'debt' });
      else if (t.account) events.push({ ripple: t.account });
    }
    events.push({ ripple: 'center' });
    for (const fn of this.flowListeners) fn(events);
  },
};

function useStore() {
  const [, set] = useState(0);
  useEffect(() => store.subscribe(() => set(x => x + 1)), []);
  return store;
}

/* ---------------- UI bus: open forms, panels, manual ---------------- */
const bus = {
  openForm: null, openPanel: null, openManual: null, openConfirm: null, openBreakdown: null, openTx: null,
};
function scrollToId(id) {
  const el = $id(id);
  if (el) el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
}

/* ---------------- Small widgets ---------------- */
function Help({ topic, label }) {
  return html`<button type="button" class="help" aria-label=${`Help: ${label || topic}`} title="Open the manual for this" onClick=${(e) => { e.stopPropagation(); bus.openManual && bus.openManual(topic); }}>?</button>`;
}
function Money({ c, sign, cls = '' }) {
  return html`<span class=${`num ${c < 0 ? 'neg' : ''} ${cls}`}>${fmt(c, { sign })}</span>`;
}
function MoneyInput({ id, value, onInput, placeholder = '0.00', autofocus, noPlus }) {
  const ref = useRef();
  const v = value == null ? '' : String(value);
  const isX = M.isExpr(v), tot = isX ? M.parse(v) : null;
  const plus = e => {
    e.preventDefault();
    const base = v.trim().replace(/[-+*/xX\u00d7\u00f7]\s*$/, '').trim();
    const nv = base ? base + ' + ' : '';
    onInput(nv);
    const el = ref.current; if (el) { el.focus(); }
    const put = () => { const x = ref.current; if (x) { if (document.activeElement !== x) x.focus(); try { x.setSelectionRange(nv.length, nv.length); } catch (_) {} } };
    requestAnimationFrame(() => { put(); requestAnimationFrame(put); });
  };
  return html`<div class=${`money-wrap${noPlus ? '' : ' has-plus'}`}><input ref=${ref} id=${id} data-autofocus=${autofocus ? "1" : undefined} class="money" type="text" inputmode="decimal" autocomplete="off" placeholder=${placeholder} value=${v} onInput=${e => onInput(e.target.value)} onChange=${e => onInput(e.target.value)} onBlur=${e => { if (e.target.value !== v) onInput(e.target.value); }} />${noPlus ? null : html`<button type="button" class="money-plus" title="Add another amount" aria-label="Add another amount" onPointerDown=${e => e.preventDefault()} onMouseDown=${e => e.preventDefault()} onClick=${plus}>+</button>`}</div>${isX ? html`<small class=${`money-sum${tot == null ? ' bad' : ''}`} aria-live="polite">${tot == null ? 'Can\u2019t add that up. Use numbers with + \u2212 \u00d7 \u00f7' : `= ${fmt(tot)}`}</small>` : null}`;
}
function Field({ label, children, hint, help }) {
  return html`<label class="field"><span>${label}${help ? html`<${Help} topic=${help} label=${label} />` : null}</span>${children}${hint ? html`<small>${hint}</small>` : null}</label>`;
}
function AccountSelect({ id, value, onChange, kinds = ['cash', 'credit'], showBalance = true }) {
  const L = store.L;
  return html`<select id=${id} value=${value} onChange=${e => onChange(e.target.value)}>
    ${E.ACCOUNT_DEFS.filter(a => kinds.includes(a.kind) && (!isClosed(a.id) || a.id === value)).map(a => html`<option value=${a.id}>${a.name}${showBalance ? ` — ${a.kind === 'credit' ? 'owed ' : ''}${fmt(L.balances[a.id])}` : ''}</option>`)}
  </select>`;
}
function CategorySelect({ id, value, onChange }) {
  const cats = store.state.categories.filter(c => !c.archived || c.id === value).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return html`<select id=${id} value=${value || ''} onChange=${e => onChange(e.target.value || null)}>
    <option value="">No category</option>
    ${cats.map(c => html`<option value=${c.id}>${c.name}${c.archived ? ' (removed)' : ''}</option>`)}
  </select>`;
}
function Seg({ value, options, onChange, label }) {
  return html`<div class="seg" role="group" aria-label=${label}>${options.map(([v, l]) => html`<button type="button" class=${value === v ? 'on' : ''} aria-pressed=${value === v} onClick=${() => onChange(v)}>${l}</button>`)}</div>`;
}
function catName(id) { const c = store.state.categories.find(x => x.id === id); return c ? c.name : (id ? 'Unknown category' : 'Uncategorized'); }
function txLabel(t) {
  const s = store.state;
  const cm = t.commitmentId && s.commitments.find(c => c.id === t.commitmentId);
  const db = t.debtId && s.debts.find(d => d.id === t.debtId);
  switch (t.type) {
    case 'income': return t.description || E.INCOME_KINDS[t.incomeKind];
    case 'expense': return t.description || catName(t.categoryId) + (cm ? ` · ${cm.name}` : '');
    case 'transfer': return t.description || `${shortName(t.from)} → ${shortName(t.to)}`;
    case 'cc_payment': return t.description || `Payment to ${shortName(t.to)}`;
    case 'debt_settle': return t.description || (db ? db.person : 'Debt');
    default: return t.description || E.TX_TYPES[t.type];
  }
}
/** Signed effect of a transaction on one account's displayed balance (cash: held, credit: owed). */
function accountEffect(t, id) {
  const db = t.debtId && store.state.debts.find(d => d.id === t.debtId);
  switch (t.type) {
    case 'opening': case 'adjustment': return t.account === id ? t.amount : 0;
    case 'income': return t.to === id ? (E.isCredit(id) ? -t.amount : t.amount) : 0;
    case 'expense': return t.from === id ? (E.isCredit(id) ? t.amount : -t.amount) : 0;
    case 'transfer': return t.from === id ? -t.amount : t.to === id ? t.amount : 0;
    case 'cc_payment': return t.from === id ? -t.amount : t.to === id ? -t.amount : 0;
    case 'debt_settle': if (t.account !== id || !db) return 0; return (db.direction === 'owed') !== E.isCredit(id) ? t.amount : -t.amount;
    default: return 0;
  }
}
function TxRow({ t, account }) {
  const eff = account ? accountEffect(t, account) : (store.L.impact[t.id] || {}).avail;
  return html`<button type="button" class="tx" style="background:none;border:0;border-bottom:1px solid var(--line);text-align:left;width:100%" onClick=${() => bus.openTx && bus.openTx(t.id)}>
    <div><div style="font-weight:600">${txLabel(t)}</div><div class="d">${D.pretty(t.date)} · ${E.TX_TYPES[t.type]}</div></div>
    <div class="a">${eff == null ? '' : html`<${Money} c=${eff} sign />`}</div>
  </button>`;
}

/* ---------------- Impact preview ---------------- */
function computeImpact(cs) {
  const s0 = store.state, L0 = store.L;
  const s1 = E.applyChangeSet(s0, cs);
  let L1; const rows = [];
  try {
    L1 = E.ledger(s1, { today: store.today() });
    for (const a of E.ACCOUNT_DEFS) if ((L0.balances[a.id] || 0) !== L1.balances[a.id]) rows.push({ label: a.kind === 'credit' ? `${a.name} owed` : a.name, from: L0.balances[a.id] || 0, to: L1.balances[a.id] });
  } finally { E.syncAccounts(s0.accounts); } // a previewed new account is not real until it is saved
  if (L0.reserved !== L1.reserved) rows.push({ label: (L1.bucketReserved || L0.bucketReserved) ? 'Reserved (upcoming + buckets)' : 'Upcoming expenses reserved', from: L0.reserved, to: L1.reserved });
  for (const c of L1.commitments) { const o = L0.commitments.find(x => x.id === c.id); if (o && o.remaining !== c.remaining) rows.push({ label: `${c.name} remaining`, from: o.remaining, to: c.remaining, info: true }); }
  for (const d of L1.debts) { const o = L0.debts.find(x => x.id === d.id); const f = o ? o.signed : 0; if (f !== d.signed) rows.push({ label: `Debt — ${d.person}`, from: f, to: d.signed, info: true }); }
  return { rows, from: L0.available, to: L1.available, issues: L1.issues };
}
function ImpactView({ impact }) {
  if (!impact) return null;
  const delta = impact.to - impact.from;
  return html`<div class="impact" aria-live="polite">
    <div class="eyebrow" style="margin-bottom:2px">What changes</div>
    ${impact.rows.length === 0 ? html`<div class="muted">No balances change.</div>` : impact.rows.map(r => html`<div class="row"><span>${r.label}</span><span class="num">${fmt(r.from)} → <b class=${r.to < 0 && !r.label.includes('owed') && !r.label.startsWith('Debt') ? 'neg' : ''}>${fmt(r.to)}</b></span></div>`)}
    <div class="row center-row"><span>Available after commitments</span><span class="num">${fmt(impact.from)} → <b class=${impact.to < 0 ? 'neg' : ''}>${fmt(impact.to)}</b> ${delta === 0 ? html`<span class="pill gray" style="margin-left:6px">unchanged</span>` : html`<span class=${`pill ${delta < 0 ? 'red' : 'green'}`} style="margin-left:6px">${fmt(delta, { sign: true })}</span>`}</span></div>
  </div>`;
}

/* ---------------- Modal + drawer shells ---------------- */
function Modal({ title, onClose, children, foot, wide, labelId = 'modal-title' }) {
  const ref = useRef();
  useEffect(() => {
    const key = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    const prev = ROOT.activeElement || document.activeElement;
    setTimeout(() => { if (userIsTyping()) return; const el = ref.current && (ref.current.querySelector('[data-autofocus]') || ref.current.querySelector('input,select,textarea,button:not(.close-x)')); if (el && !el.closest('[data-nofocus]')) el.focus(); }, 40);
    return () => { document.removeEventListener('keydown', key); if (prev && prev.focus) try { prev.focus(); } catch (_) {} };
  }, []);
  return html`<div>
    <div class="scrim" onClick=${onClose}></div>
    <div class="modal-wrap" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class=${`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby=${labelId} ref=${ref}>
        <div class="modal-head"><h3 id=${labelId}>${title}</h3><button type="button" class="close-x" aria-label="Close" onClick=${onClose}>×</button></div>
        <div class="modal-body">${children}</div>
        ${foot ? html`<div class="modal-foot">${foot}</div>` : null}
      </div>
    </div>
  </div>`;
}
function Drawer({ title, sub, onClose, children }) {
  useEffect(() => { const key = e => { if (e.key === 'Escape' && !$q('.modal')) onClose(); }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, []);
  return html`<div>
    <div class="scrim clear" onClick=${onClose}></div>
    <aside class="drawer" role="dialog" aria-label=${title}>
      <div class="drawer-head"><div><div class="eyebrow">${sub}</div><h3>${title}</h3></div><button type="button" class="close-x" aria-label="Close panel" onClick=${onClose}>×</button></div>
      <div class="drawer-body">${children}</div>
    </aside>
  </div>`;
}

/* ---------------- Confirm dialog ---------------- */
function ConfirmDialog({ title, body, confirmLabel = 'Confirm', danger, onConfirm, onClose, extra }) {
  const [busy, setBusy] = useState(false);
  const go = async (fn) => { if (busy) return; setBusy(true); try { await fn(); } finally { setBusy(false); onClose(); } };
  return html`<${Modal} title=${title} onClose=${onClose} foot=${html`
    <button type="button" class="btn ghost" onClick=${onClose}>Cancel</button>
    ${extra ? html`<button type="button" class="btn" disabled=${busy} onClick=${() => go(extra.onClick)}>${extra.label}</button>` : null}
    <button type="button" class=${`btn ${danger ? 'danger solid' : 'primary'}`} disabled=${busy} onClick=${() => go(onConfirm)}>${confirmLabel}</button>`}>
    ${body}
  <//>`;
}

/* ---------------- Download helper (artifact downloads capability, with fallback) ---------------- */
let downloadsCap;
async function getDownloads() {
  if (downloadsCap !== undefined) return downloadsCap;
  try { downloadsCap = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (_) { downloadsCap = null; }
  return downloadsCap;
}
async function offerFile(filename, data) {
  const dl = await getDownloads();
  if (dl) {
    try { await dl.save({ filename, data }); store.toast(`Saved ${filename}`); return true; }
    catch (e) { if (e && e.code === 'declined') { store.toast('Download cancelled'); return false; } }
  }
  // Fallback: show the text so it can be copied.
  bus.openConfirm && bus.openConfirm({ title: `Copy ${filename}`, confirmLabel: 'Copy to clipboard',
    body: html`<p class="muted" style="margin:0">Downloads are not available in this view. Copy the contents and save them as <b>${filename}</b>.</p><textarea id="copy-out" style="min-height:220px;font-family:ui-monospace,monospace;font-size:12px" readonly>${data}</textarea>`,
    onConfirm: async () => { try { await navigator.clipboard.writeText(data); store.toast('Copied'); } catch (_) { const t = $id('copy-out'); if (t) { t.select(); } store.toast('Select the text and copy it manually'); } } });
  return false;
}
function readFileAs(file, kind) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(r.error);
    if (kind === 'buffer') r.readAsArrayBuffer(file); else r.readAsText(file);
  });
}

/* ---------------- Error boundary: a failing piece closes, the app keeps running ---------------- */
class Safe extends Component {
  constructor(p) { super(p); this.state = { err: null }; }
  componentDidCatch(err) {
    this.setState({ err });
    try { console.warn('Recovered from a display error:', err); } catch (_) {}
    store.toast(`Something went wrong displaying this${this.props.name ? ` (${this.props.name})` : ''}. Your records are safe.`, { error: true });
    if (this.props.onError) { try { this.props.onError(err); } catch (_) {} }
  }
  render() {
    if (this.state.err) return this.props.onError ? null : html`<div class="wrap" style="padding-block:24px"><div class="err">This section hit a display error. Your records are unchanged. <button class="btn sm" onClick=${() => this.setState({ err: null })}>Try again</button></div></div>`;
    return this.props.children;
  }
}

/* ==========================================================================
   FORMS — every financial action. Each form builds a change set through the
   engine, shows its exact impact, and commits once (double-submit safe).
   ========================================================================== */
const LARGE = 100000; // $1,000 and above asks for a review step
function compose(fns) {
  let s = store.state;
  const put = {};
  let first = null;
  for (const fn of fns) {
    const r = fn(s, E.ledger(s, { today: store.today() }));
    if (!r) continue;
    if (!first) first = r;
    for (const [k, recs] of Object.entries(r.cs.put || {})) { const m = new Map((put[k] || []).map(x => [x.id, x])); for (const x of recs) m.set(x.id, x); put[k] = [...m.values()]; }
    s = E.applyChangeSet(s, r.cs);
  }
  return first ? { ...first, cs: { put, del: {} } } : null;
}

function FormShell({ title, build, onClose, children, confirm, submitLabel = 'Save', note }) {
  const subId = useRef(E.uid('sub'));
  const submitting = useRef(false);
  const [step, setStep] = useState('edit');
  const [busy, setBusy] = useState(false);
  // What the person reviewed is frozen, so a re-render after saving can never re-validate
  // it against the updated balances (e.g. a card paid down to $0).
  const frozen = useRef(null);
  const done = useRef(false);
  if (done.current) return null;
  let result = null, error = null, impact = null;
  if (step === 'review' && frozen.current) ({ result, impact } = frozen.current);
  else {
    try { result = build(); } catch (e) { error = e.message || String(e); }
    try { impact = result ? computeImpact(result.cs) : null; } catch (e) { error = e.message || String(e); result = null; }
  }
  const large = result && (result.cs.put.transactions || []).some(t => Math.abs(t.amount) >= LARGE);
  const needsReview = !!result && (confirm || result.needsConfirm || large);
  const toReview = () => { if (!result) return; frozen.current = { result, impact }; setStep('review'); };
  const submit = async () => {
    const r = step === 'review' && frozen.current ? frozen.current.result : result;
    if (!r || submitting.current) return;
    submitting.current = true; setBusy(true);
    const ok = await store.dispatch(r.cs, r.summary, { submissionId: subId.current });
    if (ok) { done.current = true; onClose(); } else { submitting.current = false; setBusy(false); }
  };
  const foot = step === 'edit'
    ? html`<button type="button" class="btn ghost" onClick=${onClose}>Cancel</button>
       <button type="button" class="btn primary" id="form-primary" disabled=${!result || busy} onClick=${() => (needsReview ? toReview() : submit())}>${needsReview ? 'Review' : submitLabel}</button>`
    : html`<button type="button" class="btn ghost" onClick=${() => { frozen.current = null; setStep('edit'); }} disabled=${busy}>Back</button>
       <button type="button" class="btn primary" id="form-confirm" disabled=${busy} onClick=${submit}>${busy ? 'Saving…' : `Confirm`}</button>`;
  return html`<${Modal} title=${title} onClose=${onClose} foot=${foot}>
    ${step === 'edit' ? html`<form class="modal-form" style="display:grid;gap:16px" onSubmit=${e => { e.preventDefault(); if (result && !busy) (needsReview ? toReview() : submit()); }}>${children}<button type="submit" hidden></button></form>`
      : html`<div class="infobox"><b>Please confirm:</b> ${result ? result.summary : ''}.${large ? ' This is a large amount.' : ''}</div>`}
    ${note || null}
    ${error ? html`<div class="err" role="alert">${error}</div>` : null}
    ${result && result.warnings && result.warnings.length ? html`<div class="warnbox">${result.warnings.join(' ')}</div>` : null}
    <${ImpactView} impact=${impact} />
    ${step === 'review' ? html`<p class="muted" style="margin:0;font-size:12.5px">This records the change in your ledger only. It does not move real money between banks.</p>` : null}
  <//>`;
}

const amt = v => (v === '' || v == null ? null : M.parse(v));
/* Itemized expense: lines of {description, amount (text), categoryId ('' = same as main)} */
const blankItem = () => ({ k: Math.random().toString(36).slice(2), description: '', amount: '', categoryId: '' });
function parseItems(items) {
  const rows = items.filter(it => it.description.trim() || String(it.amount).trim());
  const out = rows.map(it => { const c = M.parse(String(it.amount)); return { description: it.description.trim(), amount: c, categoryId: it.categoryId || null }; });
  const bad = out.find(it => it.amount == null || it.amount <= 0);
  return { list: out, total: out.reduce((a, it) => a + (it.amount > 0 ? it.amount : 0), 0), bad: !!bad, n: out.length };
}
function needItems(items) {
  const r = parseItems(items);
  if (!r.n) throw new E.FinError('Add at least one item, or remove the items to enter a single amount.');
  if (r.bad) throw new E.FinError('Each item needs an amount greater than zero, like 4.99 or 2 + 2.99.');
  return r;
}
function ItemCatSelect({ value, mainCat, onChange }) {
  const cats = store.state.categories.filter(c => !c.archived || c.id === value).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return html`<select aria-label="Item category" value=${value || ''} onChange=${e => onChange(e.target.value)}>
    <option value="">Same as main (${catName(mainCat)})</option>
    ${cats.map(c => html`<option value=${c.id}>${c.name}</option>`)}
  </select>`;
}
function ItemsEditor({ items, setItems, mainCat }) {
  const upd = (k, p) => setItems(items.map(it => (it.k === k ? { ...it, ...p } : it)));
  const r = parseItems(items);
  return html`<div class="items-box">
    <div class="items-head"><b>Items</b><span class="muted">Each item can have its own category for your spending charts.</span></div>
    ${items.map((it, i) => html`<div class="item-row" key=${it.k}>
      <input type="text" aria-label=${`Item ${i + 1} description`} placeholder=${`Item ${i + 1}, e.g. Groceries`} value=${it.description} onInput=${e => upd(it.k, { description: e.target.value })} />
      <div class="item-amt"><${MoneyInput} value=${it.amount} onInput=${v => upd(it.k, { amount: v })} noPlus /></div>
      <${ItemCatSelect} value=${it.categoryId} mainCat=${mainCat} onChange=${v => upd(it.k, { categoryId: v })} />
      <button type="button" class="item-x" aria-label=${`Remove item ${i + 1}`} title="Remove item" onClick=${() => setItems(items.filter(x => x.k !== it.k))}>\u00d7</button>
    </div>`)}
    <div class="items-foot"><button type="button" class="btn sm" onClick=${() => setItems([...items, blankItem()])}>+ Add item</button>
      <span class="items-total">${r.n} item${r.n === 1 ? '' : 's'} \u00b7 Total <b class="num">${fmt(r.total)}</b></span></div>
  </div>`;
}
const need = (v, what = 'an amount') => { if (v === '' || v == null) return null; const c = M.parse(v); if (c == null) throw new E.FinError(`Enter ${what} like 25 or 25.50`); return c; };

/* ---------------- Income ---------------- */
function IncomeForm({ prefill = {}, onClose }) {
  const [amount, setAmount] = useState(prefill.amount || '');
  const [to, setTo] = useState(prefill.to || 'wealthfront');
  const [kind, setKind] = useState(prefill.incomeKind || (prefill.to === 'checking' ? 'gift' : 'earned'));
  const [date, setDate] = useState(store.today());
  const [desc, setDesc] = useState('');
  const build = () => { const a = need(amount); if (a == null) return null; return E.Commands.income(store.state, { date, to, amount: a, incomeKind: kind, description: desc || (kind === 'earned' ? 'Campus job paycheck' : '') }); };
  return html`<${FormShell} title=${prefill.title || 'Add income'} build=${build} onClose=${onClose} submitLabel="Record deposit">
    <div class="grid2">
      <${Field} label="Amount"><${MoneyInput} id="f-amount" value=${amount} onInput=${setAmount} autofocus /><//>
      <${Field} label="Date"><input id="f-date" type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
    </div>
    <${Field} label="Deposit into" hint="Your campus paycheck goes into Wealthfront."><${AccountSelect} id="f-to" value=${to} kinds=${['cash']} onChange=${v => setTo(v)} /><//>
    <${Field} label="What is it?" help="income" hint=${kind === 'earned' ? 'Counts toward monthly earned income.' : 'Not counted as earned income.'}>
      <select id="f-kind" value=${kind} onChange=${e => setKind(e.target.value)}>${Object.entries(E.INCOME_KINDS).map(([k, l]) => html`<option value=${k}>${l}</option>`)}</select>
    <//>
    <${Field} label="Details (optional)"><input id="f-desc" type="text" value=${desc} onInput=${e => setDesc(e.target.value)} placeholder=${kind === 'earned' ? 'Campus job paycheck' : 'e.g. Sam paid me back for pizza'} /><//>
    ${kind === 'reimbursement' ? html`<div class="infobox">If someone is paying back a debt you recorded, use <b>Record reimbursement</b> instead so the debt goes down too.</div>` : null}
  <//>`;
}

/* ---------------- Expense (with optional smart funding / commitment link) ---------------- */
function ExpenseForm({ prefill = {}, onClose }) {
  const [amount, setAmount] = useState(prefill.amount || '');
  const [cat, setCat] = useState(prefill.categoryId || 'cat_food');
  const [from, setFrom] = useState(prefill.from || 'checking');
  const [desc, setDesc] = useState('');
  const [date, setDate] = useState(store.today());
  const [cmId, setCmId] = useState(prefill.commitmentId || '');
  const [fund, setFund] = useState(false);
  const [overMode, setOverMode] = useState('grow');
  const [items, setItems] = useState([]);
  const itemized = items.length > 0;
  const L = store.L;
  const a = itemized ? parseItems(items).total : amt(amount);
  const startItems = () => setItems(amount.trim() ? [{ ...blankItem(), description: desc, amount }, blankItem()] : [blankItem(), blankItem()]);
  const stopItems = () => { const r = parseItems(items); setAmount(r.total ? M.toInput(r.total) : ''); setItems([]); };
  const active = L.commitments.filter(c => c.status === 'active');
  const activeB = active.filter(c => c.bucket), activeU = active.filter(c => !c.bucket);
  const cm = cmId ? L.commitments.find(c => c.id === cmId) : null;
  const shortfall = from === 'checking' && a > 0 ? Math.max(0, a - Math.max(L.balances.checking, 0)) : 0;
  const canFund = shortfall > 0 && L.balances.wealthfront >= shortfall;
  const over = cm && !cm.bucket && a > cm.remaining ? a - cm.remaining : 0;
  const bOver = cm && cm.bucket && a > cm.remaining ? a - cm.remaining : 0;
  const build = () => {
    let c, its = null;
    if (itemized) { const r = needItems(items); c = r.total; its = r.list; }
    else { c = need(amount); if (c == null) return null; }
    if (cm) {
      if (over > 0 && overMode === 'cancel') throw new E.FinError('Choose “Update commitment and record payment”, or cancel and edit the commitment.');
      const fns = [];
      if (fund && canFund) fns.push(st => E.Commands.transfer(st, { date, from: 'wealthfront', to: 'checking', amount: shortfall, description: 'Transfer to cover a Checking purchase' }));
      fns.push((st, Lx) => E.Commands.payCommitment(st, { id: cm.id, date, from, amount: c, categoryId: cat, description: desc, growCommitment: over > 0, items: its }, Lx));
      return compose(fns);
    }
    return E.Commands.expense(store.state, { date, from, amount: c, categoryId: cat, description: desc, fundShortfall: fund && canFund ? shortfall : 0, items: its }, L);
  };
  return html`<${FormShell} title=${prefill.title || 'Add expense'} build=${build} onClose=${onClose} submitLabel="Record expense">
    <div class="grid2" style="align-items:start">
      ${itemized
        ? html`<${Field} label="Total (from items)"><div class="money-total num">${fmt(a || 0)}</div><//>`
        : html`<${Field} label="Amount" hint="Tap + to add another amount."><${MoneyInput} id="f-amount" value=${amount} onInput=${setAmount} autofocus /><//>`}
      <${Field} label=${itemized ? 'Main category' : 'Category'}><${CategorySelect} id="f-cat" value=${cat} onChange=${setCat} /><//>
    </div>
    ${itemized ? html`<${ItemsEditor} items=${items} setItems=${setItems} mainCat=${cat} />
      <div><button type="button" class="btn sm ghost" onClick=${stopItems}>Use one amount instead</button></div>`
      : html`<div><button type="button" class="btn sm" id="f-itemize" onClick=${startItems}>Split into items (one purchase, several things)</button></div>`}
    <${Field} label="Payment account" help="expenses"><${AccountSelect} id="f-from" value=${from} onChange=${v => { setFrom(v); setFund(false); }} /><//>
    <div class="grid2">
      <${Field} label="Details (optional)"><input id="f-desc" type="text" value=${desc} onInput=${e => setDesc(e.target.value)} placeholder="e.g. Trader Joe’s" /><//>
      <${Field} label="Date"><input id="f-date" type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
    </div>
    ${active.length ? html`<${Field} label="Pay with a bucket or upcoming expense?" help="commitments" hint=${cm ? (cm.bucket ? `Paid from your ${cm.name} bucket, so your available balance does not drop again (even on a credit card).` : 'Money already reserved is not subtracted again.') : 'Leave empty for ordinary spending.'}>
      <select id="f-cm" value=${cmId} onChange=${e => setCmId(e.target.value)}><option value="">No — ordinary spending</option>
        ${activeB.length ? html`<optgroup label="Savings buckets">${activeB.map(c => html`<option value=${c.id}>${c.name} bucket — ${fmt(c.remaining)} left</option>`)}</optgroup>` : null}
        ${activeU.length ? html`<optgroup label="Upcoming expenses">${activeU.map(c => html`<option value=${c.id}>${c.name} — ${fmt(c.remaining)} left</option>`)}</optgroup>` : null}</select><//>` : null}
    ${bOver > 0 ? html`<div class="warnbox">Only <b>${fmt(cm.remaining)}</b> is left in the ${cm.name} bucket. The other <b>${fmt(bOver)}</b> will come out of Primary. To avoid that, move more from Primary to the bucket first.</div>` : null}
    ${over > 0 ? html`<div class="warnbox" style="display:grid;gap:10px">
      <b>This costs more than you reserved.</b>
      <div class="compare"><div>Expected<b>${fmt(cm.remaining)}</b></div><div>Actual<b>${fmt(a)}</b></div><div>Difference<b>${fmt(over, { sign: true })}</b></div></div>
      <label class="check"><input type="radio" name="over" checked=${overMode === 'grow'} onChange=${() => setOverMode('grow')} /> Update the commitment to ${fmt((cm.total || 0) + over)} and record the payment</label>
      <label class="check"><input type="radio" name="over" checked=${overMode === 'cancel'} onChange=${() => setOverMode('cancel')} /> Cancel and edit the commitment myself</label>
      ${overMode === 'cancel' ? html`<button type="button" class="btn sm" onClick=${() => { onClose(); bus.openForm('commitEdit', { id: cm.id }); }}>Edit ${cm.name}</button>` : null}
    </div>` : null}
    ${canFund ? html`<div class="infobox" style="display:grid;gap:8px">
      <div>Your checking balance is <b>${fmt(shortfall)}</b> below this expense.</div>
      <label class="check"><input id="f-fund" type="checkbox" checked=${fund} onChange=${e => setFund(e.target.checked)} /> Record a ${fmt(shortfall)} transfer from Wealthfront first (only ${a ? fmt(a) : 'the purchase'} counts as spending)</label>
    </div>` : null}
  <//>`;
}

/* ---------------- Transfer ---------------- */
function TransferForm({ prefill = {}, onClose }) {
  const [amount, setAmount] = useState('');
  const [from, setFrom] = useState(prefill.from || 'wealthfront');
  const [to, setTo] = useState(prefill.to || (prefill.from === 'checking' ? 'wealthfront' : 'checking'));
  const [date, setDate] = useState(store.today());
  const [desc, setDesc] = useState('');
  const build = () => { const a = need(amount); if (a == null) return null; return E.Commands.transfer(store.state, { date, from, to, amount: a, description: desc }, store.L); };
  return html`<${FormShell} title="Transfer money" build=${build} onClose=${onClose} confirm>
    <${Field} label="Amount"><${MoneyInput} id="f-amount" value=${amount} onInput=${setAmount} autofocus /><//>
    <div class="grid2">
      <${Field} label="From"><${AccountSelect} id="f-from" value=${from} kinds=${['cash']} onChange=${v => { setFrom(v); if (v === to) setTo(v === 'wealthfront' ? 'checking' : 'wealthfront'); }} /><//>
      <${Field} label="To"><${AccountSelect} id="f-to" value=${to} kinds=${['cash']} onChange=${v => { setTo(v); if (v === from) setFrom(v === 'wealthfront' ? 'checking' : 'wealthfront'); }} /><//>
    </div>
    <div class="grid2">
      <${Field} label="Date"><input id="f-date" type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
      <${Field} label="Note (optional)"><input id="f-desc" type="text" value=${desc} onInput=${e => setDesc(e.target.value)} /><//>
    </div>
    <div class="muted" style="font-size:13px">A transfer between your own accounts is not income or spending, so the central balance stays the same.<${Help} topic="transfers" /></div>
  <//>`;
}

/* ---------------- Credit card payment ---------------- */
function PayCardForm({ prefill = {}, onClose }) {
  const L = store.L;
  const [card, setCardRaw] = useState(prefill.to || openCards()[0] || 'chase');
  const [from, setFrom] = useState(prefill.from || payFromOf(prefill.to || openCards()[0]) || 'wealthfront');
  const setCard = v => { setCardRaw(v); const pf = payFromOf(v); if (pf) setFrom(pf); };
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(store.today());
  const [allow, setAllow] = useState(false);
  const owed = L.balances[card];
  const build = () => { const a = need(amount); if (a == null) return null; return E.Commands.payCard(store.state, { date, from, to: card, amount: a, allowCredit: allow }, L); };
  return html`<${FormShell} title="Pay credit card" build=${build} onClose=${onClose} confirm>
    <div class="grid2">
      <${Field} label="Card"><${AccountSelect} id="f-card" value=${card} kinds=${['credit']} onChange=${setCard} /><//>
      <${Field} label="Pay from"><${AccountSelect} id="f-from" value=${from} kinds=${['cash']} onChange=${setFrom} /><//>
    </div>
    <${Field} label="Amount" help="cards" hint=${`Outstanding: ${fmt(owed)}. Partial payments are fine.`}><${MoneyInput} id="f-amount" value=${amount} onInput=${setAmount} autofocus /><//>
    <div class="actions">${owed > 0 ? html`<button type="button" class="btn sm" onClick=${() => setAmount(M.toInput(owed))}>Pay full ${fmt(owed)}</button>` : null}</div>
    <${Field} label="Date"><input id="f-date" type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
    <label class="check"><input type="checkbox" checked=${allow} onChange=${e => setAllow(e.target.checked)} /> Record the extra as a credit balance if I pay more than I owe</label>
    <div class="muted" style="font-size:13px">The purchases already lowered your available balance, so paying the card does not lower it again.</div>
  <//>`;
}

/* ---------------- Edit balance (reconciliation) ---------------- */
function BalanceForm({ prefill = {}, onClose }) {
  const L = store.L;
  const [account, setAccount] = useState(prefill.account || 'wealthfront');
  const [val, setVal] = useState(M.toInput(L.balances[prefill.account || 'wealthfront']));
  const [date, setDate] = useState(store.today());
  const [note, setNote] = useState('');
  const build = () => { const v = need(val, 'a balance'); if (v == null) return null; return E.Commands.setBalance(store.state, { date, account, newBalance: v, note }, L); };
  return html`<${FormShell} title="Edit balance" build=${build} onClose=${onClose} confirm>
    <${Field} label="Account"><${AccountSelect} id="f-acc" value=${account} onChange=${v => { setAccount(v); setVal(M.toInput(L.balances[v])); }} /><//>
    <${Field} label=${E.isCredit(account) ? 'Actual amount owed' : 'Actual balance at the bank'} help="balances" hint=${`The app currently shows ${fmt(L.balances[account])}. A correction entry records the difference; history is kept.`}><${MoneyInput} id="f-amount" value=${val} onInput=${setVal} autofocus /><//>
    <div class="grid2">
      <${Field} label="Date"><input id="f-date" type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
      <${Field} label="Explanation (optional)"><input id="f-note" type="text" value=${note} onInput=${e => setNote(e.target.value)} placeholder="e.g. interest paid" /><//>
    </div>
  <//>`;
}

/* ---------------- Commitments ---------------- */
function CommitmentForm({ prefill = {}, onClose }) {
  const L = store.L;
  const editing = prefill.id ? L.commitments.find(c => c.id === prefill.id) : null;
  const [name, setName] = useState(editing ? editing.name : (prefill.name || ''));
  const [mode, setMode] = useState('total');
  const [amount, setAmount] = useState(editing ? M.toInput(editing.total) : '');
  const [monthly, setMonthly] = useState('');
  const [months, setMonths] = useState('12');
  const [due, setDue] = useState(editing ? editing.dueDate || '' : '');
  const [schedOn, setSchedOn] = useState(!!(editing && editing.schedule));
  const [schedAmt, setSchedAmt] = useState(editing && editing.schedule ? M.toInput(editing.schedule.amount) : '');
  const [schedDay, setSchedDay] = useState(editing && editing.schedule ? String(editing.schedule.day) : '1');
  const [notes, setNotes] = useState(editing ? editing.notes || '' : '');
  const date = store.today();
  const schedule = () => {
    if (!schedOn) return null;
    const a = M.parse(schedAmt); const d = Number(schedDay);
    if (!a || a <= 0) throw new E.FinError('Enter the installment amount');
    if (!(d >= 1 && d <= 31)) throw new E.FinError('Installment day must be 1–31');
    return { amount: a, day: d, frequency: 'monthly' };
  };
  const total = () => {
    if (mode === 'monthly' && !editing) { const m = M.parse(monthly); const n = Number(months); if (m == null || !n) return null; if (!Number.isInteger(n) || n < 1 || n > 120) throw new E.FinError('Months must be a whole number from 1 to 120'); return m * n; }
    return need(amount);
  };
  const build = () => {
    const t = total(); if (t == null) return null;
    if (editing) return E.Commands.editCommitment(store.state, { id: editing.id, name, dueDate: due || null, notes, schedule: schedule(), newTotal: t, date }, L);
    return E.Commands.addCommitment(store.state, { date, name, amount: t, dueDate: due || null, notes, schedule: schedule() });
  };
  return html`<${FormShell} title=${editing ? `Edit ${editing.name}` : 'Add upcoming expense'} build=${build} onClose=${onClose}>
    <${Field} label="Name"><input id="f-name" type="text" value=${name} onInput=${e => setName(e.target.value)} placeholder="e.g. Rent until May" /><//>
    ${!editing ? html`<${Seg} label="How to enter the amount" value=${mode} onChange=${setMode} options=${[['total', 'One total'], ['monthly', 'Monthly × months']]} />` : null}
    ${mode === 'monthly' && !editing ? html`<div class="grid2">
        <${Field} label="Monthly amount"><${MoneyInput} id="f-monthly" value=${monthly} onInput=${setMonthly} /><//>
        <${Field} label="Number of months"><input id="f-months" type="number" min="1" max="120" value=${months} onInput=${e => setMonths(e.target.value)} /><//>
      </div>${M.parse(monthly) && Number(months) ? html`<div class="muted">Total reserved: <b>${fmt(M.parse(monthly) * Number(months))}</b></div>` : null}`
      : html`<${Field} label=${editing ? 'Total cost' : 'Amount to reserve'} help="commitments" hint=${editing ? `Paid so far ${fmt(editing.paid)} · remaining ${fmt(editing.remaining)}. Changing the total changes what stays reserved.` : 'This is subtracted from your available balance right away.'}><${MoneyInput} id="f-amount" value=${amount} onInput=${setAmount} autofocus /><//>`}
    <${Field} label="Due date (optional)" hint="You get a reminder 5 days before."><input id="f-due" type="date" value=${due} onInput=${e => setDue(e.target.value)} /><//>
    <label class="check"><input type="checkbox" checked=${schedOn} onChange=${e => setSchedOn(e.target.checked)} /> Show a monthly payment schedule on the calendar (nothing is charged automatically)</label>
    ${schedOn ? html`<div class="grid2">
      <${Field} label="Installment amount"><${MoneyInput} id="f-sched" value=${schedAmt} onInput=${setSchedAmt} /><//>
      <${Field} label="Day of month"><input id="f-day" type="number" min="1" max="31" value=${schedDay} onInput=${e => setSchedDay(e.target.value)} /><//>
    </div>` : null}
    <${Field} label="Notes (optional)"><textarea id="f-notes" value=${notes} onInput=${e => setNotes(e.target.value)}></textarea><//>
  <//>`;
}

function CommitPayForm({ prefill = {}, onClose }) {
  const L = store.L;
  const active = L.commitments.filter(c => c.status === 'active' && !c.bucket);
  const [id, setId] = useState(prefill.id || (active[0] && active[0].id) || '');
  const cm = L.commitments.find(c => c.id === id);
  const [amount, setAmount] = useState(cm ? M.toInput(cm.schedule ? Math.min(cm.schedule.amount, cm.remaining) : cm.remaining) : '');
  const [from, setFrom] = useState('wealthfront');
  const [date, setDate] = useState(store.today());
  const [desc, setDesc] = useState('');
  const [cat, setCat] = useState(null);
  const [overMode, setOverMode] = useState('grow');
  const [closeRest, setCloseRest] = useState(false);
  const a = amt(amount);
  const over = cm && a > cm.remaining ? a - cm.remaining : 0;
  const under = cm && a > 0 && a < cm.remaining ? cm.remaining - a : 0;
  if (!active.length) return html`<${Modal} title="Record payment" onClose=${onClose}><div class="empty">There are no active upcoming expenses. Add one first.</div><//>`;
  const build = () => {
    const c = need(amount); if (c == null || !cm) return null;
    if (over > 0 && overMode === 'cancel') throw new E.FinError('Choose “Update commitment and record payment”, or cancel and edit the commitment.');
    const fns = [(st, Lx) => E.Commands.payCommitment(st, { id, date, from, amount: c, description: desc, categoryId: cat, growCommitment: over > 0 }, Lx)];
    if (under > 0 && closeRest) fns.push((st, Lx) => E.Commands.releaseCommitment(st, { id, date, amount: under, close: true, note: `Closed ${cm.name}; released unused ${fmt(under)}` }, Lx));
    return compose(fns);
  };
  return html`<${FormShell} title="Record commitment payment" build=${build} onClose=${onClose} confirm>
    <${Field} label="Commitment"><select id="f-cm" value=${id} onChange=${e => { setId(e.target.value); const n = L.commitments.find(c => c.id === e.target.value); setAmount(n ? M.toInput(n.remaining) : ''); }}>${active.map(c => html`<option value=${c.id}>${c.name} — ${fmt(c.remaining)} left</option>`)}</select><//>
    <div class="grid2">
      <${Field} label="Amount paid" help="partial"><${MoneyInput} id="f-amount" value=${amount} onInput=${setAmount} autofocus /><//>
      <${Field} label="Paid with"><${AccountSelect} id="f-from" value=${from} onChange=${setFrom} /><//>
    </div>
    <div class="grid2">
      <${Field} label="Date"><input id="f-date" type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
      <${Field} label="Category (optional)"><${CategorySelect} id="f-cat" value=${cat} onChange=${setCat} /><//>
    </div>
    <${Field} label="Details (optional)"><input id="f-desc" type="text" value=${desc} onInput=${e => setDesc(e.target.value)} /><//>
    ${over > 0 ? html`<div class="warnbox" style="display:grid;gap:10px">
      <b>The actual cost is higher than expected.</b>
      <div class="compare"><div>Expected<b>${fmt(cm.remaining)}</b></div><div>Actual<b>${fmt(a)}</b></div><div>Difference<b>${fmt(over, { sign: true })}</b></div></div>
      <label class="check"><input type="radio" name="over2" checked=${overMode === 'grow'} onChange=${() => setOverMode('grow')} /> Update commitment and record payment</label>
      <label class="check"><input type="radio" name="over2" checked=${overMode === 'cancel'} onChange=${() => setOverMode('cancel')} /> Cancel and edit manually</label>
      ${overMode === 'cancel' ? html`<button type="button" class="btn sm" onClick=${() => { onClose(); bus.openForm('commitEdit', { id: cm.id }); }}>Edit ${cm.name}</button>` : null}
    </div>` : null}
    ${under > 0 ? html`<div class="infobox" style="display:grid;gap:8px"><div>${fmt(under)} will stay reserved for ${cm.name}.</div>
      <label class="check"><input type="checkbox" checked=${closeRest} onChange=${e => setCloseRest(e.target.checked)} /> This was the final payment — close it and release the unused ${fmt(under)}</label></div>` : null}
  <//>`;
}

function ReleaseForm({ prefill = {}, onClose }) {
  const L = store.L;
  const cm = L.commitments.find(c => c.id === prefill.id);
  const [amount, setAmount] = useState(cm ? M.toInput(cm.remaining) : '');
  const [close, setClose] = useState(prefill.close ?? true);
  const [note, setNote] = useState('');
  if (!cm) return null;
  const build = () => { const a = amount === '' ? 0 : need(amount); if (a == null) return null; return E.Commands.releaseCommitment(store.state, { id: cm.id, date: store.today(), amount: a, close, note }, L); };
  return html`<${FormShell} title=${`Release or close ${cm.name}`} build=${build} onClose=${onClose} confirm>
    <${Field} label="Amount to release" hint=${`Up to ${fmt(cm.remaining)}. Released money returns to your available balance.`}><${MoneyInput} id="f-amount" value=${amount} onInput=${setAmount} autofocus /><//>
    <label class="check"><input type="checkbox" checked=${close} onChange=${e => setClose(e.target.checked)} /> Close this commitment</label>
    <${Field} label="Note (optional)"><input type="text" value=${note} onInput=${e => setNote(e.target.value)} /><//>
  <//>`;
}

/* ---------------- Debts ---------------- */
function DebtForm({ prefill = {}, onClose }) {
  const L = store.L;
  const editing = prefill.id ? L.debts.find(d => d.id === prefill.id) : null;
  const [person, setPerson] = useState(editing ? editing.person : '');
  const [dir, setDir] = useState(editing ? editing.direction : (prefill.direction || 'owed'));
  const [amount, setAmount] = useState(editing ? M.toInput(editing.remaining) : '');
  const [desc, setDesc] = useState(editing ? editing.description || '' : '');
  const [due, setDue] = useState(editing ? editing.dueDate || '' : '');
  const [notes, setNotes] = useState(editing ? editing.notes || '' : '');
  const build = () => {
    const a = need(amount); if (a == null) return null;
    if (editing) return E.Commands.editDebt(store.state, { id: editing.id, person, description: desc, dueDate: due || null, notes, newAmount: a, date: store.today() }, L);
    return E.Commands.addDebt(store.state, { date: store.today(), person, direction: dir, amount: a, description: desc, dueDate: due || null, notes });
  };
  return html`<${FormShell} title=${editing ? `Edit debt — ${editing.person}` : 'Add debt'} build=${build} onClose=${onClose}>
    ${!editing ? html`<${Seg} label="Direction" value=${dir} onChange=${setDir} options=${[['owed', 'They owe me'], ['owe', 'I owe them']]} />` : html`<div class="pill">${editing.direction === 'owed' ? 'They owe you' : 'You owe them'}</div>`}
    <div class="grid2">
      <${Field} label="Person"><input id="f-person" type="text" value=${person} onInput=${e => setPerson(e.target.value)} placeholder="e.g. Line" /><//>
      <${Field} label=${editing ? 'Still outstanding' : 'Amount'} help="debt"><${MoneyInput} id="f-amount" value=${amount} onInput=${setAmount} /><//>
    </div>
    <div class="grid2">
      <${Field} label="What for (optional)"><input type="text" value=${desc} onInput=${e => setDesc(e.target.value)} /><//>
      <${Field} label="Due date (optional)"><input type="date" value=${due} onInput=${e => setDue(e.target.value)} /><//>
    </div>
    <${Field} label="Notes (optional)"><textarea value=${notes} onInput=${e => setNotes(e.target.value)}></textarea><//>
    <div class="muted" style="font-size:13px">Debts are tracked separately and never change the central balance until money actually moves.</div>
  <//>`;
}

function SettleForm({ prefill = {}, onClose }) {
  const L = store.L;
  const open = L.debts.filter(d => d.status === 'open' && (!prefill.direction || d.direction === prefill.direction));
  const [id, setId] = useState(prefill.id || (open[0] && open[0].id) || '');
  const d = L.debts.find(x => x.id === id);
  const [amount, setAmount] = useState(d ? M.toInput(d.remaining) : '');
  const [account, setAccount] = useState(d && d.direction === 'owed' ? 'checking' : 'checking');
  const [date, setDate] = useState(store.today());
  if (!open.length && !d) return html`<${Modal} title="Settle debt" onClose=${onClose}><div class="empty">No open debts.</div><//>`;
  const build = () => { const a = need(amount); if (a == null || !d) return null; return E.Commands.settleDebt(store.state, { id, date, account, amount: a }, L); };
  return html`<${FormShell} title=${d && d.direction === 'owe' ? 'Record repayment' : 'Record money received'} build=${build} onClose=${onClose} confirm>
    <${Field} label="Debt"><select id="f-debt" value=${id} onChange=${e => { setId(e.target.value); const n = L.debts.find(x => x.id === e.target.value); if (n) setAmount(M.toInput(n.remaining)); }}>${open.map(x => html`<option value=${x.id}>${x.direction === 'owed' ? `${x.person} owes you` : `You owe ${x.person}`} — ${fmt(x.remaining)}</option>`)}</select><//>
    <div class="grid2">
      <${Field} label="Amount" hint="Partial amounts are fine."><${MoneyInput} id="f-amount" value=${amount} onInput=${setAmount} autofocus /><//>
      <${Field} label=${d && d.direction === 'owed' ? 'Received into' : 'Paid from'}><${AccountSelect} id="f-acc" value=${account} onChange=${setAccount} /><//>
    </div>
    <${Field} label="Date"><input id="f-date" type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
    <div class="muted" style="font-size:13px">${d && d.direction === 'owed' ? 'This is a repayment, not earned income. Your available balance goes up when the money arrives.' : 'This is a repayment, not new spending. It lowers your available balance because debts are kept out of the central calculation.'}</div>
  <//>`;
}

function ReimburseForm({ onClose }) {
  const L = store.L;
  const owedToMe = L.debts.filter(d => d.status === 'open' && d.direction === 'owed');
  const [link, setLink] = useState(owedToMe[0] ? owedToMe[0].id : '');
  const [amount, setAmount] = useState(owedToMe[0] ? M.toInput(owedToMe[0].remaining) : '');
  const [account, setAccount] = useState('checking');
  const [date, setDate] = useState(store.today());
  const [desc, setDesc] = useState('');
  const build = () => {
    const a = need(amount); if (a == null) return null;
    if (link) return E.Commands.settleDebt(store.state, { id: link, date, account, amount: a, description: desc }, L);
    return E.Commands.income(store.state, { date, to: account, amount: a, incomeKind: 'reimbursement', description: desc || 'Reimbursement' });
  };
  return html`<${FormShell} title="Record reimbursement" build=${build} onClose=${onClose} confirm>
    <${Field} label="Who is paying you back?" help="reimbursements"><select id="f-link" value=${link} onChange=${e => { setLink(e.target.value); const n = L.debts.find(x => x.id === e.target.value); if (n) setAmount(M.toInput(n.remaining)); }}>
      ${owedToMe.map(d => html`<option value=${d.id}>${d.person} — owes ${fmt(d.remaining)}${d.description ? ` (${d.description})` : ''}</option>`)}
      <option value="">Not a recorded debt (just a reimbursement deposit)</option>
    </select><//>
    <div class="grid2">
      <${Field} label="Amount received" hint="Partial amounts are fine."><${MoneyInput} id="f-amount" value=${amount} onInput=${setAmount} autofocus /><//>
      <${Field} label="Received into"><${AccountSelect} id="f-acc" value=${account} kinds=${['cash']} onChange=${setAccount} /><//>
    </div>
    <div class="grid2">
      <${Field} label="Date"><input id="f-date" type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
      <${Field} label="Details (optional)"><input type="text" value=${desc} onInput=${e => setDesc(e.target.value)} /><//>
    </div>
  <//>`;
}

function SharedForm({ onClose }) {
  const [name, setName] = useState('');
  const [total, setTotal] = useState('');
  const [mine, setMine] = useState('');
  const [person, setPerson] = useState('');
  const [mode, setMode] = useState('reserve');
  const [account, setAccount] = useState('wealthfront');
  const [due, setDue] = useState('');
  const [notes, setNotes] = useState('');
  const [debt, setDebt] = useState(true);
  const t = amt(total), m = amt(mine);
  const theirs = t != null && m != null ? t - m : null;
  const build = () => {
    const tt = need(total); const mm = need(mine, 'your share'); if (tt == null || mm == null) return null;
    if (mm < 0 || mm > tt) throw new E.FinError('Your share must be between zero and the total');
    return E.Commands.sharedExpense(store.state, { date: store.today(), name, total: tt, myShare: mm, person, theirShare: tt - mm, dueDate: due || null, account, mode, notes, createDebt: debt }, store.L);
  };
  return html`<${FormShell} title="Shared expense" build=${build} onClose=${onClose} confirm>
    <${Field} label="What is it?"><input id="f-name" type="text" value=${name} onInput=${e => setName(e.target.value)} placeholder="e.g. Airbnb for the trip" /><//>
    <div class="grid3">
      <${Field} label="Total expense"><${MoneyInput} id="f-total" value=${total} onInput=${v => { setTotal(v); const tt = M.parse(v); if (tt != null && !mine) setMine(M.toInput(Math.round(tt / 2))); }} /><//>
      <${Field} label="My share"><${MoneyInput} id="f-mine" value=${mine} onInput=${setMine} /><//>
      <${Field} label="Their share"><input type="text" readonly value=${theirs != null ? fmt(theirs) : ''} /><//>
    </div>
    <${Field} label="Other person’s name"><input id="f-person" type="text" value=${person} onInput=${e => setPerson(e.target.value)} placeholder="e.g. Harris" /><//>
    <${Seg} label="When is it paid" value=${mode} onChange=${setMode} options=${[['reserve', 'Reserve as upcoming expense'], ['paid', 'I paid it now']]} />
    <div class="grid2">
      ${mode === 'paid' ? html`<${Field} label="Payment account"><${AccountSelect} id="f-acc" value=${account} onChange=${setAccount} /><//>` : null}
      <${Field} label="Due date (optional)"><input type="date" value=${due} onInput=${e => setDue(e.target.value)} /><//>
    </div>
    <label class="check"><input id="f-debt" type="checkbox" checked=${debt} onChange=${e => setDebt(e.target.checked)} /> Also record that ${person || 'they'} owe${person ? 's' : ''} me ${theirs != null ? fmt(theirs) : 'their share'} (linked debt)</label>
    <${Field} label="Notes (optional)"><textarea value=${notes} onInput=${e => setNotes(e.target.value)}></textarea><//>
    <div class="muted" style="font-size:13px">The full total is reserved or spent, because you are paying all of it. Their share only raises your available balance once they actually pay you.<${Help} topic="shared" /></div>
  <//>`;
}

/* ---------------- Goals ---------------- */
function GoalForm({ prefill = {}, onClose }) {
  const g = prefill.id ? store.state.goals.find(x => x.id === prefill.id) : null;
  const [name, setName] = useState(g ? g.name : '');
  const [target, setTarget] = useState(g ? M.toInput(g.target) : '');
  const [date, setDate] = useState(g ? g.targetDate || '' : `${store.today().slice(0, 4)}-12-31`);
  const [mode, setMode] = useState(g ? g.mode : 'wealthfront');
  const [manual, setManual] = useState(g ? M.toInput(g.manual || 0) : '0');
  const [notes, setNotes] = useState(g ? g.notes || '' : '');
  const build = () => {
    const t = need(target, 'a target'); if (t == null) return null;
    if (t <= 0) throw new E.FinError('Target must be greater than zero');
    if (!name.trim()) throw new E.FinError('Name the goal');
    if (date && !D.valid(date)) throw new E.FinError('Enter a valid target date');
    const m = mode === 'manual' ? M.parse(manual) : 0;
    if (mode === 'manual' && m == null) throw new E.FinError('Enter current progress');
    const goal = { id: g ? g.id : E.uid('goal'), name: name.trim(), target: t, targetDate: date || null, mode, manual: m || 0, notes };
    return { cs: { put: { goals: [goal] }, del: {} }, summary: `${g ? 'Updated' : 'Added'} goal ${goal.name}` };
  };
  return html`<${FormShell} title=${g ? 'Edit savings goal' : 'New savings goal'} build=${build} onClose=${onClose}>
    <${Field} label="Goal name"><input id="f-name" type="text" value=${name} onInput=${e => setName(e.target.value)} placeholder="e.g. End of year savings" /><//>
    <div class="grid2">
      <${Field} label="Target amount"><${MoneyInput} id="f-amount" value=${target} onInput=${setTarget} /><//>
      <${Field} label="Target date"><input type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
    </div>
    <${Field} label="Measure progress with" help="goals"><select value=${mode} onChange=${e => setMode(e.target.value)}>
      <option value="wealthfront">My Wealthfront balance</option><option value="available">My available-after-commitments balance</option><option value="manual">An amount I update myself</option></select><//>
    ${mode === 'manual' ? html`<${Field} label="Current progress"><${MoneyInput} value=${manual} onInput=${setManual} /><//>` : null}
    <${Field} label="Notes (optional)"><textarea value=${notes} onInput=${e => setNotes(e.target.value)}></textarea><//>
    <div class="muted" style="font-size:13px">Goals are targets. They never reduce your available balance.</div>
  <//>`;
}

/* ---------------- Card settings ---------------- */
function CardSettingsForm({ prefill = {}, onClose }) {
  const acc = store.state.accounts.find(a => a.id === prefill.id);
  const [limit, setLimit] = useState(acc.creditLimit != null ? M.toInput(acc.creditLimit) : '');
  const [st, setSt] = useState(acc.statementDay ? String(acc.statementDay) : '');
  const [due, setDue] = useState(acc.dueDay ? String(acc.dueDay) : '');
  const day = (v, what) => { if (!v) return null; const n = Number(v); if (!Number.isInteger(n) || n < 1 || n > 31) throw new E.FinError(`${what} must be a day from 1 to 31`); return n; };
  const build = () => {
    const l = limit === '' ? null : need(limit, 'a credit limit');
    if (l != null && l < 0) throw new E.FinError('Credit limit cannot be negative');
    return { cs: { put: { accounts: [{ ...acc, creditLimit: l, statementDay: day(st, 'Statement day'), dueDay: day(due, 'Payment due day') }] }, del: {} }, summary: `Updated ${accName(acc.id)} settings` };
  };
  return html`<${FormShell} title=${`${accName(acc.id)} settings`} build=${build} onClose=${onClose}>
    <${Field} label="Credit limit" hint="Used only for utilization. Never counted as money you have."><${MoneyInput} id="f-limit" value=${limit} onInput=${setLimit} /><//>
    <div class="grid2">
      <${Field} label="Statement day (1–31)"><input id="f-st" type="number" min="1" max="31" value=${st} onInput=${e => setSt(e.target.value)} /><//>
      <${Field} label="Payment due day (optional)" hint="Reminder 5 days before."><input id="f-dueday" type="number" min="1" max="31" value=${due} onInput=${e => setDue(e.target.value)} /><//>
    </div>
  <//>`;
}

/* ---------------- Delete (close) or bring back a credit card ---------------- */
function CardDeleteForm({ prefill = {}, onClose }) {
  const acc = store.state.accounts.find(a => a.id === prefill.id);
  const restore = !!prefill.restore;
  const owed = store.L.balances[prefill.id] || 0;
  const build = () => {
    if (!acc || !E.isCredit(acc.id)) throw new E.FinError('Only credit cards can be deleted');
    if (!restore && owed !== 0) throw new E.FinError(`${accName(acc.id)} still shows ${fmt(owed)} ${owed > 0 ? 'owed' : 'in credit'}. Pay it off (or correct the balance) until it shows $0.00, then delete it.`);
    const next = { ...acc };
    if (restore) delete next.closed; else next.closed = true;
    return { cs: { put: { accounts: [next] }, del: {} }, summary: restore ? `Brought back ${accName(acc.id)}` : `Deleted ${accName(acc.id)}` };
  };
  return html`<${FormShell} title=${restore ? `Bring back ${accName(prefill.id)}` : `Delete ${accName(prefill.id)}`} build=${build} onClose=${onClose} submitLabel=${restore ? 'Bring back' : 'Delete card'}>
    <p class="muted" style="margin:0">${restore ? 'The card shows up again on your money map, in the pickers and in Settings.' : 'The card disappears from your money map, the pickers, reminders and Settings. Its past purchases and payments stay in your history, so older months and totals don\u2019t change. You can bring it back here any time.'}</p>
  <//>`;
}

/* ---------------- Add a credit card or a bank / savings account ---------------- */
function AccountAddForm({ prefill = {}, onClose }) {
  const [kind, setKind] = useState(prefill.kind || 'credit');
  const [name, setName] = useState('');
  const [bal, setBal] = useState('');
  const [limit, setLimit] = useState('');
  const [st, setSt] = useState('');
  const [due, setDue] = useState('');
  const cashIds = E.ACCOUNT_DEFS.filter(a => a.kind === 'cash' && !isClosed(a.id)).map(a => a.id);
  const [cons, setCons] = useState(['wealthfront']);
  const toggle = id => setCons(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const credit = kind === 'credit';
  const build = () => {
    if (!name.trim()) return null;
    const b = bal === '' ? 0 : need(bal, credit ? 'the amount owed' : 'the balance');
    const l = !credit || limit === '' ? null : need(limit, 'a credit limit');
    const ordered = [...cashIds.filter(id => cons.includes(id)), ...(cons.includes('upcoming') ? ['upcoming'] : [])];
    return E.Commands.addAccount(store.state, { kind, name, date: store.today(), balance: b, creditLimit: l, statementDay: credit ? st : null, dueDay: credit ? due : null, connects: ordered });
  };
  return html`<${FormShell} title="Add card or account" build=${build} onClose=${onClose} submitLabel="Add">
    <div class="seg" role="group" aria-label="What are you adding">${[['credit', 'Credit card'], ['cash', 'Bank or savings account']].map(([k, l]) => html`<button type="button" class=${kind === k ? 'on' : ''} aria-pressed=${kind === k} onClick=${() => setKind(k)}>${l}</button>`)}</div>
    <${Field} label="Name"><input id="f-accname" type="text" maxlength="40" placeholder=${credit ? 'e.g. Amex Gold' : 'e.g. Ally Savings'} value=${name} onInput=${e => setName(e.target.value)} autofocus /><//>
    <${Field} label=${credit ? 'Amount owed right now' : 'Balance right now'} hint="Leave empty for $0."><${MoneyInput} id="f-accbal" value=${bal} onInput=${setBal} /><//>
    ${credit ? html`<${Field} label="Credit limit (optional)" hint="Used only for utilization."><${MoneyInput} id="f-acclimit" value=${limit} onInput=${setLimit} /><//>
    <div class="grid2">
      <${Field} label="Statement day (1–31)"><input type="number" min="1" max="31" value=${st} onInput=${e => setSt(e.target.value)} /><//>
      <${Field} label="Payment due day (1–31)" hint="Reminder 5 days before."><input type="number" min="1" max="31" value=${due} onInput=${e => setDue(e.target.value)} /><//>
    </div>` : null}
    <${Field} label="Connects to" hint=${credit ? 'The first account you tick pays this card: it is filled in when you pay it. Lines on your money map follow these.' : 'Lines on your money map follow these.'}>
      <div style="display:grid;gap:6px">${[...cashIds, 'upcoming'].map(id => html`<label class="check"><input type="checkbox" checked=${cons.includes(id)} onChange=${() => toggle(id)} /> ${id === 'upcoming' ? 'Upcoming expenses (commitments)' : accName(id)}${credit && id === [...cashIds].find(x => cons.includes(x)) ? html` <span class="pill">pays this card</span>` : null}</label>`)}</div>
    <//>
  <//>`;
}

/* ---------------- Manual setup ---------------- */
function SetupForm({ onClose }) {
  const [date, setDate] = useState(store.today());
  const [v, setV] = useState({ wealthfront: '', checking: '', chase: '', apple: '', discover: '', united: '' });
  const [lim, setLim] = useState({ chase: '9800', apple: '6500', discover: '', united: '' });
  const [stmt, setStmt] = useState({ chase: '13', apple: '30', discover: '30', united: '' });
  const L = store.L;
  const has = store.state.transactions.length > 0;
  const build = () => {
    const balances = {};
    for (const [k, x] of Object.entries(v)) { if (x === '') continue; const c = M.parse(x); if (c == null) throw new E.FinError(`Check the amount for ${accName(k)}`); balances[k] = c; }
    if (!Object.keys(balances).length) return null;
    const limits = {}, statementDays = {};
    for (const [k, x] of Object.entries(lim)) if (x !== '') { const c = M.parse(x); if (c == null) throw new E.FinError(`Check the credit limit for ${accName(k)}`); limits[k] = c; }
    for (const [k, x] of Object.entries(stmt)) if (x !== '') statementDays[k] = Number(x);
    if (has) return compose(Object.entries(balances).filter(([k, c]) => c !== L.balances[k]).map(([k, c]) => (st, Lx) => E.Commands.setBalance(st, { date, account: k, newBalance: c, note: 'Re-entered starting balance' }, Lx)).concat([st => ({ ...E.Commands.initialize(st, { date, balances: {}, limits, statementDays }), summary: 'Balances updated' })]));
    return E.Commands.initialize(store.state, { date, balances, limits, statementDays });
  };
  const set = (k, x) => setV(p => ({ ...p, [k]: x }));
  return html`<${FormShell} title="Enter your balances" build=${build} onClose=${onClose} confirm>
    <p class="muted" style="margin:0">Type what your accounts show today. Credit cards: enter the amount you currently owe. Leave a field empty to skip it.${has ? ' You already have records, so changed balances are saved as corrections.' : ''}</p>
    <${Field} label="As of"><input id="s-date" type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
    <div class="grid2">
      <${Field} label="Wealthfront Savings"><${MoneyInput} id="s-wealthfront" value=${v.wealthfront} onInput=${x => set('wealthfront', x)} autofocus /><//>
      <${Field} label="Checking / Debit"><${MoneyInput} id="s-checking" value=${v.checking} onInput=${x => set('checking', x)} /><//>
    </div>
    ${openCards().map(k => html`<div class="grid3">
      <${Field} label=${`${accName(k)} owed`}><${MoneyInput} id=${`s-${k}`} value=${v[k]} onInput=${x => set(k, x)} /><//>
      <${Field} label="Credit limit"><${MoneyInput} value=${lim[k]} onInput=${x => setLim(p => ({ ...p, [k]: x }))} /><//>
      <${Field} label="Statement day"><input type="number" min="1" max="31" value=${stmt[k]} onInput=${e => { const val = e.target.value; setStmt(p => ({ ...p, [k]: val })); }} /><//>
    </div>`)}
  <//>`;
}

/* ---------------- Edit any transaction ---------------- */
function TxEditForm({ prefill = {}, onClose }) {
  const t0 = store.state.transactions.find(t => t.id === prefill.id);
  const [t, setT] = useState(t0 ? { ...t0, amountText: M.toInput(t0.amount) } : null);
  const [items, setItems] = useState(() => (t0 && Array.isArray(t0.items) ? t0.items.map(it => ({ ...blankItem(), description: it.description || '', amount: M.toInput(it.amount), categoryId: it.categoryId || '' })) : []));
  if (!t) return null;
  const itemized = t.type === 'expense' && items.length > 0;
  const upd = p => setT(prev => ({ ...prev, ...p }));
  const signed = ['opening', 'adjustment', 'commit_change', 'debt_change'].includes(t.type);
  const build = () => {
    const { amountText, ...rest } = t;
    let a, next;
    if (itemized) { const r = needItems(items); a = r.total; next = { ...rest, amount: a, items: r.list }; }
    else { a = need(t.amountText); if (a == null) return null; next = { ...rest, amount: a }; if (t.type === 'expense') delete next.items; }
    if (next.type === 'adjustment') next.newBalance = (next.prevBalance || 0) + a;
    return E.Commands.editTx(store.state, next);
  };
  const cms = store.state.commitments;
  return html`<${FormShell} title=${`Edit ${E.TX_TYPES[t.type].toLowerCase()}`} build=${build} onClose=${onClose} confirm>
    <div class="infobox">Editing recalculates every later balance, month summary and chart.${t.groupId ? ' This entry is linked to others; only this one changes.' : ''}</div>
    <div class="grid2">
      ${itemized ? html`<${Field} label="Total (from items)"><div class="money-total num">${fmt(parseItems(items).total)}</div><//>`
        : html`<${Field} label=${signed ? 'Amount (use − for decreases)' : 'Amount'}><${MoneyInput} id="e-amount" value=${t.amountText} onInput=${v => upd({ amountText: v })} noPlus=${signed} /><//>`}
      <${Field} label="Date"><input id="e-date" type="date" value=${t.date} onInput=${e => upd({ date: e.target.value })} /><//>
    </div>
    ${t.from !== undefined && t.type !== 'debt_settle' ? html`<${Field} label="From account"><${AccountSelect} value=${t.from} kinds=${t.type === 'expense' ? ['cash', 'credit'] : ['cash']} onChange=${v => upd({ from: v })} /><//>` : null}
    ${t.to !== undefined ? html`<${Field} label=${t.type === 'cc_payment' ? 'Card' : 'To account'}><${AccountSelect} value=${t.to} kinds=${t.type === 'cc_payment' ? ['credit'] : ['cash']} onChange=${v => upd({ to: v })} /><//>` : null}
    ${t.account !== undefined && t.type !== 'commit_release' ? html`<${Field} label="Account"><${AccountSelect} value=${t.account} onChange=${v => upd({ account: v })} /><//>` : null}
    ${t.type === 'expense' ? html`<div class="grid2"><${Field} label="Category"><${CategorySelect} value=${t.categoryId} onChange=${v => upd({ categoryId: v })} /><//>
      <${Field} label="Paid with bucket / upcoming expense"><select value=${t.commitmentId || ''} onChange=${e => upd({ commitmentId: e.target.value || null })}><option value="">None</option>${cms.filter(c => !c.removed || c.id === t.commitmentId).map(c => html`<option value=${c.id}>${c.name}${c.bucket ? ' (bucket)' : ''}</option>`)}</select><//></div>
      ${itemized ? html`<${ItemsEditor} items=${items} setItems=${setItems} mainCat=${t.categoryId} />
        <div><button type="button" class="btn sm ghost" onClick=${() => { const r = parseItems(items); upd({ amountText: r.total ? M.toInput(r.total) : t.amountText }); setItems([]); }}>Remove items (keep one amount)</button></div>`
        : html`<div><button type="button" class="btn sm ghost" onClick=${() => setItems([{ ...blankItem(), description: t.description || '', amount: t.amountText }, blankItem()])}>Split into items</button></div>`}` : null}
    ${t.type === 'income' ? html`<${Field} label="Kind"><select value=${t.incomeKind} onChange=${e => upd({ incomeKind: e.target.value })}>${Object.entries(E.INCOME_KINDS).map(([k, l]) => html`<option value=${k}>${l}</option>`)}</select><//>` : null}
    <${Field} label="Description"><input id="e-desc" type="text" value=${t.description || ''} onInput=${e => upd({ description: e.target.value })} /><//>
  <//>`;
}


/* ---------------- Count a card's starting balance as past spending ---------------- */
function PastSpendingForm({ prefill = {}, onClose }) {
  const st = store.state;
  // Remember what the form first showed: after saving, the starting balance can be $0.
  const seen = useRef({});
  const openingFor = id => { const o = E.sortTx(st.transactions).find(t => t.type === 'opening' && t.account === id && t.amount > 0); if (o) seen.current[id] = o; return o || null; };
  const [cards] = useState(() => openCards().filter(id => openingFor(id)));
  const [card, setCard] = useState(prefill.account && cards.includes(prefill.account) ? prefill.account : cards[0] || 'chase');
  const op = openingFor(card) || seen.current[card] || null;
  const [amount, setAmount] = useState(op ? M.toInput(op.amount) : '');
  const defMonth = op ? D.addMonths(D.month(op.date), -1) : D.addMonths(D.month(store.today()), -1);
  const [month, setMonth] = useState(defMonth);
  const [cat, setCat] = useState(null);
  const [desc, setDesc] = useState('');
  if (!cards.length) return html`<${Modal} title="Count starting balance as spending" onClose=${onClose}><div class="empty">None of your cards has a starting balance left to count. Add past purchases with Add expense instead.</div><//>`;
  const months = op ? Array.from({ length: 12 }, (_, i) => D.addMonths(D.month(op.date), -i)) : [];
  const date = op ? (D.monthEnd(month) < op.date ? D.monthEnd(month) : op.date) : null;
  const payments = st.transactions.filter(t => t.type === 'cc_payment' && t.to === card).sort((a, b) => (a.date < b.date ? 1 : -1));
  const build = () => { const a = need(amount); if (a == null) return null; return E.Commands.startingBalanceAsSpending(st, { account: card, amount: a, date, categoryId: cat, description: desc }); };
  return html`<${FormShell} title="Count starting balance as spending" build=${build} onClose=${onClose} confirm>
    <p class="muted" style="margin:0">Use this when a card’s starting balance was really purchases from an earlier month. They show up in that month’s spending charts. Today’s card balance and your available balance stay the same.</p>
    <div class="grid2">
      <${Field} label="Card"><select id="p-card" value=${card} onChange=${e => { const v = e.target.value; setCard(v); const o = openingFor(v); setAmount(o ? M.toInput(o.amount) : ''); if (o) setMonth(D.addMonths(D.month(o.date), -1)); }}>${cards.map(id => { const o = openingFor(id) || seen.current[id]; return html`<option value=${id}>${accName(id)} — starting balance ${fmt(o ? o.amount : 0)}</option>`; })}</select><//>
      <${Field} label="Spent in"><select id="p-month" value=${month} onChange=${e => setMonth(e.target.value)}>${months.map(m => html`<option value=${m}>${D.monthLabel(m)}</option>`)}</select><//>
    </div>
    <${Field} label="Amount" hint=${!op ? '' : `Starting balance entered ${D.pretty(op.date)}: ${fmt(op.amount)}.${payments.length ? ` Latest payment: ${fmt(payments[0].amount)} on ${D.pretty(payments[0].date)}.` : ''}`}><${MoneyInput} id="p-amount" value=${amount} onInput=${setAmount} autofocus /><//>
    ${op && payments.length && M.parse(amount) !== payments[0].amount ? html`<div class="actions"><button type="button" class="btn sm" onClick=${() => setAmount(M.toInput(Math.min(payments[0].amount, op ? op.amount : 0)))}>Use the payment amount (${fmt(Math.min(payments[0].amount, op ? op.amount : 0))})</button></div>` : null}
    <div class="grid2">
      <${Field} label="Category (optional)"><${CategorySelect} id="p-cat" value=${cat} onChange=${setCat} /><//>
      <${Field} label="Details (optional)"><input id="p-desc" type="text" value=${desc} onInput=${e => setDesc(e.target.value)} placeholder=${`${D.monthLabel(month)} purchases`} /><//>
    </div>
    <div class="muted" style="font-size:12.5px">Recorded on ${date ? D.pretty(date) : '—'}.</div>
  <//>`;
}

/* ---------------- Savings buckets ---------------- */
function BucketForm({ prefill = {}, onClose }) {
  const L = store.L;
  const editing = prefill.id ? L.commitments.find(c => c.id === prefill.id) : null;
  const [name, setName] = useState(editing ? editing.name : '');
  const [budget, setBudget] = useState(editing ? M.toInput(editing.total) : '');
  const [trip, setTrip] = useState(editing ? editing.tripDate || '' : '');
  const [notes, setNotes] = useState(editing ? editing.notes || '' : '');
  const b0 = amt(budget);
  const delta = editing && b0 != null ? b0 - editing.total : 0;
  const build = () => {
    const b = budget === '' || budget == null ? 0 : need(budget, 'a budget');
    if (editing) return E.Commands.editBucket(store.state, { id: editing.id, name, budget: b, tripDate: trip || null, notes, date: store.today() }, L);
    return E.Commands.addBucket(store.state, { date: store.today(), name, budget: b, tripDate: trip || null, notes }, L);
  };
  return html`<${FormShell} title=${editing ? `Edit ${editing.name} bucket` : 'New savings bucket'} build=${build} onClose=${onClose}>
    <${Field} label="Name"><input id="b-name" type="text" value=${name} onInput=${e => setName(e.target.value)} placeholder="e.g. Japan" autofocus /><//>
    <${Field} label=${editing ? 'Budget' : 'Starting amount (optional)'} hint=${editing
      ? (delta > 0 ? `${fmt(delta)} more moves from Primary (${fmt(L.primary)}) into this bucket.` : delta < 0 ? `${fmt(-delta)} goes back to Primary.` : `Already spent from it: ${fmt(editing.paid)}.`)
      : (b0 ? `${fmt(b0)} moves from your Wealthfront Primary (${fmt(L.primary)} now) into the bucket.` : `Leave empty to start at $0. Use "Add money" on the bucket to move money in from Primary (${fmt(L.primary)} now) whenever you want.`)}><${MoneyInput} id="b-budget" value=${budget} onInput=${setBudget} /><//>
    <${Field} label="Trip date (optional)"><input id="b-trip" type="date" value=${trip} onInput=${e => setTrip(e.target.value)} /><//>
    <${Field} label="Notes (optional)"><textarea value=${notes} onInput=${e => setNotes(e.target.value)}></textarea><//>
  <//>`;
}
function BucketMoveForm({ prefill = {}, onClose }) {
  const L = store.L;
  const c = L.commitments.find(x => x.id === prefill.id);
  const [dir, setDir] = useState(prefill.dir || 'in');
  const gap = 0;
  const [amount, setAmount] = useState(dir === 'in' && gap ? M.toInput(gap) : '');
  const [date, setDate] = useState(store.today());
  if (!c) return null;
  const build = () => { const a = need(amount); if (a == null) return null; return E.Commands.moveBucket(store.state, { id: c.id, date, amount: dir === 'in' ? a : -a }, L); };
  return html`<${FormShell} title=${`${c.name} bucket`} build=${build} onClose=${onClose} submitLabel=${dir === 'in' ? 'Add to bucket' : 'Take out'}>
    <${Seg} label="Direction" value=${dir} onChange=${v => { setDir(v); setAmount(v === 'in' && gap ? M.toInput(gap) : ''); }} options=${[['in', 'Primary → bucket'], ['out', 'Bucket → Primary']]} />
    <${Field} label="Amount" hint=${dir === 'in' ? `Moves from Wealthfront Primary (${fmt(L.primary)}) into ${c.name}.${gap ? ` ${fmt(gap)} more reaches the budget.` : ''}` : `Up to ${fmt(c.remaining)}. It goes back to Wealthfront Primary.`}><${MoneyInput} id="b-amt" value=${amount} onInput=${setAmount} autofocus /><//>
    <${Field} label="Date"><input type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
  <//>`;
}

/** Move money between Primary and buckets, or from one bucket straight to another. */
function BucketTransferForm({ prefill = {}, onClose }) {
  const L = store.L;
  const act = L.commitments.filter(c => c.bucket && c.status === 'active' && !c.removed);
  const [from, setFrom] = useState(prefill.from || (act[0] ? act[0].id : 'primary'));
  const [to, setTo] = useState(prefill.to || (act.find(c => c.id !== (prefill.from || (act[0] && act[0].id))) || {}).id || 'primary');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(store.today());
  const name = id => id === 'primary' ? 'Primary' : ((act.find(c => c.id === id) || {}).name || '');
  const has = id => id === 'primary' ? L.primary : ((act.find(c => c.id === id) || {}).remaining || 0);
  const opts = html`<option value="primary">Primary — ${fmt(L.primary)}</option>${act.map(c => html`<option value=${c.id}>${c.name} bucket — ${fmt(c.remaining)}</option>`)}`;
  const build = () => {
    const a = need(amount); if (a == null) return null;
    if (from === to) throw new E.FinError('Pick two different places');
    if (from === 'primary') return E.Commands.moveBucket(store.state, { id: to, date, amount: a }, L);
    if (to === 'primary') return E.Commands.moveBucket(store.state, { id: from, date, amount: -a }, L);
    return E.Commands.transferBucket(store.state, { fromId: from, toId: to, date, amount: a }, L);
  };
  return html`<${FormShell} title="Move money in Wealthfront" build=${build} onClose=${onClose} submitLabel="Move">
    <${Field} label="From"><select value=${from} onChange=${e => setFrom(e.target.value)}>${opts}</select><//>
    <${Field} label="To"><select value=${to} onChange=${e => setTo(e.target.value)}>${opts}</select><//>
    <${Field} label="Amount" hint=${from === to ? 'Pick two different places.' : `Up to ${fmt(Math.max(has(from), 0))} from ${name(from)}. ${from !== 'primary' && to !== 'primary' ? 'Your available balance does not change.' : to === 'primary' ? 'Your available balance goes up by this much.' : 'Your available balance goes down by this much.'}`}><${MoneyInput} id="bt-amt" value=${amount} onInput=${setAmount} autofocus /><//>
    <${Field} label="Date"><input type="date" value=${date} onInput=${e => setDate(e.target.value)} /><//>
  <//>`;
}

const FORMS = {
  income: IncomeForm, expense: ExpenseForm, transfer: TransferForm, payCard: PayCardForm, balance: BalanceForm,
  commitAdd: CommitmentForm, commitEdit: CommitmentForm, commitPay: CommitPayForm, commitRelease: ReleaseForm,
  bucketAdd: BucketForm, bucketEdit: BucketForm, bucketMove: BucketMoveForm, bucketTransfer: BucketTransferForm,
  debtAdd: DebtForm, debtEdit: DebtForm, debtSettle: SettleForm, reimburse: ReimburseForm, shared: SharedForm,
  goal: GoalForm, cardSettings: CardSettingsForm, cardDelete: CardDeleteForm, accountAdd: AccountAddForm, pastSpending: PastSpendingForm, setup: SetupForm, txEdit: TxEditForm,
};

/* ==========================================================================
   INTERACTIVE FINANCIAL NETWORK + node panels + center breakdown
   Animations are visual only; they never gate or alter financial operations.
   ========================================================================== */
const NODE_IDS = ['wealthfront', 'checking', 'chase', 'apple', 'discover', 'united', 'upcoming', 'debt', 'income'];
const BASE_NODES = NODE_IDS.slice();
const LAYOUTS = {
  desktop: { center: [0.5, 0.5], wealthfront: [0.21, 0.32], checking: [0.19, 0.73], chase: [0.5, 0.12], apple: [0.79, 0.27], discover: [0.83, 0.66], united: [0.91, 0.46], upcoming: [0.62, 0.88], debt: [0.37, 0.89], income: [0.07, 0.13] },
  mobile: { center: [0.5, 0.48], wealthfront: [0.2, 0.2], checking: [0.17, 0.72], chase: [0.5, 0.09], apple: [0.81, 0.24], discover: [0.84, 0.7], united: [0.86, 0.47], upcoming: [0.66, 0.9], debt: [0.33, 0.9], income: [0.12, 0.05] },
};
const LINKS = [['income', 'wealthfront'], ['wealthfront', 'checking'], ['wealthfront', 'chase'], ['wealthfront', 'apple'], ['wealthfront', 'discover'], ['wealthfront', 'united'], ['wealthfront', 'upcoming'], ['checking', 'upcoming'], ['checking', 'debt'], ['checking', 'chase']];
const SPOKES = ['wealthfront', 'checking', 'chase', 'apple', 'discover', 'united', 'upcoming', 'debt'];
const BASE_LINKS = LINKS.slice();
/* Spots for cards and accounts Mike adds, in order, until he drags them somewhere else. */
const EXTRA_SPOTS = {
  desktop: [[0.07, 0.52], [0.33, 0.13], [0.68, 0.11], [0.93, 0.86], [0.08, 0.88], [0.66, 0.66], [0.34, 0.66], [0.93, 0.08]],
  mobile: [[0.12, 0.47], [0.33, 0.06], [0.69, 0.07], [0.88, 0.9], [0.1, 0.9], [0.62, 0.68], [0.36, 0.68], [0.9, 0.06]],
};
/** Rebuild the map's bubbles and lines from the accounts (added ones in, deleted ones out). Arrays change in place. */
function syncMap(state) {
  const accs = (state && state.accounts) || [];
  const closed = id => !!(accs.find(a => a.id === id) || {}).closed;
  const extra = accs.filter(a => a.custom && !a.closed && E.ACCOUNT_IDS.includes(a.id));
  const ids = BASE_NODES.filter(id => !closed(id));
  ids.splice(ids.indexOf('upcoming'), 0, ...extra.map(a => a.id));
  NODE_IDS.splice(0, NODE_IDS.length, ...ids);
  SPOKES.splice(0, SPOKES.length, ...ids.filter(id => id !== 'income'));
  const links = BASE_LINKS.filter(([a, b]) => !closed(a) && !closed(b));
  for (const a of extra) for (const c of (a.connects || [])) if (ids.includes(c)) links.push([c, a.id]);
  LINKS.splice(0, LINKS.length, ...links);
  return extra.map(a => a.id);
}
const MENU_ITEMS = [
  ['income', 'Add income'], ['expense', 'Add expense'], ['transfer', 'Transfer money'], ['payCard', 'Pay credit card'],
  ['commitAdd', 'Add upcoming expense'], ['debtAdd', 'Add debt'], ['reimburse', 'Record reimbursement'], ['shared', 'Split a shared expense'],
  ['accountAdd', 'Add card or account'],
];

function curve(a, b) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  return [mx - dy * 0.12, my + dx * 0.12];
}
function qpt(a, c, b, t) {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
}

function nodeInfo(id, L, state) {
  const b = L.balances;
  if (id === 'wealthfront') { const nb = L.commitments.filter(c => c.bucket && c.status === 'active').length; return { nm: 'Wealthfront', val: fmt(b.wealthfront), st: nb ? html`Primary <b>${fmt(L.primary, { noCents: true })}</b> · ${nb} bucket${nb > 1 ? 's' : ''}` : html`Savings · <b>cash</b>`, neg: b.wealthfront < 0 }; }
  if (id === 'checking') return { nm: 'Chase Debit', val: fmt(b.checking), st: b.checking < 2000 ? html`<b>Low</b> · debit` : html`Debit · <b>cash</b>`, neg: b.checking < 0, alert: b.checking < 0 };
  if (E.isCash(id)) return { nm: shortName(id), val: fmt(b[id] || 0), st: html`Account · <b>cash</b>`, neg: (b[id] || 0) < 0 };
  if (E.isCredit(id)) {
    const acc = state.accounts.find(a => a.id === id) || {};
    const util = acc.creditLimit ? Math.round((b[id] / acc.creditLimit) * 1000) / 10 : null;
    return { nm: shortName(id), val: fmt(b[id]), st: util == null ? 'owed · no limit set' : html`owed · <b>${util}%</b> used`, credit: true, alert: util != null && util >= 30 };
  }
  if (id === 'upcoming') {
    const act = L.commitments.filter(c => c.status === 'active' && !c.bucket);
    const soon = act.filter(c => c.urgency).length;
    const od = act.filter(c => c.urgency === 'overdue').length;
    return { nm: 'Upcoming', val: fmt(L.upcomingReserved), st: od ? html`<b style="color:var(--neg)">${od} overdue</b>` : soon ? html`<b>${soon} due soon</b>` : `${act.length} reserved`, alert: soon > 0 };
  }
  if (id === 'debt') {
    const owe = L.debts.filter(d => d.status === 'open' && d.direction === 'owe').reduce((s, d) => s + d.remaining, 0);
    const owed = L.debts.filter(d => d.status === 'open' && d.direction === 'owed').reduce((s, d) => s + d.remaining, 0);
    return { nm: 'Debt', val: fmt(owe - owed).replace('−', '−'), st: html`owe ${fmt(owe, { noCents: true })} · owed ${fmt(owed, { noCents: true })}` };
  }
  return { nm: 'Income', val: '+', st: '' };
}

function Network() {
  const s = useStore();
  const L = s.L;
  const box = useRef();
  const svgRef = useRef();
  const els = useRef({});
  const paths = useRef({});
  const pos = useRef(null);
  const sizeRef = useRef({ w: 1000, h: 640 });
  const [size, setSize] = useState({ w: 1000, h: 640 });
  const [menu, setMenu] = useState(null);
  const drag = useRef(null);
  const suppress = useRef(false);
  const down = useRef(null);
  const particles = useRef([]);
  const mobile = size.w < 640;
  const layoutKey = mobile ? 'layoutMobile' : 'layout';
  const ui = s.uiMeta();
  const saved = ui[layoutKey];
  const extraIds = syncMap(s.state);
  const posKey = layoutKey + JSON.stringify(saved || null) + extraIds.join(',');
  if (!pos.current || pos.current.__key !== posKey) {
    const spots = {}; extraIds.forEach((id, i) => { spots[id] = EXTRA_SPOTS[mobile ? 'mobile' : 'desktop'][i % 8]; });
    pos.current = { ...LAYOUTS[mobile ? 'mobile' : 'desktop'], ...spots, ...(saved || {}), __key: posKey };
  }
  const dims = useMemo(() => {
    const w = size.w;
    if (mobile) return { center: 172, node: 90, mini: 52 };
    return { center: Math.round(Math.max(220, Math.min(290, w * 0.22))), node: Math.round(Math.max(116, Math.min(142, w * 0.105))), mini: 62 };
  }, [size.w, mobile]);
  const diam = id => (id === 'center' ? dims.center : id === 'income' ? dims.mini : dims.node);

  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => { const r = box.current.getBoundingClientRect(); sizeRef.current = { w: r.width, h: r.height }; setSize({ w: Math.round(r.width), h: Math.round(r.height) }); });
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  // Animation loop: floating offsets, link geometry, particles, center ring spin.
  useEffect(() => {
    let raf = 0, visible = true, last = 0;
    const seeds = Object.fromEntries(['center', ...NODE_IDS].map((id, i) => [id, { p: i * 1.7, s: 0.8 + (i % 3) * 0.17 }]));
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    io.observe(box.current);
    const centerOf = (id, t, still) => {
      const { w, h } = sizeRef.current;
      const p = pos.current[id] || [0.5, 0.5];
      const sd = seeds[id] || { p: 0, s: 1 };
      const amp = still || (drag.current && drag.current.id === id) ? 0 : id === 'center' ? 3 : 7;
      return [p[0] * w + Math.sin(t * 0.0006 * sd.s + sd.p) * amp, p[1] * h + Math.cos(t * 0.0005 * sd.s + sd.p * 1.3) * amp];
    };
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      if (t - last < 15) return; last = t;
      const still = reducedMotion();
      const c = {};
      for (const id of ['center', ...NODE_IDS]) {
        c[id] = centerOf(id, t, still);
        const el = els.current[id];
        if (el) { const r = diam(id) / 2; el.style.transform = `translate(${c[id][0] - r}px, ${c[id][1] - r}px)`; }
      }
      if (!still && els.current.center) els.current.center.style.setProperty('--spin', `${(t * 0.012) % 360}deg`);
      for (const [a, b] of LINKS) {
        const k = `${a}-${b}`, ctl = curve(c[a], c[b]);
        const d = `M${c[a][0].toFixed(1)},${c[a][1].toFixed(1)} Q${ctl[0].toFixed(1)},${ctl[1].toFixed(1)} ${c[b][0].toFixed(1)},${c[b][1].toFixed(1)}`;
        if (paths.current[k]) for (const p of paths.current[k]) p.setAttribute('d', d);
      }
      for (const id of SPOKES) { const p = paths.current[`spoke-${id}`]; if (p) p.setAttribute('d', `M${c[id][0].toFixed(1)},${c[id][1].toFixed(1)} L${c.center[0].toFixed(1)},${c.center[1].toFixed(1)}`); }
      const now = performance.now();
      particles.current = particles.current.filter(pt => {
        const k = (now - pt.start) / 950;
        if (k >= 1) { pt.el.remove(); ripple(pt.to); return false; }
        if (k < 0) return true;
        const a = c[pt.from], b = c[pt.to];
        if (!a || !b) { pt.el.remove(); return false; }
        const q = qpt(a, curve(a, b), b, k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
        pt.el.setAttribute('cx', q[0]); pt.el.setAttribute('cy', q[1]);
        pt.el.setAttribute('opacity', String(Math.min(1, (1 - k) * 3)));
        return true;
      });
    };
    raf = requestAnimationFrame(frame);
    const ripple = (id) => { const el = els.current[id]; if (!el) return; el.classList.remove('ripple'); void el.offsetWidth; el.classList.add('ripple'); setTimeout(() => el.classList.remove('ripple'), 950); };
    const onFlow = (events) => {
      let delay = 0;
      for (const ev of events) {
        if (ev.ripple) { setTimeout(() => ripple(ev.ripple), delay + 200); continue; }
        if (reducedMotion() || !svgRef.current) { ripple(ev.to); continue; }
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        el.setAttribute('r', '5'); el.setAttribute('class', 'particle'); el.setAttribute('cx', '-20'); el.setAttribute('cy', '-20');
        svgRef.current.appendChild(el);
        particles.current.push({ el, from: ev.from, to: ev.to, start: performance.now() + delay });
        delay += 260;
      }
    };
    store.flowListeners.add(onFlow);
    return () => { cancelAnimationFrame(raf); io.disconnect(); store.flowListeners.delete(onFlow); };
  }, [dims]);

  // Close the menu on Escape, outside click, or scroll.
  useEffect(() => {
    if (!menu) return;
    const key = e => { if (e.key === 'Escape') setMenu(null); };
    const out = e => { const t = evTarget(e); if (!(isEl(t) && t.closest('.action-menu'))) setMenu(null); };
    const sc = () => setMenu(null);
    document.addEventListener('keydown', key);
    setTimeout(() => document.addEventListener('pointerdown', out), 0);
    window.addEventListener('scroll', sc, { passive: true });
    setTimeout(() => { const b = $q('.action-menu button'); if (b) b.focus(); }, 30);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', out); window.removeEventListener('scroll', sc); };
  }, [menu]);

  const press = useRef(null);
  const cardMenu = (id, cx, cy) => {
    if (!E.isCredit(id)) return false;
    const r = box.current.getBoundingClientRect();
    const mw = 230, mh = 3 * 40 + 14;
    setMenu({ x: Math.min(Math.max(8, cx - r.left), r.width - mw - 8), y: Math.min(Math.max(8, cy - r.top), r.height - mh - 8),
      title: accName(id), items: [['Pay this card', () => bus.openForm('payCard', { to: id })], ['Edit limit & dates', () => bus.openForm('cardSettings', { id })], ['Delete card', () => bus.openForm('cardDelete', { id })]] });
    return true;
  };
  const onNodeContext = (id, e) => { if (cardMenu(id, e.clientX, e.clientY)) { e.preventDefault(); clearTimeout(press.current); } };
  const onNodeDown = (id, e) => {
    if (e.button !== undefined && e.button !== 0) return;
    clearTimeout(press.current);
    if (E.isCredit(id) && e.pointerType !== 'mouse') {
      const cx = e.clientX, cy = e.clientY;
      press.current = setTimeout(() => { const d = drag.current; if (d && d.id === id && !d.moved) { drag.current = null; suppress.current = true; setTimeout(() => { suppress.current = false; }, 400); cardMenu(id, cx, cy); } }, 550);
    }
    const r = box.current.getBoundingClientRect();
    drag.current = { id, sx: e.clientX, sy: e.clientY, ox: pos.current[id][0], oy: pos.current[id][1], moved: false, w: r.width, h: r.height, pid: e.pointerId };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
  };
  const onNodeMove = (id, e) => {
    const d = drag.current; if (!d || d.id !== id) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true; clearTimeout(press.current);
    els.current[id] && els.current[id].classList.add('dragging');
    const rad = diam(id) / 2;
    const nx = Math.min(Math.max(d.ox + dx / d.w, rad / d.w), 1 - rad / d.w);
    const ny = Math.min(Math.max(d.oy + dy / d.h, rad / d.h), 1 - rad / d.h);
    pos.current[id] = [nx, ny];
  };
  const onNodeUp = (id, e) => {
    clearTimeout(press.current);
    const d = drag.current; drag.current = null;
    els.current[id] && els.current[id].classList.remove('dragging');
    if (d && d.moved) {
      suppress.current = true; setTimeout(() => { suppress.current = false; }, 50);
      const { __key, ...layout } = pos.current;
      const out = {}; for (const k of new Set([...Object.keys(LAYOUTS.desktop), ...NODE_IDS, ...Object.keys((ui[layoutKey]) || {})])) if (layout[k]) out[k] = [Math.round(layout[k][0] * 1000) / 1000, Math.round(layout[k][1] * 1000) / 1000];
      store.saveUi({ [layoutKey]: out });
    }
  };
  const openNode = (id) => {
    if (suppress.current) return;
    setMenu(null);
    if (id === 'center') bus.openBreakdown();
    else if (id === 'income') bus.openForm('income', {});
    else bus.openPanel(id);
  };

  const onBgDown = e => {
    if (e.target.closest('.node, .action-menu, .network-tools, button, a, input')) { down.current = null; return; }
    down.current = { x: e.clientX, y: e.clientY, t: Date.now() };
  };
  const onBgUp = e => {
    const d = down.current; down.current = null;
    if (!d || drag.current) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || Date.now() - d.t > 700) return;
    const sel = (ROOT.getSelection && ROOT.getSelection()) || (window.getSelection && window.getSelection());
    if (sel && String(sel).length) return;
    if (e.target.closest('.node, .action-menu, .network-tools, button')) return;
    const r = box.current.getBoundingClientRect();
    const mw = 230, mh = MENU_ITEMS.length * 40 + 14;
    setMenu({ x: Math.min(Math.max(8, e.clientX - r.left), r.width - mw - 8), y: Math.min(Math.max(8, e.clientY - r.top), r.height - mh - 8) });
  };

  const avail = L.available;
  const nodes = NODE_IDS.map(id => {
    const info = nodeInfo(id, L, s.state);
    const d = diam(id);
    return html`<button type="button" key=${id} class=${`node ${info.credit ? 'credit' : ''} ${info.alert ? 'alert' : ''} ${id === 'income' ? 'mini' : ''}`}
      style=${`--d:${d}px`} ref=${el => { if (el) els.current[id] = el; }}
      aria-label=${id === 'income' ? 'Add income' : `${info.nm}: ${info.val}. Open panel`}
      onContextMenu=${e => onNodeContext(id, e)} onPointerDown=${e => onNodeDown(id, e)} onPointerMove=${e => onNodeMove(id, e)} onPointerUp=${e => onNodeUp(id, e)} onPointerCancel=${e => onNodeUp(id, e)}
      onClick=${() => openNode(id)}>
      <div class="node-body"><div>
        <div class="nm">${info.nm}</div>
        ${id === 'income' ? html`<div class="val" style="font-size:16px;margin-top:0">+</div>` : html`<div class=${`val num ${info.neg ? 'neg' : ''}`}>${info.val}</div><div class="st">${info.st}</div>`}
      </div></div>
    </button>`;
  });

  return html`<div class="network" ref=${box} onPointerDown=${onBgDown} onPointerUp=${onBgUp} aria-label="Financial network. Click empty space for quick actions.">
    <svg class="links" ref=${svgRef} aria-hidden="true">
      <defs><linearGradient id="lg-link" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E8458F" /><stop offset="1" stop-color="#7C5CF0" /></linearGradient></defs>
      ${SPOKES.map(id => html`<path class="link-spoke" ref=${el => { if (el) paths.current[`spoke-${id}`] = el; }} />`)}
      ${LINKS.map(([a, b]) => { const k = `${a}-${b}`; paths.current[k] = []; return html`<g><path class="link-base" ref=${el => { if (el && !paths.current[k].includes(el)) paths.current[k].push(el); }} /><path class="link-flow" style=${`animation-delay:${-(a.length + b.length) * 0.23}s`} ref=${el => { if (el && !paths.current[k].includes(el)) paths.current[k].push(el); }} /></g>`; })}
    </svg>
    <button type="button" class=${`node center ${avail < 0 ? 'negative' : ''}`} style=${`--d:${dims.center}px`} ref=${el => { if (el) els.current.center = el; }}
      aria-label=${`Available after commitments: ${fmt(avail)}. Show the calculation`} onClick=${() => openNode('center')}>
      <div class="node-body"><div>
        <div class="big num" id="center-amount">${fmt(avail)}</div>
        <div class="cap">AVAILABLE AFTER<br />COMMITMENTS</div>
        <div class="hint">Tap to see the math</div>
      </div></div>
    </button>
    ${nodes}
    ${menu ? html`<div class="action-menu" role="menu" style=${`left:${menu.x}px;top:${menu.y}px`}>
      ${menu.items ? html`<div class="eyebrow" style="padding:6px 12px 4px">${menu.title}</div>${menu.items.map(([l, fn]) => html`<button type="button" role="menuitem" style=${/Delete/.test(l) ? 'color:var(--neg)' : ''} onClick=${() => { setMenu(null); fn(); }}><span class="dot"></span>${l}</button>`)}` : MENU_ITEMS.map(([k, l]) => html`<button type="button" role="menuitem" onClick=${() => { setMenu(null); bus.openForm(k, {}); }}><span class="dot"></span>${l}</button>`)}
    </div>` : null}
    <div class="network-hint">Drag circles to rearrange. Click empty space for quick actions. Click a circle for details.</div>
  </div>`;
}

/* ---------------- Center breakdown ---------------- */
function Breakdown({ onClose }) {
  const s = useStore();
  const L = s.L;
  const sum = L.components.reduce((a, c) => a + c.amount, 0);
  return html`<${Modal} title="How your available balance is calculated" onClose=${onClose}>
    <div class="breakdown">
      ${L.components.map(c => html`<div class="line"><span style="font-weight:700">${c.label}</span><span class=${`amt ${c.amount < 0 ? 'neg' : ''}`}>${c.amount < 0 ? '−' : '+'}${fmt(Math.abs(c.amount)).replace('−', '')}</span><span class="why">${c.why}</span></div>`)}
      <div class="total"><span>Available</span><span class=${`num ${sum < 0 ? 'neg' : ''}`}>${fmt(sum)}</span></div>
    </div>
    ${sum !== L.available ? html`<div class="err">Calculation mismatch. Please export a backup and report this.</div>` : null}
    ${sum < 0 ? html`<div class="err">Your commitments and card balances are ${fmt(-sum)} more than the cash you hold.</div>` : null}
    <div class="muted" style="font-size:13px">Not included: personal debts (tracked separately), savings goals (targets only), credit limits (not your money) and future paychecks (not received yet).<${Help} topic="center" /></div>
  <//>`;
}

/* ---------------- Node panels ---------------- */
function recentFor(id, n = 8) {
  return E.sortTx(store.state.transactions).filter(t => accountEffect(t, id) !== 0 || (t.account === id && t.type === 'opening')).slice(-n).reverse();
}
function AccountPanel({ id, onClose }) {
  const s = useStore();
  const L = s.L;
  const cash = E.isCash(id);
  const acc = s.state.accounts.find(a => a.id === id);
  const bal = L.balances[id];
  const mk = D.month(s.today());
  const m = L.months[mk];
  const recent = recentFor(id);
  const util = acc.creditLimit ? (bal / acc.creditLimit) * 100 : null;
  const go = (k, p = {}) => () => bus.openForm(k, p);
  return html`<${Drawer} title=${accName(id)} sub=${cash ? 'Cash account' : 'Credit card'} onClose=${onClose}>
    <div><div class="eyebrow">${cash ? 'Current balance' : 'Outstanding balance'}</div><div class=${`big-figure num ${bal < 0 && cash ? 'neg' : ''}`}>${fmt(bal)}</div>
      ${!cash && bal < 0 ? html`<div class="pill green">Credit balance — the card owes you ${fmt(-bal)}</div>` : null}</div>
    ${cash ? html`<div class="actions">
        <button class="btn primary sm" onClick=${go('income', { to: id })}>Add money</button>
        <button class="btn sm" onClick=${go('expense', { from: id })}>Record expense</button>
        <button class="btn sm" onClick=${go('transfer', { from: id })}>Transfer money</button>
        <button class="btn sm" onClick=${go('balance', { account: id })}>Edit balance</button>
        <button class="btn sm ghost" onClick=${() => { onClose(); bus.showHistory({ account: id }); }}>View transactions</button>
      </div>${id === 'wealthfront' ? html`<${BucketsSection} />` : null}`
    : html`<div class="actions">
        <button class="btn primary sm" onClick=${go('expense', { from: id })}>Add expense</button>
        <button class="btn sm" onClick=${go('payCard', { to: id })}>Make payment</button>
        <button class="btn sm" onClick=${go('balance', { account: id })}>Edit balance</button>
        <button class="btn sm" onClick=${go('cardSettings', { id })}>Limit & dates</button>
        ${s.state.transactions.some(t => t.type === 'opening' && t.account === id && t.amount > 0) ? html`<button class="btn sm" onClick=${go('pastSpending', { account: id })}>Count starting balance as spending</button>` : null}
        <button class="btn sm ghost" onClick=${() => { onClose(); bus.showHistory({ account: id }); }}>View transactions</button>
      </div>
      <div style="display:grid;gap:8px">
        <div style="display:flex;justify-content:space-between"><span class="eyebrow">Utilization<${Help} topic="cards" /></span><b class="num">${util == null ? 'Set a limit' : `${util.toFixed(1)}%`}</b></div>
        <div class=${`bar ${util >= 50 ? 'red' : util >= 30 ? 'amber' : ''}`}><i style=${`width:${Math.min(100, Math.max(0, util || 0))}%`}></i></div>
        <dl class="kv">
          <dt>Credit limit</dt><dd>${acc.creditLimit != null ? fmt(acc.creditLimit) : '—'}</dd>
          <dt>Available credit (not cash)</dt><dd>${acc.creditLimit != null ? fmt(acc.creditLimit - bal) : '—'}</dd>
          <dt>Statement day</dt><dd>${acc.statementDay ? `${acc.statementDay} of each month` : '—'}</dd>
          <dt>Payment due day</dt><dd>${acc.dueDay ? `${acc.dueDay} of each month` : '—'}</dd>
        </dl>
      </div>`}
    <dl class="kv">
      <dt>${D.monthLabel(mk)} spending here</dt><dd>${fmt(m ? m.byAccount[id] : 0)}</dd>
      ${id === 'wealthfront' ? html`<dt>Earned income this month</dt><dd>${fmt(m ? m.earnedIncome : 0)}</dd>` : null}
    </dl>
    <div><div class="eyebrow" style="margin-bottom:4px">Recent activity</div>
      <div class="tx-list">${recent.length ? recent.map(t => html`<${TxRow} t=${t} account=${id} />`) : html`<div class="empty">No transactions yet.</div>`}</div>
    </div>
  <//>`;
}

function BucketCard({ c }) {
  const budget = c.total, spent = c.paid, left = c.remaining;
  const pct = budget ? Math.min(100, (spent / budget) * 100) : 0;
  const open = c.status === 'active';
  const txById = id => store.state.transactions.find(t => t.id === id);
  return html`<div class="item-card bk-card">
    <div class="item-top"><div><h4>${c.name}</h4><div class="muted" style="font-size:12.5px">${c.tripDate ? `Trip ${D.pretty(c.tripDate)}` : 'Savings bucket'}</div></div>
      <div style="text-align:right"><div class="num" style="font-weight:800">${fmt(left)}</div><div class="muted" style="font-size:11.5px">left to spend</div></div></div>
    <div class="bk-grid three"><div>Budget<b>${fmt(budget)}</b></div><div>Spent<b>${fmt(spent)}</b></div><div>Left<b>${fmt(left)}</b></div></div>
    <div class=${`bar ${pct >= 100 ? 'amber' : ''}`}><i style=${`width:${pct}%`}></i></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      ${c.overspent > 0 ? html`<span class="pill amber">${fmt(c.overspent)} over budget, paid from Primary</span>` : null}
      ${!open ? html`<span class="pill gray">Closed</span>` : null}
    </div>
    ${open && !budget ? html`<div class="muted" style="font-size:12.5px">Empty for now. Tap <b>Add money</b> to move money in from Primary.</div>` : null}
    ${open ? html`<div class="actions">
      <button class="btn primary sm" onClick=${() => bus.openForm('bucketMove', { id: c.id, dir: 'in' })}>Add money</button>
      ${left > 0 ? html`<button class="btn sm" onClick=${() => bus.openForm('expense', { commitmentId: c.id, categoryId: 'cat_travel', title: `Pay with ${c.name} bucket` })}>Pay with bucket</button>` : null}
      <button class="btn sm" onClick=${() => bus.openForm('bucketTransfer', { from: c.id })}>Move money</button>
      <button class="btn sm" onClick=${() => bus.openForm('bucketEdit', { id: c.id })}>Edit budget</button>
      <button class="btn sm" onClick=${() => closeBucket(c)}>Close bucket</button>
    </div>` : null}
    ${c.payments.length ? html`<details><summary class="muted" style="cursor:pointer;font-size:12.5px">${c.payments.length} purchase${c.payments.length > 1 ? 's' : ''} · ${fmt(c.paid)} spent</summary>
      <div class="tx-list">${c.payments.slice().reverse().map(p => { const t = txById(p.txId); return html`<div class="tx"><div><div>${(t && t.description) || catName(t && t.categoryId)}</div><div class="d">${D.pretty(p.date)} · ${shortName(p.account)}${p.reservedApplied < p.amount ? ` · ${fmt(p.amount - p.reservedApplied)} from Primary` : ''}</div></div><div class="a">${fmt(p.amount)}</div></div>`; })}</div></details>` : null}
  </div>`;
}
function closeBucket(c) {
  bus.openConfirm({ title: `Close ${c.name}?`, confirmLabel: 'Close bucket',
    body: html`<p style="margin:0">${c.remaining > 0 ? html`The <b>${fmt(c.remaining)}</b> left goes back to your Wealthfront Primary, and your available balance goes up by <b>${fmt(c.remaining)}</b>.` : 'Nothing is left in it, so no money moves.'} The ${fmt(c.paid)} you spent stays in your history.</p>`,
    onConfirm: async () => { try { const r = E.Commands.releaseCommitment(store.state, { id: c.id, date: store.today(), amount: c.remaining, close: true, note: `Closed ${c.name}${c.remaining ? `: ${fmt(c.remaining)} back to Primary` : ''}` }, store.L); await store.dispatch(r.cs, c.remaining ? `${c.name} closed · ${fmt(c.remaining)} back to Primary` : `${c.name} closed`); } catch (e) { store.toast(e.message, { error: true }); } } });
}
function BucketsSection() {
  const s = useStore();
  const L = s.L;
  const [showDone, setShowDone] = useState(false);
  const all = L.commitments.filter(c => c.bucket && !c.removed);
  const act = all.filter(c => c.status === 'active');
  const done = all.filter(c => c.status !== 'active');
  const inB = L.bucketReserved || 0;
  return html`<div style="display:grid;gap:12px">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div class="eyebrow">Savings buckets</div><div style="display:flex;gap:6px">${act.length ? html`<button class="btn sm" onClick=${() => bus.openForm('bucketTransfer')}>Move money</button>` : null}<button class="btn primary sm" onClick=${() => bus.openForm('bucketAdd')}>New bucket</button></div></div>
    <div class="bk-split">
      <div class="r tot"><span>Wealthfront total</span><b class="num">${fmt(L.balances.wealthfront)}</b></div>
      <div class="r"><span>Primary</span><b class=${`num ${L.primary < 0 ? 'neg' : ''}`}>${fmt(L.primary)}</b></div>
      ${act.map(c => html`<div class="r"><span>${c.name} bucket</span><b class="num">${fmt(c.remaining)}</b></div>`)}
    </div>
    <div class="muted" style="font-size:12.5px">A bucket's budget is moved out of Primary. Only Primary counts toward your available balance. Pay for the trip with “Pay with bucket” (even on a card), and when you close the bucket, whatever is left goes back to Primary.</div>
    ${act.length ? act.map(c => html`<${BucketCard} c=${c} />`) : html`<div class="empty">No buckets yet. Make one per trip, e.g. Japan with a $3,500 budget.</div>`}
    ${done.length ? html`<div><button class="btn sm ghost" onClick=${() => setShowDone(!showDone)}>${showDone ? 'Hide' : 'Show'} ${done.length} closed</button>
      ${showDone ? html`<div style="display:grid;gap:12px;margin-top:10px">${done.map(c => html`<${BucketCard} c=${c} />`)}</div>` : null}</div>` : null}
  </div>`;
}
function toBucket(c) {
  bus.openConfirm({ title: `Move ${c.name} to savings buckets?`, confirmLabel: 'Move to buckets',
    body: html`<p style="margin:0">${c.name} becomes a bucket in Wealthfront with a ${fmt(c.total)} budget. The ${fmt(c.remaining)} still set aside stays set aside, so your available balance does not change.</p>`,
    onConfirm: async () => { try { const r = E.Commands.toBucket(store.state, { id: c.id }, store.L); await store.dispatch(r.cs, r.summary); } catch (e) { store.toast(e.message, { error: true }); } } });
}
function CommitmentCard({ c, compact }) {
  const pct = c.total > 0 ? Math.min(100, ((c.total - c.remaining) / c.total) * 100) : 0;
  return html`<div class=${`item-card ${c.urgency || ''}`}>
    <div class="item-top"><div><h4>${c.name}</h4><div class="muted" style="font-size:12.5px">${c.dueDate ? `Due ${D.pretty(c.dueDate)}` : 'No due date'}${c.schedule ? ` · ${fmt(c.schedule.amount)} on day ${c.schedule.day}` : ''}</div></div>
      <div style="text-align:right"><div class="num" style="font-weight:800">${fmt(c.remaining)}</div><div class="muted" style="font-size:11.5px">of ${fmt(c.total)}</div></div></div>
    <div class="bar"><i style=${`width:${pct}%`}></i></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
      ${c.urgency === 'overdue' ? html`<span class="pill red">Overdue ${-c.daysLeft} day${c.daysLeft === -1 ? '' : 's'}</span>` : c.urgency === 'soon' ? html`<span class="pill amber">Due in ${c.daysLeft} day${c.daysLeft === 1 ? '' : 's'}</span>` : null}
      ${c.status === 'paid' ? html`<span class="pill green">Fully paid</span>` : c.status === 'closed' ? html`<span class="pill gray">Closed</span>` : null}
      ${c.overspent > 0 ? html`<span class="pill amber">${fmt(c.overspent)} over reserve</span>` : null}
      ${c.shared ? html`<span class="pill">Shared with ${c.shared.person}</span>` : null}
    </div>
    ${!compact && c.status === 'active' ? html`<div class="actions">
      <button class="btn primary sm" onClick=${() => bus.openForm('commitPay', { id: c.id })}>Record payment</button>
      <button class="btn sm" onClick=${() => bus.openForm('commitEdit', { id: c.id })}>Edit</button>
      <button class="btn sm" onClick=${() => bus.openForm('commitRelease', { id: c.id })}>Release / close</button>
      <button class="btn sm" onClick=${() => toBucket(c)}>Move to buckets</button>
      <button class="btn sm danger" onClick=${() => removeCommitment(c)}>Remove</button>
    </div>` : null}
    ${!compact && c.payments.length ? html`<details><summary class="muted" style="cursor:pointer;font-size:12.5px">${c.payments.length} payment${c.payments.length > 1 ? 's' : ''} · ${fmt(c.paid)} paid</summary>
      <div class="tx-list">${c.payments.slice().reverse().map(p => html`<div class="tx"><div><div>${shortName(p.account)}</div><div class="d">${D.pretty(p.date)}${p.reservedApplied < p.amount ? ` · ${fmt(p.amount - p.reservedApplied)} beyond reserve` : ''}</div></div><div class="a">${fmt(p.amount)}</div></div>`)}</div></details>` : null}
  </div>`;
}
function removeCommitment(c) {
  bus.openConfirm({ title: `Remove ${c.name}?`, danger: true, confirmLabel: 'Remove commitment',
    body: html`<p style="margin:0">The ${fmt(c.remaining)} still reserved returns to your available balance. Its history and any payments stay in your records.</p>`,
    onConfirm: async () => { try { const r = E.Commands.removeCommitment(store.state, { id: c.id, date: store.today() }, store.L); await store.dispatch(r.cs, r.summary); } catch (e) { store.toast(e.message, { error: true }); } } });
}
function UpcomingPanel({ onClose }) {
  const s = useStore();
  const L = s.L;
  const [showDone, setShowDone] = useState(false);
  const active = L.commitments.filter(c => c.status === 'active' && !c.bucket).sort((a, b) => (a.dueDate || '9999') < (b.dueDate || '9999') ? -1 : 1);
  const done = L.commitments.filter(c => c.status !== 'active' && !c.removed && !c.bucket);
  return html`<${Drawer} title="Upcoming expenses" sub="Reserved commitments" onClose=${onClose}>
    <div><div class="eyebrow">Still reserved<${Help} topic="commitments" /></div><div class="big-figure num">${fmt(L.upcomingReserved)}</div><div class="muted" style="font-size:13px">Subtracted from your available balance now, so paying these later does not lower it again.${L.bucketReserved ? ` Trip buckets (${fmt(L.bucketReserved)}) live in Wealthfront.` : ''}</div></div>
    <div class="actions">
      <button class="btn primary sm" onClick=${() => bus.openForm('commitAdd')}>Add commitment</button>
      <button class="btn sm" onClick=${() => bus.openForm('commitPay')} disabled=${!active.length}>Record payment</button>
      <button class="btn sm" onClick=${() => bus.openForm('shared')}>Shared expense</button>
      <button class="btn sm ghost" onClick=${() => { onClose(); scrollToId('calendar'); }}>View upcoming dates</button>
    </div>
    <div style="display:grid;gap:12px">${active.length ? active.map(c => html`<${CommitmentCard} c=${c} />`) : html`<div class="empty">Nothing reserved. Add rent, trips or planned purchases here.</div>`}</div>
    ${done.length ? html`<div><button class="btn sm ghost" onClick=${() => setShowDone(!showDone)}>${showDone ? 'Hide' : 'Show'} ${done.length} paid or closed</button>
      ${showDone ? html`<div style="display:grid;gap:12px;margin-top:10px">${done.map(c => html`<${CommitmentCard} c=${c} compact />`)}</div>` : null}</div>` : null}
  <//>`;
}
function DebtCard({ d }) {
  return html`<div class="item-card">
    <div class="item-top"><div><h4>${d.person}</h4><div class="muted" style="font-size:12.5px">${d.description || ''}${d.dueDate ? ` · due ${D.pretty(d.dueDate)}` : ''}</div></div>
      <div style="text-align:right"><div class="num" style="font-weight:800">${fmt(d.signed)}</div><div class="muted" style="font-size:11.5px">${d.status === 'settled' ? 'settled' : `${fmt(d.settled)} settled`}</div></div></div>
    ${d.status === 'open' ? html`<div class="actions">
      <button class="btn primary sm" onClick=${() => bus.openForm('debtSettle', { id: d.id })}>${d.direction === 'owed' ? 'Record money received' : 'Record repayment'}</button>
      <button class="btn sm" onClick=${() => bus.openForm('debtEdit', { id: d.id })}>Edit</button>
    </div>` : null}
    ${d.history.length ? html`<details><summary class="muted" style="cursor:pointer;font-size:12.5px">History (${d.history.length})</summary><div class="tx-list">${d.history.slice().reverse().map(h => html`<div class="tx"><div><div>${h.type === 'debt_settle' ? `Settled via ${shortName(h.account)}` : h.type === 'debt_add' ? 'Created' : 'Changed'}</div><div class="d">${D.pretty(h.date)}</div></div><div class="a">${fmt(h.amount)}</div></div>`)}</div></details>` : null}
  </div>`;
}
function DebtPanel({ onClose }) {
  const s = useStore();
  const L = s.L;
  const owe = L.debts.filter(d => d.direction === 'owe');
  const owed = L.debts.filter(d => d.direction === 'owed');
  const sum = list => list.filter(d => d.status === 'open').reduce((a, d) => a + d.remaining, 0);
  const [showSettled, setShowSettled] = useState(false);
  const vis = list => list.filter(d => showSettled || d.status === 'open');
  return html`<${Drawer} title="Debt" sub="Not part of the central balance" onClose=${onClose}>
    <div class="grid2">
      <div class="stat"><span class="eyebrow">You owe</span><b class="num">${fmt(sum(owe))}</b></div>
      <div class="stat"><span class="eyebrow">Owed to you</span><b class="num">${fmt(-sum(owed))}</b></div>
    </div>
    <div class="muted" style="font-size:13px">Your convention: money you owe is positive, money owed to you is negative.<${Help} topic="debt" /></div>
    <div class="actions">
      <button class="btn primary sm" onClick=${() => bus.openForm('debtAdd')}>Add debt</button>
      <button class="btn sm" onClick=${() => bus.openForm('reimburse')}>Record reimbursement</button>
      <button class="btn sm" onClick=${() => bus.openForm('debtSettle', { direction: 'owe' })}>Record repayment</button>
      <button class="btn sm ghost" onClick=${() => setShowSettled(!showSettled)}>${showSettled ? 'Hide' : 'View'} settled history</button>
    </div>
    <div><div class="eyebrow" style="margin-bottom:8px">Money I owe</div><div style="display:grid;gap:10px">${vis(owe).length ? vis(owe).map(d => html`<${DebtCard} d=${d} />`) : html`<div class="empty">Nothing owed.</div>`}</div></div>
    <div><div class="eyebrow" style="margin-bottom:8px">Money owed to me</div><div style="display:grid;gap:10px">${vis(owed).length ? vis(owed).map(d => html`<${DebtCard} d=${d} />`) : html`<div class="empty">Nobody owes you money.</div>`}</div></div>
  <//>`;
}

/* ==========================================================================
   SECTIONS — overview, analytics, calendar, goals, transaction history
   ========================================================================== */
const SERIES = { chase: 'var(--s-chase)', apple: 'var(--s-apple)', discover: 'var(--s-discover)', united: '#0B6E4F', checking: 'var(--s-debit)' };
const SERIES_HEX = { chase: '#6A3FD9', apple: '#E8458F', discover: '#E08A00', united: '#0B6E4F', checking: '#1B8FC9' };
const CAT_COLORS = ['#7C5CF0', '#E8458F', '#C42BB8', '#1B8FC9', '#E08A00', '#0E8A62', '#A78BFA', '#F472B6', '#64748B', '#B45309', '#0891B2', '#9333EA'];

function useWidth(ref, fallback = 600) {
  const [w, setW] = useState(fallback);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(() => setW(Math.max(260, Math.round(ref.current.getBoundingClientRect().width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return w;
}
function niceTicks(min, max, n = 4) {
  if (min === max) { max = min + 100; }
  const span = max - min;
  const raw = span / n;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => span / x <= n) || mag * 10;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const out = []; for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v));
  return out;
}
const shortMoney = c => { const d = c / 100; const a = Math.abs(d); const s = a >= 1000 ? `$${(a / 1000).toFixed(a >= 10000 ? 0 : 1)}k` : `$${Math.round(a)}`; return (d < 0 ? '−' : '') + s; };

/* ---------------- Line chart with crosshair tooltip ---------------- */
function LineChart({ series, height = 240, label }) {
  const ref = useRef();
  const w = useWidth(ref);
  const [hover, setHover] = useState(null);
  const pts0 = series[0].points;
  const n = pts0.length;
  const vals = series.flatMap(s => s.points.map(p => p.value)).filter(v => v != null);
  if (!n || !vals.length) return html`<div ref=${ref} class="empty">No recorded balances in this range yet.</div>`;
  const pad = { l: 52, r: 14, t: 12, b: 26 };
  const ticks = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals));
  const y0 = ticks[0], y1 = ticks[ticks.length - 1];
  const X = i => pad.l + (n === 1 ? (w - pad.l - pad.r) / 2 : (i / (n - 1)) * (w - pad.l - pad.r));
  const Y = v => pad.t + (1 - (v - y0) / (y1 - y0 || 1)) * (height - pad.t - pad.b);
  const path = s => { let d = ''; s.points.forEach((p, i) => { if (p.value == null) return; d += `${d ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.value).toFixed(1)}`; }); return d; };
  const first = series[0];
  const firstIdx = first.points.findIndex(p => p.value != null);
  const area = firstIdx < 0 ? '' : `${path(first)}L${X(n - 1).toFixed(1)},${Y(Math.max(0, y0)).toFixed(1)}L${X(firstIdx).toFixed(1)},${Y(Math.max(0, y0)).toFixed(1)}Z`;
  const xLabels = []; const step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 90))));
  for (let i = 0; i < n; i += step) xLabels.push(i);
  const move = e => { const r = ref.current.getBoundingClientRect(); const x = e.clientX - r.left; const i = Math.round(((x - pad.l) / (w - pad.l - pad.r)) * (n - 1)); setHover(Math.max(0, Math.min(n - 1, i))); };
  const gid = `ar${label.replace(/\W/g, '')}`;
  const lastI = (() => { for (let i = n - 1; i >= 0; i--) if (first.points[i].value != null) return i; return -1; })();
  return html`<div class="chart" ref=${ref} onPointerMove=${move} onPointerLeave=${() => setHover(null)} role="img" aria-label=${label}>
    <svg width=${w} height=${height} viewBox=${`0 0 ${w} ${height}`}>
      <defs><linearGradient id=${gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color=${first.hex || '#7C5CF0'} stop-opacity=".22" /><stop offset="1" stop-color=${first.hex || '#7C5CF0'} stop-opacity="0" /></linearGradient></defs>
      <g class="grid">${ticks.map(t => html`<line x1=${pad.l} x2=${w - pad.r} y1=${Y(t)} y2=${Y(t)} />`)}</g>
      ${y0 < 0 ? html`<line class="zero" x1=${pad.l} x2=${w - pad.r} y1=${Y(0)} y2=${Y(0)} />` : null}
      <g class="axis">${ticks.map(t => html`<text x=${pad.l - 8} y=${Y(t) + 4} text-anchor="end">${shortMoney(t)}</text>`)}
        ${xLabels.map(i => html`<text x=${X(i)} y=${height - 6} text-anchor="middle">${pts0[i].label || D.pretty(pts0[i].date).replace(/, \d{4}$/, '')}</text>`)}</g>
      <path d=${area} fill=${`url(#${gid})`} />
      ${series.map(s => html`<path d=${path(s)} fill="none" stroke=${s.hex || '#7C5CF0'} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />`)}
      ${lastI >= 0 ? html`<circle cx=${X(lastI)} cy=${Y(first.points[lastI].value)} r="4.5" fill=${first.hex || '#7C5CF0'} stroke="#fff" stroke-width="2" />` : null}
      ${hover != null ? html`<line x1=${X(hover)} x2=${X(hover)} y1=${pad.t} y2=${height - pad.b} stroke="#C9C0E8" stroke-dasharray="3 3" />
        ${series.map(s => s.points[hover].value == null ? null : html`<circle cx=${X(hover)} cy=${Y(s.points[hover].value)} r="4.5" fill=${s.hex} stroke="#fff" stroke-width="2" />`)}` : null}
    </svg>
    ${hover != null ? html`<div class="tip" style=${`left:${Math.min(Math.max(X(hover), 80), w - 80)}px;top:${Math.min(...series.map(s => s.points[hover].value == null ? height : Y(s.points[hover].value)))}px`}>
      <div class="muted" style="font-size:11px">${pts0[hover].label || D.pretty(pts0[hover].date)}</div>
      ${series.map(s => html`<div>${series.length > 1 ? html`<span style=${`color:${s.hex}`}>●</span> ${s.name}: ` : ''}<b class=${s.points[hover].value < 0 ? 'neg' : ''}>${s.points[hover].value == null ? '—' : fmt(s.points[hover].value)}</b></div>`)}
    </div>` : null}
  </div>`;
}

/* ---------------- Grouped bar chart ---------------- */
function BarChart({ groups, keys, height = 250, label }) {
  const ref = useRef();
  const w = useWidth(ref);
  const [hover, setHover] = useState(null);
  const vals = groups.flatMap(g => keys.map(k => g.values[k]));
  const pad = { l: 52, r: 10, t: 12, b: 26 };
  const ticks = niceTicks(0, Math.max(100, ...vals));
  const top = ticks[ticks.length - 1];
  const gw = (w - pad.l - pad.r) / groups.length;
  const bw = Math.max(4, Math.min(22, (gw - 16) / keys.length - 2));
  const Y = v => pad.t + (1 - v / top) * (height - pad.t - pad.b);
  const base = Y(0);
  return html`<div class="chart" ref=${ref} onPointerLeave=${() => setHover(null)} role="img" aria-label=${label}>
    <svg width=${w} height=${height} viewBox=${`0 0 ${w} ${height}`}>
      <g class="grid">${ticks.map(t => html`<line x1=${pad.l} x2=${w - pad.r} y1=${Y(t)} y2=${Y(t)} />`)}</g>
      <g class="axis">${ticks.map(t => html`<text x=${pad.l - 8} y=${Y(t) + 4} text-anchor="end">${shortMoney(t)}</text>`)}
        ${groups.map((g, i) => html`<text x=${pad.l + gw * i + gw / 2} y=${height - 6} text-anchor="middle">${g.label}</text>`)}</g>
      ${groups.map((g, i) => {
        const x0 = pad.l + gw * i + (gw - keys.length * (bw + 2)) / 2;
        return keys.map((k, j) => {
          const v = g.values[k]; const h = base - Y(v); const x = x0 + j * (bw + 2);
          const r = Math.min(4, bw / 2, h);
          const d = h <= 0 ? '' : `M${x},${base}V${base - h + r}Q${x},${base - h} ${x + r},${base - h}H${x + bw - r}Q${x + bw},${base - h} ${x + bw},${base - h + r}V${base}Z`;
          return html`<g><rect x=${x - 1} y=${pad.t} width=${bw + 2} height=${base - pad.t} fill="transparent" onPointerEnter=${() => setHover({ i, k, x: x + bw / 2, y: base - h })} />
            <path d=${d} fill=${colorOf(k)} opacity=${hover && (hover.i !== i || hover.k !== k) ? 0.45 : 1} style="pointer-events:none" /></g>`;
        });
      })}
    </svg>
    ${hover ? html`<div class="tip" style=${`left:${Math.min(Math.max(hover.x, 80), w - 80)}px;top:${hover.y}px`}><div class="muted" style="font-size:11px">${groups[hover.i].full}</div><span style=${`color:${colorOf(hover.k)}`}>●</span> ${shortName(hover.k)}: <b>${fmt(groups[hover.i].values[hover.k])}</b></div>` : null}
  </div>`;
}

/* ---------------- Donut ---------------- */
function Donut({ items, total, selected = null, onSelect = null }) {
  const [hoverRaw, setHover] = useState(null);
  const hover = hoverRaw != null ? hoverRaw : selected;
  const R = 70, r = 46, cx = 90, cy = 90;
  let a0 = -Math.PI / 2;
  const arcs = items.map((it, i) => {
    const frac = it.value / total; const a1 = a0 + frac * Math.PI * 2;
    const gap = items.length > 1 ? 0.012 : 0;
    const s = a0 + gap, e = Math.max(s + 0.001, a1 - gap);
    const large = e - s > Math.PI ? 1 : 0;
    const p = (ang, rad) => [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad];
    const [x1, y1] = p(s, R), [x2, y2] = p(e, R), [x3, y3] = p(e, r), [x4, y4] = p(s, r);
    const d = frac >= 0.9999 ? `M${cx - R},${cy}a${R},${R} 0 1,0 ${2 * R},0a${R},${R} 0 1,0 ${-2 * R},0M${cx - r},${cy}a${r},${r} 0 1,1 ${2 * r},0a${r},${r} 0 1,1 ${-2 * r},0` : `M${x1},${y1}A${R},${R} 0 ${large} 1 ${x2},${y2}L${x3},${y3}A${r},${r} 0 ${large} 0 ${x4},${y4}Z`;
    a0 = a1;
    return html`<path d=${d} fill=${it.color} fill-rule="evenodd" opacity=${hover != null && hover !== i ? 0.4 : 1} onPointerEnter=${() => setHover(i)} onPointerLeave=${() => setHover(null)} onClick=${onSelect ? () => onSelect(i) : null} style=${onSelect ? 'cursor:pointer' : ''}><title>${it.name}: ${fmt(it.value)}${onSelect ? ' (click to see expenses)' : ''}</title></path>`;
  });
  const h = hover != null ? items[hover] : null;
  return html`<svg width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="Spending by category">${arcs}
    <text x="90" y="86" text-anchor="middle" style="pointer-events:none;font-size:11px;fill:var(--muted)">${h ? h.name : 'Total'}</text>
    <text x="90" y="104" text-anchor="middle" style="pointer-events:none;font-size:15px;font-weight:700;fill:var(--ink)">${fmt(h ? h.value : total, { noCents: true })}</text></svg>`;
}

/** Date your cash balances were first entered; balance history before it is not meaningful. */
function trackingSince(state) {
  const ops = state.transactions.filter(t => t.type === 'opening' && E.isCash(t.account)).map(t => t.date).sort();
  return ops[0] || null;
}
/* ---------------- Monthly overview ---------------- */
function Overview() {
  const s = useStore();
  const L = s.L;
  const cur = D.month(s.today());
  const [mk, setMk] = useState(cur);
  useEffect(() => setMk(cur), [cur]);
  const firstTx = s.state.transactions.length ? E.sortTx(s.state.transactions)[0].date.slice(0, 7) : cur;
  const months = []; for (let m = cur; m >= firstTx && months.length < 120; m = D.addMonths(m, -1)) months.push(m);
  const sum = E.monthSummary(L, mk);
  const isCur = mk === cur;
  const lines = sum.lines.filter(l => l.amount !== 0 || ['earned', 'spend', 'commit'].includes(l.key));
  return html`<section class="block" id="overview"><div class="wrap">
    <div class="section-head"><div><div class="eyebrow">Monthly financial overview</div><h2 class="section-title">${D.monthLabel(mk).toUpperCase()}</h2>
      <p>${isCur ? 'Balances carry over automatically. Monthly totals start from zero each month.' : 'A past month, rebuilt from your ledger. Editing any transaction updates it.'}</p></div>
      <div style="display:flex;gap:8px;align-items:center">
        <button class="btn sm" aria-label="Previous month" disabled=${mk <= firstTx} onClick=${() => setMk(D.addMonths(mk, -1))}>‹</button>
        <select id="ov-month" style="width:auto" value=${mk} onChange=${e => setMk(e.target.value)}>${months.map(m => html`<option value=${m}>${D.monthLabel(m)}</option>`)}</select>
        <button class="btn sm" aria-label="Next month" disabled=${mk >= cur} onClick=${() => setMk(D.addMonths(mk, 1))}>›</button>
        <${Help} topic="rollover" />
      </div></div>
    <div class="overview">
      <div class="ledger-card recon">
        <div class="r head"><span>${isCur ? 'Starting available balance' : 'Available at start of month'}</span><span class=${`n ${sum.start.available < 0 ? 'neg' : ''}`}>${fmt(sum.start.available)}</span></div>
        ${lines.map(l => html`<div class=${`r ${l.amount === 0 ? 'zero' : ''}`}><span>${l.label}</span><span class=${`n ${l.amount < 0 ? 'neg' : l.amount > 0 ? 'pos' : ''}`}>${l.amount === 0 ? fmt(0) : fmt(l.amount, { sign: true })}</span></div>`)}
        <div class="r end"><span>${isCur ? 'Current available balance' : 'Available at end of month'}</span><span class=${`n ${sum.end.available < 0 ? 'neg' : ''}`}>${fmt(sum.end.available)}</span></div>
        ${trackingSince(s.state) && D.monthEnd(mk) < trackingSince(s.state) ? html`<div class="infobox" style="margin-top:10px">Your balances were entered on ${D.pretty(trackingSince(s.state))}. This month only shows spending you added for it, so its balances are not meaningful.</div>` : null}
        ${!sum.reconciles ? html`<div class="err">This month does not reconcile. Please export a backup and report it.</div>` : null}
        <div class="sub">No effect on available balance</div>
        ${sum.neutral.map(l => html`<div class="r zero"><span>${l.label}</span><span class="n">${fmt(l.amount)}</span></div>`)}
      </div>
      <div style="display:grid;gap:18px;align-content:start;min-width:0">
        <div class="ledger-card scroll-x">
          <table class="acct-table"><thead><tr><th>Account</th><th>Start</th><th>End</th><th>Change</th></tr></thead><tbody>
            ${E.ACCOUNT_DEFS.filter(a => !isClosed(a.id) || sum.start.bal[a.id] || sum.end.bal[a.id]).map(a => { const st = sum.start.bal[a.id], en = sum.end.bal[a.id]; return html`<tr><td>${a.name}${a.kind === 'credit' ? html` <span class="muted">owed</span>` : ''}</td><td>${fmt(st)}</td><td>${fmt(en)}</td><td class=${en - st === 0 ? 'muted' : ''}>${fmt(en - st, { sign: true })}</td></tr>`; })}
            <tr><td>Upcoming reserved</td><td>${fmt(sum.start.reserved)}</td><td>${fmt(sum.end.reserved)}</td><td class=${sum.end.reserved - sum.start.reserved === 0 ? 'muted' : ''}>${fmt(sum.end.reserved - sum.start.reserved, { sign: true })}</td></tr>
          </tbody></table>
        </div>
        <div class="stat-row" style="margin:0">
          <div class="stat"><span class="eyebrow">Earned income</span><b class="num">${fmt(sum.earnedIncome)}</b></div>
          <div class="stat"><span class="eyebrow">All spending</span><b class="num">${fmt(sum.spending)}</b></div>
          <div class="stat"><span class="eyebrow">Card purchases</span><b class="num">${fmt(sum.creditPurchases)}</b></div>
          <div class="stat"><span class="eyebrow">Debit purchases</span><b class="num">${fmt(sum.debitPurchases)}</b></div>
        </div>
        <div class="muted" style="font-size:13px">“All spending” includes payments toward reserved commitments. “New spending” on the left counts only the part that was not already reserved, so nothing is subtracted twice.</div>
      </div>
    </div>
  </div></section>`;
}

/* ---------------- Analytics ---------------- */
function rangeDates(range, today) {
  if (range === 'month') return [D.monthStart(D.month(today)), today];
  if (range === '6m') return [D.monthStart(D.addMonths(D.month(today), -5)), today];
  return [`${today.slice(0, 4)}-01-01`, today];
}
function thin(points, max = 140) {
  if (points.length <= max) return points;
  const step = Math.ceil(points.length / max); const out = [];
  for (let i = 0; i < points.length; i += step) out.push(points[i]);
  if (out[out.length - 1] !== points[points.length - 1]) out.push(points[points.length - 1]);
  return out;
}
function Analytics() {
  const s = useStore();
  const L = s.L;
  const today = s.today();
  const [range, setRange] = useState('6m');
  const [posRange, setPosRange] = useState('6m');
  const curMk = D.month(today);
  const [catMk, setCatMk] = useState(curMk);
  useEffect(() => setCatMk(curMk), [curMk]);
  const [selCat, setSelCat] = useState(null);
  useEffect(() => setSelCat(null), [catMk]);
  const since = trackingSince(s.state);
  const fromStart = pts => (since ? pts.map(p => (p.date < since ? { ...p, value: null } : p)) : pts);
  const savings = useMemo(() => { const [a, b] = rangeDates(range, today); return thin(fromStart(E.seriesDaily(L, a, b, x => x.bal.wealthfront))); }, [L, range, today, since]);
  const position = useMemo(() => { const [a, b] = rangeDates(posRange, today); return thin(fromStart(E.seriesDaily(L, a, b, x => x.available))); }, [L, posRange, today, since]);
  const groups = useMemo(() => Array.from({ length: 6 }, (_, i) => D.addMonths(curMk, i - 5)).map(mk => { const m = L.months[mk]; return { label: D.monthLabel(mk, true), full: D.monthLabel(mk), values: Object.fromEntries([...cardIds(), 'checking'].map(k => [k, m ? (m.byAccount[k] || 0) : 0])) }; }), [L, curMk]);
  const keys = [...cardIds(), 'checking'].filter(k => !isClosed(k) || groups.some(g => g.values[k]));
  const ins = E.insights(L, curMk);
  const cm = L.months[catMk];
  const cats = cm ? Object.entries(cm.byCategory).sort((a, b) => b[1] - a[1]) : [];
  const catTotal = cats.reduce((a, [, v]) => a + v, 0);
  const top = cats.slice(0, 8).map(([id, v], i) => ({ name: catName(id === 'uncategorized' ? null : id), value: v, color: CAT_COLORS[i], ids: [id] }));
  const rest = cats.slice(8).reduce((a, [, v]) => a + v, 0);
  if (rest) top.push({ name: 'Other', value: rest, color: '#A3A8BD', ids: cats.slice(8).map(([id]) => id) });
  const selIdx = selCat ? top.findIndex(t => t.name === selCat) : -1;
  const sel = selIdx >= 0 ? top[selIdx] : null;
  const pickCat = i => setSelCat(top[i] && top[i].name !== selCat ? top[i].name : null);
  const catTx = [];
  if (sel) for (const t of E.sortTx(s.state.transactions)) {
    if (t.type !== 'expense' || D.month(t.date) !== catMk) continue;
    if (Array.isArray(t.items) && t.items.length) {
      const hit = t.items.filter(it => sel.ids.includes(it.categoryId || t.categoryId || 'uncategorized'));
      if (hit.length) catTx.push({ t, amount: hit.reduce((a, it) => a + it.amount, 0), cat: hit[0].categoryId || t.categoryId, part: hit.length < t.items.length || hit.some(it => it.description) ? hit.map(it => it.description).filter(Boolean).join(', ') : '' });
    } else if (sel.ids.includes(t.categoryId || 'uncategorized')) catTx.push({ t, amount: t.amount, cat: t.categoryId, part: '' });
  }
  catTx.reverse();
  const rangeSeg = (v, set) => html`<${Seg} label="Range" value=${v} onChange=${set} options=${[['month', 'This month'], ['6m', '6 months'], ['year', 'This year']]} />`;
  return html`<section class="block" id="analytics"><div class="wrap">
    <div class="section-head"><div><div class="eyebrow">Financial analytics</div><h2 class="section-title">Progress over time</h2><p>Every chart is drawn from recorded transactions only.<${Help} topic="graphs" /></p></div></div>
    <div class="charts">
      <div class="chart-card span2">
        <div class="chart-head"><div><h3>Wealthfront savings</h3><p>Recorded balance, day by day</p></div>${rangeSeg(range, setRange)}</div>
        <${LineChart} label="Wealthfront savings over time" series=${[{ name: 'Wealthfront', hex: '#7C5CF0', points: savings }]} />
      </div>
      <div class="chart-card span2">
        <div class="chart-head"><div><h3>Spending by card and debit</h3><p>Purchases counted in the month they happened. Card payments are not counted again.</p></div></div>
        <${BarChart} label="Monthly spending by account" groups=${groups} keys=${keys} />
        <div class="legend">${keys.map(k => html`<span><i style=${`background:${colorOf(k)}`}></i>${k === 'checking' ? 'Checking / Debit' : accName(k)}</span>`)}</div>
        <details class="table-view"><summary>Show as table</summary><div class="scroll-x"><table class="data"><thead><tr><th>Month</th>${keys.map(k => html`<th class="r">${shortName(k)}</th>`)}<th class="r">Total</th></tr></thead>
          <tbody>${groups.map(g => html`<tr><td>${g.full}</td>${keys.map(k => html`<td class="r">${fmt(g.values[k])}</td>`)}<td class="r">${fmt(keys.reduce((a, k) => a + g.values[k], 0))}</td></tr>`)}</tbody></table></div></details>
      </div>
      <div class="chart-card">
        <div class="chart-head"><div><h3>Where the money went</h3><p>${D.monthLabel(catMk)} spending by category</p></div>
          <select style="width:auto" value=${catMk} onChange=${e => setCatMk(e.target.value)}>${Array.from({ length: 12 }, (_, i) => D.addMonths(curMk, -i)).map(m => html`<option value=${m}>${D.monthLabel(m)}</option>`)}</select></div>
        ${catTotal ? html`<div class="donut-wrap"><${Donut} items=${top} total=${catTotal} selected=${selIdx >= 0 ? selIdx : null} onSelect=${pickCat} />
          <div class="cat-list">${top.map((t, i) => html`<button type="button" class=${`cat-row${i === selIdx ? ' on' : ''}`} aria-pressed=${i === selIdx} onClick=${() => pickCat(i)}><i style=${`background:${t.color}`}></i><span>${t.name}</span><b class="num">${fmt(t.value)}</b></button>`)}</div></div>
          ${sel ? html`<div class="cat-drill">
            <div class="cat-drill-head"><i style=${`background:${sel.color}`}></i><b>${sel.name}</b><span class="muted">${catTx.length} expense${catTx.length === 1 ? '' : 's'} · ${fmt(sel.value)} in ${D.monthLabel(catMk)}</span><button type="button" class="btn sm" onClick=${() => setSelCat(null)}>Close</button></div>
            <div class="scroll-x"><table class="data"><thead><tr><th>Date</th><th>Description</th>${sel.ids.length > 1 ? html`<th>Category</th>` : null}<th class="pw">Paid with</th><th class="r">Amount</th></tr></thead>
            <tbody>${catTx.map(({ t, amount: ca, cat: cc, part }) => html`<tr class="click" tabindex="0" onClick=${() => bus.openTx(t.id)} onKeyDown=${e => { if (e.key === 'Enter') bus.openTx(t.id); }}>
              <td style="white-space:nowrap">${D.pretty(t.date)}</td><td>${txLabel(t)}${part ? html`<div class="muted" style="font-size:11.5px">${part}${ca !== t.amount ? ` \u00b7 part of ${fmt(t.amount)}` : ''}</div>` : (ca !== t.amount ? html`<div class="muted" style="font-size:11.5px">part of ${fmt(t.amount)}</div>` : null)}</td>${sel.ids.length > 1 ? html`<td>${catName(cc)}</td>` : null}<td class="pw" style="white-space:nowrap">${shortName(t.from)}</td><td class="r">${fmt(ca)}</td></tr>`)}</tbody></table></div>
            <p class="muted" style="font-size:12px;margin:6px 0 0">Click an expense to see details or change its category.</p>
          </div>` : html`<p class="muted" style="font-size:12px;margin:8px 0 0">Click a slice or a category to see its expenses.</p>`}` : html`<div class="empty">No spending recorded in ${D.monthLabel(catMk)}.</div>`}
      </div>
      <div class="chart-card">
        <div class="chart-head"><div><h3>This month vs last month</h3><p>Only shown when both months have records</p></div></div>
        <div class="insights">${ins.length ? ins.map(i => html`<div class=${`insight ${i.tone}`}><span class="ic">${i.tone === 'good' ? '↓' : i.tone === 'warn' ? '↑' : '•'}</span><span>${i.text}</span></div>`) : html`<div class="empty">Comparisons appear once you have a full previous month of records.</div>`}</div>
      </div>
    </div>
  </div></section>`;
}

/* ---------------- Calendar ---------------- */
function calendarEvents(L, state, from, to, today) {
  const ev = [];
  for (const c of L.commitments) {
    if (c.status !== 'active' || c.bucket) continue;
    if (c.dueDate && c.dueDate >= from && c.dueDate <= to) ev.push({ date: c.dueDate, kind: c.urgency === 'overdue' ? 'overdue' : 'due', title: c.name, amount: c.remaining, ref: { type: 'commitment', id: c.id } });
    for (const p of E.scheduleDates(c, from > today ? from : today, to)) if (p.date !== c.dueDate) ev.push({ date: p.date, kind: 'inst', title: `${c.name} installment`, amount: p.amount, ref: { type: 'commitment', id: c.id } });
  }
  for (const d of L.debts) if (d.status === 'open' && d.dueDate && d.dueDate >= from && d.dueDate <= to) ev.push({ date: d.dueDate, kind: 'debt', title: d.direction === 'owed' ? `${d.person} pays you` : `Repay ${d.person}`, amount: d.remaining, ref: { type: 'debt', id: d.id } });
  for (const a of state.accounts) {
    if (!E.isCredit(a.id) || a.closed) continue;
    for (let mk = D.month(from); mk <= D.month(to); mk = D.addMonths(mk, 1)) {
      if (a.statementDay) { const dd = D.nextDay(D.monthStart(mk), a.statementDay); if (dd && dd >= from && dd <= to && D.month(dd) === mk) ev.push({ date: dd, kind: 'card', title: `${shortName(a.id)} statement`, ref: { type: 'account', id: a.id } }); }
      if (a.dueDay) { const dd = D.nextDay(D.monthStart(mk), a.dueDay); if (dd && dd >= from && dd <= to && D.month(dd) === mk) ev.push({ date: dd, kind: 'card', title: `${shortName(a.id)} payment due`, amount: L.balances[a.id] > 0 ? L.balances[a.id] : null, ref: { type: 'account', id: a.id } }); }
    }
  }
  return ev.sort((a, b) => (a.date < b.date ? -1 : 1));
}
function openRef(ref) {
  if (ref.type === 'commitment') bus.openPanel('upcoming');
  else if (ref.type === 'debt') bus.openPanel('debt');
  else bus.openPanel(ref.id);
}
function CalendarSection() {
  const s = useStore();
  const L = s.L;
  const today = s.today();
  const [mk, setMk] = useState(D.month(today));
  useEffect(() => setMk(D.month(today)), [D.month(today)]);
  const start = D.monthStart(mk), end = D.monthEnd(mk);
  const firstDow = new Date(D.toUTC(start)).getUTCDay();
  const days = Number(end.slice(8));
  const ev = calendarEvents(L, s.state, start, end, today);
  const byDay = {}; for (const e of ev) (byDay[e.date] = byDay[e.date] || []).push(e);
  const overdue = L.commitments.filter(c => c.urgency === 'overdue');
  const next30 = calendarEvents(L, s.state, today, D.addDays(today, 30), today).filter(e => e.kind !== 'card' || e.amount);
  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(html`<div class="cal-day out"></div>`);
  for (let d = 1; d <= days; d++) {
    const ds = `${mk}-${String(d).padStart(2, '0')}`;
    const list = byDay[ds] || [];
    cells.push(html`<div class=${`cal-day ${ds === today ? 'today' : ''}`}><span class="dn">${d}</span>
      ${list.slice(0, 3).map(e => html`<button type="button" class=${`cal-ev ${e.kind}`} title=${`${e.title}${e.amount ? ` — ${fmt(e.amount)}` : ''}`} onClick=${() => openRef(e.ref)}>${e.title}</button>`)}
      ${list.length > 3 ? html`<span class="muted" style="font-size:10px">+${list.length - 3} more</span>` : null}</div>`);
  }
  return html`<section class="block" id="calendar"><div class="wrap">
    <div class="section-head"><div><div class="eyebrow">Upcoming expenses and calendar</div><h2 class="section-title">What is coming due</h2><p>Reminders appear 5 days before each due date. Nothing is deducted automatically.</p></div>
      <button class="btn primary" onClick=${() => bus.openForm('commitAdd')}>Add upcoming expense</button></div>
    <div class="cal-layout">
      <div class="cal">
        <div class="cal-head"><button class="btn sm" aria-label="Previous month" onClick=${() => setMk(D.addMonths(mk, -1))}>‹</button><h3>${D.monthLabel(mk)}</h3><button class="btn sm" aria-label="Next month" onClick=${() => setMk(D.addMonths(mk, 1))}>›</button></div>
        <div class="cal-grid">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => html`<div class="cal-dow">${d}</div>`)}${cells}</div>
        <div class="legend"><span><i style="background:var(--purple-soft)"></i>Due date</span><span><i style="background:var(--pink-soft)"></i>Planned installment</span><span><i style="background:var(--neg-soft)"></i>Overdue</span><span><i style="background:#F1F1F6"></i>Card dates</span><span><i style="background:var(--good-soft)"></i>Debt</span></div>
      </div>
      <div style="display:grid;gap:14px;align-content:start;min-width:0">
        ${overdue.length ? html`<div><div class="eyebrow" style="margin-bottom:8px;color:var(--neg)">Overdue</div><div style="display:grid;gap:10px">${overdue.map(c => html`<div class="item-card overdue"><div class="item-top"><div><h4>${c.name}</h4><div class="muted" style="font-size:12.5px">Was due ${D.pretty(c.dueDate)}</div></div><b class="num">${fmt(c.remaining)}</b></div>
          <div class="actions"><button class="btn primary sm" onClick=${() => bus.openForm('commitPay', { id: c.id })}>Mark paid / partial</button><button class="btn sm" onClick=${() => bus.openForm('commitEdit', { id: c.id })}>Change due date</button><button class="btn sm ghost" onClick=${() => bus.dismissFor(c.id)}>Dismiss reminder</button></div></div>`)}</div></div>` : null}
        <div><div class="eyebrow" style="margin-bottom:8px">Next 30 days</div>
          ${next30.length ? html`<div class="tx-list">${next30.map(e => html`<button type="button" class="tx" style="background:none;border:0;border-bottom:1px solid var(--line);text-align:left;width:100%" onClick=${() => openRef(e.ref)}><div><div style="font-weight:600">${e.title}</div><div class="d">${D.pretty(e.date)} · in ${D.diff(e.date, today)} days</div></div><div class="a">${e.amount ? fmt(e.amount) : ''}</div></button>`)}</div>` : html`<div class="empty">Nothing due in the next 30 days.</div>`}
        </div>
      </div>
    </div>
  </div></section>`;
}

/* ---------------- Goals ---------------- */
function GoalsSection() {
  const s = useStore();
  const L = s.L;
  const prog = g => (g.mode === 'wealthfront' ? L.balances.wealthfront : g.mode === 'available' ? L.available : g.manual || 0);
  const del = g => bus.openConfirm({ title: `Delete goal “${g.name}”?`, danger: true, confirmLabel: 'Delete goal', body: html`<p style="margin:0">Only the goal is removed. No balances change.</p>`, onConfirm: () => store.dispatch({ put: {}, del: { goals: [g.id] } }, `Deleted goal ${g.name}`) });
  return html`<section class="block" id="goals"><div class="wrap">
    <div class="section-head"><div><div class="eyebrow">Savings goals</div><h2 class="section-title">Targets, not liabilities</h2><p>Goals show progress only. They never lower your available balance.<${Help} topic="goals" /></p></div>
      <button class="btn primary" onClick=${() => bus.openForm('goal')}>New goal</button></div>
    ${s.state.goals.length ? html`<div class="goals">${s.state.goals.map(g => {
      const p = prog(g); const pct = g.target > 0 ? Math.max(0, Math.min(100, (p / g.target) * 100)) : 0;
      const daysLeft = g.targetDate ? D.diff(g.targetDate, s.today()) : null;
      const left = Math.max(0, g.target - p);
      const perMonth = daysLeft > 0 ? Math.ceil(left / Math.max(1, daysLeft / 30.44)) : null;
      return html`<div class="goal">
        <div class="item-top"><h4>${g.name}</h4><span class="pill">${g.mode === 'wealthfront' ? 'Wealthfront' : g.mode === 'available' ? 'Available' : 'Manual'}</span></div>
        <div style="display:flex;justify-content:space-between;align-items:baseline"><span class="pct">${Math.floor(pct)}%</span><span class="num muted">${fmt(p)} of ${fmt(g.target)}</span></div>
        <div class="bar"><i style=${`width:${pct}%`}></i></div>
        <div class="muted" style="font-size:13px">${left === 0 ? 'Reached. Nicely done.' : `${fmt(left)} to go${g.targetDate ? ` by ${D.pretty(g.targetDate)}` : ''}${perMonth ? ` · about ${fmt(perMonth)} a month` : daysLeft != null && daysLeft <= 0 ? ' · target date passed' : ''}`}</div>
        ${g.notes ? html`<div style="font-size:13px">${g.notes}</div>` : null}
        <div class="actions"><button class="btn sm" onClick=${() => bus.openForm('goal', { id: g.id })}>Edit</button><button class="btn sm danger" onClick=${() => del(g)}>Delete</button></div>
      </div>`; })}</div>` : html`<div class="empty">No goals yet. Your workbook’s $8,000 year-end goal can be imported from Excel, or add one here.</div>`}
  </div></section>`;
}

/* ---------------- Transaction history ---------------- */
function HistorySection() {
  const s = useStore();
  const L = s.L;
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [acct, setAcct] = useState('');
  const [month, setMonth] = useState('');
  const [limit, setLimit] = useState(60);
  useEffect(() => { bus.showHistory = (f = {}) => { setAcct(f.account || ''); setType(f.type || ''); setMonth(''); setQ(''); setLimit(60); scrollToId('history'); }; }, []);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return E.sortTx(s.state.transactions).reverse().filter(t => {
      if (type && t.type !== type) return false;
      if (acct && !(t.from === acct || t.to === acct || t.account === acct)) return false;
      if (month && !t.date.startsWith(month)) return false;
      if (needle) { const hay = `${txLabel(t)} ${t.description || ''} ${(t.items || []).map(it => `${it.description} ${catName(it.categoryId)}`).join(' ')} ${catName(t.categoryId)} ${E.TX_TYPES[t.type]} ${M.toInput(t.amount)} ${t.date}`.toLowerCase(); if (!hay.includes(needle)) return false; }
      return true;
    });
  }, [s.state.transactions, q, type, acct, month]);
  const monthsAvail = [...new Set(s.state.transactions.map(t => t.date.slice(0, 7)))].sort().reverse();
  const accountsOf = t => [t.from, t.to, t.account].filter(Boolean).map(shortName).join(' → ');
  return html`<section class="block" id="history"><div class="wrap">
    <div class="section-head"><div><div class="eyebrow">Transaction history</div><h2 class="section-title">Every entry in your ledger</h2><p>Balances are calculated from this list. Edit or delete an entry and everything after it recalculates.</p></div>
      <button class="btn" onClick=${() => offerFile(`orbit-transactions-${s.today()}.csv`, E.toCSV(s.state, L))}>Export CSV</button></div>
    <div class="filters">
      <input type="search" id="h-search" placeholder="Search description, category, amount…" value=${q} onInput=${e => setQ(e.target.value)} aria-label="Search transactions" />
      <select aria-label="Filter by type" value=${type} onChange=${e => setType(e.target.value)}><option value="">All types</option>${Object.entries(E.TX_TYPES).map(([k, l]) => html`<option value=${k}>${l}</option>`)}</select>
      <select aria-label="Filter by account" value=${acct} onChange=${e => setAcct(e.target.value)}><option value="">All accounts</option>${E.ACCOUNT_DEFS.map(a => html`<option value=${a.id}>${a.name}${isClosed(a.id) ? ' (deleted)' : ''}</option>`)}</select>
      <select aria-label="Filter by month" value=${month} onChange=${e => setMonth(e.target.value)}><option value="">All months</option>${monthsAvail.map(m => html`<option value=${m}>${D.monthLabel(m)}</option>`)}</select>
    </div>
    ${list.length ? html`<div class="ledger-card scroll-x" style="padding:6px 8px">
      <table class="data" id="tx-table"><thead><tr><th>Date</th><th>Type</th><th>Description</th><th>Accounts</th><th class="r">Amount</th><th class="r">Effect on available</th></tr></thead>
      <tbody>${list.slice(0, limit).map(t => { const imp = L.impact[t.id]; return html`<tr class="click" tabindex="0" onClick=${() => bus.openTx(t.id)} onKeyDown=${e => { if (e.key === 'Enter') bus.openTx(t.id); }}>
        <td style="white-space:nowrap">${D.pretty(t.date)}</td><td><span class="pill gray">${E.TX_TYPES[t.type]}</span></td><td style="min-width:180px">${txLabel(t)}</td><td style="white-space:nowrap">${accountsOf(t)}</td>
        <td class="r">${fmt(t.amount)}</td><td class=${`r ${imp && imp.avail < 0 ? 'neg' : ''}`}>${imp ? (imp.avail === 0 ? html`<span class="muted">none</span>` : fmt(imp.avail, { sign: true })) : ''}</td></tr>`; })}</tbody></table>
      ${list.length > limit ? html`<div style="text-align:center;padding:12px"><button class="btn sm" onClick=${() => setLimit(limit + 100)}>Show more (${list.length - limit} left)</button></div>` : null}
    </div>` : html`<div class="empty">${s.state.transactions.length ? 'No transactions match these filters.' : 'No transactions yet.'}</div>`}
  </div></section>`;
}

function TxDetail({ id, onClose }) {
  const s = useStore();
  const t = s.state.transactions.find(x => x.id === id);
  if (!t) return null;
  const imp = s.L.impact[t.id] || {};
  const cm = t.commitmentId && s.state.commitments.find(c => c.id === t.commitmentId);
  const db = t.debtId && s.state.debts.find(d => d.id === t.debtId);
  const group = t.groupId ? s.state.transactions.filter(x => x.groupId === t.groupId) : [t];
  const del = () => {
    let r;
    try { r = E.Commands.deleteTx(s.state, [t.id]); } catch (e) { store.toast(e.message, { error: true }); return; }
    let rAll = null; if (group.length > 1) { try { rAll = E.Commands.deleteTx(s.state, group.map(x => x.id)); } catch (_) {} }
    bus.openConfirm({ title: 'Delete this transaction?', danger: true, confirmLabel: 'Delete this one',
      body: html`<div style="display:grid;gap:10px"><p style="margin:0">Deleting removes it from the ledger and recalculates every balance after ${D.pretty(t.date)}. You can undo right after.</p>
        <${ImpactView} impact=${computeImpact(r.cs)} />
        ${group.length > 1 ? html`<div class="warnbox">This entry is linked to ${group.length - 1} other entr${group.length === 2 ? 'y' : 'ies'}: ${group.filter(x => x.id !== t.id).map(x => `${E.TX_TYPES[x.type]} ${fmt(x.amount)}`).join(', ')}.</div>` : null}</div>`,
      extra: rAll ? { label: `Delete all ${group.length} linked`, onClick: async () => { if (await store.dispatch(rAll.cs, rAll.summary)) onClose(); } } : null,
      onConfirm: async () => { if (await store.dispatch(r.cs, r.summary)) onClose(); } });
  };
  return html`<${Drawer} title=${txLabel(t)} sub=${E.TX_TYPES[t.type]} onClose=${onClose}>
    <div class="big-figure num">${fmt(t.amount)}</div>
    <dl class="kv">
      <dt>Date</dt><dd>${D.pretty(t.date)}</dd>
      <dt>Type</dt><dd>${E.TX_TYPES[t.type]}${t.incomeKind ? ` · ${E.INCOME_KINDS[t.incomeKind]}` : ''}</dd>
      ${t.from ? html`<dt>Source account</dt><dd>${accName(t.from)}</dd>` : null}
      ${t.to ? html`<dt>Destination account</dt><dd>${accName(t.to)}</dd>` : null}
      ${t.account ? html`<dt>Account</dt><dd>${accName(t.account)}</dd>` : null}
      ${t.type === 'expense' ? html`<dt>${Array.isArray(t.items) && t.items.length ? 'Main category' : 'Category'}</dt><dd>${catName(t.categoryId)}</dd>` : null}
      ${t.type === 'adjustment' ? html`<dt>Previous → new</dt><dd>${fmt(t.prevBalance)} → ${fmt(t.newBalance)}</dd>` : null}
      ${cm ? html`<dt>Related commitment</dt><dd>${cm.name}</dd>` : null}
      ${imp.reservedApplied ? html`<dt>Paid from reserve</dt><dd>${fmt(imp.reservedApplied)}</dd>` : null}
      ${db ? html`<dt>Related debt</dt><dd>${db.person}</dd>` : null}
      ${t.fromOpening ? html`<dt>Source</dt><dd>Counted from the starting balance</dd>` : null}
      <dt>Effect on available</dt><dd class=${imp.avail < 0 ? 'neg' : ''}>${imp.avail ? fmt(imp.avail, { sign: true }) : 'none'}</dd>
      <dt>Description</dt><dd>${t.description || '—'}</dd>
      <dt>ID</dt><dd style="font-size:11.5px">${t.id}</dd>
      <dt>Created</dt><dd>${t.createdAt ? new Date(t.createdAt).toLocaleString() : '—'}</dd>
      <dt>Last modified</dt><dd>${t.updatedAt ? new Date(t.updatedAt).toLocaleString() : '—'}</dd>
    </dl>
    ${Array.isArray(t.items) && t.items.length ? html`<div class="items-detail"><h4>Items (${t.items.length})</h4>
      <table class="data"><tbody>${t.items.map(it => html`<tr><td>${it.description || '\u2014'}<div class="muted" style="font-size:11.5px">${catName(it.categoryId || t.categoryId)}</div></td><td class="r num">${fmt(it.amount)}</td></tr>`)}
      <tr class="tot"><td><b>Total</b></td><td class="r num"><b>${fmt(t.amount)}</b></td></tr></tbody></table></div>` : null}
    ${group.length > 1 ? html`<div class="infobox">Linked with: ${group.filter(x => x.id !== t.id).map(x => html`<button class="btn sm ghost" onClick=${() => bus.openTx(x.id)}>${E.TX_TYPES[x.type]} ${fmt(x.amount)}</button>`)}</div>` : null}
    <div class="actions"><button class="btn primary sm" onClick=${() => bus.openForm('txEdit', { id: t.id })}>Edit</button><button class="btn sm danger" onClick=${del}>Delete</button></div>
  <//>`;
}

/* ==========================================================================
   MANUAL, SETTINGS, NOTIFICATIONS, APP SHELL
   ========================================================================== */
const MANUAL = [
  ['center', 'Understanding the central balance', html`
    <p>The big circle answers one question: after everything you owe on your cards and everything you have set aside, how much money is actually left?</p>
    <div class="ex">Wealthfront $10,000 + Checking $500 − Chase $600 − Apple Card $200 − Discover $100 − Upcoming $3,000 = <b>$6,600</b></div>
    <p>Click the circle to see every part of the math. Debts, savings goals, credit limits and future paychecks are left out on purpose. If the number is negative it turns red: your plans are bigger than your cash. It is never rounded up to zero.</p>
    <p>Drag any circle to rearrange the network; your layout is remembered. <b>Reset layout</b> puts them back without touching any money. Click empty space in the network for a quick-action menu (Escape closes it).</p>`],
  ['income', 'Adding income', html`
    <p>Use <b>Add income</b> (empty-space menu, the small Income circle, or Add money in an account panel). Pick what it is:</p>
    <ul><li><b>Earned income</b> — your biweekly campus paycheck. It goes into Wealthfront and counts toward monthly earned income.</li><li><b>Gift, refund, reimbursement, other</b> — kept separate, so a friend sending $50 is not counted as pay.</li></ul>
    <div class="ex">Paycheck $550 into Wealthfront → Wealthfront +$550, earned income +$550, available +$550.</div>
    <p>The date defaults to today and can be changed. Reports use the transaction date.</p>`],
  ['expenses', 'Adding expenses', html`
    <p><b>Add expense</b> asks for amount, category, payment account and optional details. The date fills in automatically.</p>
    <ul><li><b>Credit card:</b> $100 on Chase → Chase owed +$100, available −$100. Wealthfront is not touched until you pay the card.</li>
    <li><b>Debit:</b> $50 → Checking −$50, available −$50.</li><li><b>Wealthfront directly:</b> allowed, reduces Wealthfront.</li></ul>
    <p>If Checking is short, the form offers to record a transfer from Wealthfront first. Example: Checking $50, purchase $150 → optional $100 transfer, then the $150 expense. Only $150 counts as spending. Nothing transfers unless you tick the box.</p>`],
  ['transfers', 'Transferring money', html`
    <p>A transfer moves money between your own cash accounts. It is not income or spending.</p>
    <div class="ex">Wealthfront $8,000, Checking $200. Transfer $300 → Wealthfront $7,700, Checking $500. Available: unchanged.</div>
    <p>Transfers ask you to confirm. This app is a ledger: recording a transfer does not move real money between banks.</p>`],
  ['cards', 'Making credit card payments', html`
    <p>Use <b>Pay credit card</b>, choose the card and the paying account. Partial payments are fine.</p>
    <div class="ex">Wealthfront $8,000, Chase owes $500. Pay $300 → Wealthfront $7,700, Chase owes $200. Available: unchanged, because the purchases already lowered it.</div>
    <p>A payment larger than the balance is blocked unless you tick “record the extra as a credit balance”. Utilization = owed ÷ limit × 100. Available credit is shown for information and is never treated as cash. Edit limits, statement days and due days from the card’s panel.</p>`],
  ['commitments', 'Managing upcoming commitments', html`
    <p>Commitments reserve money for future obligations: rent, utilities, Airbnb, trips, planned purchases. They lower your available balance immediately and carry over every month until paid, closed or removed.</p>
    <div class="ex">Rent $695 × 12 = $8,340 reserved. Wealthfront $10,000 → available $1,660.<br />Pay $695 from Wealthfront → Wealthfront $9,305, remaining rent $7,645, available still $1,660.</div>
    <p>Paying a reserved expense never subtracts it twice. Add an optional monthly schedule to see installments on the calendar; nothing is ever charged automatically.</p>`],
  ['partial', 'Recording partial payments', html`
    <p>Pay any amount toward a commitment. It stays open until the remainder is zero or you close it.</p>
    <div class="ex">Airbnb $1,600. Pay $400 → $1,200 still reserved.</div>
    <p>If you pay less and the bill is final, tick “close it and release the unused amount”. If the real cost is higher, the form shows Expected / Actual / Difference and asks whether to update the commitment. Only the unreserved difference lowers your available balance. You can pay with any account, including a credit card: the card balance goes up and the commitment goes down, and available stays the same for the reserved part.</p>`],
  ['shared', 'Managing shared expenses', html`
    <p><b>Split a shared expense</b> records the total, your share, the other person and their share. Choose to reserve it as an upcoming expense or record that you paid it now, and optionally create a linked debt.</p>
    <div class="ex">Airbnb $1,600, your brother owes $800. Available drops by $1,600 (you are paying all of it). The $800 he owes appears under Debt and does not raise available until he pays.</div>
    <p>The app refuses to create a second debt for the same person and expense. Editing the debt later does not change the original expense.</p>`],
  ['reimbursements', 'Recording reimbursements', html`
    <p><b>Record reimbursement</b> lets you pick the person who owes you. The receiving account goes up, their debt goes down and available goes up. It is not counted as earned income.</p>
    <div class="ex">Brother sends $800 to Checking → Checking +$800, his debt $800 → $0, available +$800.</div>
    <p>Partial reimbursements work the same way, before or after you pay the original expense. If nobody recorded owes you, choose “not a recorded debt” to log a plain reimbursement deposit.</p>`],
  ['debt', 'Tracking debt', html`
    <p>The Debt circle has two lists. Following your convention, money you owe is positive and money owed to you is negative.</p>
    <p>Debts never change the central balance on their own. Money moving does: receiving a repayment adds to the account; repaying someone subtracts from the paying account (and so lowers available, because debts are kept out of the calculation).</p>
    <div class="ex">You owe Harris $262.50. Pay $100 from Checking → Checking −$100, debt $162.50, available −$100.</div>`],
  ['balances', 'Editing balances', html`
    <p>When the app and your bank disagree, open the account and choose <b>Edit balance</b>. Type the real balance; the app records a correction for the difference and keeps all history.</p>
    <div class="ex">App shows Wealthfront $8,230, bank says $8,250 → a +$20 correction is recorded with the previous balance, new balance, date and your note.</div>
    <p><b>Starting card balances as past spending.</b> A card’s starting balance is not counted as spending, because it was already owed when you began. If it was really purchases from an earlier month, open the card and choose <b>Count starting balance as spending</b>. Pick the month and amount. Today’s card balance and the central balance do not change; the purchases simply appear in that month’s spending chart.</p>
    <div class="ex">Apple Card started November at $921.62 → count $921.62 as October spending. October’s Apple Card bar shows $921.62; Apple Card still owes $921.62. Paying the card later never removes the purchases from the chart.</div>`],
  ['rollover', 'Understanding monthly rollovers', html`
    <p>The month is read from today’s date, so on December 1 the overview simply shows December. There is no rollover button.</p>
    <ul><li><b>Carried forward:</b> every account balance, card balance, debt, commitment, goal, limit and setting (they come from the full ledger).</li><li><b>Starts at zero:</b> monthly earned income, spending, card purchases and debit purchases.</li></ul>
    <p>Nothing is deleted or copied, so reopening the app never duplicates anything. Each month’s summary reconciles: starting available + income − new spending − new commitments ± corrections = ending available. Card payments, transfers and payments from reserves are listed separately because they do not change available money.</p>`],
  ['history-edit', 'Editing previous months', html`
    <p>Pick any past month in the overview to see its starting and ending balances, income, spending, card purchases, transfers and reserves.</p>
    <p>To fix a mistake, open the entry in Transaction History and choose Edit or Delete. Everything after it is recalculated, because balances are always derived from the ledger.</p>
    <div class="ex">September groceries were $100 but should be $30 → edit it, and September, October and today’s balances all rise by $70.</div>`],
  ['graphs', 'Understanding graphs', html`
    <ul><li><b>Wealthfront savings:</b> your recorded balance for this month, six months, or this year.</li><li><b>Available money after commitments:</b> the central number over time. It is not net worth.</li>
    <li><b>Spending by card and debit:</b> purchases in the month they happened; card payments are not counted again.</li><li><b>Where the money went:</b> spending by category.</li><li><b>This month vs last month:</b> only shown when both months have records.</li></ul>
    <p>Hover or tap a chart to read exact values. “Show as table” lists the numbers.</p>`],
  ['goals', 'Managing savings goals', html`
    <p>Create a goal with a name, target, date and notes. Progress can follow your Wealthfront balance, your available balance, or an amount you update yourself.</p>
    <div class="ex">Goal $8,000 by Dec 31, Wealthfront $6,500 → 81%, $1,500 to go, about $750 a month.</div>
    <p>Goals never reduce the central balance. They are targets, not bills.</p>`],
  ['import', 'Importing Excel data', html`
    <p>Settings → <b>Import from Excel</b>. Choose Monthly_Budget.xlsx. The app reads “Mike Personal Monthly Budge” and shows what it found with the cell it came from and why it might be wrong.</p>
    <ul><li>Uncertain values (balances from the start of October, debts with unclear signs, planned trips) start unticked.</li><li>Edit any amount, tick what you want, set the “as of” date, then confirm.</li>
    <li>If you already have records, imported balances are saved as corrections, or you can choose to replace everything.</li></ul>
    <p>You can also skip Excel and type balances yourself with <b>Enter balances manually</b>.</p>`],
  ['export', 'Exporting backups', html`
    <p>Settings → <b>Export complete backup</b> saves one file with accounts, transactions, commitments, debts, goals, categories, settings and history, stamped with the time and a format version. <b>Export CSV</b> saves the transaction list for spreadsheets.</p>
    <p>In the standalone Orbit Ledger page, data lives in that browser only, so clearing site data or switching devices starts empty. Inside AURA’s Money tab, records sync privately to your AURA account across your devices. Either way, a backup file is a good safety copy.</p>`],
  ['restore', 'Restoring financial records', html`
    <p>Settings → <b>Restore backup</b>. The file is checked first: format, version, broken account links and invalid amounts are reported and nothing changes if it fails.</p>
    <p>If it passes, you see what it contains and when it was made, then confirm. Restoring replaces all current records in this mode.</p>`],
];

function ManualSection() {
  const [open, setOpen] = useState({ center: true });
  const [flash, setFlash] = useState(null);
  useEffect(() => {
    bus.openManual = (slug) => {
      bus.closeAll && bus.closeAll();
      setOpen(o => ({ ...o, [slug]: true }));
      setFlash(slug);
      setTimeout(() => scrollToId(`manual-${slug}`), 60);
      setTimeout(() => setFlash(null), 1800);
    };
  }, []);
  return html`<section class="block" id="manual"><div class="wrap">
    <div class="section-head"><div><div class="eyebrow">User manual</div><h2 class="section-title">How everything works</h2><p>Plain explanations with real numbers. The <span class="help" style="display:inline-grid">?</span> icons around the app open the matching topic here.</p></div>
      <div class="actions"><button class="btn sm" onClick=${() => setOpen(Object.fromEntries(MANUAL.map(m => [m[0], true])))}>Expand all</button><button class="btn sm ghost" onClick=${() => setOpen({})}>Collapse all</button></div></div>
    <div class="manual">
      <nav class="manual-toc" aria-label="Manual topics">${MANUAL.map(([slug, title], i) => html`<button type="button" onClick=${() => bus.openManual(slug)}>${i + 1}. ${title}</button>`)}</nav>
      <div>${MANUAL.map(([slug, title, body], i) => html`<div class=${`man-item ${flash === slug ? 'flash' : ''}`} id=${`manual-${slug}`}>
        <button type="button" aria-expanded=${!!open[slug]} onClick=${() => setOpen({ ...open, [slug]: !open[slug] })}><span><span class="n">${String(i + 1).padStart(2, '0')}</span>${title}</span><span aria-hidden="true">${open[slug] ? '−' : '+'}</span></button>
        ${open[slug] ? html`<div class="body">${body}</div>` : null}
      </div>`)}</div>
    </div>
  </div></section>`;
}

/* ---------------- Excel import review ---------------- */
let xlsxLoading = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (xlsxLoading) return xlsxLoading;
  xlsxLoading = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    sc.onload = () => res(window.XLSX);
    sc.onerror = () => { xlsxLoading = null; rej(new Error('Could not load the spreadsheet reader. Check your connection and try again.')); };
    document.head.appendChild(sc);
  });
  return xlsxLoading;
}
function ImportReview({ data, onClose }) {
  const s = useStore();
  const [items, setItems] = useState(data.items.map(i => ({ ...i, amountText: i.amount != null ? M.toInput(i.amount) : '' })));
  const [asOf, setAsOf] = useState(s.today());
  const has = s.state.transactions.length > 0;
  const [mode, setMode] = useState('add');
  const [step, setStep] = useState('review');
  const [busy, setBusy] = useState(false);
  const upd = (key, p) => setItems(prev => prev.map(i => (i.key === key ? { ...i, ...p } : i)));
  let built = null, error = null;
  try {
    const final = items.map(i => { if (!i.include || i.kind === 'statementDay') return i; const a = M.parse(i.amountText); if (a == null) throw new E.FinError(`Check the amount for ${i.label}`); return { ...i, amount: a }; });
    if (!D.valid(asOf)) throw new E.FinError('Enter a valid “as of” date');
    if (final.some(i => i.include)) built = ExcelImporter.buildImport(s.state, final, { asOf, mode });
  } catch (e) { error = e.message; }
  const L1 = built ? E.ledger(built.finalState, { today: s.today() }) : null;
  const go = async () => {
    if (!built || busy) return; setBusy(true);
    const ok = mode === 'replace' ? await store.replaceAll(built.finalState, 'Excel data imported (records replaced)') : await store.dispatch(built.cs, 'Excel data imported');
    setBusy(false); if (ok) onClose();
  };
  const groups = [['balance', 'Account balances'], ['limit', 'Credit limits'], ['statementDay', 'Statement days'], ['commitment', 'Upcoming expenses'], ['debt', 'Debts'], ['goal', 'Savings goal']];
  return html`<${Modal} wide title=${`Review import — ${data.sheet}`} onClose=${onClose} foot=${step === 'review'
    ? html`<button class="btn ghost" onClick=${onClose}>Cancel</button><button class="btn primary" disabled=${!built} onClick=${() => setStep('confirm')}>Review ${items.filter(i => i.include).length} selected</button>`
    : html`<button class="btn ghost" onClick=${() => setStep('review')} disabled=${busy}>Back</button><button class="btn primary" id="import-confirm" disabled=${busy} onClick=${go}>${mode === 'replace' ? 'Replace and import' : 'Confirm import'}</button>`}>
    ${step === 'review' ? html`
      <div class="warnbox">Nothing is imported until you confirm. Unticked rows are values I could not confirm from the sheet — correct them to today’s figures before ticking. Your instructions take priority over the sheet’s labels.</div>
      <div class="grid2">
        <${Field} label="Balances are as of"><input type="date" value=${asOf} onInput=${e => setAsOf(e.target.value)} /><//>
        ${has ? html`<${Field} label="You already have records"><select value=${mode} onChange=${e => setMode(e.target.value)}><option value="add">Add to existing (balances become corrections)</option><option value="replace">Replace all current records</option></select><//>` : html`<div></div>`}
      </div>
      ${groups.map(([kind, title]) => { const rows = items.filter(i => i.kind === kind); if (!rows.length) return null; return html`<div><div class="eyebrow" style="margin:6px 0">${title}</div><div class="scroll-x"><table class="data import-table"><tbody>
        ${rows.map(i => html`<tr><td style="width:28px"><input type="checkbox" aria-label=${`Import ${i.label}`} checked=${i.include} onChange=${e => upd(i.key, { include: e.target.checked })} /></td>
          <td style="min-width:200px">${kind === 'commitment' ? html`<input type="text" value=${i.name} onInput=${e => upd(i.key, { name: e.target.value })} />` : kind === 'debt' ? html`<div style="display:grid;gap:6px"><input type="text" value=${i.person} onInput=${e => upd(i.key, { person: e.target.value })} /><select value=${i.direction} onChange=${e => upd(i.key, { direction: e.target.value })}><option value="owed">They owe me</option><option value="owe">I owe them</option></select></div>` : html`<b>${i.label}</b>`}
            <div class="src">${i.source}</div></td>
          <td style="width:130px">${kind === 'statementDay' ? html`<input type="number" min="1" max="31" value=${i.day} onInput=${e => upd(i.key, { day: Number(e.target.value) })} />` : html`<div class="money-wrap"><input type="text" class="money" value=${i.amountText} onInput=${e => upd(i.key, { amountText: e.target.value })} /></div>`}
            ${kind === 'commitment' ? html`<input type="date" style="margin-top:6px" value=${i.dueDate} onInput=${e => upd(i.key, { dueDate: e.target.value })} aria-label="Due date" />` : null}</td>
          <td class="flag">${i.flag}</td></tr>`)}
      </tbody></table></div></div>`; })}
      ${data.ignored.length ? html`<details><summary class="muted" style="cursor:pointer">Not imported (${data.ignored.length})</summary><ul style="font-size:13px;color:var(--ink-2)">${data.ignored.map(x => html`<li>${x}</li>`)}</ul></details>` : null}
      ${error ? html`<div class="err">${error}</div>` : null}`
    : html`<div class="infobox">${mode === 'replace' ? 'All current records in this mode will be replaced by the selected values.' : 'The selected values will be added to your records.'}</div>
      ${L1 ? html`<div class="impact">${E.ACCOUNT_DEFS.filter(a => !isClosed(a.id) || L1.balances[a.id]).map(a => html`<div class="row"><span>${a.name}${a.kind === 'credit' ? ' owed' : ''}</span><b class="num">${fmt(L1.balances[a.id])}</b></div>`)}
        <div class="row"><span>Upcoming reserved</span><b class="num">${fmt(L1.reserved)}</b></div>
        <div class="row center-row"><span>Available after commitments</span><b class=${`num ${L1.available < 0 ? 'neg' : ''}`}>${fmt(L1.available)}</b></div></div>` : null}`}
  <//>`;
}

/* ---------------- Settings ---------------- */
function SettingsSection() {
  const s = useStore();
  const [newCat, setNewCat] = useState('');
  const [names, setNames] = useState({});
  const [restore, setRestore] = useState(null);
  const [importErr, setImportErr] = useState(null);
  const [loadingX, setLoadingX] = useState(false);
  const xRef = useRef(), bRef = useRef();
  const ui = s.uiMeta();
  const cats = s.state.categories.filter(c => !c.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const exportBackup = () => offerFile(`orbit-ledger-backup-${s.mode}-${s.today()}.json`, JSON.stringify(E.makeBackup(s.state), null, 1));
  const onExcel = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    setImportErr(null); setLoadingX(true);
    try {
      const X = await loadXLSX();
      const buf = await readFileAs(f, 'buffer');
      const wb = X.read(buf, { type: 'array', cellFormula: true });
      const data = ExcelImporter.extract(wb, X, s.today());
      if (!data.items.length) throw new Error('No recognisable budget sections were found in this workbook.');
      bus.openImport(data);
    } catch (err) { setImportErr(err.message || String(err)); }
    finally { setLoadingX(false); }
  };
  const onBackup = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const obj = JSON.parse(await readFileAs(f, 'text')); setRestore({ name: f.name, ...E.readBackup(obj) }); }
    catch (err) { setRestore({ name: f.name, errors: [`The file is not valid JSON: ${err.message}`] }); }
  };
  const addCat = () => { const n = newCat.trim(); if (!n) return; if (s.state.categories.some(c => !c.archived && c.name.toLowerCase() === n.toLowerCase())) { store.toast('That category already exists', { error: true }); return; } store.dispatch({ put: { categories: [{ id: E.uid('cat'), name: n, archived: false, order: s.state.categories.length }] } }, `Added category ${n}`); setNewCat(''); };
  const renameCat = c => { const n = (names[c.id] ?? c.name).trim(); if (!n || n === c.name) return; store.dispatch({ put: { categories: [{ ...c, name: n }] } }, `Renamed ${c.name} to ${n}`); };
  const removeCat = c => bus.openConfirm({ title: `Remove “${c.name}”?`, confirmLabel: 'Remove category', body: html`<p style="margin:0">It disappears from the pickers. Existing transactions keep showing “${c.name}”.</p>`, onConfirm: () => store.dispatch({ put: { categories: [{ ...c, archived: true }] } }, `Removed category ${c.name}`) });
  const persist = async () => { try { const ok = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; store.toast(ok ? 'The browser agreed to keep this data unless you clear it' : 'The browser did not grant persistent storage here. Keep exporting backups.'); } catch (_) { store.toast('Persistent storage is not available here'); } };
  const reset = () => bus.openConfirm({ title: `Erase all ${s.mode === 'demo' ? 'demo' : 'real'} data?`, danger: true, confirmLabel: 'Erase everything',
    body: html`<p style="margin:0">Every account, transaction, commitment, debt, goal and setting in ${s.mode === 'demo' ? 'demo mode' : 'your real data'} is deleted${s.adapter && s.adapter.kind === 'cloud' ? ' from every device' : ' from this browser'}. Export a backup first if you might need it. This cannot be undone.</p>`,
    onConfirm: async () => { await store.adapter.clear(); await store.boot(s.mode); store.toast('All data erased'); } });
  return html`<section class="block" id="settings"><div class="wrap">
    <div class="section-head"><div><div class="eyebrow">Settings and data</div><h2 class="section-title">Your records, your control</h2><p>${s.adapter && s.adapter.kind === 'cloud' ? 'Synced privately to your AURA account, so your devices show the same numbers. Nobody else who opens this page can see it.' : s.adapter && s.adapter.kind === 'indexeddb' ? 'Everything is stored in this browser only (IndexedDB). Nothing is sent anywhere.' : 'Stored only in temporary memory right now.'}</p></div></div>
    <div class="settings">
      <div class="panel">
        <h3>Backups</h3>
        <p>${s.adapter && s.adapter.kind === 'cloud' ? 'Your records sync to your account. A backup file is still a good safety copy.' : 'Browser storage can be cleared, so export a backup regularly.'}<${Help} topic="export" /></p>
        <div class="actions"><button class="btn primary" onClick=${exportBackup}>Export complete backup</button><button class="btn" onClick=${() => bRef.current.click()}>Restore backup</button><button class="btn" onClick=${() => offerFile(`orbit-transactions-${s.today()}.csv`, E.toCSV(s.state, s.L))}>Export CSV</button></div>
        <input type="file" accept=".json,application/json" hidden ref=${bRef} onChange=${onBackup} />
        ${s.adapter && s.adapter.kind === 'indexeddb' ? html`<button class="btn sm ghost" style="justify-self:start" onClick=${persist}>Ask the browser to keep this data</button>` : null}
      </div>
      <div class="panel">
        <h3>Starting data</h3>
        <p>Import your Monthly_Budget.xlsx for review, or type balances yourself.<${Help} topic="import" /></p>
        <div class="actions"><button class="btn primary" disabled=${loadingX} onClick=${() => xRef.current.click()}>${loadingX ? 'Reading…' : 'Import from Excel'}</button><button class="btn" onClick=${() => bus.openForm('setup')}>Enter balances manually</button></div>
        <input type="file" accept=".xlsx,.xlsm,.xls" hidden ref=${xRef} onChange=${onExcel} />
        ${importErr ? html`<div class="err">${importErr}</div>` : null}
      </div>
      <div class="panel">
        <h3>Mode</h3>
        <p>${s.mode === 'demo' ? 'You are in demonstration mode. Its sample records live in a separate database and never touch your real data.' : 'You are using your real records. Demonstration mode opens a separate sample database.'}</p>
        <div class="actions">${s.mode === 'demo' ? html`<button class="btn primary" onClick=${() => store.boot('real')}>Switch to my real data</button><button class="btn" onClick=${async () => { await store.adapter.clear(); await store.boot('demo'); }}>Reset demo data</button>` : html`<button class="btn" onClick=${() => store.boot('demo')}>Open demonstration mode</button>`}</div>
      </div>
      <div class="panel">
        <h3>Credit cards</h3>
        ${openCards().map(id => { const a = s.state.accounts.find(x => x.id === id) || {}; return html`<div class="item-top" style="align-items:center"><div><b>${accName(id)}</b><div class="muted" style="font-size:12.5px">Limit ${a.creditLimit != null ? fmt(a.creditLimit) : 'not set'} · statement ${a.statementDay ? `day ${a.statementDay}` : '—'} · due ${a.dueDay ? `day ${a.dueDay}` : '—'}</div></div><div class="actions" style="margin:0"><button class="btn sm" onClick=${() => bus.openForm('cardSettings', { id })}>Edit</button><button class="btn sm danger" aria-label=${`Delete ${accName(id)}`} onClick=${() => bus.openForm('cardDelete', { id })}>Delete</button></div></div>`; })}
        ${cardIds().filter(isClosed).length ? html`<div class="muted" style="font-size:12.5px;margin-top:10px">Deleted cards (their past purchases and payments stay in your history)</div>${cardIds().filter(isClosed).map(id => html`<div class="item-top" style="align-items:center"><div><b style="opacity:.7">${accName(id)}</b></div><button class="btn sm" onClick=${() => bus.openForm('cardDelete', { id, restore: true })}>Bring back</button></div>`)}` : null}
      </div>
      <div class="panel">
        <h3>Expense categories</h3>
        <div style="display:grid;gap:8px;max-height:320px;overflow-y:auto;padding-right:4px">${cats.map(c => html`<div class="cat-row"><input type="text" aria-label=${`Rename ${c.name}`} value=${names[c.id] ?? c.name} onInput=${e => { const val = e.target.value; setNames(p => ({ ...p, [c.id]: val })); }} onBlur=${() => renameCat(c)} onKeyDown=${e => { if (e.key === 'Enter') e.target.blur(); }} /><button class="btn sm danger" onClick=${() => removeCat(c)} aria-label=${`Remove ${c.name}`}>Remove</button></div>`)}</div>
        <div class="cat-row"><input type="text" placeholder="New category" value=${newCat} onInput=${e => setNewCat(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter') addCat(); }} /><button class="btn sm" onClick=${addCat}>Add</button></div>
      </div>
      <div class="panel">
        <h3>Reminders and date</h3>
        <p>Reminders appear 5 days before due dates. ${Object.keys(ui.dismissed || {}).length} dismissed.</p>
        <div class="actions"><button class="btn sm" onClick=${() => store.saveUi({ dismissed: {} })}>Show dismissed reminders again</button></div>
        <${Field} label="Test date (leave empty to use today)" hint="For checking month changes and reminders. Real records keep their own dates."><div class="cat-row"><input type="date" id="date-override" value=${ui.dateOverride || ''} onInput=${e => store.saveUi({ dateOverride: e.target.value || null })} /><button class="btn sm" onClick=${() => store.saveUi({ dateOverride: null })}>Use today</button></div><//>
      </div>
      <div class="panel" style="border-color:#F5C7CD">
        <h3>Erase data</h3>
        <p>Deletes everything in the current mode from this browser.</p>
        <div class="actions"><button class="btn danger" onClick=${reset}>Erase all ${s.mode === 'demo' ? 'demo' : ''} data</button></div>
      </div>
    </div>
    ${restore ? html`<${Modal} title="Restore backup" onClose=${() => setRestore(null)} foot=${restore.errors.length ? html`<button class="btn" onClick=${() => setRestore(null)}>Close</button>` : html`<button class="btn ghost" onClick=${() => setRestore(null)}>Cancel</button><button class="btn danger solid" id="restore-confirm" onClick=${async () => { if (await store.replaceAll(restore.data, 'Backup restored')) setRestore(null); }}>Replace current records</button>`}>
      ${restore.errors.length ? html`<div class="err">This backup cannot be restored. Nothing was changed.<ul style="margin:6px 0 0;padding-left:18px">${restore.errors.map(e => html`<li>${e}</li>`)}</ul></div>`
        : html`<div class="infobox">Backup from ${new Date(restore.exportedAt).toLocaleString()} passed every check.</div>
          <dl class="kv"><dt>Transactions</dt><dd>${restore.data.transactions.length}</dd><dt>Commitments</dt><dd>${restore.data.commitments.length}</dd><dt>Debts</dt><dd>${restore.data.debts.length}</dd><dt>Goals</dt><dd>${restore.data.goals.length}</dd><dt>Categories</dt><dd>${restore.data.categories.length}</dd>
            <dt>Available after commitments</dt><dd>${fmt(E.ledger(restore.data, { today: s.today() }).available)}</dd></dl>
          <div class="warnbox">Restoring replaces all current ${s.mode === 'demo' ? 'demo' : 'real'} records (${s.state.transactions.length} transactions).</div>`}
    <//>` : null}
  </div></section>`;
}

/* ---------------- Notifications ---------------- */
function activeNotices() {
  const ui = store.uiMeta();
  return E.notifications(store.state, store.L, store.today()).filter(n => !(ui.dismissed || {})[n.key]);
}
function dismissNotice(n) { store.saveUi({ dismissed: { ...(store.uiMeta().dismissed || {}), [n.key]: true } }); }
bus.dismissFor = id => { const add = {}; for (const n of E.notifications(store.state, store.L, store.today())) if (n.ref.id === id) add[n.key] = true; store.saveUi({ dismissed: { ...(store.uiMeta().dismissed || {}), ...add } }); };
function NoticeList({ list, onClose }) {
  if (!list.length) return html`<div class="empty" style="padding:16px">No reminders right now.</div>`;
  return list.map(n => html`<div class=${`notice ${n.kind}`}>
    <span class="t">${n.title}</span><b class="num">${fmt(n.amount)}</b>
    <span class="when">${n.kind === 'overdue' ? html`<b style="color:var(--neg)">Overdue by ${-n.days} day${n.days === -1 ? '' : 's'}</b>` : n.days === 0 ? 'Due today' : `Due in ${n.days} day${n.days === 1 ? '' : 's'}`} · ${D.pretty(n.date)}</span>
    <div class="acts">
      ${n.ref.type === 'commitment' ? html`<button class="btn sm primary" onClick=${() => { onClose && onClose(); bus.openForm('commitPay', { id: n.ref.id }); }}>Record payment</button><button class="btn sm" onClick=${() => { onClose && onClose(); bus.openForm('commitEdit', { id: n.ref.id }); }}>Change date</button>` : null}
      ${n.ref.type === 'account' ? html`<button class="btn sm primary" onClick=${() => { onClose && onClose(); bus.openForm('payCard', { to: n.ref.id }); }}>Pay card</button>` : null}
      ${n.ref.type === 'debt' ? html`<button class="btn sm primary" onClick=${() => { onClose && onClose(); bus.openForm('debtSettle', { id: n.ref.id }); }}>Settle</button>` : null}
      <button class="btn sm ghost" onClick=${() => dismissNotice(n)}>Dismiss</button>
    </div>
  </div>`);
}

/* ---------------- Onboarding ---------------- */
function Onboarding({ onClose }) {
  return html`<${Modal} title="Welcome, Mike" onClose=${onClose}>
    <p style="margin:0;color:var(--ink-2)">Your ledger is empty. Choose how to start. Real balances are only created from values you confirm.</p>
    ${EMBED ? html`<div class="infobox"><b>Already using Orbit Ledger?</b> Open it, go to Settings → Export complete backup, then come back here and choose <b>Restore a backup</b>. Everything moves over, and from then on it syncs across your devices.</div>` : null}
    <div class="onboard-options">
      <button type="button" onClick=${() => { onClose(); bus.openForm('setup'); }}><b>Enter balances manually</b><span>Type today’s Wealthfront, Checking and card balances.</span></button>
      <button type="button" onClick=${() => { onClose(); scrollToId('settings'); setTimeout(() => { const b = [...$qa('#settings .btn')].find(x => x.textContent.includes('Import from Excel')); b && b.focus(); }, 500); }}><b>Import from Excel</b><span>Review values from Monthly_Budget.xlsx before anything is saved.</span></button>
      <button type="button" onClick=${() => { onClose(); store.boot('demo'); }}><b>Try demonstration mode</b><span>Explore with clearly labeled sample data in a separate database.</span></button>
      <button type="button" onClick=${() => { onClose(); scrollToId('settings'); }}><b>Restore a backup</b><span>Load a backup file you exported earlier.</span></button>
    </div>
  <//>`;
}

/* ---------------- App shell ---------------- */
const SECTIONS = [['network', 'Network'], ['overview', 'Overview'], ['analytics', 'Analytics'], ['calendar', 'Calendar'], ['goals', 'Goals'], ['history', 'History'], ['manual', 'Manual'], ['settings', 'Settings']];
function App() {
  const s = useStore();
  const [form, setForm] = useState(null);
  const [panel, setPanel] = useState(null);
  const [breakdown, setBreakdown] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [txId, setTxId] = useState(null);
  const [importData, setImportData] = useState(null);
  const [bell, setBell] = useState(false);
  const [startNotice, setStartNotice] = useState(true);
  const [onboard, setOnboard] = useState(false);
  const [active, setActive] = useState('network');
  useEffect(() => {
    const clearToasts = () => { if (store.toasts.length) { store.toasts = []; store.emit(); } };
    bus.openForm = (kind, prefill = {}) => { clearToasts(); setForm({ kind, prefill, key: Math.random() }); };
    bus.openPanel = id => { setTxId(null); setPanel(id); };
    bus.openBreakdown = () => setBreakdown(true);
    bus.openConfirm = c => { clearToasts(); setConfirm({ ...c, key: Math.random() }); };
    bus.openTx = id => { setPanel(null); setTxId(id); };
    bus.openImport = d => { clearToasts(); setImportData(d); };
    bus.closeAll = () => { setForm(null); setPanel(null); setBreakdown(false); setTxId(null); setBell(false); };
  }, []);
  useEffect(() => { if (s.ready && s.mode === 'real' && !s.settings().initialized && !s.state.transactions.length) setOnboard(true); }, [s.ready, s.mode]);
  // Follow the calendar: re-evaluate the month and reminders when the local date changes.
  useEffect(() => { let last = D.fromLocal(); const t = setInterval(() => { const now = D.fromLocal(); if (now !== last) { last = now; store.recompute(); store.emit(); } }, 30000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!s.ready) return;
    const io = new IntersectionObserver(ents => { const vis = ents.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (vis) setActive(vis.target.id); }, { rootMargin: '-40% 0px -55% 0px' });
    for (const [id] of SECTIONS) { const el = $id(id); if (el) io.observe(el); }
    return () => io.disconnect();
  }, [s.ready]);
  // Global undo shortcut.
  useEffect(() => { const k = e => { if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !(isEl(evTarget(e)) && evTarget(e).closest('input,textarea,select')) && !$q('.modal') && (!EMBED || EMBED.isVisible())) { e.preventDefault(); store.undo(); } }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, []);
  if (!s.ready) return html`<div class="loading">OPENING YOUR LEDGER…</div>`;
  const notices = activeNotices();
  const today = s.today();
  const F = form && FORMS[form.kind];
  const undoTop = s.undoStack[s.undoStack.length - 1];
  return html`<div>
    ${s.mode === 'demo' ? html`<div class="demo-banner">DEMONSTRATION MODE — sample data only, stored separately from your real records. <button class="btn sm" style="margin-left:8px" onClick=${() => store.boot('real')}>Back to my data</button></div>` : null}
    ${s.storageError ? html`<div class="storage-banner">${s.storageError}</div>` : null}
    <header class="nav"><div class="wrap nav-inner">
      <div class="brand"><span class="brand-mark" aria-hidden="true"></span><span class="full">${EMBED ? 'Money' : 'Orbit Ledger'}</span></div>
      <nav class="nav-links" aria-label="Sections">${SECTIONS.map(([id, l]) => html`<button type="button" class=${active === id ? 'on' : ''} onClick=${() => scrollToId(id)}>${l}</button>`)}</nav>
      <div class="nav-tools">
        ${s.mode === 'demo' ? html`<span class="mode-chip">DEMO</span>` : null}
        <button class="icon-btn" aria-label=${undoTop ? `Undo: ${undoTop.label}` : 'Nothing to undo'} title=${undoTop ? `Undo: ${undoTop.label}` : 'Nothing to undo'} disabled=${!undoTop} onClick=${() => store.undo()}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg></button>
        <button class="icon-btn" id="bell" aria-label=${`Reminders: ${notices.length}`} onClick=${() => { setBell(!bell); setStartNotice(false); }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
          ${notices.length ? html`<span class="badge">${notices.length}</span>` : null}</button>
      </div>
    </div></header>
    ${(bell || (startNotice && notices.length > 0 && !onboard)) ? html`<div class="notice-pop" role="dialog" aria-label="Reminders">
      <div class="item-top" style="align-items:center"><b>${bell ? 'Reminders' : `You have ${notices.length} reminder${notices.length > 1 ? 's' : ''}`}</b><button class="close-x" aria-label="Close reminders" onClick=${() => { setBell(false); setStartNotice(false); }}>×</button></div>
      <${NoticeList} list=${notices} onClose=${() => { setBell(false); setStartNotice(false); }} />
    </div>` : null}
    <main>
      <section id="network" class="hero"><div class="wrap">
        <div class="hero-top"><span class="today">${D.monthLabel(D.month(today)).toUpperCase()} · ${D.pretty(today)}${s.uiMeta().dateOverride ? ' (test date)' : ''}</span>
          <span class="hero-tools"><span class="muted" style="font-size:13px">Click the center for the full calculation<${Help} topic="center" /></span>
          <button class="btn sm" onClick=${() => { const k = window.innerWidth < 640 ? 'layoutMobile' : 'layout'; store.saveUi({ [k]: null }); store.toast('Layout reset'); }}>Reset layout</button></span></div>
        <${Safe} name="network"><${Network} /><//>
        <div class="quick-row">${MENU_ITEMS.map(([k, l]) => html`<button class="btn sm" onClick=${() => bus.openForm(k)}>${l}</button>`)}</div>
      </div></section>
      <${Safe} name="Overview"><${Overview} /><//>
      <${Safe} name="Analytics"><${Analytics} /><//>
      <${Safe} name="CalendarSection"><${CalendarSection} /><//>
      <${Safe} name="GoalsSection"><${GoalsSection} /><//>
      <${Safe} name="HistorySection"><${HistorySection} /><//>
      <${Safe} name="ManualSection"><${ManualSection} /><//>
      <${Safe} name="SettingsSection"><${SettingsSection} /><//>
    </main>
    <footer class="foot wrap">${s.adapter && s.adapter.kind === 'cloud' ? 'Your finances sync privately to your AURA account.' : 'Orbit Ledger records your finances in this browser.'} It is a ledger, not a bank: nothing here moves real money.</footer>
    ${panel === 'upcoming' ? html`<${Safe} onError=${() => setPanel(null)}><${UpcomingPanel} onClose=${() => setPanel(null)} /><//>` : panel === 'debt' ? html`<${Safe} onError=${() => setPanel(null)}><${DebtPanel} onClose=${() => setPanel(null)} /><//>` : panel ? html`<${Safe} key=${panel} onError=${() => setPanel(null)}><${AccountPanel} id=${panel} onClose=${() => setPanel(null)} /><//>` : null}
    ${txId ? html`<${Safe} key=${txId} onError=${() => setTxId(null)}><${TxDetail} id=${txId} onClose=${() => setTxId(null)} /><//>` : null}
    ${breakdown ? html`<${Safe} onError=${() => setBreakdown(false)}><${Breakdown} onClose=${() => setBreakdown(false)} /><//>` : null}
    ${F ? html`<${Safe} key=${form.key} onError=${() => setForm(null)}><${F} prefill=${form.prefill} onClose=${() => setForm(null)} /><//>` : null}
    ${importData ? html`<${Safe} onError=${() => setImportData(null)}><${ImportReview} data=${importData} onClose=${() => setImportData(null)} /><//>` : null}
    ${onboard ? html`<${Onboarding} onClose=${() => setOnboard(false)} />` : null}
    ${confirm ? html`<${Safe} key=${confirm.key} onError=${() => setConfirm(null)}><${ConfirmDialog} ...${confirm} onClose=${() => setConfirm(null)} /><//>` : null}
    <div class="toasts" aria-live="polite">${s.toasts.map(t => html`<div class=${`toast ${t.error ? 'error' : ''}`}><span>${t.msg}</span>${t.undo && s.undoStack.length ? html`<button onClick=${() => store.undo()}>Undo</button>` : null}</div>`)}</div>
  </div>`;
}

/* ---------------- Mounting (standalone page or a tab inside AURA) ---------------- */
function summary() {
  if (!store.ready) return { ready: false };
  const L = store.L, today = store.today();
  const cards = openCards().map(id => { const a = store.state.accounts.find(x => x.id === id) || {}; return { id, name: accName(id), owed: L.balances[id], util: a.creditLimit ? Math.round((L.balances[id] / a.creditLimit) * 1000) / 10 : null }; });
  const due = calendarEvents(L, store.state, today, D.addDays(today, 7), today).filter(e => e.amount).map(e => ({ ...e, days: D.diff(e.date, today) }));
  const overdue = L.commitments.filter(c => c.urgency === 'overdue').map(c => ({ title: c.name, amount: c.remaining, date: c.dueDate, days: c.daysLeft, kind: 'overdue' }));
  return { ready: true, mode: store.mode, storageError: store.storageError, initialized: !!store.state.transactions.length,
    available: L.available, cash: L.balances.wealthfront + L.balances.checking, wealthfront: L.balances.wealthfront, checking: L.balances.checking,
    cardsOwed: cards.reduce((a, c) => a + c.owed, 0), cards, reserved: L.reserved, due: [...overdue, ...due], notices: activeNotices().length, fmt: c => fmt(c), pretty: D.pretty };
}
function mount(el, opts = {}) {
  if (opts.root) ROOT = opts.root;
  EMBED = opts.embed || null;
  render(html`<${App} />`, el);
  store.boot(lsGet('orbit-mode') === 'demo' ? 'demo' : 'real');
}
window.OrbitMoney = { mount, summary, subscribe: fn => store.subscribe(fn), openForm: (k, p) => bus.openForm && bus.openForm(k, p || {}), _debug: { store, bus, FORMS } };

})();
