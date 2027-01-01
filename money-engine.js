/* ==========================================================================
   ORBIT LEDGER — FINANCIAL ENGINE
   Pure functions only. No DOM, no storage. Every amount is an integer number
   of cents. Account balances are never stored: they are derived by replaying
   the transaction ledger in order (date, then seq).
   ========================================================================== */
(function (root) {
  'use strict';

  const SCHEMA_VERSION = 1;

  /* ---------------- Money ---------------- */
  /** Evaluate "12.50 + 8.25 + 3", "3 x 4.99", "(20+5)/2" to integer cents, or null. No eval(). */
  const OPS_RE = /.[-+*/xX\u00d7\u00f7]/;
  function evalMoneyExpr(src) {
    const toks = []; let i = 0;
    while (i < src.length) {
      const ch = src[i];
      const m = /^(\d+(\.\d{0,2})?|\.\d{1,2})/.exec(src.slice(i));
      if (m) { const [w, f = ''] = m[0].split('.'); toks.push({ n: Number(w || '0') * 100 + Number((f + '00').slice(0, 2)) }); i += m[0].length; continue; }
      if ('+-*/()'.includes(ch)) { toks.push({ o: ch }); i++; continue; }
      if (ch === 'x' || ch === 'X' || ch === '\u00d7') { toks.push({ o: '*' }); i++; continue; }
      if (ch === '\u00f7') { toks.push({ o: '/' }); i++; continue; }
      return null;
    }
    let p = 0; const peek = () => toks[p], eat = o => (toks[p] && toks[p].o === o ? (p++, true) : false);
    const atom = () => {
      if (eat('-')) { const v = atom(); return v == null ? null : -v; }
      if (eat('+')) return atom();
      if (eat('(')) { const v = sum(); return v != null && eat(')') ? v : null; }
      const t = peek(); if (t && t.n != null) { p++; return t.n; } return null;
    };
    const prod = () => {
      let v = atom(); if (v == null) return null;
      for (;;) {
        if (eat('*')) { const r = atom(); if (r == null) return null; v = Math.round(v * r / 100); }
        else if (eat('/')) { const r = atom(); if (r == null || r === 0) return null; v = Math.round(v * 100 / r); }
        else return v;
      }
    };
    const sum = () => {
      let v = prod(); if (v == null) return null;
      for (;;) {
        if (eat('+')) { const r = prod(); if (r == null) return null; v += r; }
        else if (eat('-')) { const r = prod(); if (r == null) return null; v -= r; }
        else return v;
      }
    };
    const v = sum();
    return v != null && p === toks.length && Number.isSafeInteger(v) ? v : null;
  }
  const Money = {
    /** True when the text is a sum such as "12 + 8.50" rather than a single amount. */
    isExpr(input) { if (typeof input !== 'string') return false; const s = input.trim().replace(/[\s,$]/g, ''); return OPS_RE.test(s); },
    /** Parse user text ("1,234.5", "$20", "-3", "12 + 8.50") to integer cents, or null. */
    parse(input) {
      if (typeof input === 'number') {
        if (!Number.isFinite(input)) return null;
        input = input.toFixed(2);
      }
      if (typeof input !== 'string') return null;
      let s = input.trim().replace(/[\s,$]/g, '');
      if (!s) return null;
      if (OPS_RE.test(s)) return evalMoneyExpr(s);
      let neg = false;
      if (s.startsWith('(') && s.endsWith(')')) { neg = true; s = s.slice(1, -1); }
      if (s.startsWith('-')) { neg = !neg; s = s.slice(1); } else if (s.startsWith('+')) s = s.slice(1);
      if (!/^\d+(\.\d{0,2})?$/.test(s) && !/^\.\d{1,2}$/.test(s)) return null;
      const [whole, frac = ''] = s.split('.');
      const cents = Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2));
      if (!Number.isSafeInteger(cents)) return null;
      return neg ? -cents : cents;
    },
    /** Round a spreadsheet float to cents (only used by the importer). */
    fromFloat(x) { return Math.round(Number(x) * 100); },
    format(cents, opts = {}) {
      if (cents == null || Number.isNaN(cents)) return '—';
      const neg = cents < 0;
      const abs = Math.abs(cents);
      const whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      const frac = String(abs % 100).padStart(2, '0');
      const body = opts.noCents ? `$${whole}` : `$${whole}.${frac}`;
      if (neg) return `−${body}`;
      return opts.sign && cents > 0 ? `+${body}` : body;
    },
    toInput(cents) {
      if (cents == null) return '';
      const neg = cents < 0, abs = Math.abs(cents);
      return `${neg ? '-' : ''}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
    },
  };

  /* ---------------- Dates (local calendar strings YYYY-MM-DD) ---------------- */
  const D = {
    valid(s) {
      if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
      const [y, m, d] = s.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
    },
    fromLocal(date = new Date()) {
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    },
    toUTC(s) { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); },
    fromUTC(ms) { const t = new Date(ms); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`; },
    addDays(s, n) { return D.fromUTC(D.toUTC(s) + n * 86400000); },
    diff(a, b) { return Math.round((D.toUTC(a) - D.toUTC(b)) / 86400000); }, // a - b in days
    month(s) { return s.slice(0, 7); },
    monthStart(mk) { return `${mk}-01`; },
    monthEnd(mk) { const [y, m] = mk.split('-').map(Number); return D.fromUTC(Date.UTC(y, m, 0)); },
    addMonths(mk, n) { const [y, m] = mk.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`; },
    monthLabel(mk, short) {
      const [y, m] = mk.split('-').map(Number);
      const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      return short ? `${names[m - 1].slice(0, 3)} ${String(y).slice(2)}` : `${names[m - 1]} ${y}`;
    },
    pretty(s) {
      if (!D.valid(s)) return s || '';
      const [y, m, d] = s.split('-').map(Number);
      return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${d}, ${y}`;
    },
    /** Next date on/after `from` whose day-of-month is `day` (clamped to month end). */
    nextDay(from, day) {
      let mk = D.month(from);
      for (let i = 0; i < 3; i++) {
        const end = D.monthEnd(mk);
        const dd = Math.min(day, Number(end.slice(8)));
        const cand = `${mk}-${String(dd).padStart(2, '0')}`;
        if (cand >= from) return cand;
        mk = D.addMonths(mk, 1);
      }
      return null;
    },
  };

  /* ---------------- Static configuration ---------------- */
  const ACCOUNT_DEFS = [
    { id: 'wealthfront', name: 'Wealthfront Savings', short: 'Wealthfront', kind: 'cash' },
    { id: 'checking', name: 'Checking / Debit Card', short: 'Chase Debit', kind: 'cash' },
    { id: 'chase', name: 'Chase Freedom', short: 'Freedom Card', kind: 'credit' },
    { id: 'apple', name: 'Apple Card', short: 'Apple Card', kind: 'credit' },
    { id: 'discover', name: 'Discover', short: 'Discover', kind: 'credit' },
    { id: 'united', name: 'United Explorer', short: 'United', kind: 'credit' },
  ];
  const BUILTIN_IDS = ACCOUNT_DEFS.map(a => a.id);
  const ACCOUNT_IDS = ACCOUNT_DEFS.map(a => a.id);
  const isCash = id => (ACCOUNT_DEFS.find(a => a.id === id) || {}).kind === 'cash';
  const isCredit = id => (ACCOUNT_DEFS.find(a => a.id === id) || {}).kind === 'credit';
  const CREDIT_IDS = ACCOUNT_DEFS.filter(a => a.kind === 'credit').map(a => a.id);
  /* Cards and accounts Mike adds himself live in state.accounts with custom: true
     ({id, name, kind: 'credit' | 'cash', connects: [...], ...}). Keep the shared lists above in step with them.
     The arrays are changed in place, so every part of the app that holds them sees the update. */
  function syncAccounts(accounts) {
    const custom = (accounts || []).filter(a => a && a.custom && a.id && !BUILTIN_IDS.includes(a.id) && (a.kind === 'credit' || a.kind === 'cash'));
    ACCOUNT_DEFS.splice(BUILTIN_IDS.length, ACCOUNT_DEFS.length, ...custom.map(a => ({ id: a.id, name: a.name, short: a.short || a.name, kind: a.kind, custom: true })));
    ACCOUNT_IDS.splice(0, ACCOUNT_IDS.length, ...ACCOUNT_DEFS.map(a => a.id));
    CREDIT_IDS.splice(0, CREDIT_IDS.length, ...ACCOUNT_DEFS.filter(a => a.kind === 'credit').map(a => a.id));
  }
  const zeroByAccount = () => Object.fromEntries(ACCOUNT_IDS.map(id => [id, 0]));

  const DEFAULT_CATEGORIES = ['Food', 'Groceries', 'Restaurants', 'Shopping', 'Housing', 'Transportation', 'Entertainment', 'Travel', 'Subscriptions', 'Personal', 'Education', 'Miscellaneous'];

  const INCOME_KINDS = {
    earned: 'Earned income (paycheck)',
    gift: 'Gift / money from friends',
    refund: 'Refund',
    reimbursement: 'Reimbursement',
    other: 'Other deposit',
  };

  const TX_TYPES = {
    opening: 'Starting balance',
    income: 'Income / deposit',
    expense: 'Expense',
    transfer: 'Transfer',
    cc_payment: 'Card payment',
    adjustment: 'Balance correction',
    commit_add: 'New commitment',
    commit_change: 'Commitment change',
    commit_release: 'Commitment released',
    debt_add: 'New debt',
    debt_change: 'Debt change',
    debt_settle: 'Debt settlement',
  };

  /* ---------------- IDs ---------------- */
  let idCounter = 0;
  function uid(prefix) {
    idCounter = (idCounter + 1) % 1e6;
    const rnd = (typeof crypto !== 'undefined' && crypto.getRandomValues)
      ? Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => b.toString(16).padStart(2, '0')).join('')
      : Math.random().toString(16).slice(2, 14);
    return `${prefix}_${Date.now().toString(36)}${idCounter.toString(36)}${rnd}`;
  }

  /* ---------------- Empty state ---------------- */
  function emptyState() {
    const now = new Date().toISOString();
    return {
      schemaVersion: SCHEMA_VERSION,
      accounts: ACCOUNT_DEFS.map(a => ({
        id: a.id,
        creditLimit: isCredit(a.id) ? null : undefined,
        statementDay: null,
        dueDay: null,
      })),
      transactions: [],
      commitments: [],
      debts: [],
      goals: [],
      categories: DEFAULT_CATEGORIES.map((name, i) => ({ id: `cat_${name.toLowerCase()}`, name, archived: false, order: i })),
      meta: [
        { id: 'settings', initialized: false, createdAt: now, seq: 0 },
        { id: 'ui', layout: null, layoutMobile: null, dismissed: {}, dateOverride: null },
      ],
    };
  }
  const settingsOf = state => state.meta.find(m => m.id === 'settings') || {};

  /* ---------------- Ordering ---------------- */
  function sortTx(txs) {
    return txs.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.seq || 0) - (b.seq || 0)));
  }

  /* ==========================================================================
     LEDGER REPLAY — the single source of truth for every balance and report
     ========================================================================== */
  function ledger(state, opts = {}) {
    syncAccounts(state.accounts);
    const today = opts.today || D.fromLocal();
    const txs = sortTx(state.transactions);
    const bal = Object.fromEntries(ACCOUNT_IDS.map(id => [id, 0]));
    const commits = {};
    for (const c of state.commitments) commits[c.id] = { original: 0, changes: 0, paid: 0, released: 0, remaining: 0, overspent: 0, closed: false, payments: [], lastActivity: null };
    const debts = {};
    for (const d of state.debts) debts[d.id] = { original: 0, changes: 0, settled: 0, remaining: 0, history: [] };
    const debtById = Object.fromEntries(state.debts.map(d => [d.id, d]));

    const impact = {};      // txId -> { avail, reservedApplied, unreserved, bucket }
    const months = {};      // monthKey -> report
    const daily = [];       // [{date, bal:{...}, reserved, available}]
    const issues = [];

    const reservedTotal = () => Object.values(commits).reduce((s, c) => s + c.remaining, 0);
    const avail = () => ACCOUNT_IDS.reduce((s, id) => s + (isCash(id) ? bal[id] : 0), 0) - CREDIT_IDS.reduce((s, id) => s + bal[id], 0) - reservedTotal();

    const month = mk => months[mk] || (months[mk] = {
      key: mk, earnedIncome: 0, otherIncome: 0, spending: 0, newSpending: 0, reservedPayments: 0,
      byAccount: zeroByAccount(),
      byCategory: {}, creditPurchases: 0, debitPurchases: 0, transfers: 0, ccPayments: 0,
      newCommitments: 0, released: 0, adjustments: 0, debtCollected: 0, debtPaid: 0, opening: 0, txCount: 0,
    });

    let curDate = null;
    const snap = () => ({ date: curDate, bal: { ...bal }, reserved: reservedTotal(), available: avail() });

    for (const t of txs) {
      if (curDate && t.date !== curDate) daily.push(snap());
      curDate = t.date;
      const before = avail();
      const m = month(D.month(t.date));
      m.txCount++;
      let bucket = null, reservedApplied = 0, unreserved = 0;
      const amt = t.amount | 0;
      const accOk = id => ACCOUNT_IDS.includes(id);

      switch (t.type) {
        case 'opening':
          if (!accOk(t.account)) { issues.push({ tx: t.id, msg: 'Unknown account' }); break; }
          bal[t.account] += amt; bucket = 'opening'; break;
        case 'income':
          if (!accOk(t.to)) { issues.push({ tx: t.id, msg: 'Unknown account' }); break; }
          // A deposit into a credit card account is a statement credit (refund).
          if (isCredit(t.to)) bal[t.to] -= amt; else bal[t.to] += amt;
          if (t.incomeKind === 'earned') { m.earnedIncome += amt; bucket = 'earnedIncome'; }
          else { m.otherIncome += amt; bucket = 'otherIncome'; }
          break;
        case 'expense': {
          if (!accOk(t.from)) { issues.push({ tx: t.id, msg: 'Unknown account' }); break; }
          if (isCredit(t.from)) bal[t.from] += amt; else bal[t.from] -= amt;
          const c = t.commitmentId && commits[t.commitmentId];
          if (c && !c.closed) {
            reservedApplied = Math.min(amt, c.remaining);
            c.remaining -= reservedApplied;
            c.paid += amt;
            c.overspent += amt - reservedApplied;
            c.payments.push({ txId: t.id, date: t.date, amount: amt, account: t.from, reservedApplied });
            c.lastActivity = t.date;
          } else if (c) {
            c.paid += amt; c.overspent += amt;
            c.payments.push({ txId: t.id, date: t.date, amount: amt, account: t.from, reservedApplied: 0 });
          }
          unreserved = amt - reservedApplied;
          m.spending += amt; m.newSpending += unreserved; m.reservedPayments += reservedApplied;
          m.byAccount[t.from] += amt;
          if (Array.isArray(t.items) && t.items.length) {
            for (const it of t.items) { const c = it.categoryId || t.categoryId || 'uncategorized'; m.byCategory[c] = (m.byCategory[c] || 0) + it.amount; }
          } else {
            const cat = t.categoryId || 'uncategorized';
            m.byCategory[cat] = (m.byCategory[cat] || 0) + amt;
          }
          if (isCredit(t.from)) m.creditPurchases += amt; else if (t.from === 'checking') m.debitPurchases += amt;
          bucket = 'spending';
          break;
        }
        case 'transfer':
          if (!accOk(t.from) || !accOk(t.to)) { issues.push({ tx: t.id, msg: 'Unknown account' }); break; }
          bal[t.from] -= amt; bal[t.to] += amt; m.transfers += amt; bucket = 'neutral'; break;
        case 'cc_payment':
          if (!accOk(t.from) || !accOk(t.to)) { issues.push({ tx: t.id, msg: 'Unknown account' }); break; }
          bal[t.from] -= amt; bal[t.to] -= amt; m.ccPayments += amt; bucket = 'neutral'; break;
        case 'adjustment':
          if (!accOk(t.account)) { issues.push({ tx: t.id, msg: 'Unknown account' }); break; }
          bal[t.account] += amt; m.adjustments += isCredit(t.account) ? -amt : amt; bucket = 'adjustments'; break;
        case 'commit_add': {
          const c = commits[t.commitmentId];
          if (!c) { issues.push({ tx: t.id, msg: 'Missing commitment' }); break; }
          c.original += amt; c.remaining += amt; c.lastActivity = t.date; m.newCommitments += amt; bucket = 'commitments'; break;
        }
        case 'commit_change': {
          const c = commits[t.commitmentId];
          if (!c) { issues.push({ tx: t.id, msg: 'Missing commitment' }); break; }
          const applied = Math.max(amt, -c.remaining); // cannot release more than remains
          c.changes += applied; c.remaining += applied; c.lastActivity = t.date;
          if (applied > 0) m.newCommitments += applied; else m.released += -applied;
          bucket = 'commitments';
          break;
        }
        case 'commit_release': {
          const c = commits[t.commitmentId];
          if (!c) { issues.push({ tx: t.id, msg: 'Missing commitment' }); break; }
          const applied = Math.min(amt, c.remaining);
          c.remaining -= applied; c.released += applied; c.lastActivity = t.date;
          if (t.close) c.closed = true;
          m.released += applied; bucket = 'commitments';
          break;
        }
        case 'debt_add': case 'debt_change': {
          const d = debts[t.debtId];
          if (!d) { issues.push({ tx: t.id, msg: 'Missing debt' }); break; }
          if (t.type === 'debt_add') d.original += amt; else d.changes += amt;
          d.remaining += amt;
          d.history.push({ txId: t.id, date: t.date, type: t.type, amount: amt });
          bucket = 'neutral';
          break;
        }
        case 'debt_settle': {
          const d = debts[t.debtId], def = debtById[t.debtId];
          if (!d || !def || !accOk(t.account)) { issues.push({ tx: t.id, msg: 'Missing debt or account' }); break; }
          const inflow = def.direction === 'owed';
          if (inflow) { if (isCredit(t.account)) bal[t.account] -= amt; else bal[t.account] += amt; m.debtCollected += amt; bucket = 'debtCollected'; }
          else { if (isCredit(t.account)) bal[t.account] += amt; else bal[t.account] -= amt; m.debtPaid += amt; bucket = 'debtPaid'; }
          d.settled += amt; d.remaining -= amt;
          d.history.push({ txId: t.id, date: t.date, type: t.type, amount: amt, account: t.account });
          break;
        }
        default:
          issues.push({ tx: t.id, msg: `Unknown type ${t.type}` });
      }
      const delta = avail() - before;
      impact[t.id] = { avail: delta, reservedApplied, unreserved, bucket };
      if (t.type === 'opening') m.opening += delta;
    }
    if (curDate) daily.push(snap());

    const reserved = reservedTotal();
    const available = avail();
    const commitmentViews = state.commitments.map(c => {
      const r = commits[c.id];
      const total = r.original + r.changes;
      let status = 'active';
      if (r.closed || c.removed) status = 'closed';
      else if (r.remaining === 0 && total > 0 && !c.bucket) status = 'paid';
      let urgency = null, daysLeft = null;
      if (status === 'active' && c.dueDate && !c.bucket) {
        daysLeft = D.diff(c.dueDate, today);
        urgency = daysLeft < 0 ? 'overdue' : daysLeft <= 5 ? 'soon' : null;
      }
      return { ...c, ...r, total, status, daysLeft, urgency };
    });
    const debtViews = state.debts.map(d => {
      const r = debts[d.id];
      return { ...d, ...r, status: r.remaining <= 0 ? 'settled' : 'open', signed: d.direction === 'owed' ? -r.remaining : r.remaining };
    });

    const bucketReserved = commitmentViews.filter(c => c.bucket).reduce((s, c) => s + c.remaining, 0);
    const upcomingReserved = reserved - bucketReserved;
    const hasBuckets = state.commitments.some(c => c.bucket && !c.removed);
    const components = [
      hasBuckets
        ? { key: 'wealthfront', label: 'Wealthfront Primary', amount: bal.wealthfront - bucketReserved, why: `Your Wealthfront total (${Money.format(bal.wealthfront)}) minus the ${Money.format(bucketReserved)} sitting in your trip buckets. Bucket money is spoken for, so only Primary counts as free.` }
        : { key: 'wealthfront', label: 'Wealthfront Savings', amount: bal.wealthfront, why: 'Cash you hold, so it is added.' },
      { key: 'checking', label: 'Checking / Debit', amount: bal.checking, why: 'Cash you hold, so it is added.' },
      ...ACCOUNT_DEFS.filter(a => a.custom && a.kind === 'cash').map(a => ({ key: a.id, label: a.name, amount: bal[a.id], why: 'Cash you hold, so it is added.' })),
      ...CREDIT_IDS.filter(id => bal[id] || !(state.accounts.find(a => a.id === id) || {}).closed).map(id => ({ key: id, label: `${accName(id)} owed`, amount: -bal[id], why: 'Money already spent on the card. You will have to pay it, so it is subtracted.' })),
      { key: 'upcoming', label: 'Upcoming expenses (remaining)', amount: -upcomingReserved, why: 'Money you have set aside for future obligations. It is reserved, so it is subtracted.' },
    ];

    return { balances: bal, reserved, bucketReserved, upcomingReserved, primary: bal.wealthfront - bucketReserved, available, components, commitments: commitmentViews, debts: debtViews, impact, months, daily, issues, today };
  }

  /** Snapshot as of the end of a given date (inclusive). */
  function snapshotAt(L, date) {
    let last = null;
    for (const s of L.daily) { if (s.date <= date) last = s; else break; }
    if (!last) return { date, bal: Object.fromEntries(ACCOUNT_IDS.map(id => [id, 0])), reserved: 0, available: 0 };
    return last;
  }

  /** Month summary that reconciles exactly: start + Σ impacts = end. */
  function monthSummary(L, mk) {
    const m = L.months[mk] || { key: mk, earnedIncome: 0, otherIncome: 0, spending: 0, newSpending: 0, reservedPayments: 0, byAccount: zeroByAccount(), byCategory: {}, creditPurchases: 0, debitPurchases: 0, transfers: 0, ccPayments: 0, newCommitments: 0, released: 0, adjustments: 0, debtCollected: 0, debtPaid: 0, opening: 0, txCount: 0 };
    const start = snapshotAt(L, D.addDays(D.monthStart(mk), -1));
    const end = snapshotAt(L, D.monthEnd(mk));
    const lines = [
      { key: 'opening', label: 'Starting balances entered', amount: m.opening },
      { key: 'earned', label: 'Earned income', amount: m.earnedIncome },
      { key: 'other', label: 'Other deposits (gifts, refunds)', amount: m.otherIncome },
      { key: 'debtIn', label: 'Debts repaid to you', amount: m.debtCollected },
      { key: 'spend', label: 'New spending', amount: -m.newSpending },
      { key: 'commit', label: 'New commitments', amount: -m.newCommitments },
      { key: 'release', label: 'Released commitments', amount: m.released },
      { key: 'debtOut', label: 'Debts you repaid', amount: -m.debtPaid },
      { key: 'adjust', label: 'Balance corrections', amount: m.adjustments },
    ];
    const total = lines.reduce((s, l) => s + l.amount, 0);
    return {
      ...m, start, end, lines,
      reconciles: start.available + total === end.available,
      neutral: [
        { key: 'reserved', label: 'Paid from reserved commitments', amount: m.reservedPayments },
        { key: 'cc', label: 'Credit card payments', amount: m.ccPayments },
        { key: 'transfers', label: 'Transfers between your accounts', amount: m.transfers },
      ],
    };
  }

  /* ==========================================================================
     CHANGE SETS — every mutation is an atomic set of puts and deletes
     ========================================================================== */
  const STORES = ['transactions', 'commitments', 'debts', 'goals', 'categories', 'accounts', 'meta'];

  function applyChangeSet(state, cs) {
    const next = { ...state };
    for (const store of STORES) {
      const puts = (cs.put && cs.put[store]) || [];
      const dels = (cs.del && cs.del[store]) || [];
      if (!puts.length && !dels.length) continue;
      const map = new Map(state[store].map(r => [r.id, r]));
      for (const id of dels) map.delete(id);
      for (const r of puts) map.set(r.id, r);
      next[store] = Array.from(map.values());
    }
    return next;
  }

  /** The change set that restores the state as it was before `cs`. */
  function invertChangeSet(state, cs) {
    const inv = { put: {}, del: {} };
    for (const store of STORES) {
      const map = new Map(state[store].map(r => [r.id, r]));
      for (const r of (cs.put && cs.put[store]) || []) {
        if (map.has(r.id)) (inv.put[store] = inv.put[store] || []).push(map.get(r.id));
        else (inv.del[store] = inv.del[store] || []).push(r.id);
      }
      for (const id of (cs.del && cs.del[store]) || []) {
        if (map.has(id)) (inv.put[store] = inv.put[store] || []).push(map.get(id));
      }
    }
    return inv;
  }

  /* ---------------- Validation ---------------- */
  /** Clean an itemized expense's lines; their amounts must add up to the total. */
  function normItems(items, amount) {
    if (!Array.isArray(items) || !items.length) return undefined;
    const out = items.map(it => ({ description: String(it.description || '').trim().slice(0, 120), amount: it.amount, categoryId: it.categoryId || null }));
    if (out.some(it => !Number.isSafeInteger(it.amount) || it.amount <= 0)) throw new FinError('Each item needs an amount greater than zero');
    if (out.reduce((a, it) => a + it.amount, 0) !== amount) throw new FinError('The items must add up to the total');
    return out;
  }
  function validateTx(t, state) {
    const errs = [];
    if (!t || typeof t !== 'object') return ['Transaction is missing'];
    if (!t.id) errs.push('Missing id');
    if (!TX_TYPES[t.type]) errs.push('Unknown transaction type');
    if (!D.valid(t.date)) errs.push('Enter a valid date');
    if (!Number.isSafeInteger(t.amount)) errs.push('Enter a valid amount');
    const signed = t.type === 'opening' || t.type === 'adjustment' || t.type === 'commit_change' || t.type === 'debt_change';
    if (!signed && Number.isSafeInteger(t.amount) && t.amount <= 0 && !(t.type === 'commit_release' && t.close && t.amount === 0)) errs.push('Amount must be greater than zero');
    if (signed && t.amount === 0 && t.type !== 'opening') errs.push('The change must not be zero');
    const needAcc = (k) => { if (!ACCOUNT_IDS.includes(t[k])) errs.push(`Choose a valid ${k === 'from' ? 'paying' : k === 'to' ? 'receiving' : ''} account`.replace('  ', ' ')); };
    switch (t.type) {
      case 'opening': case 'adjustment': needAcc('account'); break;
      case 'income': needAcc('to'); break;
      case 'expense': needAcc('from');
        if (t.items != null) {
          if (!Array.isArray(t.items) || t.items.some(it => !it || !Number.isSafeInteger(it.amount) || it.amount <= 0)) errs.push('Each item needs an amount greater than zero');
          else if (t.items.length && t.items.reduce((a, it) => a + it.amount, 0) !== t.amount) errs.push('The items must add up to the total');
        }
        if (t.commitmentId && !state.commitments.some(c => c.id === t.commitmentId)) errs.push('Linked commitment no longer exists');
        break;
      case 'transfer': needAcc('from'); needAcc('to');
        if (t.from === t.to) errs.push('Choose two different accounts');
        if (!isCash(t.from) || !isCash(t.to)) errs.push('Transfers move money between your cash accounts');
        break;
      case 'cc_payment': needAcc('from'); needAcc('to');
        if (!isCash(t.from)) errs.push('Pay a card from a cash account (Wealthfront, Checking or one you added)');
        if (!isCredit(t.to)) errs.push('Choose a credit card to pay');
        break;
      case 'commit_add': case 'commit_change': case 'commit_release':
        if (!state.commitments.some(c => c.id === t.commitmentId)) errs.push('Commitment not found'); break;
      case 'debt_add': case 'debt_change':
        if (!state.debts.some(d => d.id === t.debtId)) errs.push('Debt not found'); break;
      case 'debt_settle':
        if (!state.debts.some(d => d.id === t.debtId)) errs.push('Debt not found');
        needAcc('account'); break;
    }
    return errs;
  }

  /** Validate a full state (used for backups/imports). */
  function validateState(s) {
    if (s && Array.isArray(s.accounts)) syncAccounts(s.accounts);
    const errs = [];
    if (!s || typeof s !== 'object') return ['Backup is not a valid object'];
    for (const store of STORES) if (!Array.isArray(s[store])) errs.push(`Missing list: ${store}`);
    if (errs.length) return errs;
    const ids = new Set();
    for (const t of s.transactions) {
      if (ids.has(t.id)) errs.push(`Duplicate transaction id ${t.id}`);
      ids.add(t.id);
      const e = validateTx(t, s);
      if (e.length) errs.push(`Transaction ${t.id} (${t.date}): ${e.join('; ')}`);
      if (errs.length > 20) { errs.push('…more problems not shown'); break; }
    }
    for (const id of BUILTIN_IDS) if (!s.accounts.some(a => a.id === id)) errs.push(`Missing account ${id}`);
    return errs;
  }

  /* ==========================================================================
     COMMANDS — build validated change sets. They never mutate state.
     Each returns { cs, summary, needsConfirm, warnings } or throws Error.
     ========================================================================== */
  class FinError extends Error {}
  function nextSeq(state, n = 1) {
    const s = settingsOf(state);
    const maxTx = state.transactions.reduce((m, t) => Math.max(m, t.seq || 0), 0);
    const base = Math.max(s.seq || 0, maxTx);
    return Array.from({ length: n }, (_, i) => base + i + 1);
  }
  function stamp(state, txs) {
    const seqs = nextSeq(state, txs.length);
    const now = new Date().toISOString();
    return txs.map((t, i) => ({ id: t.id || uid('tx'), seq: seqs[i], createdAt: now, updatedAt: now, description: '', ...t }));
  }
  function seqMeta(state, txs) {
    const s = settingsOf(state);
    const max = txs.reduce((m, t) => Math.max(m, t.seq || 0), s.seq || 0);
    return { ...s, seq: max };
  }
  function txCs(state, txs, extra = {}) {
    const stamped = stamp(state, txs);
    for (const t of stamped) {
      const e = validateTx(t, { ...state, commitments: [...state.commitments, ...((extra.put && extra.put.commitments) || [])], debts: [...state.debts, ...((extra.put && extra.put.debts) || [])] });
      if (e.length) throw new FinError(e[0]);
    }
    const put = { ...(extra.put || {}), transactions: [...((extra.put && extra.put.transactions) || []), ...stamped], meta: [seqMeta(state, stamped)] };
    return { put, del: extra.del || {} };
  }
  const posAmount = (cents, what = 'Amount') => {
    if (!Number.isSafeInteger(cents) || cents <= 0) throw new FinError(`${what} must be greater than zero`);
    return cents;
  };
  const accName = id => (ACCOUNT_DEFS.find(a => a.id === id) || { name: id }).name;

  const Commands = {
    /** Add a credit card or a cash account (bank / savings) that Mike names himself. */
    addAccount(state, { kind, name, date, balance = 0, creditLimit = null, statementDay = null, dueDay = null, connects = [] }) {
      name = String(name || '').trim();
      if (!name) throw new FinError('Give it a name');
      if (name.length > 40) throw new FinError('Keep the name under 40 characters');
      if (kind !== 'credit' && kind !== 'cash') throw new FinError('Choose credit card or bank account');
      syncAccounts(state.accounts);
      if (ACCOUNT_DEFS.some(a => a.name.toLowerCase() === name.toLowerCase() || (a.short || '').toLowerCase() === name.toLowerCase())) throw new FinError(`You already have an account called ${name}`);
      if (!D.valid(date)) throw new FinError('Enter a valid date');
      if (!Number.isSafeInteger(balance)) throw new FinError('Check the amount');
      const day = (v, what) => { if (v == null || v === '') return null; const n = Number(v); if (!Number.isInteger(n) || n < 1 || n > 31) throw new FinError(`${what} must be a day from 1 to 31`); return n; };
      const ids = ACCOUNT_IDS;
      const cons = [...new Set((connects || []).filter(c => c === 'upcoming' || (ids.includes(c) && isCash(c))))];
      if (kind === 'credit' && !cons.some(c => c !== 'upcoming')) throw new FinError('Choose the account that pays this card');
      const acc = { id: uid('acc'), name, short: name, kind, custom: true, connects: cons, createdAt: new Date().toISOString() };
      if (kind === 'credit') { acc.creditLimit = creditLimit; acc.statementDay = day(statementDay, 'Statement day'); acc.dueDay = day(dueDay, 'Payment due day'); }
      const txs = balance ? [{ type: 'opening', date, account: acc.id, amount: balance, description: `Starting balance — ${name}` }] : [];
      let cs;
      // The new account is known only while its opening balance is checked; nothing is kept until it is saved.
      syncAccounts([...state.accounts, acc]);
      try { cs = txs.length ? txCs(state, txs, { put: { accounts: [acc] } }) : { put: { accounts: [acc] }, del: {} }; }
      finally { syncAccounts(state.accounts); }
      return { cs, summary: `Added ${name}` };
    },
    initialize(state, { date, balances, limits = {}, statementDays = {}, dueDays = {} }) {
      if (!D.valid(date)) throw new FinError('Enter a valid start date');
      const txs = [];
      for (const id of ACCOUNT_IDS) {
        const v = balances[id];
        if (v == null) continue;
        if (!Number.isSafeInteger(v)) throw new FinError(`Invalid balance for ${accName(id)}`);
        txs.push({ type: 'opening', date, account: id, amount: v, description: `Starting balance — ${accName(id)}` });
      }
      const accounts = state.accounts.map(a => ({ ...a,
        creditLimit: limits[a.id] !== undefined ? limits[a.id] : a.creditLimit,
        statementDay: statementDays[a.id] !== undefined ? statementDays[a.id] : a.statementDay,
        dueDay: dueDays[a.id] !== undefined ? dueDays[a.id] : a.dueDay }));
      const cs = txCs(state, txs, { put: { accounts } });
      cs.put.meta = [{ ...cs.put.meta[0], initialized: true, initializedAt: date }];
      return { cs, summary: 'Starting balances recorded' };
    },

    income(state, { date, to, amount, incomeKind = 'earned', description = '', categoryId = null }) {
      posAmount(amount);
      if (!INCOME_KINDS[incomeKind]) throw new FinError('Choose what kind of deposit this is');
      return { cs: txCs(state, [{ type: 'income', date, to, amount, incomeKind, description, categoryId }]), summary: `${Money.format(amount)} deposit to ${accName(to)}` };
    },

    /** Expense. If `fundFrom` is given and paying from Checking, a linked transfer covers the shortfall. */
    expense(state, { date, from, amount, categoryId, description = '', commitmentId = null, fundShortfall = 0, fundFrom = 'wealthfront', items = null }, L) {
      posAmount(amount);
      const its = normItems(items, amount);
      const txs = [];
      const groupId = fundShortfall > 0 ? uid('grp') : undefined;
      if (fundShortfall > 0) {
        if (from !== 'checking') throw new FinError('Automatic funding only applies to Checking expenses');
        txs.push({ type: 'transfer', date, from: fundFrom, to: 'checking', amount: posAmount(fundShortfall, 'Transfer'), description: 'Transfer to cover a Checking purchase', groupId });
      }
      txs.push({ type: 'expense', date, from, amount, categoryId: categoryId || null, description, commitmentId, groupId, ...(its ? { items: its } : {}) });
      return { cs: txCs(state, txs), summary: `${Money.format(amount)} expense on ${accName(from)}${its ? ` (${its.length} items)` : ''}` };
    },

    transfer(state, { date, from, to, amount, description = '' }, L) {
      posAmount(amount);
      const warnings = [];
      if (L && L.balances[from] < amount) warnings.push(`${accName(from)} will go below zero in this ledger.`);
      else if (L && from === 'wealthfront' && L.bucketReserved > 0 && amount > L.primary) warnings.push(`This is more than your Wealthfront Primary (${Money.format(Math.max(L.primary, 0))}), so it dips into bucket money.`);
      return { cs: txCs(state, [{ type: 'transfer', date, from, to, amount, description }]), summary: `Transfer ${Money.format(amount)} from ${accName(from)} to ${accName(to)}`, needsConfirm: true, warnings };
    },

    payCard(state, { date, from, to, amount, description = '', allowCredit = false }, L) {
      posAmount(amount);
      const owed = L ? L.balances[to] : Infinity;
      if (amount > owed && !allowCredit) throw new FinError(`This payment is ${Money.format(amount - owed)} more than the ${Money.format(Math.max(owed, 0))} owed on ${accName(to)}. Lower it, or tick “Record the extra as a credit balance”.`);
      return { cs: txCs(state, [{ type: 'cc_payment', date, from, to, amount, description, creditOverpay: amount > owed }]), summary: `Pay ${Money.format(amount)} to ${accName(to)} from ${accName(from)}`, needsConfirm: true };
    },

    setBalance(state, { date, account, newBalance, note = '' }, L) {
      if (!Number.isSafeInteger(newBalance)) throw new FinError('Enter a valid balance');
      const prev = L.balances[account];
      const delta = newBalance - prev;
      if (delta === 0) throw new FinError('That is already the current balance');
      return {
        cs: txCs(state, [{ type: 'adjustment', date, account, amount: delta, prevBalance: prev, newBalance, description: note || 'Balance correction' }]),
        summary: `${accName(account)}: ${Money.format(prev)} → ${Money.format(newBalance)} (${Money.format(delta, { sign: true })})`,
        needsConfirm: true,
      };
    },

    addCommitment(state, { date, name, amount, dueDate = null, notes = '', schedule = null }) {
      posAmount(amount);
      if (!name || !name.trim()) throw new FinError('Give the commitment a name');
      if (dueDate && !D.valid(dueDate)) throw new FinError('Enter a valid due date');
      const c = { id: uid('cm'), name: name.trim(), dueDate: dueDate || null, notes, schedule, createdAt: new Date().toISOString(), removed: false };
      const cs = txCs(state, [{ type: 'commit_add', date, commitmentId: c.id, amount, description: `Reserve for ${c.name}` }], { put: { commitments: [c] } });
      return { cs, summary: `Reserve ${Money.format(amount)} for ${c.name}`, id: c.id };
    },

    editCommitment(state, { id, name, dueDate, notes, schedule, newTotal, date }, L) {
      const c = state.commitments.find(x => x.id === id);
      if (!c) throw new FinError('Commitment not found');
      if (dueDate && !D.valid(dueDate)) throw new FinError('Enter a valid due date');
      const view = L.commitments.find(x => x.id === id);
      const updated = { ...c, name: (name || c.name).trim(), dueDate: dueDate === undefined ? c.dueDate : (dueDate || null), notes: notes === undefined ? c.notes : notes, schedule: schedule === undefined ? c.schedule : schedule };
      const txs = [];
      if (newTotal != null && newTotal !== view.total) {
        if (!Number.isSafeInteger(newTotal) || newTotal < 0) throw new FinError('Enter a valid total');
        const delta = newTotal - view.total;
        if (delta < 0 && -delta > view.remaining) throw new FinError(`You can lower the total by at most ${Money.format(view.remaining)} (the unpaid remainder).`);
        txs.push({ type: 'commit_change', date, commitmentId: id, amount: delta, description: `${c.name}: total ${Money.format(view.total)} → ${Money.format(newTotal)}` });
      }
      const cs = txs.length ? txCs(state, txs, { put: { commitments: [updated] } }) : { put: { commitments: [updated] }, del: {} };
      return { cs, summary: `Update ${updated.name}`, needsConfirm: txs.length > 0 };
    },

    /**
     * Pay toward a commitment. If `amount` exceeds what remains and
     * `growCommitment` is true, the commitment total is raised first so the
     * whole payment counts as reserved (the user confirmed the new cost).
     */
    payCommitment(state, { id, date, from, amount, description = '', categoryId = null, growCommitment = false, items = null }, L) {
      posAmount(amount);
      const its = normItems(items, amount);
      const view = L.commitments.find(x => x.id === id);
      if (!view) throw new FinError('Commitment not found');
      if (view.status === 'closed') throw new FinError('This commitment is closed');
      const groupId = uid('grp');
      const txs = [];
      const extra = amount - view.remaining;
      if (extra > 0 && growCommitment) txs.push({ type: 'commit_change', date, commitmentId: id, amount: extra, description: `${view.name}: actual cost ${Money.format(extra)} higher than reserved`, groupId });
      txs.push({ type: 'expense', date, from, amount, commitmentId: id, categoryId, description: description || `Payment — ${view.name}`, groupId, ...(its ? { items: its } : {}) });
      return {
        cs: txCs(state, txs),
        summary: `Pay ${Money.format(amount)} toward ${view.name} from ${accName(from)}`,
        needsConfirm: true,
        expected: view.remaining, actual: amount, difference: extra,
      };
    },

    releaseCommitment(state, { id, date, amount, close = false, note = '' }, L) {
      const view = L.commitments.find(x => x.id === id);
      if (!view) throw new FinError('Commitment not found');
      const amt = amount == null ? view.remaining : amount;
      if (amt < 0 || amt > view.remaining) throw new FinError(`You can release up to ${Money.format(view.remaining)}`);
      if (amt === 0 && !close) throw new FinError('Nothing to release');
      const txs = [{ type: 'commit_release', date, commitmentId: id, amount: Math.max(amt, 0), close, description: note || (close ? `Closed ${view.name}` : `Released part of ${view.name}`) }];
      const stamped = stamp(state, txs);
      const e = validateTx(stamped[0], state); if (e.length) throw new FinError(e[0]);
      return { cs: { put: { transactions: stamped, meta: [seqMeta(state, stamped)] }, del: {} }, summary: close ? `Close ${view.name} and release ${Money.format(amt)}` : `Release ${Money.format(amt)} from ${view.name}`, needsConfirm: true };
    },

    removeCommitment(state, { id, date }, L) {
      const c = state.commitments.find(x => x.id === id);
      const view = L.commitments.find(x => x.id === id);
      if (!c) throw new FinError('Commitment not found');
      const r = this.releaseCommitment(state, { id, date, amount: view.remaining, close: true, note: `Removed ${c.name}` }, L);
      r.cs.put.commitments = [{ ...c, removed: true }];
      r.summary = `Remove ${c.name}` + (view.remaining ? ` and release ${Money.format(view.remaining)}` : '');
      return r;
    },

    /* ---- Savings buckets: Wealthfront money labeled for a trip or plan (a reserved commitment with a budget) ---- */
    addBucket(state, { date, name, budget = 0, tripDate = null, notes = '' }, L) {
      if (budget == null) budget = 0;
      if (!Number.isSafeInteger(budget) || budget < 0) throw new FinError('Budget must be zero or more');
      const setAside = budget;
      if (L && budget > L.primary) throw new FinError(`Your Wealthfront Primary only has ${Money.format(Math.max(L.primary, 0))}. Use a budget of that much or less for now, and raise it later.`);
      if (!name || !name.trim()) throw new FinError('Give the bucket a name');
      if (!Number.isSafeInteger(setAside) || setAside < 0) throw new FinError('Enter a valid amount to set aside');
      if (tripDate && !D.valid(tripDate)) throw new FinError('Enter a valid trip date');
      const c = { id: uid('cm'), name: name.trim(), bucket: true, budget, tripDate: tripDate || null, dueDate: null, notes, schedule: null, createdAt: new Date().toISOString(), removed: false };
      if (!setAside) return { cs: { put: { commitments: [c] }, del: {} }, summary: `New bucket: ${c.name}`, id: c.id };
      const cs = txCs(state, [{ type: 'commit_add', date, commitmentId: c.id, amount: setAside, description: `Set aside for ${c.name}` }], { put: { commitments: [c] } });
      return { cs, summary: `New bucket: ${c.name} (${Money.format(setAside)} moved from Primary)`, id: c.id };
    },
    moveBucket(state, { id, date, amount, note = '' }, L) {
      const view = L.commitments.find(x => x.id === id);
      if (!view || !view.bucket) throw new FinError('Bucket not found');
      if (view.status === 'closed') throw new FinError('This bucket is closed');
      if (!Number.isSafeInteger(amount) || amount === 0) throw new FinError('Enter an amount');
      if (amount < 0 && -amount > view.remaining) throw new FinError(`You can take out at most ${Money.format(view.remaining)}`);
      if (amount > 0 && amount > L.primary) throw new FinError(`Your Wealthfront Primary only has ${Money.format(Math.max(L.primary, 0))}. Move that much or less.`);
      const txs = [{ type: 'commit_change', date, commitmentId: id, amount, description: note || (amount > 0 ? `Primary → ${view.name}: ${Money.format(amount)}` : `${view.name} → Primary: ${Money.format(-amount)}`) }];
      const raw = state.commitments.find(x => x.id === id);
      return { cs: txCs(state, txs, { put: { commitments: [{ ...raw, budget: view.total + amount }] } }), summary: amount > 0 ? `Moved ${Money.format(amount)} from Primary to ${view.name}` : `Moved ${Money.format(-amount)} from ${view.name} back to Primary` };
    },
    /** Move money straight from one bucket to another. Primary and the available balance do not change. */
    transferBucket(state, { fromId, toId, date, amount, note = '' }, L) {
      const a = L.commitments.find(x => x.id === fromId), b = L.commitments.find(x => x.id === toId);
      if (!a || !a.bucket || !b || !b.bucket) throw new FinError('Bucket not found');
      if (fromId === toId) throw new FinError('Pick two different buckets');
      if (a.status === 'closed' || b.status === 'closed') throw new FinError('Both buckets must be open');
      if (!Number.isSafeInteger(amount) || amount <= 0) throw new FinError('Enter an amount');
      if (amount > a.remaining) throw new FinError(`${a.name} only has ${Money.format(Math.max(a.remaining, 0))} left. Move that much or less.`);
      const groupId = uid('grp'), d = note || `${a.name} → ${b.name}: ${Money.format(amount)}`;
      const txs = [{ type: 'commit_change', date, commitmentId: fromId, amount: -amount, description: d, groupId }, { type: 'commit_change', date, commitmentId: toId, amount, description: d, groupId }];
      const ra = state.commitments.find(x => x.id === fromId), rb = state.commitments.find(x => x.id === toId);
      return { cs: txCs(state, txs, { put: { commitments: [{ ...ra, budget: a.total - amount }, { ...rb, budget: b.total + amount }] } }), summary: `Moved ${Money.format(amount)} from ${a.name} to ${b.name}` };
    },
    /** Budget = the money in the bucket. Raising it moves money from Primary; lowering it sends money back. */
    editBucket(state, { id, name, budget, tripDate = null, notes, date }, L) {
      const c = state.commitments.find(x => x.id === id);
      const view = L.commitments.find(x => x.id === id);
      if (!c || !c.bucket || !view) throw new FinError('Bucket not found');
      if (budget == null) budget = 0;
      if (!Number.isSafeInteger(budget) || budget < 0) throw new FinError('Budget must be zero or more');
      if (!name || !name.trim()) throw new FinError('Give the bucket a name');
      if (tripDate && !D.valid(tripDate)) throw new FinError('Enter a valid trip date');
      const updated = { ...c, name: name.trim(), budget, tripDate: tripDate || null, notes: notes === undefined ? c.notes : notes };
      const delta = budget - view.total;
      if (delta > 0 && delta > L.primary) throw new FinError(`Raising the budget by ${Money.format(delta)} needs that much in Primary, which has ${Money.format(Math.max(L.primary, 0))}.`);
      if (delta < 0 && -delta > view.remaining) throw new FinError(`You've already spent ${Money.format(view.paid)} from this bucket, so the budget can't go below ${Money.format(view.total - view.remaining)}.`);
      if (!delta) return { cs: { put: { commitments: [updated] }, del: {} }, summary: `Update ${updated.name} bucket` };
      const txs = [{ type: 'commit_change', date, commitmentId: id, amount: delta, description: delta > 0 ? `Primary → ${updated.name}: ${Money.format(delta)}` : `${updated.name} → Primary: ${Money.format(-delta)}` }];
      return { cs: txCs(state, txs, { put: { commitments: [updated] } }), summary: `${updated.name} budget ${Money.format(view.total)} → ${Money.format(budget)} (${delta > 0 ? 'from' : 'back to'} Primary)` };
    },
    /** Turn an upcoming expense into a savings bucket (no money moves; same amount stays reserved). */
    toBucket(state, { id }, L) {
      const c = state.commitments.find(x => x.id === id);
      const view = L.commitments.find(x => x.id === id);
      if (!c || !view) throw new FinError('Upcoming expense not found');
      if (c.bucket) throw new FinError('Already a bucket');
      const updated = { ...c, bucket: true, budget: view.total, tripDate: c.dueDate || null, dueDate: null, schedule: null };
      return { cs: { put: { commitments: [updated] }, del: {} }, summary: `Moved ${c.name} to savings buckets` };
    },

    addDebt(state, { date, person, direction, amount, description = '', dueDate = null, notes = '', linkedTxId = null, linkedCommitmentId = null }) {
      posAmount(amount);
      if (!person || !person.trim()) throw new FinError('Enter who the debt is with');
      if (direction !== 'owe' && direction !== 'owed') throw new FinError('Choose who owes whom');
      if (linkedTxId && state.debts.some(d => d.linkedTxId === linkedTxId && d.person.toLowerCase() === person.trim().toLowerCase()))
        throw new FinError(`${person} already has a debt linked to that expense`);
      if (linkedCommitmentId && state.debts.some(d => d.linkedCommitmentId === linkedCommitmentId && d.person.toLowerCase() === person.trim().toLowerCase()))
        throw new FinError(`${person} already has a debt linked to that commitment`);
      const d = { id: uid('db'), person: person.trim(), direction, description, dueDate: dueDate || null, notes, linkedTxId, linkedCommitmentId, createdAt: new Date().toISOString() };
      const cs = txCs(state, [{ type: 'debt_add', date, debtId: d.id, amount, description: `${direction === 'owed' ? `${d.person} owes you` : `You owe ${d.person}`}${description ? ` — ${description}` : ''}` }], { put: { debts: [d] } });
      return { cs, summary: `${direction === 'owed' ? `${d.person} owes you` : `You owe ${d.person}`} ${Money.format(amount)}`, id: d.id };
    },

    editDebt(state, { id, person, description, dueDate, notes, newAmount, date }, L) {
      const d = state.debts.find(x => x.id === id);
      if (!d) throw new FinError('Debt not found');
      const view = L.debts.find(x => x.id === id);
      const updated = { ...d, person: (person || d.person).trim(), description: description ?? d.description, dueDate: dueDate === undefined ? d.dueDate : (dueDate || null), notes: notes ?? d.notes };
      const txs = [];
      if (newAmount != null && newAmount !== view.remaining) {
        if (newAmount < 0) throw new FinError('Remaining amount cannot be negative');
        txs.push({ type: 'debt_change', date, debtId: id, amount: newAmount - view.remaining, description: `${d.person}: outstanding ${Money.format(view.remaining)} → ${Money.format(newAmount)}` });
      }
      return { cs: txs.length ? txCs(state, txs, { put: { debts: [updated] } }) : { put: { debts: [updated] }, del: {} }, summary: `Update debt with ${updated.person}`, needsConfirm: txs.length > 0 };
    },

    settleDebt(state, { id, date, account, amount, description = '' }, L) {
      posAmount(amount);
      const d = state.debts.find(x => x.id === id);
      const view = L.debts.find(x => x.id === id);
      if (!d) throw new FinError('Debt not found');
      if (amount > view.remaining) throw new FinError(`Only ${Money.format(view.remaining)} is still outstanding`);
      const word = d.direction === 'owed' ? `Received ${Money.format(amount)} from ${d.person}` : `Paid ${Money.format(amount)} to ${d.person}`;
      return { cs: txCs(state, [{ type: 'debt_settle', date, debtId: id, account, amount, description: description || word }]), summary: `${word} (${accName(account)})`, needsConfirm: true };
    },

    /** Shared expense: either paid now (expense) or reserved (commitment), plus an optional linked debt. */
    sharedExpense(state, { date, name, total, myShare, person, theirShare, dueDate, account, mode, notes = '', categoryId = null, createDebt = true }, L) {
      posAmount(total, 'Total');
      if (myShare + theirShare !== total) throw new FinError(`Your share plus theirs (${Money.format(myShare + theirShare)}) must equal the total (${Money.format(total)})`);
      if (!name || !name.trim()) throw new FinError('Name the expense');
      const groupId = uid('grp');
      let cs, linkedTxId = null, linkedCommitmentId = null;
      let txs = [], extraPut = {};
      if (mode === 'reserve') {
        const c = { id: uid('cm'), name: name.trim(), dueDate: dueDate || null, notes, schedule: null, createdAt: new Date().toISOString(), removed: false, shared: { person, theirShare, myShare } };
        linkedCommitmentId = c.id;
        txs.push({ type: 'commit_add', date, commitmentId: c.id, amount: total, description: `Reserve for ${c.name} (shared with ${person})`, groupId });
        extraPut.commitments = [c];
      } else {
        const tx = { id: uid('tx'), type: 'expense', date, from: account, amount: total, categoryId, description: `${name.trim()} (shared with ${person})`, groupId };
        linkedTxId = tx.id;
        txs.push(tx);
      }
      if (createDebt && theirShare > 0) {
        if (!person || !person.trim()) throw new FinError('Enter the other person’s name');
        const d = { id: uid('db'), person: person.trim(), direction: 'owed', description: `Share of ${name.trim()}`, dueDate: dueDate || null, notes, linkedTxId, linkedCommitmentId, createdAt: new Date().toISOString() };
        extraPut.debts = [d];
        txs.push({ type: 'debt_add', date, debtId: d.id, amount: theirShare, description: `${d.person} owes you — share of ${name.trim()}`, groupId });
      }
      cs = txCs(state, txs, { put: extraPut });
      return { cs, summary: `${name.trim()}: ${Money.format(total)} total, ${person || 'other person'} owes ${Money.format(theirShare)}`, needsConfirm: true };
    },

    /**
     * Count some or all of a credit card's starting balance as purchases made
     * in an earlier month. The starting balance shrinks by the same amount, so
     * today's card balance and the central balance do not change.
     */
    startingBalanceAsSpending(state, { account, amount, date, categoryId = null, description = '' }) {
      if (!isCredit(account)) throw new FinError('Choose a credit card');
      posAmount(amount);
      if (!D.valid(date)) throw new FinError('Enter a valid date');
      const op = sortTx(state.transactions).find(t => t.type === 'opening' && t.account === account && t.amount > 0);
      if (!op) throw new FinError(`${accName(account)} has no starting balance left to count as spending.`);
      if (amount > op.amount) throw new FinError(`The starting balance left on ${accName(account)} is ${Money.format(op.amount)}. Enter that or less.`);
      if (date > op.date) throw new FinError(`Pick a date on or before the starting balance date (${D.pretty(op.date)}).`);
      const [tx] = stamp(state, [{ type: 'expense', date, from: account, amount, categoryId, description: description || `${accName(account)} purchases before tracking began`, fromOpening: op.id }]);
      const now = tx.createdAt;
      return {
        cs: { put: { transactions: [tx, { ...op, amount: op.amount - amount, updatedAt: now }], meta: [seqMeta(state, [tx])] }, del: {} },
        summary: `Count ${Money.format(amount)} of the ${accName(account)} starting balance as ${D.monthLabel(D.month(date))} spending`,
        needsConfirm: true,
      };
    },

    /** Replace a transaction with an edited copy (same id). */
    editTx(state, tx) {
      const old = state.transactions.find(t => t.id === tx.id);
      if (!old) throw new FinError('Transaction not found');
      const next = { ...old, ...tx, updatedAt: new Date().toISOString() };
      const e = validateTx(next, state);
      if (e.length) throw new FinError(e[0]);
      const puts = [next];
      if (old.fromOpening) {
        // Past spending carved out of a starting balance: keep today's balance unchanged.
        if (next.from !== old.from) throw new FinError('This purchase came from a card’s starting balance, so its card cannot be changed. Delete it and record it again instead.');
        const op = state.transactions.find(t => t.id === old.fromOpening);
        if (op) {
          const amount = op.amount - (next.amount - old.amount);
          if (amount < 0) throw new FinError(`That is more than the starting balance it came from (${Money.format(op.amount + old.amount)}).`);
          puts.push({ ...op, amount, updatedAt: next.updatedAt });
        }
      }
      return { cs: { put: { transactions: puts }, del: {} }, summary: `Edit ${TX_TYPES[next.type].toLowerCase()} from ${D.pretty(next.date)}`, needsConfirm: true };
    },

    /** Delete transactions; refuses to orphan commitments or debts that still have activity. */
    deleteTx(state, ids) {
      const set = new Set(ids);
      const del = { transactions: ids.slice() };
      const delCommit = [], delDebt = [];
      for (const id of ids) {
        const t = state.transactions.find(x => x.id === id);
        if (!t) throw new FinError('Transaction not found');
        if (t.type === 'commit_add') {
          const others = state.transactions.filter(x => !set.has(x.id) && (x.commitmentId === t.commitmentId));
          if (others.length) throw new FinError('This commitment has payments or changes. Remove the commitment from its panel instead, or delete those first.');
          delCommit.push(t.commitmentId);
        }
        if (t.type === 'debt_add') {
          const others = state.transactions.filter(x => !set.has(x.id) && x.debtId === t.debtId);
          if (others.length) throw new FinError('This debt has settlements or changes. Delete those first.');
          delDebt.push(t.debtId);
        }
      }
      if (delCommit.length) del.commitments = delCommit;
      if (delDebt.length) del.debts = delDebt;
      const restore = {};
      for (const id of ids) {
        const t = state.transactions.find(x => x.id === id);
        if (t.fromOpening && !set.has(t.fromOpening)) {
          const op = restore[t.fromOpening] || state.transactions.find(x => x.id === t.fromOpening);
          if (op) restore[op.id] = { ...op, amount: op.amount + t.amount };
        }
      }
      return { cs: { put: Object.keys(restore).length ? { transactions: Object.values(restore) } : {}, del }, summary: `Delete ${ids.length} transaction${ids.length > 1 ? 's' : ''}`, needsConfirm: true };
    },
  };

  /* ==========================================================================
     NOTIFICATIONS AND CALENDAR
     ========================================================================== */
  function scheduleDates(c, fromDate, toDate) {
    // Projected installment dates while the cumulative installments fit in what remains.
    if (!c.schedule || !c.schedule.amount || !c.schedule.day || c.remaining <= 0) return [];
    const out = [];
    let left = c.remaining;
    let d = D.nextDay(fromDate, c.schedule.day);
    let guard = 0;
    while (d && d <= toDate && left > 0 && guard++ < 60) {
      const amt = Math.min(c.schedule.amount, left);
      out.push({ date: d, amount: amt });
      left -= amt;
      d = D.nextDay(D.addDays(d, 1), c.schedule.day);
    }
    return out;
  }

  function notifications(state, L, today) {
    const out = [];
    for (const c of L.commitments) {
      if (c.status !== 'active' || c.bucket) continue;
      if (c.dueDate) {
        const days = D.diff(c.dueDate, today);
        if (days <= 5) out.push({ key: `c:${c.id}:${c.dueDate}:${c.remaining}`, kind: days < 0 ? 'overdue' : 'soon', ref: { type: 'commitment', id: c.id }, title: c.name, amount: c.remaining, date: c.dueDate, days });
      }
      const next = scheduleDates(c, today, D.addDays(today, 5))[0];
      if (next && next.date !== c.dueDate) out.push({ key: `s:${c.id}:${next.date}:${c.remaining}`, kind: 'soon', ref: { type: 'commitment', id: c.id }, title: `${c.name} installment`, amount: next.amount, date: next.date, days: D.diff(next.date, today) });
    }
    for (const a of state.accounts) {
      if (!isCredit(a.id) || !a.dueDay || a.closed) continue;
      const owed = L.balances[a.id];
      if (owed <= 0) continue;
      const due = D.nextDay(today, a.dueDay);
      const days = D.diff(due, today);
      if (days <= 5) out.push({ key: `p:${a.id}:${due}:${owed}`, kind: 'soon', ref: { type: 'account', id: a.id }, title: `${accName(a.id)} payment due`, amount: owed, date: due, days });
    }
    for (const d of L.debts) {
      if (d.status !== 'open' || !d.dueDate) continue;
      const days = D.diff(d.dueDate, today);
      if (days <= 5) out.push({ key: `d:${d.id}:${d.dueDate}:${d.remaining}`, kind: days < 0 ? 'overdue' : 'soon', ref: { type: 'debt', id: d.id }, title: d.direction === 'owed' ? `${d.person} owes you` : `You owe ${d.person}`, amount: d.remaining, date: d.dueDate, days });
    }
    return out.sort((a, b) => a.days - b.days);
  }

  /* ==========================================================================
     ANALYTICS HELPERS
     ========================================================================== */
  function seriesDaily(L, from, to, pick) {
    // One point per day from `from` to `to`, carrying the last known balance forward.
    const out = [];
    let i = 0, last = null;
    const days = L.daily;
    while (i < days.length && days[i].date < from) { last = days[i]; i++; }
    for (let d = from; d <= to; d = D.addDays(d, 1)) {
      while (i < days.length && days[i].date <= d) { last = days[i]; i++; }
      out.push({ date: d, value: last ? pick(last) : null });
    }
    return out;
  }

  function insights(L, curMk) {
    const prevMk = D.addMonths(curMk, -1);
    const cur = L.months[curMk], prev = L.months[prevMk];
    const out = [];
    if (!prev || !prev.txCount || !cur) return out;
    const pct = (a, b) => (b === 0 ? null : Math.round(((a - b) / b) * 100));
    const dSpend = cur.spending - prev.spending;
    if (prev.spending > 0 || cur.spending > 0)
      out.push({ tone: dSpend <= 0 ? 'good' : 'warn', text: `Your spending ${dSpend <= 0 ? 'decreased' : 'increased'} by ${Money.format(Math.abs(dSpend))} compared with ${D.monthLabel(prevMk).split(' ')[0]}.` });
    const c1 = cur.creditPurchases, c0 = prev.creditPurchases, p = pct(c1, c0);
    if (p != null && c0 > 0) out.push({ tone: p <= 0 ? 'good' : 'warn', text: `Your credit card spending ${p <= 0 ? 'decreased' : 'increased'} by ${Math.abs(p)}%.` });
    const wfStart = snapshotAt(L, D.addDays(D.monthStart(curMk), -1)).bal.wealthfront;
    const wfNow = snapshotAt(L, D.monthEnd(curMk)).bal.wealthfront;
    const wfPrevStart = snapshotAt(L, D.addDays(D.monthStart(prevMk), -1)).bal.wealthfront;
    const dWf = wfNow - wfStart;
    if (wfPrevStart !== 0 || wfStart !== 0) out.push({ tone: dWf >= 0 ? 'good' : 'warn', text: `Your Wealthfront savings ${dWf >= 0 ? 'increased' : 'decreased'} by ${Money.format(Math.abs(dWf))} this month.` });
    if (cur.earnedIncome || prev.earnedIncome) {
      const dI = cur.earnedIncome - prev.earnedIncome;
      out.push({ tone: dI >= 0 ? 'good' : 'neutral', text: `Earned income is ${Money.format(cur.earnedIncome)} so far, ${dI >= 0 ? 'up' : 'down'} ${Money.format(Math.abs(dI))} on last month.` });
    }
    return out;
  }

  /* ---------------- CSV ---------------- */
  function toCSV(state, L) {
    const cat = Object.fromEntries(state.categories.map(c => [c.id, c.name]));
    const cm = Object.fromEntries(state.commitments.map(c => [c.id, c.name]));
    const db = Object.fromEntries(state.debts.map(d => [d.id, d.person]));
    const esc = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const rows = [['id', 'date', 'type', 'amount', 'source_account', 'destination_account', 'category', 'description', 'commitment', 'debt', 'effect_on_available', 'created_at', 'updated_at']];
    for (const t of sortTx(state.transactions)) {
      const src = t.from || (t.type === 'adjustment' || t.type === 'opening' || t.type === 'debt_settle' ? t.account : '');
      rows.push([t.id, t.date, TX_TYPES[t.type] || t.type, Money.toInput(t.amount), src || '', t.to || '', cat[t.categoryId] || (t.incomeKind ? INCOME_KINDS[t.incomeKind] : ''), t.description || '', cm[t.commitmentId] || '', db[t.debtId] || '', L && L.impact[t.id] ? Money.toInput(L.impact[t.id].avail) : '', t.createdAt || '', t.updatedAt || '']);
    }
    return rows.map(r => r.map(esc).join(',')).join('\n');
  }

  /* ---------------- Backup ---------------- */
  const BACKUP_FORMAT = 'orbit-ledger-backup';
  function makeBackup(state) {
    return { format: BACKUP_FORMAT, version: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: JSON.parse(JSON.stringify(state)) };
  }
  function readBackup(obj) {
    if (!obj || obj.format !== BACKUP_FORMAT) return { errors: ['This file is not an Orbit Ledger backup.'] };
    if (typeof obj.version !== 'number' || obj.version > SCHEMA_VERSION) return { errors: [`Backup version ${obj.version} is newer than this app understands (${SCHEMA_VERSION}).`] };
    const data = migrate(obj.data, obj.version);
    const errors = validateState(data);
    return { errors, data, exportedAt: obj.exportedAt };
  }
  function migrate(data, fromVersion) {
    // Version 1 is current; future schema changes go here, step by step.
    return { ...data, schemaVersion: SCHEMA_VERSION };
  }

  const api = { SCHEMA_VERSION, Money, D, ACCOUNT_DEFS, ACCOUNT_IDS, BUILTIN_IDS, CREDIT_IDS, syncAccounts, isCash, isCredit, INCOME_KINDS, TX_TYPES, DEFAULT_CATEGORIES,
    uid, emptyState, settingsOf, sortTx, ledger, snapshotAt, monthSummary, applyChangeSet, invertChangeSet, validateTx, validateState,
    Commands, FinError, notifications, scheduleDates, seriesDaily, insights, toCSV, makeBackup, readBackup, accName, STORES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FinanceEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
