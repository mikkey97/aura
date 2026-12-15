/* ===== AURA health check: a small warning card at the top of Today when something stops working =====
   Watches three things, so you find out the same morning instead of weeks later:
   1. News: the daily GitHub job (news-job.mjs) writes state/health -> news after every run.
      Warns if it failed, or if it hasn't run by 7:30 AM Eastern.
   2. Backups: the weekly job in the private repo "aura-backups" writes state/health -> backup.
      Warns if the last backup is more than 9 days old or the last attempt failed.
   3. Gemini: warns if your Gemini key stops working, either in the news job or here in the app
      (syllabus reader, Ask Money). A busy/rate-limited Gemini is NOT treated as broken.
   Nothing shows when everything is fine. "Hide for today" hides a warning until tomorrow.
   The fixes for each warning are in README.md -> "If Today shows a warning". */
(function () {
  var FIX = 'https://github.com/mikkey97/aura#if-today-shows-a-warning';
  var LS_GEM = 'aura.geminiStatus', LS_HIDE = 'aura.healthHidden';
  function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  /* --- Record whether Gemini calls made by the app work (wraps fetch only for Gemini's address) --- */
  if (window.fetch && !window.fetch.__auraHealth) {
    var orig = window.fetch.bind(window);
    var wrapped = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var p = orig(input, init);
      if (url.indexOf('generativelanguage.googleapis.com') === -1) return p;
      return p.then(function (r) {
        if (r.ok) ls(LS_GEM, { ok: true, at: Date.now() });
        else if (r.status === 400 || r.status === 401 || r.status === 403) {
          r.clone().text().then(function (t) {
            if (/API.?key|PERMISSION_DENIED|UNAUTHENTICATED/i.test(t)) { ls(LS_GEM, { ok: false, at: Date.now(), msg: 'Gemini said ' + r.status + ': ' + t.slice(0, 140) }); render(); }
          }).catch(function () {});
        }
        return r;
      });
    };
    wrapped.__auraHealth = true; window.fetch = wrapped;
  }

  /* --- Time helpers (Eastern) --- */
  function etParts(d) {
    var f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    var o = {}; f.formatToParts(d || new Date()).forEach(function (p) { o[p.type] = p.value; });
    return { date: o.year + '-' + o.month + '-' + o.day, mins: Number(o.hour) * 60 + Number(o.minute) };
  }
  function daysAgo(iso) { var t = Date.parse(iso); return isNaN(t) ? Infinity : (Date.now() - t) / 864e5; }
  function nice(dateStr) {
    if (!dateStr) return 'never';
    var d = new Date(dateStr.length === 10 ? dateStr + 'T12:00:00' : dateStr);
    return isNaN(d) ? dateStr : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var health = null, brief = null, loaded = false;

  /** Works out the list of problems. Exposed as AuraHealth.check() so it can be tested. */
  function check(h, b, now) {
    h = h || {}; var et = etParts(now), out = [];
    var news = h.news || null;
    var newsDate = (news && news.date) || (b && b.date) || '';
    var fb = (typeof window !== 'undefined' && window.AuraFileBrief) || null;
    if (fb && fb.date === et.date && news && news.date !== et.date) news = null;   // today's brief arrived via brief.json
    if (fb && fb.date === et.date) newsDate = et.date;
    if (news && news.ok === false && news.date === et.date && !(fb && fb.date === et.date)) {
      out.push({ key: 'news-failed', level: 'crit', title: 'This morning\u2019s news update failed',
        detail: news.error || 'The GitHub job stopped with an error.', fix: 'news' });
    } else if (newsDate !== et.date && et.mins >= 7 * 60 + 30) {
      out.push({ key: 'news-late', level: 'warn', title: 'News hasn\u2019t updated today',
        detail: 'Last update: ' + nice(newsDate) + '. The 6 AM job didn\u2019t run or couldn\u2019t sign in.', fix: 'news' });
    }
    if (news && news.gemini === 'key problem') {
      out.push({ key: 'gemini-news', level: 'warn', title: 'Gemini key isn\u2019t working for news summaries',
        detail: news.geminiNote || 'Headlines still arrive, but without summaries.', fix: 'gemini' });
    }
    var g = ls(LS_GEM);
    if (g && g.ok === false && daysAgo(new Date(g.at).toISOString()) < 2) {
      out.push({ key: 'gemini-app', level: 'warn', title: 'Gemini key isn\u2019t working in AURA',
        detail: 'The syllabus reader and Ask Money can\u2019t answer. ' + (g.msg || ''), fix: 'gemini' });
    }
    var nt = h.notify || null;
    if (nt && nt.enabled && nt.devices > 0) {
      var ntAge = daysAgo(nt.at) * 24;
      if (nt.ok === false && ntAge < 3) out.push({ key: 'notify-failed', level: 'warn', title: 'Notifications failed to send',
        detail: nt.error || 'The notifications job hit an error.', fix: 'notify' });
      else if (ntAge > 3) out.push({ key: 'notify-late', level: 'warn', title: 'Notifications haven\u2019t run in ' + Math.floor(ntAge) + ' hours',
        detail: 'The GitHub job that sends your iPhone alerts seems to have stopped.', fix: 'notify' });
    }
    var bk = h.backup || null, bkErr = h.backupError || null;
    if (!bk) {
      out.push({ key: 'backup-none', level: 'info', title: 'Weekly backups aren\u2019t running yet',
        detail: 'Finish the setup in the private aura-backups repo so your data is saved every Sunday.', fix: 'backup' });
    } else {
      var age = daysAgo(bk.at);
      if (bkErr && Date.parse(bkErr.at) > Date.parse(bk.at)) {
        out.push({ key: 'backup-failed', level: 'warn', title: 'The last weekly backup failed',
          detail: (bkErr.message || '') + ' Last good backup: ' + nice(bk.at) + '.', fix: 'backup' });
      } else if (age > 9) {
        out.push({ key: 'backup-old', level: 'warn', title: 'Your last backup was ' + Math.floor(age) + ' days ago',
          detail: 'The Sunday backup job seems to have stopped. Last good backup: ' + nice(bk.at) + '.', fix: 'backup' });
      }
    }
    return out;
  }

  function hidden() { var h = ls(LS_HIDE) || {}; return h.date === etParts().date ? (h.keys || []) : []; }
  function hide(key) { var h = { date: etParts().date, keys: hidden().concat([key]) }; ls(LS_HIDE, h); render(); }

  function box() {
    var el = document.getElementById('aura-health');
    if (el) return el;
    var today = document.getElementById('v-today'); if (!today) return null;
    el = document.createElement('div'); el.id = 'aura-health'; el.className = 'card pad sec ah-card'; el.hidden = true;
    var hero = today.querySelector('.hero');
    if (hero && hero.nextSibling) today.insertBefore(el, hero.nextSibling); else today.insertBefore(el, today.firstChild);
    el.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-ah-hide]'); if (b) hide(b.getAttribute('data-ah-hide')); });
    return el;
  }
  function render() {
    var el = box(); if (!el || !loaded) return;
    var hid = hidden();
    var list = check(health, brief).filter(function (p) { return hid.indexOf(p.key) === -1; });
    if (!list.length) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = '<div class="cardhead"><h2>Needs a fix</h2><span class="rule"></span><a class="lbl" href="' + FIX + '" target="_blank" rel="noopener">How to fix</a></div>' +
      list.map(function (p) {
        return '<div class="ah-row ah-' + p.level + '"><span class="ah-dot"></span><div class="ah-txt"><b>' + esc(p.title) + '</b><span>' + esc(p.detail) + '</span></div>' +
          '<button type="button" class="ah-hide" data-ah-hide="' + esc(p.key) + '">Hide for today</button></div>';
      }).join('');
  }

  /* --- Styles for the card (kept here so aura.css doesn't need changes) --- */
  (function () { var st = document.createElement('style'); st.id = 'aura-health-css'; st.textContent = '.ah-card{border-color:rgba(180,83,9,.35)} .ah-row{display:flex;align-items:flex-start;gap:10px;padding:8px 0;border-top:1px solid var(--line-3)} .ah-row:first-of-type{border-top:none;padding-top:0} .ah-dot{flex:none;width:8px;height:8px;border-radius:50%;margin-top:6px;background:var(--warn)} .ah-crit .ah-dot{background:var(--crit)} .ah-info .ah-dot{background:var(--blue)} .ah-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px} .ah-txt b{font-weight:600;color:var(--ink)} .ah-txt span{color:var(--ink-2);font-size:13px;overflow-wrap:anywhere} .ah-hide{flex:none;font-family:var(--mono);font-size:9.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3);padding:4px 6px;border-radius:6px} .ah-hide:hover{color:var(--ink);background:var(--panel-2)}';
    (document.head || document.documentElement).appendChild(st); })();

  window.AuraHealth = { check: check, render: render };

  /* --- Live data --- */
  function start() {
    var c = window.claude; if (!c || !c.use) return;
    c.use('db').then(function (DB) {
      if (!DB) return;
      DB.doc('state/health').onSnapshot(function (s) { health = s.exists ? s.data() : {}; loaded = true; render(); }, function () {});
      window.addEventListener('aura-filebrief', function () { render(); });
      DB.doc('state/brief').onSnapshot(function (s) { brief = s.exists ? s.data() : null; render(); }, function () {});
    }).catch(function () {});
    setInterval(render, 10 * 60 * 1000);   // re-check every 10 minutes (e.g. after 7:30 AM)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
