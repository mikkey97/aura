/* AURA · daily quote safety net.
   The GitHub job normally writes today's quote, but GitHub's scheduler can run hours late.
   If today has no quote when the app opens, pick it here from quotes-library.json, using the
   same rotation as the job, and save it (create-only, so the job and app never disagree). */
(function () {
  'use strict';
  function todayET() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()); }
  var running = false;
  function ensure() {
    if (running) return; running = true;
    var day = todayET();
    window.claude.use('db').then(function (db) {
      var ref = db.collection('quotes').doc(day);
      return ref.get().then(function (s) {
        if (s.exists) return;
        return fetch('quotes-library.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (lib) {
          if (!Array.isArray(lib) || !lib.length) return;
          var n = Math.round((Date.parse(day) - Date.parse('2026-12-13')) / 864e5);
          var q = lib[((n % lib.length) + lib.length) % lib.length];
          return ref.get().then(function (again) {
            if (again.exists) return;
            return ref.set({ date: day, quote: q.quote, author: q.author, source: q.source, theme: q.theme, auto: true });
          });
        });
      });
    }).catch(function (e) { console.warn('Quote fallback:', e && e.message); })
      .then(function () { running = false; });
  }
  setTimeout(ensure, 2500);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(ensure, 1500); });
})();
