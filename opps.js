/* ===== AURA · Opportunities tab (Phase 1) =====
   Finds business problems real people describe online, researches the promising ones, and shows
   evidence-backed opportunity cards you can Save or Dismiss.
   Where things come from:
   - Emerging problems: the 6 AM job reads your problem-spotting Google Alerts (config/oppfeeds),
     sorts real asks from noise and groups them (state/opps). Only real saved posts back a problem.
   - Research: the Supabase function "opps-research" (holds the Gemini key). On the free tier there is no
     web search: evidence is only the real posts your alerts collected, and competitors are marked "not checked".
     It returns a card only if 2+ independent sites back it and one post is from the last 90 days.
   - What leaves AURA: the problem sentence, public post links, and your research profile
     (likes, dislikes, skills, hours, ideas to skip). Never your name, money, classes, calendar or people.
   Data (your account only): opps/<id>, oppasks/<id>, state/opps, state/oppusage, prefs/opps, config/oppfeeds.
   Nothing here is ever generated as a fallback: when there's no evidence, the tab says so. */
(function () {
  'use strict';
  var tabs = document.getElementById('tabs');
  if (!tabs || document.getElementById('v-opps')) return;

  var FN = 'opps-research', DAILY_LIMIT = 10;
  var W = { evidence: 20, pay: 15, distribution: 15, maintenance: 15, interest: 10, aiBuildable: 10, differentiation: 5, cost: 5, legal: 5 };
  var WL = { evidence: 'Evidence', pay: 'Willingness to pay', distribution: 'Reach without selling', maintenance: 'Low maintenance', interest: 'Fits your interests',
    aiBuildable: 'Buildable with AI', differentiation: 'Differentiation', cost: 'Low startup cost', legal: 'Low legal complexity' };
  var REASONS = ['Not interested', 'Too competitive', 'Too hard to build', 'Needs sales calls', 'Legal or regulated', 'Already considered', 'Weak evidence', 'Other'];
  var SEED_SKIP = [{ id: 'deal-room', title: 'The Deal Room', problem: 'An idea you already considered.', reason: 'Already considered' }];

  /* ---------- tab + panel (right after Today) ---------- */
  var btn = document.createElement('button');
  btn.setAttribute('role', 'tab'); btn.dataset.v = 'opps'; btn.setAttribute('aria-selected', 'false');
  btn.innerHTML = 'Opportunities <span class="n" id="c-opps"></span>';
  var todayBtn = tabs.querySelector('button[data-v="today"]');
  tabs.insertBefore(btn, todayBtn ? todayBtn.nextSibling : tabs.firstChild);
  var sec = document.createElement('section');
  sec.className = 'panel'; sec.id = 'v-opps'; sec.hidden = true;
  var today = document.getElementById('v-today');
  (today && today.parentNode ? today.parentNode : document.body).insertBefore(sec, today ? today.nextSibling : null);

  var css = document.createElement('style'); css.id = 'opps-css';
  css.textContent = [
    '#v-opps .op-head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:flex-end}',
    '#v-opps .op-head h1{margin:0;font-size:22px;letter-spacing:-.01em}',
    '#v-opps .op-status{font-size:12px;color:var(--ink-3);margin-top:4px}',
    '#v-opps .op-status.bad{color:var(--crit)}',
    '#v-opps .op-form{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}',
    '#v-opps .op-form input,#v-opps textarea,#v-opps select{font:inherit;font-size:13.5px;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:8px;padding:9px 11px;min-width:0;color-scheme:light}',
    '#v-opps .op-form input{flex:1 1 260px}',
    '#v-opps textarea{width:100%;min-height:56px;resize:vertical;box-sizing:border-box}',
    '#v-opps .op-btn{font-family:var(--mono);font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;padding:8px 13px;border-radius:8px;border:1px solid rgba(106,63,209,.5);color:#6a3fd1;background:rgba(106,63,209,.08);cursor:pointer;white-space:nowrap}',
    '#v-opps .op-btn.go{color:#fff;border-color:rgba(214,4,122,.6);background:linear-gradient(180deg,#e0067f,#8b5cf6)}',
    '#v-opps .op-btn.ghost{border-color:var(--line-2);color:var(--ink-2);background:transparent}',
    '#v-opps .op-btn[disabled]{opacity:.45;cursor:default}',
    '#v-opps .op-note{font-size:12.5px;color:var(--ink-2);margin-top:10px;line-height:1.45}',
    '#v-opps .op-note.warn{color:var(--warn)}#v-opps .op-note.bad{color:var(--crit)}',
    '#v-opps .op-empty{font-size:13px;color:var(--ink-3);padding:6px 0}',
    '#v-opps .op-prob{border-top:1px solid var(--line-3);padding:11px 0;display:flex;gap:12px;align-items:flex-start;justify-content:space-between}',
    '#v-opps .op-prob:first-child{border-top:none;padding-top:0}',
    '#v-opps .op-prob .t{font-size:13.5px;font-weight:500}',
    '#v-opps .op-prob .s{font-size:11.5px;color:var(--ink-3);margin-top:3px}',
    '#v-opps .op-pacts{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;align-items:center;max-width:330px}',
    '#v-opps .op-btn.op-mk-liked{color:var(--good);border-color:rgba(24,121,78,.5);background:rgba(24,121,78,.08)}',
    '#v-opps .op-btn.op-mk-maybe{color:var(--warn);border-color:rgba(180,83,9,.5);background:rgba(180,83,9,.08)}',
    '#v-opps .op-btn.op-mk-dismissed{color:var(--crit);border-color:rgba(196,43,66,.45);background:rgba(196,43,66,.06)}',
    '#v-opps .op-btn.op-mk-liked[aria-pressed=true]{color:#fff;background:var(--good);border-color:var(--good)}',
    '#v-opps .op-btn.op-mk-maybe[aria-pressed=true]{color:#fff;background:var(--warn);border-color:var(--warn)}',
    '#v-opps .op-btn.op-mk-dismissed[aria-pressed=true]{color:#fff;background:var(--crit);border-color:var(--crit)}',
    '@media (max-width:640px){#v-opps .op-prob{flex-direction:column}#v-opps .op-pacts{justify-content:flex-start;max-width:none}}',
    '#v-opps .op-wait{font-family:var(--mono);font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);border:1px dashed var(--line-2);border-radius:8px;padding:7px 9px;white-space:nowrap}',
    '#v-opps .op-prob .links{font-size:11.5px;margin-top:4px;display:flex;flex-wrap:wrap;gap:4px 10px}',
    '#v-opps a{color:#6a3fd1;text-decoration:none}#v-opps a:hover{text-decoration:underline}',
    '#v-opps .op-card{border:1px solid var(--line-2);border-radius:14px;padding:16px;margin-top:12px;background:#fff}',
    '#v-opps .op-card:first-child{margin-top:0}',
    '#v-opps .op-ch{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}',
    '#v-opps .op-ch h3{margin:0;font-size:16px}',
    '#v-opps .op-ch .p{font-size:13.5px;color:var(--ink-2);margin-top:4px}',
    '#v-opps .op-score{text-align:center;min-width:58px;border-radius:12px;padding:6px 8px;background:rgba(106,63,209,.08);cursor:pointer;border:0;font:inherit}',
    '#v-opps .op-score b{display:block;font-size:22px;line-height:1.1;color:#6a3fd1}#v-opps .op-score span{font-size:9.5px;color:var(--ink-3);font-family:var(--mono);letter-spacing:.08em}',
    '#v-opps .op-break{display:grid;grid-template-columns:1fr auto;gap:2px 12px;font-size:12px;margin:10px 0 0;padding:10px 12px;border-radius:10px;background:var(--panel-2)}',
    '#v-opps .op-break .n{color:var(--ink-3);font-size:11px;grid-column:1/-1;margin:-1px 0 4px}',
    '#v-opps .op-sec{margin-top:12px}',
    '#v-opps .op-sec h4{margin:0 0 5px;font-family:var(--mono);font-size:9.5px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-3)}',
    '#v-opps .op-sec ul{margin:0;padding-left:18px}#v-opps .op-sec li{font-size:13px;margin:3px 0;line-height:1.45}',
    '#v-opps .op-sec p{margin:0;font-size:13px;line-height:1.45}',
    '#v-opps .lab{font-family:var(--mono);font-size:9px;letter-spacing:.08em;text-transform:uppercase;padding:1px 5px;border-radius:4px;margin-right:5px;border:1px solid var(--line-2);color:var(--ink-3);white-space:nowrap}',
    '#v-opps .lab.fact{border-color:rgba(24,121,78,.4);color:var(--good)}',
    '#v-opps .lab.report{border-color:rgba(11,114,133,.4);color:var(--cyan)}',
    '#v-opps .lab.ai{border-color:rgba(106,63,209,.4);color:#6a3fd1}',
    '#v-opps .lab.est,#v-opps .lab.assume{border-color:rgba(180,83,9,.4);color:var(--warn)}',
    '#v-opps .op-src{font-size:11.5px;color:var(--ink-3);margin:2px 0}',
    '#v-opps .op-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:14px;align-items:center}',
    '#v-opps .op-meta{font-size:11px;color:var(--ink-3);margin-top:10px}',
    '#v-opps details.op-fold>summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center}',
    '#v-opps details.op-fold>summary::-webkit-details-marker{display:none}',
    '#v-opps .op-dis{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid var(--line-3);font-size:13px}',
    '#v-opps .op-dis:first-child{border-top:none}#v-opps .op-dis .r{font-size:11.5px;color:var(--ink-3)}',
    '#v-opps .op-prof{display:grid;gap:8px;margin-top:10px}#v-opps .op-prof label{font-size:12px;color:var(--ink-2);display:grid;gap:4px}',
    '#v-opps .op-prof input{font:inherit;font-size:13.5px;border:1px solid var(--line);border-radius:8px;padding:8px 10px;max-width:120px}',
    '#v-opps .spin{display:inline-block;width:10px;height:10px;border:2px solid rgba(106,63,209,.3);border-top-color:#6a3fd1;border-radius:50%;animation:opspin .8s linear infinite;vertical-align:-1px;margin-right:6px}',
    '@keyframes opspin{to{transform:rotate(360deg)}}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { try { var x = new URL(u); return x.protocol === 'https:' ? x.toString() : ''; } catch (e) { return ''; } }
  function link(u, label) { var s = safeUrl(u); return s ? '<a href="' + esc(s) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>' : esc(label); }
  function etDate(d) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(d || new Date()); }
  function nice(iso) { if (!iso) return ''; var d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function niceTime(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  function norm(s) { return String(s || '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function hash(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return 'p' + (h >>> 0).toString(36); }
  function list(snap) { return snap.docs.map(function (d) { var o = d.data() || {}; o.id = d.id; return o; }); }

  /* Deterministic score: same ratings → same score. Evidence is counted by code, not by the AI. */
  function evidenceRating(c) { var n = c.independentSources || 0; return Math.max(0, Math.min(5, n + 1)) - (c.recentEvidence ? 0 : 2); }
  function scoreOf(c) {
    var r = Object.assign({}, c.ratings || {}, { evidence: evidenceRating(c) }), t = 0, parts = [];
    Object.keys(W).forEach(function (k) { var v = Math.max(0, Math.min(5, Number(r[k]) || 0)); var pts = Math.round(W[k] * v / 5 * 10) / 10; t += pts; parts.push({ k: k, v: v, pts: pts, max: W[k] }); });
    return { total: Math.round(t), parts: parts };
  }

  /* ---------- state ---------- */
  var DB = null, opps = [], st = {}, usage = {}, prof = {}, feeds = null;
  var busy = null, flash = null, openBreak = {}, dismissing = {}, editingNote = {};

  function save(path, data) { return DB ? DB.doc(path).set(data) : Promise.resolve(); }
  function patch(path, data) { return DB ? DB.doc(path).update(data) : Promise.resolve(); }

  function connect() {
    var c = window.claude; if (!c || !c.use) return;
    c.use('db').then(function (db) {
      DB = db;
      DB.collection('opps').onSnapshot(function (s) { opps = list(s); seed(); render(); }, function () {});
      DB.doc('state/opps').onSnapshot(function (s) { st = s.exists ? (s.data() || {}) : {}; render(); }, function () {});
      DB.doc('state/oppusage').onSnapshot(function (s) { usage = s.exists ? (s.data() || {}) : {}; render(); }, function () {});
      DB.doc('prefs/opps').onSnapshot(function (s) { prof = s.exists ? (s.data() || {}) : {}; render(); }, function () {});
      DB.doc('config/oppfeeds').onSnapshot(function (s) { feeds = s.exists ? ((s.data() || {}).feeds || []) : []; render(); }, function () {});
    }).catch(function () {});
  }
  var seeded = false;
  function seed() {   // ideas you already considered start out dismissed, once
    if (seeded || !DB) return; seeded = true;
    SEED_SKIP.forEach(function (x) {
      if (opps.some(function (o) { return o.id === x.id || norm(o.title) === norm(x.title); })) return;
      save('opps/' + x.id, { title: x.title, problem: x.problem, status: 'dismissed', dismissReason: x.reason, seeded: true, createdAt: new Date().toISOString(), dismissedAt: new Date().toISOString() }).catch(function () {});
    });
  }
  function usedToday() { return usage.date === etDate() ? (usage.research || 0) : 0; }
  function skipList() { return opps.filter(function (o) { return o.status === 'dismissed' || o.status === 'saved' || o.status === 'dev'; }).map(function (o) { return o.title; }).slice(0, 30); }

  /* ---------- research ---------- */
  /* Plain-language versions of what the research function says. */
  function explain(res, hosts) {
    var r = String((res && (res.reason || res.error)) || '');
    var where = hosts && hosts.length ? ' (' + hosts.join(', ') + ')' : '';
    if (/independent/.test(r)) return hosts && hosts.length >= 2
      ? 'Not enough proof yet: some of the posts about this could no longer be opened or didn\'t really match, so fewer than 2 different sites back it. AURA keeps collecting every morning; try again when more posts show up.'
      : 'Not enough proof yet: everyone asking about this is on the same site' + where + '. A card needs people on at least 2 different sites. AURA keeps collecting every morning and will show it again when a second site turns up.';
    if (/last 90 days/.test(r)) return 'Not enough proof yet: the posts about this are more than 90 days old.';
    if (/No collected posts/.test(r)) return 'None of the posts AURA has collected talk about this yet. It collects new ones every morning, so try again in a few days, or pick one of the problems below.';
    if (/slow|time limit|50[234]|busy/i.test(r)) return 'Google\'s AI is overloaded right now. Wait a few minutes and try again.';
    if (/limit is used up|429/.test(r)) return 'Today\'s free Gemini allowance is used up. It resets tomorrow.';
    if (/reach|fetch|network/i.test(r)) return 'Couldn\'t reach the research service. Check your connection and try again.';
    return r || 'Research failed for an unknown reason. Try again.';
  }
  /* The real posts your alerts collected in the last 45 days (public links + one-line problem). */
  function collectedPosts() {
    if (!DB) return Promise.resolve([]);
    var cut = new Date(Date.now() - 45 * 864e5).toISOString();
    return DB.collection('oppasks').get().then(function (s) {
      return list(s).filter(function (a) { return a.verdict === 'ask' && (a.published || a.firstSeen || '') >= cut; })
        .sort(function (a, b) { return String(b.published || b.firstSeen).localeCompare(String(a.published || a.firstSeen)); }).slice(0, 120)
        .map(function (a) { return { url: a.url, title: a.title, snippet: a.snippet, published: a.published, problem: a.problem }; });
    }).catch(function () { return []; });
  }
  function invoke(body) {
    if (!window.AuraCloud || !window.AuraCloud.invoke) return Promise.reject(new Error('This AURA build can\'t reach the research function yet. Reload the page.'));
    return window.AuraCloud.invoke(FN, body);
  }
  function research(problem, asks, fromCluster, hosts) {
    if (busy) return;
    problem = String(problem || '').trim();
    if (problem.length < 8) { flash = { cls: 'warn', msg: 'Describe the problem in a sentence first.' }; render(); return; }
    if (usedToday() >= DAILY_LIMIT) { flash = { cls: 'warn', msg: 'You\'ve used today\'s ' + DAILY_LIMIT + ' research runs. They reset tomorrow.' }; render(); return; }
    busy = { problem: problem, started: Date.now(), k: fromCluster || '' }; flash = null; render();
    var d = etDate();
    save('state/oppusage', { date: d, research: usedToday() + 1, total: (usage.total || 0) + 1, lastAt: new Date().toISOString() }).catch(function () {});
    var profile = { likes: prof.likes || '', dislikes: prof.dislikes || '', skills: prof.skills || '', hours: prof.hours || null, skip: skipList() };
    collectedPosts().then(function (pool) {
      return invoke({ mode: 'research', problem: problem, asks: asks || [], pool: pool, profile: profile });
    }).then(function (res) {
      busy = null;
      if (!res || !res.ok) { flash = { cls: 'bad', msg: explain(res, hosts), k: fromCluster || '' }; render(); return; }
      if (!res.card) {
        flash = { cls: 'warn', msg: explain(res, hosts), k: fromCluster || '' };
        render(); return;
      }
      var c = res.card, dup = opps.filter(function (o) { return norm(o.title) === norm(c.title) || (c.duplicateOf && norm(o.title) === norm(c.duplicateOf)); })[0];
      if (dup) { flash = { cls: 'warn', msg: 'This looks the same as “' + dup.title + '”, which you already have (' + dup.status + '). Not added twice.', k: fromCluster || '' }; render(); return; }
      var id = 'o' + Date.now().toString(36);
      var doc = Object.assign({}, c, { status: 'new', createdAt: new Date().toISOString(), query: problem, source: fromCluster ? 'emerging' : 'manual', cluster: fromCluster || '' });
      doc.score = scoreOf(doc).total;
      save('opps/' + id, doc).then(function () {
        if (fromCluster) { var o = {}; o[fromCluster] = { at: new Date().toISOString(), card: id }; patch('state/opps', { researched: Object.assign({}, st.researched || {}, o) }).catch(function () {}); }
        flash = { cls: '', msg: 'Added “' + c.title + '” · ' + doc.score + '/100 · ' + c.independentSources + ' independent sources.' }; render();
      }).catch(function (e) { flash = { cls: 'bad', msg: 'Couldn\'t save the card: ' + (e && e.message || e) }; render(); });
    }).catch(function (e) { busy = null; flash = { cls: 'bad', msg: explain({ error: String(e && e.message || e) }), k: fromCluster || '' }; render(); });
  }

  /* ---------- rendering ---------- */
  function statusLine() {
    var s = st.status;
    if (!feeds) return '<div class="op-status">Loading…</div>';
    if (!feeds.length) return '<div class="op-status bad">No problem-spotting feeds are saved yet.</div>';
    if (!s) return '<div class="op-status">' + feeds.length + ' feeds saved · first check runs at 6 AM</div>';
    var age = Date.now() - Date.parse(s.at), stale = age > 30 * 3600e3, bad = stale || s.feedsOk < s.feeds || s.gemini !== 'ok';
    var when = s.date === etDate() ? 'today ' + niceTime(s.at) : nice(s.at) + ' ' + niceTime(s.at);
    var txt = 'Last checked ' + when + ' · ' + s.feedsOk + '/' + s.feeds + ' feeds · ' + (s.newAsks || 0) + ' new posts · ' + (s.asks || 0) + ' real asks';
    if (stale) txt += ' · the 6 AM check didn\'t run today';
    if (s.feedsOk < s.feeds) txt += ' · ' + (s.feeds - s.feedsOk) + ' feed' + (s.feeds - s.feedsOk > 1 ? 's' : '') + ' failed';
    if (s.gemini !== 'ok') txt += ' · sorting ' + (s.gemini === 'no key' ? 'off (no Gemini key in GitHub)' : 'failed');
    return '<div class="op-status' + (bad ? ' bad' : '') + '"' + (s.feedErrors && s.feedErrors.length ? ' title="' + esc(s.feedErrors.join('\n')) + '"' : '') + '>' + esc(txt) + '</div>';
  }
  function headCard() {
    var left = DAILY_LIMIT - usedToday();
    return '<div class="card pad sec"><div class="op-head"><div><h1>Opportunities</h1>' + statusLine() + '</div></div>' +
      '<form class="op-form" id="op-form"><input id="op-q" maxlength="400" placeholder="Research a problem, e.g. “landlords chasing late rent by text”" autocomplete="off"' + (busy ? ' disabled' : '') + '>' +
      '<button class="op-btn go" type="submit"' + (busy || left <= 0 ? ' disabled' : '') + '>Research</button></form>' +
      '<div class="op-note" style="color:var(--ink-3)">' + left + ' of ' + DAILY_LIMIT + ' research runs left today · uses only posts your alerts collected (no web search, free)</div>' +
      (busy && !busy.k ? '<div class="op-note"><span class="spin"></span>Researching “' + esc(busy.problem.slice(0, 90)) + '” — matching your collected posts, then checking each link…</div>' : '') +
      (flash && !flash.k ? '<div class="op-note ' + flash.cls + '">' + esc(flash.msg) + '</div>' : '') + '</div>';
  }
  function discoveryCard() {
    return '<div class="card pad sec"><div class="cardhead"><h2>Today\'s discovery</h2></div>' +
      '<div class="op-empty">Off for now. The daily pick turns on after you\'ve tested manual research (your rule: no automatic research until it\'s verified).</div></div>';
  }
  /* ---------- emerging problems: Liked / Maybe / Dismissed ----------
     The 6 AM job regroups posts every morning, so a problem's wording can change. A mark is saved with a copy
     of the problem (state/opps.marks) and follows it by its posts: same wording OR any post in common. */
  var MARKS = { liked: 'Liked', maybe: 'Maybe', dismissed: 'Dismissed' };
  function marksMap() {
    var m = Object.assign({}, st.marks || {});
    Object.keys(st.dismissedProblems || {}).forEach(function (k) { if (!m[k]) m[k] = { mark: 'dismissed', at: st.dismissedProblems[k], label: '' }; });   // old "Hide"
    return m;
  }
  function markOf(c) {
    var m = marksMap(), k = hash(c.label);
    if (m[k]) return Object.assign({ key: k }, m[k]);
    var ids = c.askIds || [];
    for (var key in m) { if ((m[key].askIds || []).some(function (id) { return ids.indexOf(id) >= 0; })) return Object.assign({ key: key }, m[key]); }
    return null;
  }
  /* For a marked problem, the newest version of it in this morning's groups (more posts, maybe a 2nd site). */
  function liveOf(mk) {
    var cl = st.clusters || [];
    return cl.filter(function (c) { var x = markOf(c); return x && x.key === mk.key; })[0] || null;
  }
  function probRow(c, k, mark) {
    var btn = function (m) {
      var on = mark === m;
      return '<button class="op-btn ' + (on ? '' : 'ghost') + ' op-mk-' + m + '" data-op="mark" data-m="' + m + '" data-k="' + k + '" aria-pressed="' + on + '"' +
        ' aria-label="' + (on ? 'Remove from ' : 'Move to ') + MARKS[m] + ': ' + esc(c.label.slice(0, 60)) + '">' + (m === 'dismissed' ? 'Dismiss' : MARKS[m]) + '</button>';
    };
    return '<div class="op-prob"><div style="min-width:0"><div class="t">' + esc(c.label) + '</div>' +
      '<div class="s">' + (c.count || 0) + ' post' + (c.count > 1 ? 's' : '') + ' · ' + (c.independent || 0) + ' independent site' + (c.independent > 1 ? 's' : '') + ' (' + esc((c.hosts || []).join(', ')) + ')' + (c.last ? ' · latest ' + nice(c.last) : '') + '</div>' +
      '<div class="links" id="op-l-' + k + '"></div>' +
      (busy && busy.k === k ? '<div class="op-note"><span class="spin"></span>Researching… matching posts and checking each link (about 10 seconds)</div>' : '') +
      (flash && flash.k === k ? '<div class="op-note ' + flash.cls + '">' + esc(flash.msg) + '</div>' : '') + '</div>' +
      '<div class="op-pacts">' +
      (c.independent >= 2 ? '<button class="op-btn go" data-op="rc" data-k="' + k + '"' + (busy ? ' disabled' : '') + '>Research</button>'
        : '<span class="op-wait" title="A card needs people on at least 2 different sites. AURA checks again every morning.">Needs a 2nd site</span>') +
      btn('liked') + btn('maybe') + btn('dismissed') + '</div></div>';
  }
  var rowSrc = {};   // key -> problem shown in that row (for Research and marking)
  function problemsCard() {
    var cl = (st.clusters || []), done = st.researched || {};
    var shown = cl.filter(function (c) { var k = hash(c.label); return !(done[k] && done[k].card) && !markOf(c); }).slice(0, 5);
    var body = shown.length ? shown.map(function (c) { var k = hash(c.label); rowSrc[k] = c; return probRow(c, k, ''); }).join('')
      : '<div class="op-empty">' + (st.status ? (cl.length ? 'Nothing new to sort. New posts arrive every morning at 6.' : 'No problems backed by real posts yet. New posts are sorted every morning at 6.') : 'The first check runs at 6 AM.') + '</div>';
    var ready = shown.filter(function (c) { return c.independent >= 2; }).length;
    var head = shown.length && !ready ? '<div class="op-note" style="margin:0 0 10px;color:var(--ink-3)">None of these has posts from 2 different sites yet, so none can become a card yet. AURA adds new posts every morning; Research turns on by itself when a second site shows up.</div>' : '';
    return '<div class="card pad sec"><div class="cardhead"><h2>Emerging problems</h2></div>' + head + body + '</div>';
  }
  function markedRows(mark) {
    var m = marksMap();
    return Object.keys(m).filter(function (k) { return m[k].mark === mark && m[k].label; })
      .sort(function (a, b) { return String(m[b].at).localeCompare(String(m[a].at)); })
      .map(function (k) { var mk = Object.assign({ key: k }, m[k]); var live = liveOf(mk); var c = live || mk; rowSrc[k] = c; return probRow(c, k, mark); });
  }
  function markedCard(mark, title, empty) {
    var rows = markedRows(mark);
    return '<div class="card pad sec"><div class="cardhead"><h2>' + title + ' (' + rows.length + ')</h2></div>' + (rows.length ? rows.join('') : '<div class="op-empty">' + empty + '</div>') + '</div>';
  }
  function lab(t) { var m = { fact: ['fact', 'Fact'], report: ['report', 'Report'], estimate: ['est', 'Estimate'] }[t] || ['report', 'Report']; return '<span class="lab ' + m[0] + '">' + m[1] + '</span>'; }
  function srcRef(c, n) { var s = (c.sources || [])[n - 1]; return s ? ' <span class="op-src">— ' + link(s.url, s.host) + (s.date ? ', ' + nice(s.date) : '') + '</span>' : ''; }
  function card(o) {
    var sc = scoreOf(o), id = o.id;
    var h = '<div class="op-card" id="op-' + esc(id) + '"><div class="op-ch"><div style="min-width:0"><h3>' + esc(o.title) + '</h3><div class="p">' + esc(o.problem) + '</div>' +
      (o.who ? '<div class="op-src" style="margin-top:4px">Who: ' + esc(o.who) + '</div>' : '') + '</div>' +
      '<button class="op-score" data-op="brk" data-id="' + esc(id) + '" aria-label="Score breakdown"><b>' + sc.total + '</b><span>/ 100</span></button></div>';
    if (openBreak[id]) h += '<div class="op-break"><div class="n">Points = weight × rating ÷ 5. Evidence is counted from verified sources; the rest are Gemini\'s ratings.</div>' + sc.parts.map(function (p) {
      var note = p.k === 'evidence' ? (o.independentSources || 0) + ' independent sources' + (o.recentEvidence ? ', one recent' : ', none recent') : ((o.ratingNotes || {})[p.k] || '');
      return '<div>' + esc(WL[p.k]) + ' <span style="color:var(--ink-3)">' + p.v + '/5' + (note ? ' · ' + esc(note) : '') + '</span></div><div>' + p.pts + ' / ' + p.max + '</div>'; }).join('') + '</div>';
    if ((o.evidence || []).length) h += '<div class="op-sec"><h4>Evidence people have this problem</h4><ul>' + o.evidence.map(function (e) { return '<li>' + lab(e.type) + esc(e.point) + srcRef(o, e.src) + '</li>'; }).join('') + '</ul></div>';
    if ((o.payment || []).length) h += '<div class="op-sec"><h4>Willingness to pay</h4><ul>' + o.payment.map(function (e) { return '<li>' + lab(e.type) + esc(e.point) + (e.src ? srcRef(o, e.src) : '') + '</li>'; }).join('') + '</ul></div>';
    if ((o.competitors || []).length) h += '<div class="op-sec"><h4>Competitors</h4><ul>' + o.competitors.map(function (c) { var s = c.src && (o.sources || [])[c.src - 1];
      return '<li>' + (s ? '' : '<span class="lab assume">Not checked</span>') + '<b>' + (s ? link(s.url, c.name) : esc(c.name)) + '</b>' + (s && c.price ? ' · ' + esc(c.price) : '') + (c.gap ? ' — ' + esc(c.gap) : '') + '</li>'; }).join('') + '</ul>' +
      (o.competitors.some(function (c) { return !c.src; }) ? '<div class="op-src">From Gemini\'s general knowledge, not looked up. Check before relying on it.</div>' : '') + '</div>';
    if (o.solution) h += '<div class="op-sec"><h4>Simplest product</h4><p><span class="lab ai">AI interpretation</span>' + esc(o.solution) + '</p></div>';
    if (o.distribution) h += '<div class="op-sec"><h4>Reaching users without selling</h4><p><span class="lab ai">AI interpretation</span>' + esc(o.distribution) + '</p></div>';
    if (o.whyFits) h += '<div class="op-sec"><h4>Why it fits you</h4><p><span class="lab ai">AI interpretation</span>' + esc(o.whyFits) + '</p></div>';
    if ((o.whyFail || []).length) h += '<div class="op-sec"><h4>Why it might fail</h4><ul>' + o.whyFail.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    if ((o.assumptions || []).length) h += '<div class="op-sec"><h4>Assumptions (not verified)</h4><ul>' + o.assumptions.map(function (x) { return '<li><span class="lab assume">Assumption</span>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    if ((o.sources || []).length) h += '<details class="op-sec"><summary style="cursor:pointer;font-size:12px;color:var(--ink-3)">' + o.sources.length + ' verified sources</summary><ol style="margin:6px 0 0;padding-left:20px">' + o.sources.map(function (s) {
      return '<li class="op-src">' + link(s.url, s.title || s.host) + ' · ' + esc(s.host) + (s.date ? ' · ' + nice(s.date) : ' · date not shown') + (s.kind === 'ask' ? ' · from your alerts' : '') + '</li>'; }).join('') + '</ol></details>';
    if (o.status === 'saved') {
      h += '<div class="op-sec"><h4>Your notes</h4>' + (editingNote[id] ? '<textarea id="op-note-' + esc(id) + '">' + esc(o.notes || '') + '</textarea><div class="op-acts" style="margin-top:6px"><button class="op-btn" data-op="savenote" data-id="' + esc(id) + '">Save notes</button><button class="op-btn ghost" data-op="cancelnote" data-id="' + esc(id) + '">Cancel</button></div>'
        : '<p style="color:' + (o.notes ? 'var(--ink)' : 'var(--ink-3)') + '">' + esc(o.notes || 'No notes yet.') + '</p>') + '</div>';
    }
    h += '<div class="op-acts">';
    if (dismissing[id]) {
      h += '<select id="op-r-' + esc(id) + '" aria-label="Why dismiss (optional)"><option value="">Why? (optional)</option>' + REASONS.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('') + '</select>' +
        '<button class="op-btn" data-op="dodis" data-id="' + esc(id) + '">Dismiss</button><button class="op-btn ghost" data-op="nodis" data-id="' + esc(id) + '">Cancel</button>';
    } else if (o.status === 'saved') {
      h += (editingNote[id] ? '' : '<button class="op-btn" data-op="note" data-id="' + esc(id) + '">' + (o.notes ? 'Edit notes' : 'Add notes') + '</button>') +
        '<button class="op-btn ghost" data-op="unsave" data-id="' + esc(id) + '">Unsave</button><button class="op-btn ghost" data-op="dis" data-id="' + esc(id) + '">Dismiss</button>';
    } else {
      h += '<button class="op-btn go" data-op="save" data-id="' + esc(id) + '">Save</button><button class="op-btn ghost" data-op="dis" data-id="' + esc(id) + '">Dismiss</button>';
    }
    h += '</div><div class="op-meta">Researched ' + nice(o.researchedAt || o.createdAt) + ' · ' + esc(o.model || 'Gemini') + ' · ' + (o.independentSources || 0) + ' independent sources' + (o.source === 'emerging' ? ' · from an emerging problem' : '') + '</div></div>';
    return h;
  }
  function section(title, items, empty) {
    return '<div class="card pad sec"><div class="cardhead"><h2>' + esc(title) + '</h2></div>' + (items.length ? items.map(card).join('') : '<div class="op-empty">' + esc(empty) + '</div>') + '</div>';
  }
  function dismissedCard(items) {
    var probs = markedRows('dismissed');
    return '<details class="card pad sec op-fold"' + (disOpen ? ' open' : '') + ' id="op-dis-d"><summary><div class="cardhead" style="margin:0"><h2>Dismissed (' + (items.length + probs.length) + ')</h2></div><span style="font-size:11px;color:var(--ink-3)">show</span></summary><div style="margin-top:10px">' +
      (probs.length ? '<div class="op-note" style="margin:0 0 6px;color:var(--ink-3)">Problems — tap Dismiss again to put one back</div>' + probs.join('') + '<div class="op-note" style="margin:12px 0 6px;color:var(--ink-3)">Ideas</div>' : '') +
      (items.length ? items.map(function (o) {
        return '<div class="op-dis"><div><div>' + esc(o.title) + '</div><div class="r">' + esc(o.dismissReason || 'No reason given') + (o.dismissedAt ? ' · ' + nice(o.dismissedAt) : '') + '</div></div>' +
          (o.seeded ? '' : '<button class="op-btn ghost" data-op="undo" data-id="' + esc(o.id) + '">Undo</button>') + '</div>'; }).join('') : '<div class="op-empty">Nothing dismissed.</div>') + '</div></details>';
  }
  function profileCard() {
    return '<details class="card pad sec op-fold"' + (profOpen ? ' open' : '') + ' id="op-prof-d"><summary><div class="cardhead" style="margin:0"><h2>Research profile</h2></div><span style="font-size:11px;color:var(--ink-3)">' + (prof.updated ? 'set' : 'not set') + '</span></summary>' +
      '<div class="op-note" style="color:var(--ink-3)">Only this is sent with research, to judge fit. Never your name, money, classes, calendar or people. Dismissed and saved ideas are sent as “ideas to skip”.</div>' +
      '<form class="op-prof" id="op-prof"><label>Problems or industries you like<textarea name="likes" maxlength="300">' + esc(prof.likes || '') + '</textarea></label>' +
      '<label>Things you don\'t want to work on<textarea name="dislikes" maxlength="300">' + esc(prof.dislikes || '') + '</textarea></label>' +
      '<label>Skills<textarea name="skills" maxlength="300">' + esc(prof.skills || '') + '</textarea></label>' +
      '<label>Hours a week you could spend<input name="hours" type="number" min="0" max="80" value="' + esc(prof.hours || '') + '"></label>' +
      '<div><button class="op-btn" type="submit">Save profile</button></div></form></details>';
  }
  var profOpen = false, disOpen = false;
  function render() {
    var active = document.activeElement, keepQ = $('op-q') ? $('op-q').value : '', focusQ = active && active.id === 'op-q';
    if (active && sec.contains(active) && /TEXTAREA|SELECT/.test(active.tagName) || (active && active.closest && active.closest('#op-prof'))) return;   // don't redraw under your typing
    var fresh = opps.filter(function (o) { return o.status === 'new'; }).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    var saved = opps.filter(function (o) { return o.status === 'saved'; }).sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
    var dis = opps.filter(function (o) { return o.status === 'dismissed'; }).sort(function (a, b) { return String(b.dismissedAt).localeCompare(String(a.dismissedAt)); });
    rowSrc = {};
    sec.innerHTML = headCard() + discoveryCard() + problemsCard() +
      markedCard('liked', 'Liked problems', 'Tap Liked on a problem to keep it here.') +
      markedCard('maybe', 'Maybe', 'Tap Maybe on a problem to park it here.') +
      section('New research', fresh, 'Research a problem above, or pick one from Emerging problems.') +
      section('Saved', saved, 'Nothing saved yet. Saving creates no obligation.') +
      profileCard() + dismissedCard(dis);
    if ($('op-q')) { $('op-q').value = keepQ; if (focusQ) $('op-q').focus(); }
    var n = fresh.length; $('c-opps').textContent = n ? String(n) : '';
    loadLinks();
  }
  /* Source links for each emerging problem (read from oppasks) */
  var askCache = {};
  function loadLinks() {
    Object.keys(rowSrc).forEach(function (k) {
      var c = rowSrc[k], el = $('op-l-' + k); if (!el) return;
      Promise.all((c.askIds || []).slice(0, 4).map(getAsk)).then(function (as) {
        el.innerHTML = as.filter(Boolean).map(function (a) { return link(a.url, a.host + (a.published ? ' · ' + nice(a.published) : '')); }).join('');
      });
    });
  }
  function getAsk(id) {
    if (askCache[id]) return askCache[id];
    askCache[id] = DB ? DB.doc('oppasks/' + id).get().then(function (s) { return s.exists ? Object.assign({ id: id }, s.data()) : null; }).catch(function () { return null; }) : Promise.resolve(null);
    return askCache[id];
  }

  /* ---------- actions ---------- */
  sec.addEventListener('submit', function (e) {
    if (e.target.id === 'op-form') { e.preventDefault(); research($('op-q').value, [], ''); }
    if (e.target.id === 'op-prof') {
      e.preventDefault(); var f = e.target;
      var h = Number(f.hours.value); profOpen = true;
      save('prefs/opps', { likes: f.likes.value.trim().slice(0, 300), dislikes: f.dislikes.value.trim().slice(0, 300), skills: f.skills.value.trim().slice(0, 300), hours: h > 0 ? Math.min(80, h) : null, updated: new Date().toISOString() })
        .then(function () { flash = { cls: '', msg: 'Research profile saved.' }; document.activeElement && document.activeElement.blur(); render(); });
    }
  });
  sec.addEventListener('toggle', function (e) { if (e.target.id === 'op-prof-d') profOpen = e.target.open; if (e.target.id === 'op-dis-d') disOpen = e.target.open; }, true);
  sec.addEventListener('click', function (e) {
    var b = e.target.closest('[data-op]'); if (!b) return;
    var op = b.dataset.op, id = b.dataset.id, o = opps.filter(function (x) { return x.id === id; })[0];
    if (op === 'brk') { openBreak[id] = !openBreak[id]; render(); }
    else if (op === 'save' && o) patch('opps/' + id, { status: 'saved', savedAt: new Date().toISOString() });
    else if (op === 'unsave' && o) patch('opps/' + id, { status: 'new' });
    else if (op === 'dis') { dismissing[id] = true; render(); }
    else if (op === 'nodis') { delete dismissing[id]; render(); }
    else if (op === 'dodis' && o) { var r = ($('op-r-' + id) || {}).value || ''; delete dismissing[id]; if (document.activeElement) document.activeElement.blur();
      patch('opps/' + id, { status: 'dismissed', dismissReason: r, dismissedAt: new Date().toISOString(), prevStatus: o.status }).then(function () { flash = { cls: '', msg: 'Dismissed “' + o.title + '”. Undo it under Dismissed.' }; render(); }); }
    else if (op === 'undo' && o) patch('opps/' + id, { status: o.prevStatus && o.prevStatus !== 'dismissed' ? o.prevStatus : 'new', dismissReason: '', dismissedAt: '' });
    else if (op === 'note') { editingNote[id] = true; render(); var t = $('op-note-' + id); if (t) t.focus(); }
    else if (op === 'cancelnote') { delete editingNote[id]; if (document.activeElement) document.activeElement.blur(); render(); }
    else if (op === 'savenote' && o) { var v = ($('op-note-' + id) || {}).value || ''; delete editingNote[id]; if (document.activeElement) document.activeElement.blur(); patch('opps/' + id, { notes: v.slice(0, 4000) }).then(render); }
    else if (op === 'mark') {
      var pc = rowSrc[b.dataset.k]; if (!pc) return;
      var m = marksMap(), cur = m[b.dataset.k], want = b.dataset.m;
      if (cur && cur.mark === want) delete m[b.dataset.k];          // tapping the active one puts it back in Emerging problems
      else m[b.dataset.k] = { mark: want, at: new Date().toISOString(), label: pc.label, hosts: pc.hosts || [], count: pc.count || 0, independent: pc.independent || 0, askIds: (pc.askIds || []).slice(0, 20), last: pc.last || '' };
      var dp = Object.assign({}, st.dismissedProblems || {}); delete dp[b.dataset.k];
      patch('state/opps', { marks: m, dismissedProblems: dp });
    }
    else if (op === 'rc') {
      var c = rowSrc[b.dataset.k]; if (!c) return;
      Promise.all((c.askIds || []).slice(0, 8).map(getAsk)).then(function (as) {
        research(c.label, as.filter(Boolean).map(function (a) { return { url: a.url, title: a.title, snippet: a.snippet, published: a.published }; }), b.dataset.k, c.hosts);
      });
    }
  });

  connect();
  render();
  try { if (localStorage.getItem('pos.view') === 'opps' && typeof window.show === 'function') window.show('opps'); } catch (e) {}
})();
