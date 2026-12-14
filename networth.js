/* AURA · Net worth tracker (inside the Money tab)
   - Monthly snapshots: on the first time AURA opens after a month ends, that month is frozen
     at its last day (from your money records, as of that date) and saved as networth/<YYYY-MM>.
     Saved months are never overwritten by new months. First official snapshot: Dec 31, 2026.
   - Graph of net worth over time; click any month to see your whole position as it was then.
   - Monthly change ($ and %), asset/liability breakdown, milestones, reflections, editing. */
(function () {
  'use strict';
  var FIRST = '2026-12';                 // first official month (snapshot Dec 31, 2026)
  var host = document.getElementById('orbit-host'), panel = document.getElementById('v-money');
  if (!host || !panel || document.getElementById('nw-root')) return;

  /* ---------- helpers ---------- */
  function usd(c, sign) { var n = Math.round(c || 0) / 100, s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return (n < 0 ? '−$' : (sign && n > 0 ? '+$' : '$')) + s; }
  function usd0(c) { var n = Math.round((c || 0) / 100); return (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
  function todayET() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()); }
  function monthOf(d) { return d.slice(0, 7); }
  function lastDay(mk) { var y = +mk.slice(0, 4), m = +mk.slice(5, 7); return mk + '-' + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0'); }
  function nextMonth(mk) { var y = +mk.slice(0, 4), m = +mk.slice(5, 7) + 1; if (m > 12) { m = 1; y++; } return y + '-' + String(m).padStart(2, '0'); }
  function label(mk, short) { var d = new Date(Date.UTC(+mk.slice(0, 4), +mk.slice(5, 7) - 1, 15)); return d.toLocaleDateString('en-US', { month: short ? 'short' : 'long', year: 'numeric', timeZone: 'UTC' }); }
  function prettyDate(d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); }
  function cents(v) { var n = parseFloat(String(v).replace(/[$,\s]/g, '')); return isNaN(n) ? null : Math.round(n * 100); }
  function store() { try { var s = window.OrbitMoney && window.OrbitMoney._debug.store; return s && s.ready && s.state ? s : null; } catch (e) { return null; } }
  var E = function () { return window.FinanceEngine; };

  /* ---------- compute your position at the end of a given day, from the money records ---------- */
  function compute(endDate) {
    var st = store(), Eng = E(); if (!st || !Eng) return null;
    var S = JSON.parse(JSON.stringify(st.state));
    S.transactions = S.transactions.filter(function (t) { return t.date <= endDate; });
    S.commitments = S.commitments.filter(function (c) { return !c.createdAt || c.createdAt.slice(0, 10) <= endDate; });
    S.debts = S.debts.filter(function (d) { return !d.createdAt || d.createdAt.slice(0, 10) <= endDate; });
    var L = Eng.ledger(S, { today: endDate }), b = L.balances;
    var defs = Eng.ACCOUNT_DEFS;
    var assets = [], liabilities = [], owedToMe = [], iOwe = [], buckets = [];
    defs.forEach(function (a) {
      var v = b[a.id] || 0;
      if (a.kind === 'cash') assets.push({ key: a.id, label: a.name, amount: v });
      else if (v !== 0 || (S.accounts.find(function (x) { return x.id === a.id; }) || {}).creditLimit) liabilities.push({ key: a.id, label: a.name + ' (owed)', amount: v });
    });
    (L.debts || []).forEach(function (d) {
      if (!(d.remaining > 0)) return;
      var row = { person: d.person || '', desc: d.description || d.notes || '', amount: d.remaining };
      if (d.direction === 'owed') owedToMe.push(row); else iOwe.push(row);
    });
    (L.commitments || []).forEach(function (c) { if (c.bucket && !c.removed && c.remaining > 0) buckets.push({ name: c.name, amount: c.remaining }); });
    var owedSum = owedToMe.reduce(function (s, x) { return s + x.amount; }, 0), oweSum = iOwe.reduce(function (s, x) { return s + x.amount; }, 0);
    if (owedSum) assets.push({ key: 'owedToMe', label: 'Reimbursements owed to you', amount: owedSum });
    if (oweSum) liabilities.push({ key: 'iOwe', label: 'Money you owe people', amount: oweSum });
    return { date: endDate, assets: assets, liabilities: liabilities, owedToMe: owedToMe, iOwe: iOwe, buckets: buckets,
      upcoming: L.upcomingReserved || 0, available: L.available || 0, primary: L.primary || 0 };
  }
  function totals(s) {
    var other = s.other || [];
    var A = (s.assets || []).reduce(function (t, x) { return t + (x.amount || 0); }, 0) + other.filter(function (o) { return o.type === 'asset'; }).reduce(function (t, o) { return t + (o.amount || 0); }, 0);
    var Lb = (s.liabilities || []).reduce(function (t, x) { return t + (x.amount || 0); }, 0) + other.filter(function (o) { return o.type === 'liability'; }).reduce(function (t, o) { return t + (o.amount || 0); }, 0);
    return { assets: A, liabilities: Lb, net: A - Lb };
  }

  /* ---------- data ---------- */
  var snaps = {}, drafts = {}, meta = { milestones: [] }, db = null, selected = null, view = 'money';
  try { view = localStorage.getItem('aura.money.view') || 'money'; } catch (e) {}

  function freezeDue() {
    if (!db || !store()) return;
    var cur = monthOf(todayET());
    for (var mk = FIRST; mk < cur; mk = nextMonth(mk)) {
      if (snaps[mk]) continue;
      var c = compute(lastDay(mk)); if (!c) return;
      var doc = Object.assign({ month: mk, frozenAt: new Date().toISOString(), auto: true, reflection: drafts[mk] || '', other: [], draft: false }, c);
      doc.netWorth = totals(doc).net;
      snaps[mk] = doc;
      (function (mk, doc) { var ref = db.collection('networth').doc(mk); ref.get().then(function (s) { var v = s.exists ? s.data() : null; if (!v || !v.assets) { if (v && v.reflection) doc.reflection = v.reflection; ref.set(doc); } }); })(mk, doc);
    }
  }
  function series() {
    var cur = monthOf(todayET()), out = [];
    Object.keys(snaps).sort().forEach(function (mk) { if (mk < cur) out.push({ mk: mk, snap: snaps[mk], net: totals(snaps[mk]).net, live: false }); });
    if (cur >= FIRST) { var c = compute(todayET()); if (c) { var lv = Object.assign({ month: cur, live: true, other: [], reflection: drafts[cur] || '' }, c); out.push({ mk: cur, snap: lv, net: totals(lv).net, live: true }); } }
    return out;
  }

  /* ---------- UI shell: Money | Net worth switch ---------- */
  var bar = document.createElement('div'); bar.className = 'nw-switch';
  bar.innerHTML = '<button type="button" data-v="money">Money</button><button type="button" data-v="nw">Net worth</button>';
  var root = document.createElement('div'); root.id = 'nw-root'; root.hidden = true;
  panel.insertBefore(bar, host); panel.appendChild(root);
  var css = document.createElement('style');
  css.textContent = [
    '.nw-switch{display:flex;gap:4px;background:#f1eefb;border-radius:999px;padding:4px;width:max-content;margin:0 0 14px}',
    '.nw-switch button{font:inherit;font-weight:700;font-size:13.5px;border:0;background:none;padding:8px 18px;border-radius:999px;color:var(--ink-2);cursor:pointer}',
    '.nw-switch button.on{background:#fff;color:#6a3fd1;box-shadow:0 1px 4px rgba(80,50,160,.18)}',
    '#nw-root{display:grid;gap:16px}#nw-root[hidden]{display:none}',
    '.nw-card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px}',
    '.nw-head{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-end}',
    '.nw-big{font-size:34px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}',
    '.nw-sub{font-size:13px;color:var(--ink-3)}',
    '.nw-chg{font-weight:700;font-size:14px}.nw-up{color:#17703d}.nw-down{color:#b01d43}',
    '.nw-chart{position:relative;margin-top:10px}.nw-chart svg{width:100%;height:auto;display:block;overflow:visible}',
    '.nw-pt{cursor:pointer}.nw-pt:hover circle.dot,.nw-pt.on circle.dot{r:7}',
    '.nw-tip{position:absolute;pointer-events:none;background:#fff;border:1px solid var(--line);border-radius:10px;padding:6px 9px;font-size:12px;box-shadow:0 8px 24px rgba(60,40,120,.15);white-space:nowrap;transform:translate(-50%,-115%)}',
    '.nw-table{width:100%;border-collapse:collapse;font-size:13.5px}.nw-table th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--ink-3);padding:6px 4px;border-bottom:1px solid var(--line)}',
    '.nw-table td{padding:8px 4px;border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums}.nw-table tr{cursor:pointer}.nw-table tr:hover td{background:#faf8ff}.nw-table td.r,.nw-table th.r{text-align:right}',
    '.nw-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:720px){.nw-grid{grid-template-columns:1fr}}',
    '.nw-list{display:grid;gap:6px;font-size:13.5px}.nw-row{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px dashed var(--line)}.nw-row b{font-variant-numeric:tabular-nums}',
    '.nw-h3{font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3);margin:0 0 8px}',
    '.nw-split{height:12px;border-radius:999px;background:#fde4ea;overflow:hidden;margin:8px 0}.nw-split i{display:block;height:100%;background:linear-gradient(90deg,#c2187a,#6a3fd1)}',
    '.nw-btn{font:inherit;font-size:13px;font-weight:700;padding:8px 14px;border-radius:10px;border:1px solid var(--line-2);background:#fff;cursor:pointer;color:var(--ink)}',
    '.nw-btn.pri{border:0;color:#fff;background:linear-gradient(90deg,#c2187a,#6a3fd1)}.nw-btn.sm{padding:5px 10px;font-size:12px}',
    '.nw-in{font:inherit;padding:8px 10px;border:1px solid var(--line-2);border-radius:9px;width:100%;box-sizing:border-box}',
    '.nw-note{background:#fff7e6;border:1px solid #f3dca8;border-radius:12px;padding:10px 12px;font-size:13px}',
    '.nw-tag{display:inline-block;font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#efebfe;color:#6a3fd1}',
    '.nw-ms{display:grid;gap:10px}.nw-msrow{display:grid;gap:4px}.nw-bar{height:8px;background:#eeeafd;border-radius:999px;overflow:hidden}.nw-bar i{display:block;height:100%;background:linear-gradient(90deg,#c2187a,#6a3fd1)}',
    '.nw-actions{display:flex;gap:8px;flex-wrap:wrap}'
  ].join('');
  document.head.appendChild(css);

  function setView(v) {
    view = v; try { localStorage.setItem('aura.money.view', v); } catch (e) {}
    bar.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); });
    host.hidden = v !== 'money'; root.hidden = v !== 'nw';
    if (v === 'nw') render();
  }
  bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (b) setView(b.dataset.v); });

  /* ---------- chart ---------- */
  function chartSVG(pts, ms) {
    var W = 720, H = 240, P = { l: 64, r: 16, t: 16, b: 30 };
    if (!pts.length) return '<div class="nw-sub">No data yet.</div>';
    var vals = pts.map(function (p) { return p.net; }).concat(ms.map(function (m) { return m.target; }));
    var lo = Math.min.apply(null, vals.concat([0])), hi = Math.max.apply(null, vals.concat([1]));
    var pad = (hi - lo) * 0.12 || 10000; lo -= pad; hi += pad;
    var x = function (i) { return pts.length === 1 ? (P.l + W - P.r) / 2 : P.l + i * (W - P.l - P.r) / (pts.length - 1); };
    var y = function (v) { return P.t + (hi - v) * (H - P.t - P.b) / (hi - lo); };
    var g = '';
    for (var k = 0; k <= 4; k++) { var v = lo + (hi - lo) * k / 4, yy = y(v); g += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + yy + '" y2="' + yy + '" stroke="#f0edf8"/><text x="' + (P.l - 8) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" fill="#8a87a0">' + usd0(v) + '</text>'; }
    if (lo < 0 && hi > 0) g += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y(0) + '" y2="' + y(0) + '" stroke="#d6d0ea"/>';
    ms.forEach(function (m) { var yy = y(m.target); g += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + yy + '" y2="' + yy + '" stroke="#c2187a" stroke-dasharray="5 5" opacity=".6"/><text x="' + (W - P.r) + '" y="' + (yy - 5) + '" text-anchor="end" font-size="11" font-weight="700" fill="#c2187a">' + esc(m.name) + ' · ' + usd0(m.target) + '</text>'; });
    var solid = pts.filter(function (p) { return !p.live; });
    var path = solid.map(function (p, i) { return (i ? 'L' : 'M') + x(pts.indexOf(p)) + ',' + y(p.net); }).join(' ');
    if (solid.length) g += '<path d="' + path + ' L' + x(pts.indexOf(solid[solid.length - 1])) + ',' + y(lo) + ' L' + x(0) + ',' + y(lo) + 'Z" fill="url(#nwfill)" opacity=".35"/><path d="' + path + '" fill="none" stroke="url(#nwline)" stroke-width="3" stroke-linejoin="round"/>';
    var last = pts[pts.length - 1];
    if (last.live && solid.length) g += '<line x1="' + x(pts.indexOf(solid[solid.length - 1])) + '" y1="' + y(solid[solid.length - 1].net) + '" x2="' + x(pts.length - 1) + '" y2="' + y(last.net) + '" stroke="#6a3fd1" stroke-width="2.5" stroke-dasharray="6 6"/>';
    pts.forEach(function (p, i) {
      g += '<g class="nw-pt' + (p.mk === selected ? ' on' : '') + '" data-mk="' + p.mk + '"><rect x="' + (x(i) - 22) + '" y="' + P.t + '" width="44" height="' + (H - P.t - P.b) + '" fill="transparent"/>' +
        '<circle class="dot" cx="' + x(i) + '" cy="' + y(p.net) + '" r="5" fill="' + (p.live ? '#fff' : '#6a3fd1') + '" stroke="#6a3fd1" stroke-width="2.5"/>' +
        '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="#8a87a0">' + label(p.mk, true) + (p.live ? '*' : '') + '</text></g>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '"><defs><linearGradient id="nwline" x1="0" x2="1"><stop offset="0" stop-color="#c2187a"/><stop offset="1" stop-color="#6a3fd1"/></linearGradient><linearGradient id="nwfill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#6a3fd1" stop-opacity=".5"/><stop offset="1" stop-color="#6a3fd1" stop-opacity="0"/></linearGradient></defs>' + g + '</svg>';
  }

  /* ---------- month detail (the position as it was then) ---------- */
  function chgOf(pts, i) {
    if (i <= 0) return null;
    var d = pts[i].net - pts[i - 1].net, base = Math.abs(pts[i - 1].net);
    return { d: d, pct: base ? d / base * 100 : null };
  }
  function chgHTML(c) { if (!c) return '<span class="nw-sub">First snapshot</span>'; var cls = c.d >= 0 ? 'nw-up' : 'nw-down'; return '<span class="nw-chg ' + cls + '">' + usd(c.d, true) + (c.pct != null ? ' (' + (c.d >= 0 ? '+' : '') + c.pct.toFixed(1) + '%)' : '') + '</span>'; }
  function rows(list, f) { return list.length ? list.map(f).join('') : '<div class="nw-sub">None</div>'; }

  function detailHTML(p, c, editing) {
    var s = p.snap, t = totals(s), other = s.other || [];
    var when = p.live ? 'Live today · freezes ' + prettyDate(lastDay(p.mk)) : 'Snapshot of ' + prettyDate(s.date) + (s.edited ? ' · edited' : '');
    var big = c && (Math.abs(c.d) >= 25000 || (c.pct != null && Math.abs(c.pct) >= 5));
    var share = t.assets > 0 ? Math.max(0, Math.min(100, (t.assets - Math.max(t.liabilities, 0)) / t.assets * 100)) : 0;
    var h = '<div class="nw-card" id="nw-detail"><div class="nw-head"><div><div class="nw-sub">' + esc(label(p.mk)) + ' · ' + esc(when) + '</div><div class="nw-big">' + usd(t.net) + '</div><div>' + chgHTML(c) + ' <span class="nw-sub">vs previous month</span></div></div>' +
      '<div class="nw-actions">' + (p.live ? '' : '<button class="nw-btn sm" data-act="edit">' + (editing ? 'Cancel editing' : 'Edit snapshot') + '</button><button class="nw-btn sm" data-act="recalc">Recalculate from records</button>') + '</div></div>' +
      '<div class="nw-split" title="Share of assets you keep after what you owe"><i style="width:' + share.toFixed(1) + '%"></i></div><div class="nw-sub">Assets ' + usd(t.assets) + ' · Owed ' + usd(t.liabilities) + '</div></div>';
    if (editing) {
      h += '<div class="nw-card"><div class="nw-h3">Edit ' + esc(label(p.mk)) + '</div><div class="nw-list" id="nw-edit">' +
        s.assets.map(function (a, i) { return '<label class="nw-row"><span>' + esc(a.label) + '</span><input class="nw-in" style="max-width:160px" data-k="assets" data-i="' + i + '" value="' + (a.amount / 100).toFixed(2) + '"></label>'; }).join('') +
        s.liabilities.map(function (a, i) { return '<label class="nw-row"><span>' + esc(a.label) + '</span><input class="nw-in" style="max-width:160px" data-k="liabilities" data-i="' + i + '" value="' + (a.amount / 100).toFixed(2) + '"></label>'; }).join('') +
        '</div><p class="nw-sub">Other things the money tab doesn’t track (a Roth IRA, a car, a student loan):</p><div class="nw-list" id="nw-other">' +
        other.map(function (o, i) { return '<div class="nw-row"><input class="nw-in" data-o="label" data-i="' + i + '" value="' + esc(o.label) + '"><select class="nw-in" style="max-width:120px" data-o="type" data-i="' + i + '"><option value="asset"' + (o.type === 'asset' ? ' selected' : '') + '>Asset</option><option value="liability"' + (o.type === 'liability' ? ' selected' : '') + '>I owe</option></select><input class="nw-in" style="max-width:130px" data-o="amount" data-i="' + i + '" value="' + (o.amount / 100).toFixed(2) + '"><button class="nw-btn sm" data-act="delother" data-i="' + i + '">✕</button></div>'; }).join('') +
        '</div><div class="nw-actions" style="margin-top:10px"><button class="nw-btn sm" data-act="addother">+ Add other item</button><button class="nw-btn pri" data-act="saveedit">Save changes</button></div></div>';
    }
    h += '<div class="nw-grid"><div class="nw-card"><div class="nw-h3">What you had</div><div class="nw-list">' +
      rows(s.assets, function (a) { return '<div class="nw-row"><span>' + esc(a.label) + '</span><b>' + usd(a.amount) + '</b></div>'; }) +
      other.filter(function (o) { return o.type === 'asset'; }).map(function (o) { return '<div class="nw-row"><span>' + esc(o.label) + ' <span class="nw-tag">other</span></span><b>' + usd(o.amount) + '</b></div>'; }).join('') +
      (s.buckets && s.buckets.length ? '<div class="nw-sub" style="margin-top:6px">Inside Wealthfront: ' + s.buckets.map(function (b) { return esc(b.name) + ' ' + usd(b.amount); }).join(' · ') + ' · Primary ' + usd(s.primary) + '</div>' : '') +
      '</div></div><div class="nw-card"><div class="nw-h3">What you owed</div><div class="nw-list">' +
      rows(s.liabilities, function (a) { return '<div class="nw-row"><span>' + esc(a.label) + '</span><b>' + usd(a.amount) + '</b></div>'; }) +
      other.filter(function (o) { return o.type === 'liability'; }).map(function (o) { return '<div class="nw-row"><span>' + esc(o.label) + ' <span class="nw-tag">other</span></span><b>' + usd(o.amount) + '</b></div>'; }).join('') +
      '</div></div></div>';
    h += '<div class="nw-grid"><div class="nw-card"><div class="nw-h3">Reimbursements owed to you</div><div class="nw-list">' +
      rows(s.owedToMe || [], function (d) { return '<div class="nw-row"><span>' + esc(d.person) + (d.desc ? ' <span class="nw-sub">· ' + esc(d.desc) + '</span>' : '') + '</span><b>' + usd(d.amount) + '</b></div>'; }) +
      '</div></div><div class="nw-card"><div class="nw-h3">Money you owed people</div><div class="nw-list">' +
      rows(s.iOwe || [], function (d) { return '<div class="nw-row"><span>' + esc(d.person) + (d.desc ? ' <span class="nw-sub">· ' + esc(d.desc) + '</span>' : '') + '</span><b>' + usd(d.amount) + '</b></div>'; }) +
      '</div></div></div>';
    h += '<div class="nw-card"><div class="nw-row"><span>Set aside for upcoming expenses</span><b>' + usd(s.upcoming) + '</b></div><div class="nw-row"><span>Available after commitments</span><b>' + usd(s.available) + '</b></div>' +
      '<div class="nw-sub" style="margin-top:6px">Upcoming expenses are future spending, so they don’t lower net worth until you actually pay them.</div></div>';
    h += '<div class="nw-card"><div class="nw-h3">Monthly reflection</div>' +
      (big && !s.reflection ? '<div class="nw-note" style="margin-bottom:8px">Your net worth moved ' + usd(c.d, true) + (c.pct != null ? ' (' + c.pct.toFixed(1) + '%)' : '') + ' this month. What happened?</div>' : '') +
      '<textarea class="nw-in" id="nw-refl" rows="3" placeholder="What drove this month? (paycheck, trip, big purchase, refund…)">' + esc(s.reflection || '') + '</textarea>' +
      '<div class="nw-actions" style="margin-top:8px"><button class="nw-btn sm pri" data-act="saverefl">Save reflection</button><span class="nw-sub" id="nw-refl-ok"></span></div></div>';
    return h;
  }

  /* ---------- milestones ---------- */
  function milestonesHTML(curNet) {
    var ms = meta.milestones || [];
    var h = '<div class="nw-card"><div class="nw-head"><div class="nw-h3" style="margin:0">Milestones</div><button class="nw-btn sm" data-act="addms">+ Add milestone</button></div><div class="nw-ms" style="margin-top:10px">';
    if (!ms.length) h += '<div class="nw-sub">Set a net worth target, for example "$10,000 by Dec 2027". It shows as a line on the graph.</div>';
    ms.forEach(function (m, i) {
      var pct = m.target > 0 ? Math.max(0, Math.min(100, curNet / m.target * 100)) : 0, hit = curNet >= m.target;
      h += '<div class="nw-msrow"><div class="nw-row" style="border:0;padding:0"><span><b>' + esc(m.name) + '</b> <span class="nw-sub">' + usd0(m.target) + (m.by ? ' by ' + esc(prettyDate(m.by)) : '') + '</span>' + (hit ? ' <span class="nw-tag">reached</span>' : '') + '</span><span><span class="nw-sub">' + pct.toFixed(0) + '%</span> <button class="nw-btn sm" data-act="editms" data-i="' + i + '">Edit</button></span></div><div class="nw-bar"><i style="width:' + pct.toFixed(1) + '%"></i></div></div>';
    });
    return h + '</div><div id="nw-msform"></div></div>';
  }
  function msForm(i) {
    var m = i >= 0 ? meta.milestones[i] : { name: '', target: 0, by: '' };
    document.getElementById('nw-msform').innerHTML = '<div class="nw-list" style="margin-top:10px"><input class="nw-in" id="nw-ms-name" placeholder="Name (e.g. End of 2027)" value="' + esc(m.name) + '">' +
      '<input class="nw-in" id="nw-ms-target" placeholder="Target amount, e.g. 15000" value="' + (m.target ? (m.target / 100).toFixed(0) : '') + '"><input class="nw-in" type="date" id="nw-ms-by" value="' + esc(m.by || '') + '">' +
      '<div class="nw-actions"><button class="nw-btn pri sm" data-act="savems" data-i="' + i + '">Save</button>' + (i >= 0 ? '<button class="nw-btn sm" data-act="delms" data-i="' + i + '">Delete</button>' : '') + '<button class="nw-btn sm" data-act="cancelms">Cancel</button></div></div>';
  }

  /* ---------- render ---------- */
  var editing = false, draft = null;
  function render() {
    if (view !== 'nw') return;
    if (!store()) { root.innerHTML = '<div class="nw-card nw-sub">Loading your money…</div>'; return; }
    freezeDue();
    var pts = series(); if (!pts.length) { root.innerHTML = '<div class="nw-card">Net worth tracking starts in December 2026.</div>'; return; }
    if (!selected || !pts.some(function (p) { return p.mk === selected; })) selected = pts[pts.length - 1].mk;
    var i = pts.findIndex(function (p) { return p.mk === selected; }), p = pts[i], cur = pts[pts.length - 1];
    var firstOfficial = pts.some(function (q) { return !q.live; }) ? '' : '<div class="nw-note">Your first official snapshot is saved on <b>Dec 31, 2026</b>. Until then this shows December live, from your money records.</div>';
    var tbl = '<div class="nw-card"><div class="nw-h3">Month by month</div><table class="nw-table"><tr><th>Month</th><th class="r">Net worth</th><th class="r">Change</th><th class="r">%</th></tr>' +
      pts.slice().reverse().map(function (q) { var j = pts.indexOf(q), c = chgOf(pts, j); return '<tr data-mk="' + q.mk + '"><td>' + esc(label(q.mk)) + (q.live ? ' <span class="nw-tag">live</span>' : '') + (q.snap.reflection ? ' ✎' : '') + '</td><td class="r">' + usd(q.net) + '</td><td class="r ' + (c ? (c.d >= 0 ? 'nw-up' : 'nw-down') : '') + '">' + (c ? usd(c.d, true) : '—') + '</td><td class="r">' + (c && c.pct != null ? (c.d >= 0 ? '+' : '') + c.pct.toFixed(1) + '%' : '—') + '</td></tr>'; }).join('') + '</table></div>';
    root.innerHTML = firstOfficial +
      '<div class="nw-card"><div class="nw-head"><div><div class="nw-sub">Net worth today</div><div class="nw-big">' + usd(cur.net) + '</div><div>' + chgHTML(chgOf(pts, pts.length - 1)) + ' <span class="nw-sub">this month so far</span></div></div><div class="nw-sub">Tap any month on the graph to see your money as it was then.</div></div>' +
      '<div class="nw-chart" id="nw-chart">' + chartSVG(pts, meta.milestones || []) + '<div class="nw-tip" id="nw-tip" hidden></div></div><div class="nw-sub">* live month (not frozen yet)</div></div>' +
      detailHTML(p, chgOf(pts, i), editing && !p.live) + milestonesHTML(cur.net) + tbl;
    root._pts = pts;
  }

  /* ---------- events ---------- */
  root.addEventListener('mousemove', function (e) {
    var g = e.target.closest('.nw-pt'), tip = document.getElementById('nw-tip'); if (!tip) return;
    if (!g) { tip.hidden = true; return; }
    var pt = root._pts.find(function (q) { return q.mk === g.dataset.mk; }); if (!pt) return;
    var box = document.getElementById('nw-chart').getBoundingClientRect(), c = g.querySelector('circle').getBoundingClientRect();
    tip.hidden = false; tip.style.left = (c.left - box.left + c.width / 2) + 'px'; tip.style.top = (c.top - box.top) + 'px';
    tip.innerHTML = '<b>' + esc(label(pt.mk)) + '</b> · ' + usd(pt.net);
  });
  root.addEventListener('click', function (e) {
    var g = e.target.closest('.nw-pt, tr[data-mk]');
    if (g && g.dataset.mk) { selected = g.dataset.mk; editing = false; render(); var dt = document.getElementById('nw-detail'); if (dt && g.tagName === 'TR') dt.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.dataset.act, s = snaps[selected];
    if (act === 'saverefl') {
      var txt = document.getElementById('nw-refl').value.trim();
      var cur = monthOf(todayET());
      var ref = db.collection('networth').doc(selected);
      if (s) { s.reflection = txt; ref.set({ reflection: txt }, { merge: true }); }
      else if (selected === cur) { drafts[cur] = txt; ref.set({ month: cur, reflection: txt, draft: true }, { merge: true }); }
      document.getElementById('nw-refl-ok').textContent = 'Saved ✓';
      return;
    }
    if (act === 'edit') { editing = !editing; draft = s ? JSON.parse(JSON.stringify(s)) : null; render(); return; }
    if (act === 'recalc' && s) {
      if (!confirm('Recalculate ' + label(selected) + ' from your money records as of ' + prettyDate(lastDay(selected)) + '? Your reflection and "other" items are kept.')) return;
      var c = compute(lastDay(selected)); if (!c) return;
      var upd = Object.assign({}, s, c, { edited: true, editedAt: new Date().toISOString() }); upd.netWorth = totals(upd).net;
      snaps[selected] = upd; db.collection('networth').doc(selected).set(upd); render(); return;
    }
    if (act === 'addother' && draft) { collectEdit(); draft.other = (draft.other || []).concat([{ label: 'Roth IRA', type: 'asset', amount: 0 }]); snaps[selected] = draft; render(); return; }
    if (act === 'delother' && draft) { collectEdit(); draft.other.splice(+b.dataset.i, 1); snaps[selected] = draft; render(); return; }
    if (act === 'saveedit' && draft) {
      collectEdit(); draft.edited = true; draft.editedAt = new Date().toISOString(); draft.netWorth = totals(draft).net;
      snaps[selected] = draft; db.collection('networth').doc(selected).set(draft); editing = false; render(); return;
    }
    if (act === 'addms') { msForm(-1); return; }
    if (act === 'editms') { msForm(+b.dataset.i); return; }
    if (act === 'cancelms') { document.getElementById('nw-msform').innerHTML = ''; return; }
    if (act === 'savems' || act === 'delms') {
      var ms = (meta.milestones || []).slice(), k = +b.dataset.i;
      if (act === 'delms') ms.splice(k, 1);
      else {
        var t = cents(document.getElementById('nw-ms-target').value), nm = document.getElementById('nw-ms-name').value.trim() || 'Milestone';
        if (t == null) { alert('Enter a target amount, like 15000'); return; }
        var m = { name: nm, target: t, by: document.getElementById('nw-ms-by').value || '' };
        if (k >= 0) ms[k] = m; else ms.push(m);
      }
      meta.milestones = ms; db.doc('state/networth').set({ milestones: ms }, { merge: true }); render(); return;
    }
  });
  function collectEdit() {
    if (!draft) return;
    root.querySelectorAll('#nw-edit input').forEach(function (inp) { var v = cents(inp.value); if (v != null) draft[inp.dataset.k][+inp.dataset.i].amount = v; });
    root.querySelectorAll('#nw-other [data-o]').forEach(function (inp) { var o = draft.other[+inp.dataset.i]; if (!o) return; if (inp.dataset.o === 'amount') { var v = cents(inp.value); if (v != null) o.amount = v; } else o[inp.dataset.o] = inp.value; });
  }

  /* ---------- wiring ---------- */
  window.claude.use('db').then(function (d) {
    db = d;
    db.collection('networth').onSnapshot(function (q) {
      var next = {}, dr = {}; q.forEach(function (doc) { var v = doc.data(); if (!v) return; if (v.assets) next[doc.id] = v; else if (v.reflection != null) dr[doc.id] = v.reflection; });
      snaps = next; drafts = dr; if (!editing) render();
    }, function () {});
    db.doc('state/networth').onSnapshot(function (s) { meta = (s.exists && s.data()) || { milestones: [] }; if (!meta.milestones) meta.milestones = []; if (!editing) render(); }, function () {});
  }).catch(function () {});
  if (window.OrbitMoney && window.OrbitMoney.subscribe) window.OrbitMoney.subscribe(function () { if (!editing) render(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { freezeDue(); render(); } });
  setView(view);
})();
