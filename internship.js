/* ===== AURA · Internship tab (Houlihan Lokey, Summer 2027) =====
   Two sections, switched like Money / Net worth:
   BEFORE  - the Jan 8 - May 6 prep plan: Wall Street Prep / Financeable courses, module check-offs,
             study hours vs. each course's budget, and whether you're on pace for its target dates.
   DURING  - from June 1: task tracker (work + personal), networking (dated conversation log,
             follow-ups), weekly log (guided prompts), and a deal list (code names only).
   Today:   a prep card (Jan 8 - May 6); tasks due today; networking follow-ups and a Friday
            weekly-log nudge appear inside Reminders (they are not added to the Inbox).
   Data (Firestore, under your account): intern/plan, studylog, itasks, contacts, weeklog, deals.
   The weekly backup finds these by scanning this file for collection("...") names. */
(function () {
  'use strict';
  var tabs = document.getElementById('tabs');
  if (!tabs || document.getElementById('v-intern')) return;

  /* ---------- fixed facts ---------- */
  var FIRM = 'Houlihan Lokey', DIVISION = 'Private Debt Advisory / Leveraged Finance Investment Banking';
  var PREP_START = '2027-01-08', PREP_END = '2027-05-06', START = '2027-06-01', END = '2027-08-06';
  var SECONDARY_START = '2027-04-19', SECONDARY_END = '2027-04-26';

  function mods(list) { return list.map(function (t, i) { return { id: 'm' + (i + 1), title: t, done: false }; }); }
  var DEFAULT_COURSES = [
    { id: 'excel', name: 'Excel Crash Course', platform: 'Wall Street Prep', duration: '8h 40m', budget: 16, start: '2027-01-08', end: '2027-01-31', required: true,
      modules: mods(['Welcome to Excel', 'Excel Basics', 'Formatting & Navigation', 'Date & Concatenation Functions', 'Lookup Functions & Data Tables',
        'Mathematical Functions', 'Text Functions', 'Sorting, Filters & Pivot Tables', 'Using Excel to Solve Problems', 'Using LAMBDA to Create Custom Functions',
        'Appendix: Recording Macros']) },
    { id: 'fsm', name: 'Financial Statement Modeling', platform: 'Wall Street Prep', duration: '10h 29m', budget: 20, start: '2027-02-01', end: '2027-03-09', required: true,
      modules: mods(['Financial Statement Modeling Overview', 'Financial Modeling Best Practices', 'Preparing for Our Case Study', 'Inputting Historical Financial Data',
        'Forecasting the Income Statement', 'Forecasting the Balance Sheet', 'Cash Flow Statement', 'Balance Sheet Schedules', 'Revolver, Cash & Circularity',
        'Sensitivity Tables & Scenario Analysis', 'Modeling Earnings Per Share', 'Balancing a Model', 'Segment Revenue Build (Price x Volume)', 'CAGR',
        'Digging Deeper on Working Capital', 'Depreciation Waterfall', 'Updating an Existing Model']) },
    { id: 'lbo', name: 'LBO Modeling', platform: 'Wall Street Prep', duration: '9h 46m', budget: 18, start: '2027-03-22', end: '2027-04-18', required: true,
      modules: mods(['LBO concepts & how PE funds work', 'Valuation, assumptions & Sources and Uses', 'Income statement & working capital forecast',
        'Debt schedules: term loans, revolver, notes, preferred', 'Returns & exit analysis', 'Best practices, circularity & sensitivities',
        'Pro forma balance sheet & purchase price allocation', 'Dividend recaps & attaching a DCF']) },
    { id: 'dcm', name: 'Debt Capital Markets Primer', platform: 'Wall Street Prep', duration: '1h 9m', budget: 0, start: SECONDARY_START, end: SECONDARY_END, required: false, modules: [] },
    { id: 'filings', name: 'Navigate the Filings', platform: 'Financeable', duration: 'TBD', budget: 0, start: SECONDARY_START, end: SECONDARY_END, required: false, modules: [] },
    { id: 'bizmech', name: 'Business Mechanics', platform: 'Financeable', duration: 'TBD', budget: 0, start: SECONDARY_START, end: SECONDARY_END, required: false, modules: [] },
    { id: 'credit1', name: 'Credit Analysis 1', platform: 'Wall Street Prep', duration: '1h 1m', budget: 0, start: SECONDARY_START, end: SECONDARY_END, required: false, modules: [] }
  ];

  /* ---------- helpers ---------- */
  function todayET() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()); }
  function d2n(d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5; }
  function n2d(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }
  function addDays(d, k) { return n2d(d2n(d) + k); }
  function dow(d) { return new Date(d2n(d) * 864e5).getUTCDay(); }               // 0 = Sunday
  function monday(d) { return addDays(d, -((dow(d) + 6) % 7)); }
  function nice(d, yr) { if (!d) return ''; return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: yr ? 'numeric' : undefined, timeZone: 'UTC' }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function hrs(h) { return String(Math.round((h || 0) * 100) / 100) + 'h'; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function $(id) { return document.getElementById(id); }

  /* ---------- state ---------- */
  var DB = null, plan = null, studylog = [], itasks = [], contacts = [], weeklog = {}, deals = [];
  var view = todayET() < START ? 'before' : 'during';
  var openCourse = {}, openContact = {}, editing = {}, armed = {}, showDoneTasks = false;

  /* ---------- tab, panel, styles ---------- */
  var btn = document.createElement('button');
  btn.setAttribute('role', 'tab'); btn.dataset.v = 'intern'; btn.setAttribute('aria-selected', 'false');
  btn.textContent = 'Internship';
  tabs.appendChild(btn);

  var sec = document.createElement('section');
  sec.className = 'panel'; sec.id = 'v-intern'; sec.hidden = true;
  sec.innerHTML = '<div class="in-switch" id="in-switch"><button type="button" data-iv="before">Before internship</button><button type="button" data-iv="during">During internship</button></div>' +
    '<div id="in-before"></div><div id="in-during"></div>';
  var money = $('v-money');
  (money && money.parentNode ? money.parentNode : document.body).insertBefore(sec, money ? money.nextSibling : null);

  var css = document.createElement('style'); css.id = 'intern-css';
  css.textContent = [
    '.in-switch{display:flex;gap:4px;background:#f1eefb;border-radius:999px;padding:4px;width:max-content;max-width:100%;margin:0 0 14px}',
    '.in-switch button{font:inherit;font-weight:700;font-size:13.5px;border:0;background:none;padding:8px 18px;border-radius:999px;color:var(--ink-2);cursor:pointer}',
    '.in-switch button.on{background:#fff;color:#6a3fd1;box-shadow:0 1px 4px rgba(80,50,160,.18)}',
    '.in-hero{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:flex-end}',
    '.in-hero .firm{font-size:22px;font-weight:700;letter-spacing:-.01em}',
    '.in-hero .div{color:var(--ink-2);font-size:13px;margin-top:2px}',
    '.in-hero .meta{color:var(--ink-3);font-size:12px;margin-top:6px}',
    '.in-count{text-align:right}.in-count b{display:block;font-size:30px;line-height:1;color:#6a3fd1}.in-count span{font-size:11px;color:var(--ink-3);text-transform:uppercase;letter-spacing:.1em;font-family:var(--mono)}',
    '.in-sum{cursor:pointer;border-radius:10px}.in-sum:focus-visible{outline:2px solid rgba(106,63,209,.5);outline-offset:4px}',
    '.in-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:14px}',
    '.in-kpi{background:var(--panel-2);border-radius:10px;padding:10px 12px}.in-kpi b{display:block;font-size:18px}.in-kpi span{font-size:11.5px;color:var(--ink-3)}',
    '.in-form{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
    '.in-form input,.in-form select,.in-form textarea{font:inherit;font-size:13px;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:7px;padding:7px 9px;min-width:0;color-scheme:light}',
    '.in-form textarea{width:100%;min-height:58px;resize:vertical}',
    '.in-form .grow{flex:1 1 180px}',
    '.in-btn{font-family:var(--mono);font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;padding:7px 12px;border-radius:7px;border:1px solid rgba(106,63,209,.5);color:#6a3fd1;background:rgba(106,63,209,.08);cursor:pointer;white-space:nowrap}',
    '.in-btn.ghost{border-color:var(--line-2);color:var(--ink-2);background:transparent}',
    '.in-btn.warn{border-color:rgba(196,43,66,.5);color:var(--crit);background:rgba(196,43,66,.06)}',
    '.in-link{font-family:var(--mono);font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);background:none;border:0;cursor:pointer;padding:2px 4px}',
    '.in-link:hover{color:var(--ink)}.in-link.warn{color:var(--crit)}',
    '.in-course{border-top:1px solid var(--line-3);padding:12px 0}.in-course:first-child{border-top:none;padding-top:0}',
    '.in-ch{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;cursor:pointer}',
    '.in-ch .t{font-weight:600;font-size:14px}.in-ch .s{font-size:11.5px;color:var(--ink-3);margin-top:2px}',
    '.in-bar{height:6px;border-radius:99px;background:var(--panel-2);overflow:hidden;margin-top:8px}.in-bar i{display:block;height:100%;background:linear-gradient(90deg,#c2187a,#6a3fd1);border-radius:99px}',
    '.in-pace{font-size:12px;margin-top:6px;color:var(--ink-2)}',
    '.st{font-family:var(--mono);font-size:9.5px;letter-spacing:.1em;text-transform:uppercase;padding:3px 7px;border-radius:99px;border:1px solid var(--line-2);color:var(--ink-3);white-space:nowrap}',
    '.st.good{border-color:rgba(24,121,78,.45);color:var(--good);background:rgba(24,121,78,.08)}',
    '.st.warn{border-color:rgba(180,83,9,.45);color:var(--warn);background:rgba(180,83,9,.08)}',
    '.st.crit{border-color:rgba(196,43,66,.45);color:var(--crit);background:rgba(196,43,66,.08)}',
    '.st.vio{border-color:rgba(106,63,209,.4);color:#6a3fd1;background:rgba(106,63,209,.07)}',
    '.in-mods{margin-top:10px;display:grid;gap:2px}',
    '.in-mod{display:flex;gap:8px;align-items:center;font-size:13px;padding:4px 0}.in-mod input[type=checkbox]{width:16px;height:16px;accent-color:#6a3fd1}',
    '.in-mod.done span{color:var(--ink-3);text-decoration:line-through}.in-mod .sp{flex:1}',
    '@media (hover:hover){.in-mod .in-link{opacity:0}.in-mod:hover .in-link,.in-mod .in-link:focus{opacity:1}}',
    '.in-sess{font-size:12.5px;display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid var(--line-3)}.in-sess:first-child{border-top:none}',
    '.in-item{border-top:1px solid var(--line-3);padding:10px 0}.in-item:first-child{border-top:none}',
    '.in-ih{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}',
    '.in-ih .t{font-size:13.5px;font-weight:500}.in-ih .s{font-size:11.5px;color:var(--ink-3);margin-top:3px}',
    '.in-item.done .t{color:var(--ink-3);text-decoration:line-through;font-weight:400}',
    '.in-acts{display:flex;gap:4px;align-items:center;flex-wrap:wrap;justify-content:flex-end}',
    '.in-convo{margin:8px 0 0 0;padding-left:10px;border-left:2px solid rgba(106,63,209,.25)}',
    '.in-convo .c{font-size:12.5px;padding:4px 0}.in-convo .c b{font-family:var(--mono);font-size:10px;letter-spacing:.08em;color:var(--ink-3);font-weight:500;margin-right:6px}',
    '.in-grp{font-family:var(--mono);font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-3);margin:12px 0 2px}',
    '.in-week{border-top:1px solid var(--line-3);padding:10px 0}.in-week:first-child{border-top:none}',
    '.in-week summary{cursor:pointer;font-weight:600;font-size:13.5px;list-style:none;display:flex;justify-content:space-between;gap:8px}',
    '.in-week summary::-webkit-details-marker{display:none}',
    '.in-q{font-size:12px;color:var(--ink-2);margin:10px 0 4px;font-weight:600}',
    '.in-note{font-size:12px;color:var(--ink-3);margin-bottom:10px}',
    '.in-today .in-ch{cursor:default}',
    '.in-remrow .name::before{content:"Internship · ";color:#6a3fd1;font-weight:600}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- data ---------- */
  function save(col, id, data) { if (DB) return DB.doc(col + '/' + id).set(data).catch(function () {}); }
  function patch(col, id, data) { if (DB) return DB.doc(col + '/' + id).update(data).catch(function () {}); }
  function del(col, id) { if (DB) return DB.doc(col + '/' + id).delete().catch(function () {}); }
  function savePlan() { if (DB && plan) DB.doc('intern/plan').set({ courses: plan.courses, updated: new Date().toISOString() }).catch(function () {}); }
  function list(snap) { return snap.docs.map(function (d) { var o = d.data() || {}; o.id = d.id; return o; }); }

  function connect() {
    var c = window.claude; if (!c || !c.use) return;
    c.use('db').then(function (db) {
      if (!db) return; DB = db;
      DB.doc('intern/plan').onSnapshot(function (s) {
        if (s.exists && s.data() && Array.isArray(s.data().courses)) plan = { courses: s.data().courses };
        else if (!plan) { plan = { courses: JSON.parse(JSON.stringify(DEFAULT_COURSES)) }; savePlan(); }
        renderAll();
      }, function () {});
      DB.collection('studylog').onSnapshot(function (s) { studylog = list(s); renderAll(); }, function () {});
      DB.collection('itasks').onSnapshot(function (s) { itasks = list(s); renderAll(); }, function () {});
      DB.collection('contacts').onSnapshot(function (s) { contacts = list(s); renderAll(); }, function () {});
      DB.collection('weeklog').onSnapshot(function (s) { weeklog = {}; list(s).forEach(function (w) { weeklog[w.id] = w; }); renderAll(); }, function () {});
      DB.collection('deals').onSnapshot(function (s) { deals = list(s); renderAll(); }, function () {});
    }).catch(function () {});
  }

  /* ---------- prep math ---------- */
  function courseHours(id) { return studylog.filter(function (x) { return x.course === id; }).reduce(function (t, x) { return t + (+x.hours || 0); }, 0); }
  function courseDone(c) { return !!c.complete || (c.modules.length > 0 && c.modules.every(function (m) { return m.done; })); }
  function modsDone(c) { return c.modules.filter(function (m) { return m.done; }).length; }
  /** progress 0..1: modules when there are any, otherwise hours vs budget */
  function progress(c) {
    if (courseDone(c)) return 1;
    if (c.modules.length) return modsDone(c) / c.modules.length;
    return c.budget ? Math.min(1, courseHours(c.id) / c.budget) : 0;
  }
  function pace(c, today) {
    var h = courseHours(c.id), done = courseDone(c);
    if (done) return { cls: 'good', label: 'Done', text: 'Finished with ' + hrs(h) + ' logged' + (c.budget ? ' of ' + hrs(c.budget) + ' budgeted.' : '.') };
    var span = d2n(c.end) - d2n(c.start) + 1;
    if (today < c.start) {
      var inDays = d2n(c.start) - d2n(today);
      if (h > 0 || modsDone(c)) return { cls: 'good', label: 'Ahead', text: 'Started early. Target window opens ' + nice(c.start) + '.' };
      return { cls: '', label: 'Upcoming', text: 'Starts ' + nice(c.start) + (inDays <= 14 ? ' (in ' + inDays + ' day' + (inDays === 1 ? '' : 's') + ')' : '') + '.' };
    }
    var frac = Math.min(1, (d2n(today) - d2n(c.start) + 1) / span);
    var got = progress(c), left = c.budget ? Math.max(0, c.budget - h) : 0;
    var weeksLeft = Math.max(1, (d2n(c.end) - d2n(today) + 1) / 7);
    var perWeek = left ? ' About ' + hrs(Math.ceil(left / weeksLeft * 2) / 2) + ' a week to finish by ' + nice(c.end) + '.' : '';
    if (today > c.end) return { cls: 'crit', label: 'Overdue', text: 'Target was ' + nice(c.end) + '. ' + (left ? hrs(left) + ' of the budget left.' : '') };
    if (got >= frac - 0.08) return { cls: 'good', label: got > frac + 0.1 ? 'Ahead' : 'On track', text: Math.round(got * 100) + '% done, ' + Math.round(frac * 100) + '% of the window used.' + perWeek };
    if (got >= frac - 0.2) return { cls: 'warn', label: 'Slightly behind', text: Math.round(got * 100) + '% done vs. ' + Math.round(frac * 100) + '% of the window used.' + perWeek };
    return { cls: 'crit', label: 'Behind', text: Math.round(got * 100) + '% done vs. ' + Math.round(frac * 100) + '% of the window used.' + perWeek };
  }
  /** the course to focus on today: first unfinished required course whose window has opened, else the next one */
  function currentCourse(today) {
    if (!plan) return null;
    var req = plan.courses.filter(function (c) { return c.required && !courseDone(c); });
    var open = req.filter(function (c) { return c.start <= today; });
    if (open.length) return open[0];
    if (req.length) return req[0];
    return plan.courses.filter(function (c) { return !c.required && !courseDone(c); })[0] || null;
  }
  function weekHours(today) { var m = monday(today), s = addDays(m, 6); return studylog.filter(function (x) { return x.date >= m && x.date <= s; }).reduce(function (t, x) { return t + (+x.hours || 0); }, 0); }

  /* ---------- BEFORE view ---------- */
  /* the plan summary (firm, countdown, 4 numbers): shown on the Internship tab and on Today */
  function summaryHTML(today) {
    var req = plan.courses.filter(function (c) { return c.required; });
    var reqH = req.reduce(function (t, c) { return t + courseHours(c.id); }, 0), reqB = req.reduce(function (t, c) { return t + (c.budget || 0); }, 0);
    var reqDone = req.filter(courseDone).length, daysTo = d2n(START) - d2n(today);
    var cur = currentCourse(today);
    return '<div class="in-hero"><div><div class="lbl">Summer 2027 internship preparation plan</div>' +
      '<div class="firm">' + esc(FIRM) + '</div><div class="div">' + esc(DIVISION) + '</div>' +
      '<div class="meta">Prep ' + nice(PREP_START) + ' – ' + nice(PREP_END, true) + ' · Internship starts ' + nice(START, true) + '</div></div>' +
      '<div class="in-count"><b>' + (daysTo > 0 ? daysTo : 0) + '</b><span>' + (daysTo > 0 ? 'days to June 1' : 'internship started') + '</span></div></div>' +
      '<div class="in-kpis">' +
        '<div class="in-kpi"><b>' + reqDone + ' / ' + req.length + '</b><span>required courses done</span></div>' +
        '<div class="in-kpi"><b>' + hrs(reqH) + ' / ' + hrs(reqB) + '</b><span>study hours on required courses</span></div>' +
        '<div class="in-kpi"><b>' + hrs(weekHours(today)) + '</b><span>studied this week</span></div>' +
        '<div class="in-kpi"><b>' + esc(cur ? cur.name : 'All done') + '</b><span>' + (cur ? 'focus now' : 'every course complete') + '</span></div>' +
      '</div>';
  }
  function renderBefore() {
    var el = $('in-before'); if (!el) return;
    if (!plan) { el.innerHTML = '<div class="card pad"><div class="empty">Loading your prep plan…</div></div>'; return; }
    var today = todayET();
    var req = plan.courses.filter(function (c) { return c.required; }), opt = plan.courses.filter(function (c) { return !c.required; });
    var reqH = req.reduce(function (t, c) { return t + courseHours(c.id); }, 0), reqB = req.reduce(function (t, c) { return t + (c.budget || 0); }, 0);
    var reqDone = req.filter(courseDone).length, daysTo = d2n(START) - d2n(today);
    var hero = '<div class="card pad sec">' + summaryHTML(today) + '</div>';
    var cur = currentCourse(today);

    var opts = plan.courses.map(function (c) { return '<option value="' + esc(c.id) + '"' + (cur && cur.id === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('');
    var logForm = '<div class="card pad sec"><div class="cardhead"><h2>Log a study session</h2><span class="rule"></span></div>' +
      '<form class="in-form" id="in-logform" onsubmit="return false"><select id="in-lc" aria-label="Course">' + opts + '</select>' +
      '<input id="in-ld" type="date" value="' + today + '" aria-label="Date">' +
      '<input id="in-lh" type="number" min="0.25" max="12" step="0.25" placeholder="Hours" aria-label="Hours" style="width:90px">' +
      '<input id="in-ln" class="grow" type="text" placeholder="What you covered (optional)" aria-label="Note">' +
      '<button class="in-btn" type="submit">Log</button></form>' +
      '<div class="in-note" style="margin:8px 0 0">The study budget covers lessons, exercises, independent practice and review.</div></div>';

    function courseCard(c) {
      var h = courseHours(c.id), p = pace(c, today), pct = Math.round(progress(c) * 100), open = !!openCourse[c.id];
      var meta = esc(c.platform) + ' · ' + esc(c.duration) + (c.budget ? ' · budget ' + hrs(c.budget) : '') + ' · ' + nice(c.start) + ' – ' + nice(c.end);
      var prog = (c.modules.length ? modsDone(c) + ' / ' + c.modules.length + ' modules' : (courseDone(c) ? 'Complete' : 'No modules')) +
        ' · ' + hrs(h) + (c.budget ? ' / ' + hrs(c.budget) : '') + ' logged';
      var body = '';
      if (open) {
        body = '<div class="in-mods">' + c.modules.map(function (m) {
          var ek = 'mod:' + c.id + ':' + m.id;
          if (editing[ek]) return '<form class="in-form" data-modsave="' + esc(c.id) + ':' + esc(m.id) + '" onsubmit="return false"><input class="grow" name="t" value="' + esc(m.title) + '"><button class="in-btn" type="submit">Save</button><button class="in-link" type="button" data-cancel="' + esc(ek) + '">Cancel</button></form>';
          return '<label class="in-mod' + (m.done ? ' done' : '') + '"><input type="checkbox" data-mod="' + esc(c.id) + ':' + esc(m.id) + '"' + (m.done ? ' checked' : '') + '><span>' + esc(m.title) + '</span><i class="sp"></i>' +
            '<button class="in-link" type="button" data-edit="' + esc(ek) + '">Rename</button>' +
            '<button class="in-link warn" type="button" data-moddel="' + esc(c.id) + ':' + esc(m.id) + '">' + (armed['moddel:' + c.id + ':' + m.id] ? 'Sure?' : 'Remove') + '</button></label>';
        }).join('') + '</div>' +
          '<form class="in-form" data-modadd="' + esc(c.id) + '" onsubmit="return false" style="margin-top:8px"><input class="grow" name="t" placeholder="Add a module"><button class="in-btn ghost" type="submit">Add</button>' +
          '<button class="in-btn ' + (c.complete ? 'ghost' : '') + '" type="button" data-complete="' + esc(c.id) + '">' + (c.complete ? 'Mark not complete' : 'Mark course complete') + '</button></form>';
        var sess = studylog.filter(function (x) { return x.course === c.id; }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || (b.at || '').localeCompare(a.at || ''); });
        if (sess.length) body += '<div class="in-grp">Sessions</div>' + sess.slice(0, 12).map(function (x) {
          return '<div class="in-sess"><span>' + nice(x.date) + ' · <b>' + hrs(x.hours) + '</b>' + (x.note ? ' · ' + esc(x.note) : '') + '</span>' +
            '<button class="in-link warn" type="button" data-sessdel="' + esc(x.id) + '">' + (armed['sessdel:' + x.id] ? 'Sure?' : 'Delete') + '</button></div>';
        }).join('') + (sess.length > 12 ? '<div class="lbl" style="padding-top:4px">+ ' + (sess.length - 12) + ' older sessions</div>' : '');
      }
      return '<div class="in-course"><div class="in-ch" data-course="' + esc(c.id) + '"><div style="min-width:0"><div class="t">' + esc(c.name) + '</div><div class="s">' + meta + '</div></div>' +
        '<span class="st ' + p.cls + '">' + esc(p.label) + '</span></div>' +
        '<div class="in-bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="in-pace"><b>' + esc(prog) + '.</b> ' + esc(p.text) + ' <button class="in-link" type="button" data-course="' + esc(c.id) + '">' + (open ? 'Hide modules' : 'Show modules') + '</button></div>' + body + '</div>';
    }
    var reqCard = '<div class="card pad sec"><div class="cardhead"><h2>1 · Primary courses · required</h2><span class="rule"></span><span class="lbl">in this order</span></div>' + req.map(courseCard).join('') + '</div>';
    var optCard = '<div class="card pad sec"><div class="cardhead"><h2>2 · Secondary courses · if time permits</h2><span class="rule"></span><span class="lbl">' + nice(SECONDARY_START) + ' – ' + nice(SECONDARY_END) + ' or earlier</span></div>' +
      '<div class="in-note">After the three primary courses. Their outlines aren’t published, so add modules yourself or just mark each one complete.</div>' + opt.map(courseCard).join('') + '</div>';
    el.innerHTML = hero + logForm + reqCard + optCard;
  }

  /* ---------- DURING view ---------- */
  function internWeek(today) { if (today < START) return 0; return Math.min(10, Math.floor((d2n(today) - d2n(monday(START))) / 7) + 1); }
  function lastTalked(p) { var c = (p.convos || []).map(function (x) { return x.date; }).sort(); return c.length ? c[c.length - 1] : ''; }
  function dealName(id) { var d = deals.find(function (x) { return x.id === id; }); return d ? d.code : ''; }

  function taskForm(t) {
    t = t || {};
    var dOpts = '<option value="">No deal</option>' + deals.filter(function (d) { return d.status !== 'closed' || d.id === t.deal; }).map(function (d) { return '<option value="' + esc(d.id) + '"' + (t.deal === d.id ? ' selected' : '') + '>' + esc(d.code) + '</option>'; }).join('');
    return '<form class="in-form" data-taskform="' + esc(t.id || '') + '" onsubmit="return false">' +
      '<input class="grow" name="title" placeholder="' + (t.id ? '' : 'Add a task') + '" value="' + esc(t.title || '') + '" required>' +
      '<select name="kind"><option value="work"' + (t.kind !== 'personal' ? ' selected' : '') + '>Work</option><option value="personal"' + (t.kind === 'personal' ? ' selected' : '') + '>Personal</option></select>' +
      '<select name="deal">' + dOpts + '</select>' +
      '<input name="from" placeholder="Who asked" value="' + esc(t.from || '') + '" style="width:120px">' +
      '<input name="due" type="date" value="' + esc(t.due || '') + '" aria-label="Due date">' +
      '<button class="in-btn" type="submit">' + (t.id ? 'Save' : 'Add') + '</button>' +
      (t.id ? '<button class="in-link" type="button" data-cancel="task:' + esc(t.id) + '">Cancel</button>' : '') + '</form>';
  }
  var STATUS = { todo: 'To do', doing: 'In progress', done: 'Done' };
  function taskRow(t, today) {
    if (editing['task:' + t.id]) return '<div class="in-item">' + taskForm(t) + '</div>';
    var st = t.status || 'todo', chip = '';
    if (t.due && st !== 'done') { var d = d2n(t.due) - d2n(today); chip = '<span class="st ' + (d < 0 ? 'crit' : d === 0 ? 'warn' : '') + '">' + (d < 0 ? (-d) + 'd overdue' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : nice(t.due)) + '</span>'; }
    var sub = [t.kind === 'personal' ? 'Personal' : 'Work', dealName(t.deal), t.from ? 'from ' + t.from : '', t.due ? 'due ' + nice(t.due) : ''].filter(Boolean).join(' · ');
    return '<div class="in-item' + (st === 'done' ? ' done' : '') + '"><div class="in-ih"><div style="min-width:0"><div class="t">' + esc(t.title) + '</div><div class="s">' + esc(sub) + '</div></div>' +
      '<div class="in-acts">' + chip + '<button class="st ' + (st === 'doing' ? 'vio' : st === 'done' ? 'good' : '') + '" type="button" data-taskstatus="' + esc(t.id) + '" title="Change status">' + STATUS[st] + '</button>' +
      '<button class="in-link" type="button" data-edit="task:' + esc(t.id) + '">Edit</button>' +
      '<button class="in-link warn" type="button" data-taskdel="' + esc(t.id) + '">' + (armed['taskdel:' + t.id] ? 'Sure?' : 'Delete') + '</button></div></div></div>';
  }
  function contactForm(p) {
    p = p || {};
    return '<form class="in-form" data-contactform="' + esc(p.id || '') + '" onsubmit="return false">' +
      '<input class="grow" name="name" placeholder="Name" value="' + esc(p.name || '') + '" required>' +
      '<input name="team" placeholder="Team" value="' + esc(p.team || '') + '" style="width:150px">' +
      '<input name="role" placeholder="Role (e.g. Associate)" value="' + esc(p.role || '') + '" style="width:150px">' +
      '<button class="in-btn" type="submit">' + (p.id ? 'Save' : 'Add person') + '</button>' +
      (p.id ? '<button class="in-link" type="button" data-cancel="contact:' + esc(p.id) + '">Cancel</button>' : '') + '</form>';
  }
  function contactRow(p, today) {
    if (editing['contact:' + p.id]) return '<div class="in-item">' + contactForm(p) + '</div>';
    var last = lastTalked(p), open = !!openContact[p.id], chip = '';
    if (p.followUp) { var d = d2n(p.followUp) - d2n(today); chip = '<span class="st ' + (d < 0 ? 'crit' : d <= 1 ? 'warn' : 'vio') + '">follow up ' + (d < 0 ? (-d) + 'd ago' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : nice(p.followUp)) + '</span>'; }
    var sub = [p.team, p.role, last ? 'last talked ' + nice(last) : 'no conversations yet', (p.convos || []).length ? (p.convos.length + ' conversation' + (p.convos.length === 1 ? '' : 's')) : ''].filter(Boolean).join(' · ');
    var body = '';
    if (open) {
      var cv = (p.convos || []).slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
      body = '<div class="in-convo">' + (cv.length ? cv.map(function (c) {
        return '<div class="c"><b>' + esc(nice(c.date, true)) + '</b>' + esc(c.notes) + ' <button class="in-link warn" type="button" data-convodel="' + esc(p.id) + ':' + esc(c.id) + '">' + (armed['convodel:' + p.id + ':' + c.id] ? 'Sure?' : 'Delete') + '</button></div>';
      }).join('') : '<div class="c" style="color:var(--ink-3)">No conversations logged yet.</div>') + '</div>' +
        '<form class="in-form" data-convoadd="' + esc(p.id) + '" onsubmit="return false" style="margin-top:8px">' +
          '<input name="date" type="date" value="' + today + '" aria-label="Conversation date">' +
          '<textarea name="notes" placeholder="What you talked about, advice, anything to remember" required></textarea>' +
          '<button class="in-btn" type="submit">Log conversation</button></form>' +
        '<form class="in-form" data-followup="' + esc(p.id) + '" onsubmit="return false" style="margin-top:8px">' +
          '<span class="lbl">Follow up on</span><input name="date" type="date" value="' + esc(p.followUp || '') + '" aria-label="Follow-up date">' +
          '<button class="in-btn ghost" type="submit">Set</button>' + (p.followUp ? '<button class="in-link" type="button" data-followclear="' + esc(p.id) + '">Clear</button>' : '') + '</form>';
    }
    return '<div class="in-item"><div class="in-ih"><div style="min-width:0;cursor:pointer" data-contact="' + esc(p.id) + '"><div class="t">' + esc(p.name) + '</div><div class="s">' + esc(sub) + '</div></div>' +
      '<div class="in-acts">' + chip + '<button class="in-link" type="button" data-contact="' + esc(p.id) + '">' + (open ? 'Close' : 'Open') + '</button>' +
      '<button class="in-link" type="button" data-edit="contact:' + esc(p.id) + '">Edit</button>' +
      '<button class="in-link warn" type="button" data-contactdel="' + esc(p.id) + '">' + (armed['contactdel:' + p.id] ? 'Sure?' : 'Delete') + '</button></div></div>' + body + '</div>';
  }
  var PROMPTS = [['worked', 'What I worked on'], ['learned', 'What I learned'], ['wins', 'Wins'], ['feedback', 'Feedback I got']];
  function weekCard(n, today) {
    var mon = addDays(monday(START), (n - 1) * 7), fri = addDays(mon, 4), w = weeklog[mon] || {};
    var filled = PROMPTS.some(function (p) { return (w[p[0]] || '').trim(); });
    var isCur = today >= mon && today <= addDays(mon, 6);
    return '<details class="in-week"' + (isCur || (!filled && today >= mon && n === internWeek(today)) ? ' open' : '') + '><summary><span>Week ' + n + ' · ' + nice(mon < START ? START : mon) + ' – ' + nice(fri) + '</span>' +
      '<span class="st ' + (filled ? 'good' : isCur ? 'warn' : '') + '">' + (filled ? 'Filled in' : isCur ? 'This week' : 'Empty') + '</span></summary>' +
      '<form class="in-form" data-week="' + mon + '" onsubmit="return false" style="display:block">' +
      PROMPTS.map(function (p) { return '<div class="in-q">' + p[1] + '</div><textarea name="' + p[0] + '">' + esc(w[p[0]] || '') + '</textarea>'; }).join('') +
      '<div style="margin-top:8px;display:flex;gap:8px;align-items:center"><button class="in-btn" type="submit">Save week</button><span class="lbl" data-weeknote="' + mon + '">' + (w.updated ? 'Saved ' + nice(w.updated.slice(0, 10)) : '') + '</span></div></form></details>';
  }
  function dealForm(d) {
    d = d || {};
    return '<form class="in-form" data-dealform="' + esc(d.id || '') + '" onsubmit="return false">' +
      '<input class="grow" name="code" placeholder="Code name (e.g. Project Falcon)" value="' + esc(d.code || '') + '" required>' +
      '<input name="role" placeholder="Your role" value="' + esc(d.role || '') + '" style="width:170px">' +
      '<select name="status"><option value="active"' + (d.status !== 'closed' ? ' selected' : '') + '>Active</option><option value="closed"' + (d.status === 'closed' ? ' selected' : '') + '>Closed</option></select>' +
      '<input name="notes" class="grow" placeholder="Notes (no client names or numbers)" value="' + esc(d.notes || '') + '">' +
      '<button class="in-btn" type="submit">' + (d.id ? 'Save' : 'Add deal') + '</button>' +
      (d.id ? '<button class="in-link" type="button" data-cancel="deal:' + esc(d.id) + '">Cancel</button>' : '') + '</form>';
  }
  function dealRow(d) {
    if (editing['deal:' + d.id]) return '<div class="in-item">' + dealForm(d) + '</div>';
    var open = itasks.filter(function (t) { return t.deal === d.id && t.status !== 'done'; }).length;
    var sub = [d.role, open ? open + ' open task' + (open === 1 ? '' : 's') : '', d.notes].filter(Boolean).join(' · ');
    return '<div class="in-item' + (d.status === 'closed' ? ' done' : '') + '"><div class="in-ih"><div style="min-width:0"><div class="t">' + esc(d.code) + '</div><div class="s">' + esc(sub) + '</div></div>' +
      '<div class="in-acts"><span class="st ' + (d.status === 'closed' ? '' : 'vio') + '">' + (d.status === 'closed' ? 'Closed' : 'Active') + '</span>' +
      '<button class="in-link" type="button" data-edit="deal:' + esc(d.id) + '">Edit</button>' +
      '<button class="in-link warn" type="button" data-dealdel="' + esc(d.id) + '">' + (armed['dealdel:' + d.id] ? 'Sure?' : 'Delete') + '</button></div></div></div>';
  }

  function renderDuring() {
    var el = $('in-during'); if (!el) return;
    var today = todayET(), wk = internWeek(today), daysTo = d2n(START) - d2n(today), daysLeft = d2n(END) - d2n(today);
    var hero = '<div class="card pad sec"><div class="in-hero"><div><div class="lbl">Summer 2027 internship</div><div class="firm">' + esc(FIRM) + '</div>' +
      '<div class="div">' + esc(DIVISION) + '</div><div class="meta">' + nice(START) + ' – ' + nice(END, true) + ' · 10 weeks · Chicago</div></div>' +
      '<div class="in-count"><b>' + (daysTo > 0 ? daysTo : wk && daysLeft >= 0 ? 'Wk ' + wk : 'Done') + '</b><span>' + (daysTo > 0 ? 'days to start' : wk && daysLeft >= 0 ? 'of 10' : 'internship over') + '</span></div></div></div>';

    var open = itasks.filter(function (t) { return t.status !== 'done'; }), done = itasks.filter(function (t) { return t.status === 'done'; });
    var byDue = function (a, b) { return (a.due || '9999').localeCompare(b.due || '9999') || (a.created || '').localeCompare(b.created || ''); };
    var groups = [
      ['Overdue', open.filter(function (t) { return t.due && t.due < today; })],
      ['Today', open.filter(function (t) { return t.due === today; })],
      ['Coming up', open.filter(function (t) { return t.due && t.due > today; })],
      ['No due date', open.filter(function (t) { return !t.due; })]
    ];
    var tasksHtml = groups.filter(function (g) { return g[1].length; }).map(function (g) { return '<div class="in-grp">' + g[0] + ' · ' + g[1].length + '</div>' + g[1].sort(byDue).map(function (t) { return taskRow(t, today); }).join(''); }).join('');
    if (!open.length) tasksHtml = '<div class="empty">No open tasks.</div>';
    if (done.length) tasksHtml += '<button class="in-link" type="button" data-toggledone="1" style="margin-top:8px">' + (showDoneTasks ? 'Hide' : 'Show') + ' ' + done.length + ' done</button>' +
      (showDoneTasks ? done.sort(function (a, b) { return (b.doneAt || '').localeCompare(a.doneAt || ''); }).map(function (t) { return taskRow(t, today); }).join('') : '');
    var tasksCard = '<div class="card pad sec"><div class="cardhead"><h2>Tasks</h2><span class="rule"></span><span class="lbl">' + open.length + ' open</span></div>' +
      taskForm() + '<div style="margin-top:10px">' + tasksHtml + '</div></div>';

    var people = contacts.slice().sort(function (a, b) {
      return (a.followUp || '9999').localeCompare(b.followUp || '9999') || (lastTalked(b) || '').localeCompare(lastTalked(a) || '') || (a.name || '').localeCompare(b.name || '');
    });
    var netCard = '<div class="card pad sec"><div class="cardhead"><h2>Networking</h2><span class="rule"></span><span class="lbl">' + contacts.length + ' people</span></div>' +
      contactForm() + '<div style="margin-top:10px">' + (people.length ? people.map(function (p) { return contactRow(p, today); }).join('') : '<div class="empty">No one yet. Add the people you meet, then open them to log each conversation.</div>') + '</div></div>';

    var weeks = []; for (var n = 10; n >= 1; n--) { var mon = addDays(monday(START), (n - 1) * 7); if (mon <= today || n === 1) weeks.push(n); }
    var logCard = '<div class="card pad sec"><div class="cardhead"><h2>Weekly log</h2><span class="rule"></span><span class="lbl">nudge every Friday</span></div>' +
      (today < START ? '<div class="in-note">Week 1 opens now so you can see the prompts. Each new week appears on its Monday.</div>' : '') +
      weeks.map(function (n) { return weekCard(n, today); }).join('') + '</div>';

    var dealsSorted = deals.slice().sort(function (a, b) { return (a.status === 'closed') - (b.status === 'closed') || (a.code || '').localeCompare(b.code || ''); });
    var dealCard = '<div class="card pad sec"><div class="cardhead"><h2>Deals</h2><span class="rule"></span><span class="lbl">code names only</span></div>' +
      '<div class="in-note">Keep client names and numbers out of AURA. Check Houlihan Lokey’s policy on personal notes when you start.</div>' +
      dealForm() + '<div style="margin-top:10px">' + (dealsSorted.length ? dealsSorted.map(dealRow).join('') : '<div class="empty">No deals yet.</div>') + '</div></div>';

    el.innerHTML = hero + tasksCard + netCard + logCard + dealCard;
  }

  /* ---------- Today: prep card / tasks due today ---------- */
  function renderToday() {
    var today = todayET(), t = $('v-today'); if (!t) return;
    var card = $('in-todaycard');
    if (!card) { card = document.createElement('div'); card.id = 'in-todaycard'; card.className = 'card pad sec in-today'; card.hidden = true; var anchor = $('money-summary'); t.insertBefore(card, anchor ? anchor.nextSibling : null); }
    var html = '';
    // the plan summary sits on Today until the internship starts; tapping it opens the Internship tab
    if (plan && today < START) html += '<div class="in-sum" data-goto="before" role="link" tabindex="0" title="Open the internship plan">' + summaryHTML(today) + '</div>';
    if (plan && today >= PREP_START && today <= PREP_END) {
      var c = currentCourse(today);
      if (c) {
        var p = pace(c, today);
        html += '<div class="cardhead"' + (html ? ' style="margin-top:18px"' : '') + '><h2>Internship prep</h2><span class="rule"></span><button class="in-link" type="button" data-goto="before">Log hours</button></div>' +
          '<div class="in-ch"><div><div class="t">' + esc(c.name) + '</div><div class="s">' + (c.modules.length ? modsDone(c) + ' / ' + c.modules.length + ' modules · ' : '') + hrs(courseHours(c.id)) + (c.budget ? ' / ' + hrs(c.budget) : '') + ' · ' + hrs(weekHours(today)) + ' this week</div></div>' +
          '<span class="st ' + p.cls + '">' + esc(p.label) + '</span></div><div class="in-bar"><i style="width:' + Math.round(progress(c) * 100) + '%"></i></div>';
      }
    }
    var due = itasks.filter(function (x) { return x.status !== 'done' && x.due && x.due <= today; }).sort(function (a, b) { return a.due.localeCompare(b.due); });
    if (due.length) {
      html += '<div class="cardhead" style="' + (html ? 'margin-top:16px' : '') + '"><h2>Internship tasks due</h2><span class="rule"></span><button class="in-link" type="button" data-goto="during">Open</button></div>' +
        due.map(function (x) { return taskRow(x, today); }).join('');
    }
    card.innerHTML = html; card.hidden = !html;
  }

  /* ---------- Reminders: follow-ups + Friday weekly-log nudge (shown, never added to the Inbox) ---------- */
  function remRows() {
    var today = todayET(), horizon = addDays(today, 7), rows = [];
    contacts.filter(function (p) { return p.followUp && p.followUp <= horizon; }).sort(function (a, b) { return a.followUp.localeCompare(b.followUp); }).forEach(function (p) {
      var d = d2n(p.followUp) - d2n(today);
      rows.push({ text: 'Follow up with ' + p.name + (p.team ? ' (' + p.team + ')' : ''), sub: nice(p.followUp) + ' · networking',
        chip: d < 0 ? (-d) + 'd ago' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : d + 'd', cls: d <= 0 ? 'c-crit' : d === 1 ? 'c-warn' : '', done: 'follow:' + p.id });
    });
    var mon = monday(today), dw = dow(today);
    if (today >= START && mon <= END && (dw === 5 || dw === 6 || dw === 0)) {
      var w = weeklog[mon] || {};
      if (!PROMPTS.some(function (p) { return (w[p[0]] || '').trim(); })) rows.push({ text: 'Fill in this week’s log (week ' + internWeek(today) + ')', sub: 'What you worked on, learned, wins, feedback', chip: dw === 5 ? 'today' : 'due', cls: 'c-warn', done: 'week:' + mon });
    }
    return rows;
  }
  function injectReminders() {
    var box = $('today-rem'); if (!box) return;
    box.querySelectorAll('.in-remrow').forEach(function (r) { r.remove(); });
    var rows = remRows(); if (!rows.length) return;
    var empty = box.querySelector(':scope > .empty'); if (empty && /^No reminders|^Nothing in the next/.test(empty.textContent)) empty.hidden = true;
    var html = rows.map(function (r) {
      return '<div class="row in-remrow"><div><div class="name">' + esc(r.text) + '</div><div class="sub">' + esc(r.sub) + '</div></div>' +
        '<div style="display:flex;gap:6px;align-items:center">' + (r.chip ? '<span class="chip ' + r.cls + '">' + esc(r.chip) + '</span>' : '') +
        '<button class="remdone" type="button" data-inrem="' + esc(r.done) + '" aria-label="Done" title="' + (r.done.indexOf('week:') === 0 ? 'Open the weekly log' : 'Done: clear the follow-up') + '">✓</button></div></div>';
    }).join('');
    var more = box.querySelector(':scope > .lbl');
    var tmp = document.createElement('div'); tmp.innerHTML = html;
    while (tmp.firstChild) box.insertBefore(tmp.firstChild, more || null);
  }
  var remObs = null, injecting = false;
  function watchReminders() {
    var box = $('today-rem'); if (!box || remObs) return;
    remObs = new MutationObserver(function () { if (injecting) return; if (!box.querySelector('.in-remrow') && remRows().length) { injecting = true; injectReminders(); injecting = false; } });
    remObs.observe(box, { childList: true });
  }

  /* ---------- render all ---------- */
  function setView(v) {
    view = v;
    document.querySelectorAll('#in-switch button').forEach(function (b) { b.classList.toggle('on', b.dataset.iv === v); });
    $('in-before').hidden = v !== 'before'; $('in-during').hidden = v !== 'during';
  }
  function renderAll() {
    renderBefore(); renderDuring(); renderToday();
    injecting = true; injectReminders(); injecting = false; watchReminders();
  }

  /* ---------- events ---------- */
  function arm(key) { if (armed[key]) { delete armed[key]; return true; } armed = {}; armed[key] = true; setTimeout(function () { if (armed[key]) { delete armed[key]; renderAll(); } }, 4000); renderAll(); return false; }
  function formData(f) { var o = {}; [].forEach.call(f.elements, function (e) { if (e.name) o[e.name] = (e.value || '').trim(); }); return o; }
  function findCourse(id) { return plan && plan.courses.find(function (c) { return c.id === id; }); }

  function onClick(e) {
    var b = e.target.closest('[data-iv],[data-course],[data-edit],[data-cancel],[data-moddel],[data-complete],[data-sessdel],[data-taskstatus],[data-taskdel],[data-toggledone],[data-contact],[data-contactdel],[data-convodel],[data-followclear],[data-dealdel],[data-goto],[data-inrem]');
    if (!b) return;
    var d = b.dataset;
    if (d.iv) { setView(d.iv); return; }
    if (d.goto) { if (typeof show === 'function') show('intern'); setView(d.goto); window.scrollTo(0, 0); return; }
    if (d.course) { openCourse[d.course] = !openCourse[d.course]; renderBefore(); return; }
    if (d.edit) { editing = {}; editing[d.edit] = true; renderAll(); return; }
    if (d.cancel) { delete editing[d.cancel]; renderAll(); return; }
    if (d.moddel) { if (!arm('moddel:' + d.moddel)) return; var p = d.moddel.split(':'), c = findCourse(p[0]); if (c) { c.modules = c.modules.filter(function (m) { return m.id !== p[1]; }); savePlan(); renderAll(); } return; }
    if (d.complete) { var c2 = findCourse(d.complete); if (c2) { c2.complete = !c2.complete; savePlan(); renderAll(); } return; }
    if (d.sessdel) { if (arm('sessdel:' + d.sessdel)) del('studylog', d.sessdel); return; }
    if (d.taskstatus) {
      var t = itasks.find(function (x) { return x.id === d.taskstatus; }); if (!t) return;
      var next = { todo: 'doing', doing: 'done', done: 'todo' }[t.status || 'todo'];
      t.status = next; renderAll(); patch('itasks', t.id, { status: next, doneAt: next === 'done' ? new Date().toISOString() : '' }); return;
    }
    if (d.taskdel) { if (arm('taskdel:' + d.taskdel)) del('itasks', d.taskdel); return; }
    if (d.toggledone) { showDoneTasks = !showDoneTasks; renderDuring(); return; }
    if (d.contact) { openContact[d.contact] = !openContact[d.contact]; renderDuring(); return; }
    if (d.contactdel) { if (arm('contactdel:' + d.contactdel)) del('contacts', d.contactdel); return; }
    if (d.convodel) {
      if (!arm('convodel:' + d.convodel)) return; var q = d.convodel.split(':'), pp = contacts.find(function (x) { return x.id === q[0]; });
      if (pp) patch('contacts', pp.id, { convos: (pp.convos || []).filter(function (c) { return c.id !== q[1]; }) }); return;
    }
    if (d.followclear) { patch('contacts', d.followclear, { followUp: '' }); return; }
    if (d.dealdel) { if (arm('dealdel:' + d.dealdel)) del('deals', d.dealdel); return; }
    if (d.inrem) {
      if (d.inrem.indexOf('follow:') === 0) { var id = d.inrem.slice(7), pc = contacts.find(function (x) { return x.id === id; }); if (pc) { pc.followUp = ''; renderAll(); patch('contacts', id, { followUp: '' }); } }
      else { if (typeof show === 'function') show('intern'); setView('during'); setTimeout(function () { var f = document.querySelector('[data-week="' + d.inrem.slice(5) + '"]'); if (f) { f.closest('details').open = true; f.scrollIntoView({ block: 'center' }); } }, 50); }
      return;
    }
  }
  function onSubmit(e) {
    var f = e.target, d = f.dataset; if (!f.closest('#v-intern') && !f.closest('#in-todaycard')) return;
    e.preventDefault();
    var v = formData(f), now = new Date().toISOString();
    if (f.id === 'in-logform') {
      var h = parseFloat($('in-lh').value); if (!(h > 0)) { $('in-lh').focus(); return; }
      var id = uid(); studylog.push({ id: id, course: $('in-lc').value, date: $('in-ld').value || todayET(), hours: h, note: $('in-ln').value.trim(), at: now });
      save('studylog', id, { course: $('in-lc').value, date: $('in-ld').value || todayET(), hours: h, note: $('in-ln').value.trim(), at: now });
      renderAll(); return;
    }
    if (d.modadd !== undefined) { var c = findCourse(d.modadd); if (c && v.t) { c.modules.push({ id: 'm' + uid(), title: v.t, done: false }); openCourse[c.id] = true; savePlan(); renderAll(); } return; }
    if (d.modsave !== undefined) { var p = d.modsave.split(':'), c2 = findCourse(p[0]); if (c2 && v.t) { c2.modules.forEach(function (m) { if (m.id === p[1]) m.title = v.t; }); delete editing['mod:' + d.modsave]; savePlan(); renderAll(); } return; }
    if (d.taskform !== undefined) {
      if (!v.title) return; var data = { title: v.title, kind: v.kind || 'work', deal: v.deal || '', from: v.from || '', due: v.due || '' };
      if (d.taskform) { delete editing['task:' + d.taskform]; patch('itasks', d.taskform, data); }
      else { data.status = 'todo'; data.created = now; var tid = uid(); itasks.push(Object.assign({ id: tid }, data)); save('itasks', tid, data); }
      renderAll(); return;
    }
    if (d.contactform !== undefined) {
      if (!v.name) return; var cd = { name: v.name, team: v.team || '', role: v.role || '' };
      if (d.contactform) { delete editing['contact:' + d.contactform]; patch('contacts', d.contactform, cd); }
      else { cd.convos = []; cd.followUp = ''; cd.created = now; var cid = uid(); contacts.push(Object.assign({ id: cid }, cd)); openContact[cid] = true; save('contacts', cid, cd); }
      renderAll(); return;
    }
    if (d.convoadd) {
      if (!v.notes) return; var pc = contacts.find(function (x) { return x.id === d.convoadd; }); if (!pc) return;
      var convos = (pc.convos || []).concat([{ id: uid(), date: v.date || todayET(), notes: v.notes }]); pc.convos = convos; renderAll(); patch('contacts', pc.id, { convos: convos }); return;
    }
    if (d.followup) { var pf = contacts.find(function (x) { return x.id === d.followup; }); if (pf) { pf.followUp = v.date || ''; renderAll(); } patch('contacts', d.followup, { followUp: v.date || '' }); return; }
    if (d.week) {
      var w = { worked: v.worked || '', learned: v.learned || '', wins: v.wins || '', feedback: v.feedback || '', updated: now };
      weeklog[d.week] = Object.assign({ id: d.week }, w); save('weeklog', d.week, w);
      var note = document.querySelector('[data-weeknote="' + d.week + '"]'); if (note) note.textContent = 'Saved';
      injecting = true; injectReminders(); injecting = false; renderToday(); return;
    }
    if (d.dealform !== undefined) {
      if (!v.code) return; var dd = { code: v.code, role: v.role || '', status: v.status || 'active', notes: v.notes || '' };
      if (d.dealform) { delete editing['deal:' + d.dealform]; patch('deals', d.dealform, dd); }
      else { dd.created = now; var did = uid(); deals.push(Object.assign({ id: did }, dd)); save('deals', did, dd); }
      renderAll(); return;
    }
  }
  function onChange(e) {
    var cb = e.target.closest('[data-mod]'); if (!cb) return;
    var p = cb.dataset.mod.split(':'), c = findCourse(p[0]); if (!c) return;
    c.modules.forEach(function (m) { if (m.id === p[1]) { m.done = cb.checked; m.doneAt = cb.checked ? todayET() : ''; } });
    savePlan(); renderAll();
  }
  sec.addEventListener('click', onClick);
  sec.addEventListener('submit', onSubmit);
  sec.addEventListener('change', onChange);
  document.addEventListener('click', function (e) { if (e.target.closest('#in-todaycard,#today-rem .in-remrow')) onClick(e); });
  document.addEventListener('submit', function (e) { if (e.target.closest('#in-todaycard')) onSubmit(e); });

  setView(view);
  renderAll();
  connect();
  setInterval(renderAll, 15 * 60 * 1000);   // dates roll over (Friday nudge, pace) even if AURA stays open
  window.AuraIntern = { pace: pace, DEFAULT_COURSES: DEFAULT_COURSES, _state: function () { return { plan: plan, studylog: studylog, itasks: itasks, contacts: contacts, weeklog: weeklog, deals: deals }; } };
  try { if (localStorage.getItem('pos.view') === 'intern' && typeof show === 'function') show('intern'); } catch (e) {}
})();
