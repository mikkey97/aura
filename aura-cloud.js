/* ==========================================================================
   AURA CLOUD — connects AURA to your own Firebase project.

   AURA's code was written for Claude artifacts, which give a page
   `window.claude.use("db" | "user" | "downloads" | ...)`. This file provides
   the same `window.claude.use(...)` but backed by Firebase, so the rest of
   AURA works unchanged:

     use("db")        → Firestore, every path stored under  u/<your uid>/...
     use("user")      → { id() } = your Firebase user id
     use("downloads") → { save({filename, data}) } = a normal browser download
     anything else    → null (AURA already handles missing features)

   It also shows the sign-in screen, lets you import a backup file, keeps
   data available offline, and registers the service worker that makes AURA
   installable as an app.
   ========================================================================== */
(function () {
  'use strict';
  var CFG = window.AURA_FIREBASE_CONFIG || null;
  var SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
  var fs = null, auth = null, uid = null;
  var resolveReady; var ready = new Promise(function (r) { resolveReady = r; });

  function loadScript(src) {
    return new Promise(function (ok, bad) {
      var s = document.createElement('script'); s.src = src; s.onload = ok;
      s.onerror = function () { bad(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }

  /* ---- Firestore can't store an array directly inside an array. Wrap those on
     write and unwrap on read, so AURA's data shape never changes. ---- */
  function plainObj(v) { return v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype; }
  function enc(v) {
    if (Array.isArray(v)) return v.map(function (x) { return Array.isArray(x) ? { __auraArr: enc(x) } : enc(x); });
    if (plainObj(v)) { var o = {}; for (var k in v) if (v[k] !== undefined) o[k] = enc(v[k]); return o; }
    return v;
  }
  function dec(v) {
    if (Array.isArray(v)) return v.map(dec);
    if (plainObj(v)) {
      var keys = Object.keys(v);
      if (keys.length === 1 && keys[0] === '__auraArr') return dec(v.__auraArr);
      var o = {}; for (var k in v) o[k] = dec(v[k]); return o;
    }
    return v;
  }

  /* ---- Wrappers that look like Claude's db API ---- */
  function docSnap(s) {
    return { id: s.id, exists: s.exists, metadata: s.metadata, data: function () { return s.exists ? dec(s.data()) : undefined; } };
  }
  function querySnap(q) {
    var docs = q.docs.map(docSnap);
    return { docs: docs, size: docs.length, empty: !docs.length, forEach: function (f) { docs.forEach(f); } };
  }
  function wrapDoc(ref) {
    return {
      id: ref.id,
      get: function () { return ref.get().then(docSnap); },
      set: function (d, opts) { return opts ? ref.set(enc(d), opts) : ref.set(enc(d)); },
      update: function (d) { return ref.update(enc(d)); },
      delete: function () { return ref.delete(); },
      onSnapshot: function (next, err) { return ref.onSnapshot(function (s) { next(docSnap(s)); }, err); },
      collection: function (p) { return wrapCol(ref.collection(p)); },
      /* A short lease lock (the Money tab uses it so two devices never save at the same moment). */
      acquire: function (o) {
        var holder = o && o.holder, ttl = (o && o.ttlMs) || 3000;
        return fs.runTransaction(function (t) {
          return t.get(ref).then(function (s) {
            var d = s.exists ? s.data() : null, now = Date.now();
            if (d && d.holder !== holder && d.expiresAt > now) return { acquired: false };
            t.set(ref, { holder: holder, expiresAt: now + ttl });
            return { acquired: true };
          });
        });
      }
    };
  }
  function wrapQuery(q) {
    return {
      get: function () { return q.get().then(querySnap); },
      onSnapshot: function (next, err) { return q.onSnapshot(function (s) { next(querySnap(s)); }, err); },
      where: function () { return wrapQuery(q.where.apply(q, arguments)); },
      orderBy: function () { return wrapQuery(q.orderBy.apply(q, arguments)); },
      limit: function (n) { return wrapQuery(q.limit(n)); }
    };
  }
  function wrapCol(c) {
    var w = wrapQuery(c);
    w.id = c.id;
    w.doc = function (k) { return wrapDoc(k === undefined ? c.doc() : c.doc(String(k))); };
    w.add = function (d) { return c.add(enc(d)).then(wrapDoc); };
    return w;
  }
  function clean(p) { return String(p).replace(/^\/+|\/+$/g, ''); }
  function makeDb() {
    var base = 'u/' + uid + '/';
    return {
      collection: function (p) { return wrapCol(fs.collection(base + clean(p))); },
      doc: function (p) { return wrapDoc(fs.doc(base + clean(p))); }
    };
  }

  var downloads = {
    save: function (o) {
      var data = o.data;
      var blob = data instanceof Blob ? data : new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: 'application/octet-stream' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = o.filename || 'download';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      return Promise.resolve(true);
    }
  };

  /* ---- AI for the syllabus reader: Google Gemini with your own free key.
     The key is saved privately in your Firebase (config/gemini), never in the code. ---- */
  function geminiKey() { return fs.doc('u/' + uid + '/config/gemini').get().then(function (s) { return s.exists ? (s.data().apiKey || '') : ''; }); }
  function askGeminiApi(key, model, system, text) {
    return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key), {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system || '' }] }, contents: [{ role: 'user', parts: [{ text: text }] }], generationConfig: { temperature: 0.1, responseMimeType: 'application/json' } })
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); });
  }
  var gemini = {
    callTool: function (server, tool, args) {
      return geminiKey().then(function (key) {
        if (!key) { var e = new Error('Add your free Gemini key first: paste it in the "Gemini key" box, press Save key, then try again.'); e.code = 'no_key'; throw e; }
        var text = ((args && args.messages) || []).map(function (m) { return typeof m.content === 'string' ? m.content : ''; }).join('\n\n');
        return askGeminiApi(key, 'gemini-flash-latest', args && args.system, text).then(function (r) {
          return (!r.ok && r.status === 404) ? askGeminiApi(key, 'gemini-2.5-flash', args && args.system, text) : r;
        }).then(function (r) {
          if (!r.ok) {
            var msg = (r.j && r.j.error && r.j.error.message) || ('HTTP ' + r.status);
            throw new Error(r.status === 429 ? 'Gemini is busy (free limit reached). Wait a minute and press Find assignments again.'
              : /api key/i.test(msg) ? 'Your Gemini key was rejected. Paste it again in the "Gemini key" box.' : 'Gemini error: ' + msg.slice(0, 140));
          }
          var parts = (((r.j.candidates || [])[0] || {}).content || {}).parts || [];
          var out = parts.map(function (p) { return p.text || ''; }).join('');
          if (window.AuraBuffer) out = window.AuraBuffer.applyToSyllabus(out);
          return { payload: { text: out } };
        });
      });
    }
  };

  var caps = {};
  window.claude = Object.freeze({
    use: function (name) {
      if (name === 'downloads') return Promise.resolve(downloads);
      if (name === 'mcp') return ready.then(function () { return gemini; });
      if (name === 'db') return ready.then(function () { return caps.db || (caps.db = makeDb()); });
      if (name === 'user') return ready.then(function () { return { id: function () { return Promise.resolve(uid); }, email: function () { return Promise.resolve(auth.currentUser && auth.currentUser.email); } }; });
      return Promise.resolve(null);
    }
  });
  window.AuraCloud = { signOut: function () { return auth && auth.signOut().then(function () { location.reload(); }); }, importFile: importFile,
    geminiKey: function () { return ready.then(geminiKey); },
    setGeminiKey: function (k) { return ready.then(function () { return fs.doc('u/' + uid + '/config/gemini').set({ apiKey: k, updated: new Date().toISOString() }); }); } };

  /* ---- Sign-in screen ---- */
  var CSS = '#aura-gate{position:fixed;inset:0;z-index:99999;background:#f7f6fb;display:flex;align-items:center;justify-content:center;font-family:"IBM Plex Sans",system-ui,sans-serif;padding:20px}' +
    '#aura-gate .box{background:#fff;border-radius:22px;box-shadow:0 20px 60px rgba(60,40,120,.12);padding:28px 26px;width:100%;max-width:380px;display:grid;gap:12px}' +
    '#aura-gate h1{margin:0;font-size:30px;letter-spacing:.12em;background:linear-gradient(90deg,#c2187a,#6a3fd1);-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '#aura-gate p{margin:0;color:#6b6780;font-size:14px;line-height:1.45}#aura-gate input{font:inherit;padding:12px 14px;border:1px solid #ddd8ee;border-radius:12px;font-size:16px}' +
    '#aura-gate button{font:inherit;font-weight:700;padding:12px 14px;border-radius:12px;border:0;cursor:pointer;font-size:15px}' +
    '#aura-gate .pri{background:linear-gradient(90deg,#c2187a,#6a3fd1);color:#fff}#aura-gate .sec{background:#f1eefa;color:#3b2f6b}' +
    '#aura-gate .link{background:none;color:#6a3fd1;padding:4px;font-weight:600;font-size:13px}#aura-gate .err{color:#b3261e;font-size:13px;min-height:1em}' +
    '#aura-gate .row{display:flex;gap:8px}#aura-gate .row button{flex:1}' +
    '.aura-acct{margin-top:8px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}';
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function gate(html) {
    var g = document.getElementById('aura-gate');
    if (!g) { g = el('<div id="aura-gate"></div>'); (document.body || document.documentElement).appendChild(g); }
    g.innerHTML = '<div class="box">' + html + '</div>'; return g;
  }
  function closeGate() { var g = document.getElementById('aura-gate'); if (g) g.remove(); }
  function errText(e) {
    var c = e && e.code || '';
    if (c.indexOf('invalid-credential') >= 0 || c.indexOf('wrong-password') >= 0 || c.indexOf('user-not-found') >= 0) return 'Email or password is wrong.';
    if (c.indexOf('email-already-in-use') >= 0) return 'That email already has an account — sign in instead.';
    if (c.indexOf('weak-password') >= 0) return 'Use a password of at least 6 characters.';
    if (c.indexOf('invalid-email') >= 0) return 'That email doesn’t look right.';
    if (c.indexOf('network') >= 0) return 'No connection. Check your internet and try again.';
    if (c.indexOf('too-many-requests') >= 0) return 'Too many tries. Wait a minute and try again.';
    return (e && e.message) || String(e);
  }
  function showSignIn() {
    var g = gate('<h1>AURA</h1><p>Sign in to open your dashboard. Your data syncs between your phone and laptop.</p>' +
      '<input id="ag-email" type="email" autocomplete="username" placeholder="Email">' +
      '<input id="ag-pass" type="password" autocomplete="current-password" placeholder="Password">' +
      '<div class="err" id="ag-err"></div>' +
      '<div class="row"><button class="pri" id="ag-in">Sign in</button><button class="sec" id="ag-new">Create account</button></div>' +
      '<button class="link" id="ag-forgot">Forgot password?</button>');
    var $ = function (id) { return g.querySelector('#' + id); };
    function go(create) {
      var em = $('ag-email').value.trim(), pw = $('ag-pass').value; $('ag-err').textContent = '';
      if (!em || !pw) { $('ag-err').textContent = 'Enter your email and password.'; return; }
      var p = create ? auth.createUserWithEmailAndPassword(em, pw) : auth.signInWithEmailAndPassword(em, pw);
      p.catch(function (e) { $('ag-err').textContent = errText(e); });
    }
    $('ag-in').onclick = function () { go(false); };
    $('ag-new').onclick = function () { go(true); };
    $('ag-pass').onkeydown = function (e) { if (e.key === 'Enter') go(false); };
    $('ag-forgot').onclick = function () {
      var em = $('ag-email').value.trim(); if (!em) { $('ag-err').textContent = 'Type your email first.'; return; }
      auth.sendPasswordResetEmail(em).then(function () { $('ag-err').textContent = 'Reset link sent — check your email.'; }, function (e) { $('ag-err').textContent = errText(e); });
    };
  }

  /* ---- Import a backup file (from "Back up all data") ---- */
  function readFile(file) { return new Promise(function (ok, bad) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = bad; r.readAsText(file); }); }
  function importFile(file, onProgress) {
    return readFile(file).then(function (txt) {
      var b = JSON.parse(txt);
      if (!b || b.format !== 'aura-backup' || !b.docs) throw new Error('This isn’t an AURA backup file.');
      var old = b.uid, paths = Object.keys(b.docs), done = 0;
      var chunks = []; for (var i = 0; i < paths.length; i += 400) chunks.push(paths.slice(i, i + 400));
      return chunks.reduce(function (p, chunk) {
        return p.then(function () {
          var batch = fs.batch();
          chunk.forEach(function (path) {
            var np = old ? path.split('data/users/' + old + '/').join('data/users/' + uid + '/') : path;
            batch.set(fs.doc('u/' + uid + '/' + clean(np)), enc(b.docs[path]));
          });
          return batch.commit().then(function () { done += chunk.length; if (onProgress) onProgress(done, paths.length); });
        });
      }, Promise.resolve()).then(function () { return paths.length; });
    });
  }
  function markSetUp() { return fs.doc('u/' + uid + '/aura/setup').set({ at: new Date().toISOString() }); }
  function showWelcome() {
    var g = gate('<h1>AURA</h1><p><b>Welcome!</b> Bring over your data from the old AURA: choose the backup file you downloaded with “Back up all data”.</p>' +
      '<input id="ag-file" type="file" accept=".json,application/json">' +
      '<div class="err" id="ag-err"></div>' +
      '<button class="pri" id="ag-imp">Import backup</button><button class="link" id="ag-skip">Start empty instead</button>');
    var $ = function (id) { return g.querySelector('#' + id); };
    $('ag-imp').onclick = function () {
      var f = $('ag-file').files[0]; if (!f) { $('ag-err').textContent = 'Choose the backup file first.'; return; }
      $('ag-imp').disabled = true; $('ag-err').textContent = 'Importing…';
      importFile(f, function (d, t) { $('ag-err').textContent = 'Importing… ' + d + ' of ' + t; })
        .then(function (n) { return markSetUp().then(function () { $('ag-err').textContent = 'Imported ' + n + ' items. Opening AURA…'; setTimeout(function () { location.reload(); }, 800); }); })
        .catch(function (e) { $('ag-imp').disabled = false; $('ag-err').textContent = 'Import failed: ' + errText(e); });
    };
    $('ag-skip').onclick = function () { markSetUp().then(function () { location.reload(); }); };
  }

  /* ---- Account row under "Back up all data" on Today ---- */
  function addAccountRow() {
    var anchor = document.querySelector('.aura-backup'); if (!anchor || document.querySelector('.aura-acct')) return;
    var row = el('<div class="aura-acct"><span class="lbl">Signed in as <b id="aa-email"></b></span>' +
      '<label class="abtn ghost" style="cursor:pointer">Import backup<input type="file" accept=".json,application/json" hidden id="aa-file"></label>' +
      '<button type="button" class="abtn ghost" id="aa-out">Sign out</button><span class="lbl" id="aa-note"></span></div>');
    anchor.after(row);
    row.querySelector('#aa-email').textContent = (auth.currentUser && auth.currentUser.email) || '';
    row.querySelector('#aa-out').onclick = function () { if (confirm('Sign out of AURA on this device?')) window.AuraCloud.signOut(); };
    row.querySelector('#aa-file').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      if (!confirm('Import this backup? Items in the file replace the same items in AURA.')) return;
      var note = row.querySelector('#aa-note');
      importFile(f, function (d, t) { note.textContent = 'Importing… ' + d + ' of ' + t; })
        .then(function (n) { note.textContent = 'Imported ' + n + ' items.'; setTimeout(function () { location.reload(); }, 800); })
        .catch(function (err) { note.textContent = 'Import failed: ' + errText(err); });
    };
  }

  function onDom(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  onDom(function () {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    if (!CFG || !CFG.apiKey || /PASTE/i.test(CFG.apiKey)) {
      gate('<h1>AURA</h1><p><b>Almost there.</b> Paste your Firebase settings into <code>firebase-config.js</code> (see README.md, step 2), then reload.</p>');
      return;
    }
    if (!auth) gate('<h1>AURA</h1><p>Loading…</p>');
    setTimeout(function () {  // still stuck after 12 s: offer a way out instead of a blank screen
      var g = document.getElementById('aura-gate');
      if (g && /Loading…/.test(g.textContent) && !g.querySelector('.pri')) g.querySelector('.box').insertAdjacentHTML('beforeend',
        '<p>This is taking longer than usual (slow connection?).</p><button class="pri" onclick="location.reload()">Try again</button>');
    }, 12000);
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }

  if (!CFG || !CFG.apiKey || /PASTE/i.test(CFG.apiKey)) return;
  Promise.all([loadScript(SDK + 'firebase-app-compat.js')])
    .then(function () { return Promise.all([loadScript(SDK + 'firebase-auth-compat.js'), loadScript(SDK + 'firebase-firestore-compat.js')]); })
    .then(function () {
      var app = firebase.initializeApp(CFG);
      auth = firebase.auth(); fs = firebase.firestore();
      try { fs.settings({ ignoreUndefinedProperties: true, experimentalAutoDetectLongPolling: true, merge: true }); } catch (_) {}
      return fs.enablePersistence({ synchronizeTabs: true }).catch(function () {});
    })
    .then(function () {
      /* Save database reads: when AURA has been in the background for a minute (another tab, phone locked,
         app switched), stop its live connection; it reconnects the moment you come back. A page left open
         in the background could otherwise keep reconnecting and re-reading everything all night. */
      var pauseT = null, paused = false;
      document.addEventListener('visibilitychange', function () {
        clearTimeout(pauseT);
        if (document.hidden) pauseT = setTimeout(function () { if (document.hidden && !paused) { paused = true; fs.disableNetwork().catch(function () {}); } }, 60000);
        else if (paused) { paused = false; fs.enableNetwork().catch(function () {}); }
      });
    })
    .then(function () {
      var first = true;
      auth.onAuthStateChanged(function (u) {
        if (!u) { if (uid) location.reload(); else onDom(showSignIn); return; }
        if (uid && uid !== u.uid) { location.reload(); return; }
        if (!first) return; first = false;
        uid = u.uid;
        var open = function () { onDom(function () { closeGate(); resolveReady(); setTimeout(addAccountRow, 1500); }); };
        var setupRef = fs.doc('u/' + uid + '/aura/setup');
        // Open straight from what's saved on this device; only ask the server if this device has never seen AURA.
        setupRef.get({ source: 'cache' }).then(function (s) { if (s.exists) open(); else throw 0; })
          .catch(function () {
            setupRef.get().then(function (s) { if (!s.exists) { onDom(showWelcome); return; } open(); }, open);
          });
      });
    })
    .catch(function (e) {
      onDom(function () { gate('<h1>AURA</h1><p>Couldn’t start: ' + String(e && e.message || e).replace(/</g, '&lt;') + '</p><button class="pri" onclick="location.reload()">Try again</button>'); });
    });
})();

/* ---- "Gemini key" box in the syllabus uploader (Assignments tab) ---- */
(function () {
  function add() {
    var btn = document.getElementById('sy-read');
    if (!btn || document.getElementById('sy-gkey') || !window.AuraCloud || !window.AuraCloud.geminiKey) return false;
    var box = document.createElement('div'); box.id = 'sy-gkey'; box.className = 'lbl';
    box.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0';
    box.innerHTML = '<span>Gemini key</span><input type="password" id="sy-gkey-in" autocomplete="off" placeholder="Paste your free Gemini API key" style="flex:1 1 220px;font:inherit;padding:6px 9px;border:1px solid var(--line);border-radius:8px">' +
      '<button type="button" class="abtn ghost" id="sy-gkey-save">Save key</button><span id="sy-gkey-st"></span>' +
      '<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Get your key</a>';
    var anchor = btn.closest('.aformbtns') || btn.parentNode; anchor.parentNode.insertBefore(box, anchor);
    var eng = document.querySelector('.sy-engine'); if (eng) eng.title = 'Syllabi are read by Google Gemini using your own free key (saved privately in your account).';
    var st = box.querySelector('#sy-gkey-st'), inp = box.querySelector('#sy-gkey-in');
    window.AuraCloud.geminiKey().then(function (k) { st.textContent = k ? '✓ key saved' : 'not set yet'; }).catch(function () {});
    box.querySelector('#sy-gkey-save').onclick = function () {
      var v = inp.value.trim(); if (!v) { st.textContent = 'Paste the key first'; return; }
      window.AuraCloud.setGeminiKey(v).then(function () { inp.value = ''; st.textContent = '✓ key saved'; }, function (e) { st.textContent = 'Could not save: ' + (e && e.message || e); });
    };
    return true;
  }
  var tries = 0, t = setInterval(function () { if (add() || ++tries > 60) clearInterval(t); }, 500);
})();
