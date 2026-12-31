/* ==========================================================================
   AURA CLOUD (Supabase) — connects AURA to your own Supabase project.

   AURA's tabs all talk to storage through `window.claude.use("db" | "user" |
   "downloads" | "mcp")`. This file provides that same interface on Supabase,
   so Money, Internship, Syllabus, Workouts, News and the rest work unchanged:

     use("db")        → your private rows in the `docs` table (same paths as before,
                        e.g. "stories/<id>", "data/users/<uid>/orbit_head")
     use("user")      → { id(), email() } = your Supabase account
     use("downloads") → { save({filename, data}) } = a normal browser download
     use("mcp")       → Gemini (syllabus reader), with your key from config/gemini

   How it stays fast and cheap:
   • Every device keeps a full copy of your data (IndexedDB), so AURA opens
     instantly and still shows everything offline.
   • On open it downloads only what changed since that device's last visit,
     then live updates arrive as they happen.
   • In the background for over a minute, the live connection is paused.
   Deleted items are kept as small "deleted" markers so other devices notice.
   ========================================================================== */
(function () {
  'use strict';
  var CFG = window.AURA_SUPABASE || null;
  var SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
  var sb = null, uid = null, email = '';
  var resolveReady; var ready = new Promise(function (r) { resolveReady = r; });
  var resolveAuthed; var authed = new Promise(function (r) { resolveAuthed = r; });   // signed in + this device's copy loaded

  function loadScript(src) {
    return new Promise(function (ok, bad) {
      var s = document.createElement('script'); s.src = src; s.onload = ok;
      s.onerror = function () { bad(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }
  function clean(p) { return String(p).replace(/^\/+|\/+$/g, '').replace(/\/+/g, '/'); }
  function parentOf(p) { var i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); }
  function leaf(p) { var i = p.lastIndexOf('/'); return i < 0 ? p : p.slice(i + 1); }
  function copy(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  /* Old Firebase data could hold arrays-in-arrays wrapped as {__auraArr: [...]}; unwrap on read. */
  function plainObj(v) { return v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype; }
  function dec(v) {
    if (Array.isArray(v)) return v.map(dec);
    if (plainObj(v)) {
      var keys = Object.keys(v);
      if (keys.length === 1 && keys[0] === '__auraArr') return dec(v.__auraArr);
      var o = {}; for (var k in v) o[k] = dec(v[k]); return o;
    }
    return v;
  }
  function randomId() {
    var a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', s = '', b = new Uint8Array(20);
    crypto.getRandomValues(b); for (var i = 0; i < 20; i++) s += a[b[i] % 62]; return s;
  }

  /* ---------------- on-device copy (IndexedDB) ---------------- */
  var idb = null;
  function idbOpen(name) {
    return new Promise(function (ok) {
      try {
        var r = indexedDB.open(name, 1);
        r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs'); if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta'); };
        r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ok(null); };
      } catch (e) { ok(null); }
    });
  }
  function idbAll() {
    return new Promise(function (ok) {
      if (!idb) return ok({ docs: [], meta: {} });
      try {
        var t = idb.transaction(['docs', 'meta'], 'readonly'), out = { docs: [], meta: {} };
        var c = t.objectStore('docs').openCursor();
        c.onsuccess = function () { var cur = c.result; if (cur) { out.docs.push([cur.key, cur.value]); cur.continue(); } };
        var m = t.objectStore('meta').openCursor();
        m.onsuccess = function () { var cur = m.result; if (cur) { out.meta[cur.key] = cur.value; cur.continue(); } };
        t.oncomplete = function () { ok(out); }; t.onerror = function () { ok({ docs: [], meta: {} }); };
      } catch (e) { ok({ docs: [], meta: {} }); }
    });
  }
  var pendingPut = new Map(), pendingMeta = {}, flushT = null;
  function idbQueue(path, data) { pendingPut.set(path, data); scheduleFlush(); }
  function idbMeta(k, v) { pendingMeta[k] = v; scheduleFlush(); }
  function scheduleFlush() { if (!flushT) flushT = setTimeout(flush, 250); }
  function flush() {
    flushT = null; if (!idb) { pendingPut.clear(); pendingMeta = {}; return; }
    var puts = pendingPut, meta = pendingMeta; pendingPut = new Map(); pendingMeta = {};
    try {
      var t = idb.transaction(['docs', 'meta'], 'readwrite'), ds = t.objectStore('docs'), ms = t.objectStore('meta');
      puts.forEach(function (v, k) { if (v === null) ds.delete(k); else ds.put(v, k); });
      for (var k in meta) ms.put(meta[k], k);
    } catch (e) {}
  }

  /* ---------------- in-memory copy + listeners ---------------- */
  var mem = new Map();               // path -> data (only documents that exist)
  var byCol = new Map();             // collection path -> Set of doc paths
  var docL = new Map(), colL = new Map();
  var synced = false, lastSync = '';
  function indexAdd(p) { var c = parentOf(p); if (!byCol.has(c)) byCol.set(c, new Set()); byCol.get(c).add(p); }
  function indexDel(p) { var s = byCol.get(parentOf(p)); if (s) s.delete(p); }
  function setLocal(p, data) { if (data === null) { if (mem.has(p)) { mem.delete(p); indexDel(p); } } else { if (!mem.has(p)) indexAdd(p); mem.set(p, data); } }

  var dirtyDocs = new Set(), dirtyCols = new Set(), notifyT = null;
  function touched(p) { dirtyDocs.add(p); dirtyCols.add(parentOf(p)); if (!notifyT) notifyT = setTimeout(notify, 0); }
  function notify() {
    notifyT = null;
    var ds = dirtyDocs, cs = dirtyCols; dirtyDocs = new Set(); dirtyCols = new Set();
    ds.forEach(function (p) { var s = docL.get(p); if (s) s.forEach(function (fn) { fire(fn); }); });
    cs.forEach(function (c) { var s = colL.get(c); if (s) s.forEach(function (fn) { fire(fn); }); });
  }
  function notifyAll() {
    docL.forEach(function (s) { s.forEach(function (fn) { fire(fn); }); });
    colL.forEach(function (s) { s.forEach(function (fn) { fire(fn); }); });
  }
  function fire(fn) { try { fn(); } catch (e) { console.error('AURA listener error', e); } }

  /** Apply rows from the server: {path, data, deleted, updated_at}. */
  function applyRows(rows) {
    rows.forEach(function (r) {
      var p = r.path, data = r.deleted ? null : (r.data || {});
      var before = mem.has(p) ? JSON.stringify(mem.get(p)) : null, after = data === null ? null : JSON.stringify(data);
      if (r.updated_at && r.updated_at > lastSync) lastSync = r.updated_at;
      if (before === after) return;
      setLocal(p, data); idbQueue(p, data); touched(p);
    });
    if (lastSync) idbMeta('lastSync', lastSync);
  }

  /* ---------------- talking to Supabase ---------------- */
  var syncing = null;
  /** Download what changed since this device's last visit (everything, the first time). */
  function syncChanges() {
    if (syncing) return syncing;
    syncing = (function () {
      // look back 2 minutes so a save that finished slowly elsewhere isn't missed
      var since = lastSync ? new Date(Date.parse(lastSync) - 120000).toISOString() : null, from = 0, PAGE = 1000;
      function page() {
        var q = sb.from('docs').select('path,data,deleted,updated_at').order('updated_at', { ascending: true }).order('path', { ascending: true }).range(from, from + PAGE - 1);
        q = since ? q.gt('updated_at', since) : q.eq('deleted', false);
        return q.then(function (res) {
          if (res.error) throw res.error;
          applyRows(res.data || []);
          if ((res.data || []).length === PAGE) { from += PAGE; return page(); }
        });
      }
      return page().then(function () {
        var first = !synced; synced = true; idbMeta('lastSync', lastSync || new Date(0).toISOString());
        if (first) notifyAll();   // listeners learn the data is now fresh from the server (fromCache: false)
      });
    })().finally(function () { syncing = null; });
    return syncing;
  }
  var channel = null;
  function connectLive() {
    if (channel || !sb || !uid) return;
    channel = sb.channel('aura-docs-' + uid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'uid=eq.' + uid }, function (msg) {
        if (msg.new && msg.new.path) applyRows([msg.new]);
        else if (msg.eventType === 'DELETE' && msg.old && msg.old.path) applyRows([{ path: msg.old.path, deleted: true }]);
      })
      .subscribe(function (status) { if (status === 'SUBSCRIBED') syncChanges().catch(function () {}); });
  }
  function disconnectLive() { if (channel) { try { sb.removeChannel(channel); } catch (e) {} channel = null; } }
  /* In the background for a minute: pause the live connection. Back in view: catch up, reconnect. */
  var pauseT = null;
  document.addEventListener('visibilitychange', function () {
    clearTimeout(pauseT);
    if (!uid) return;
    if (document.hidden) pauseT = setTimeout(function () { if (document.hidden) disconnectLive(); }, 60000);
    else { syncChanges().catch(function () {}); connectLive(); }
  });
  window.addEventListener('online', function () { if (uid) { syncChanges().catch(function () {}); connectLive(); } });

  function fail(res, what) { if (res && res.error) { var e = new Error((what ? what + ': ' : '') + (res.error.message || 'request failed')); e.code = res.error.code || 'unavailable'; throw e; } return res; }
  function serverGet(p) {
    return sb.from('docs').select('path,data,deleted,updated_at').eq('path', p).maybeSingle().then(function (res) {
      fail(res, 'Read ' + p);
      applyRows([res.data || { path: p, deleted: true }]);
    });
  }
  /** Re-read a document after a failed save, so the screen shows what's really saved. */
  function resync(p) { return serverGet(p).catch(function () {}); }

  /* ---------------- the db interface AURA uses ---------------- */
  function docSnap(p) {
    var exists = mem.has(p), d = mem.get(p);
    return { id: leaf(p), exists: exists, metadata: { fromCache: !synced, hasPendingWrites: false }, data: function () { return exists ? dec(copy(d)) : undefined; } };
  }
  function getField(o, f) { return String(f).split('.').reduce(function (v, k) { return v == null ? undefined : v[k]; }, o); }
  function cmp(a, b) { if (a === b) return 0; if (a === undefined || a === null) return -1; if (b === undefined || b === null) return 1; return a < b ? -1 : a > b ? 1 : 0; }
  function test(v, op, x) {
    switch (op) {
      case '==': return JSON.stringify(v) === JSON.stringify(x);
      case '!=': return v !== undefined && JSON.stringify(v) !== JSON.stringify(x);
      case '<': return v !== undefined && v !== null && v < x;
      case '<=': return v !== undefined && v !== null && v <= x;
      case '>': return v !== undefined && v !== null && v > x;
      case '>=': return v !== undefined && v !== null && v >= x;
      case 'in': return Array.isArray(x) && x.some(function (y) { return JSON.stringify(y) === JSON.stringify(v); });
      case 'not-in': return v !== undefined && Array.isArray(x) && !x.some(function (y) { return JSON.stringify(y) === JSON.stringify(v); });
      case 'array-contains': return Array.isArray(v) && v.some(function (y) { return JSON.stringify(y) === JSON.stringify(x); });
      case 'array-contains-any': return Array.isArray(v) && Array.isArray(x) && v.some(function (y) { return x.some(function (z) { return JSON.stringify(z) === JSON.stringify(y); }); });
      default: return true;
    }
  }
  function runQuery(col, q) {
    var paths = Array.from(byCol.get(col) || []);
    var rows = paths.map(function (p) { return { p: p, d: mem.get(p) }; });
    (q.where || []).forEach(function (w) { rows = rows.filter(function (r) { return test(getField(r.d, w[0]), w[1], w[2]); }); });
    var ord = q.orderBy || [];
    rows.sort(function (a, b) {
      for (var i = 0; i < ord.length; i++) { var c = cmp(getField(a.d, ord[i][0]), getField(b.d, ord[i][0])); if (c) return ord[i][1] === 'desc' ? -c : c; }
      return a.p < b.p ? -1 : a.p > b.p ? 1 : 0;   // Firebase's default order: by document id
    });
    if (q.limit != null) rows = rows.slice(0, q.limit);
    var docs = rows.map(function (r) { return docSnap(r.p); });
    return { docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: !synced }, forEach: function (f) { docs.forEach(f); } };
  }
  function listen(map, key, fn) {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(fn);
    setTimeout(function () { fire(fn); }, 0);   // first answer straight from this device's copy
    return function () { var s = map.get(key); if (s) s.delete(fn); };
  }
  function wrapDoc(p) {
    p = clean(p);
    return {
      id: leaf(p), path: p,
      get: function () {
        if (!navigator.onLine) return Promise.resolve(docSnap(p));
        return serverGet(p).then(function () { return docSnap(p); }, function (e) { if (mem.has(p) || synced) return docSnap(p); throw e; });
      },
      set: function (d, opts) {
        if (opts && opts.merge) return this.update(d);
        var data = copy(d) || {}, prev = mem.has(p) ? mem.get(p) : null;
        setLocal(p, data); touched(p);
        return sb.from('docs').upsert({ uid: uid, path: p, data: data, deleted: false }, { onConflict: 'uid,path', ignoreDuplicates: false })
          .then(function (res) { fail(res, 'Save ' + p); idbQueue(p, data); })
          .catch(function (e) { setLocal(p, prev); touched(p); resync(p); throw e; });
      },
      update: function (d) {
        var patch = copy(d) || {}, prev = mem.has(p) ? mem.get(p) : null;
        setLocal(p, Object.assign({}, prev || {}, patch)); touched(p);
        return sb.rpc('doc_merge', { p_path: p, p_patch: patch })
          .then(function (res) { fail(res, 'Save ' + p); idbQueue(p, mem.get(p)); })
          .catch(function (e) { setLocal(p, prev); touched(p); resync(p); throw e; });
      },
      delete: function () {
        var prev = mem.has(p) ? mem.get(p) : null;
        setLocal(p, null); touched(p);
        return sb.from('docs').upsert({ uid: uid, path: p, data: {}, deleted: true }, { onConflict: 'uid,path' })
          .then(function (res) { fail(res, 'Delete ' + p); idbQueue(p, null); })
          .catch(function (e) { setLocal(p, prev); touched(p); throw e; });
      },
      onSnapshot: function (next, err) { return listen(docL, p, function () { next(docSnap(p)); }); },
      collection: function (c) { return wrapCol(p + '/' + clean(c)); },
      /* Money's save lock: only one device saves at a time */
      acquire: function (o) {
        return sb.rpc('doc_acquire', { p_path: p, p_holder: (o && o.holder) || '', p_ttl_ms: (o && o.ttlMs) || 3000 })
          .then(function (res) { fail(res, 'Lock'); return { acquired: res.data === true }; });
      }
    };
  }
  function wrapQuery(col, q) {
    function more(k, v) { var n = { where: (q.where || []).slice(), orderBy: (q.orderBy || []).slice(), limit: q.limit }; if (k === 'limit') n.limit = v; else n[k].push(v); return wrapQuery(col, n); }
    return {
      get: function () {
        var go = function () { return runQuery(col, q); };
        if (synced || !navigator.onLine) return Promise.resolve(go());
        return syncChanges().then(go, go);
      },
      onSnapshot: function (next, err) { return listen(colL, col, function () { next(runQuery(col, q)); }); },
      where: function (f, op, v) { return more('where', [f, op, v]); },
      orderBy: function (f, dir) { return more('orderBy', [f, dir === 'desc' ? 'desc' : 'asc']); },
      limit: function (n) { return more('limit', n); }
    };
  }
  function wrapCol(c) {
    c = clean(c);
    var w = wrapQuery(c, {});
    w.id = leaf(c);
    w.doc = function (k) { return wrapDoc(c + '/' + (k === undefined ? randomId() : String(k))); };
    w.add = function (d) { var r = w.doc(); return r.set(d).then(function () { return r; }); };
    return w;
  }
  var dbApi = { collection: wrapCol, doc: wrapDoc };

  var downloads = {
    save: function (o) {
      var data = o.data;
      var blob = data instanceof Blob ? data : new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: 'application/octet-stream' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = o.filename || 'download';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      return Promise.resolve(true);
    }
  };

  /* ---- AI for the syllabus reader: Google Gemini with your own free key (saved in config/gemini). ---- */
  function geminiKey() { return wrapDoc('config/gemini').get().then(function (s) { return s.exists ? (s.data().apiKey || '') : ''; }); }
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

  window.claude = Object.freeze({
    use: function (name) {
      if (name === 'downloads') return Promise.resolve(downloads);
      if (name === 'mcp') return ready.then(function () { return gemini; });
      if (name === 'db') return ready.then(function () { return dbApi; });
      if (name === 'user') return ready.then(function () { return { id: function () { return Promise.resolve(uid); }, email: function () { return Promise.resolve(email); } }; });
      return Promise.resolve(null);
    }
  });

  /* ---------------- import a backup file ---------------- */
  function readFile(file) { return new Promise(function (ok, bad) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = bad; r.readAsText(file); }); }
  /** Import an AURA backup ({format:"aura-backup", uid, docs:{path: data}}). Money paths are moved to this account. */
  function importBackup(b, onProgress) {
    if (!b || b.format !== 'aura-backup' || !b.docs) return Promise.reject(new Error('This isn’t an AURA backup file.'));
    var old = b.uid, paths = Object.keys(b.docs), done = 0, rows = [];
    paths.forEach(function (path) {
      var np = clean(old ? path.split('data/users/' + old + '/').join('data/users/' + uid + '/') : path);
      rows.push({ uid: uid, path: np, data: dec(b.docs[path]) || {}, deleted: false });
    });
    var chunks = []; for (var i = 0; i < rows.length; i += 400) chunks.push(rows.slice(i, i + 400));
    return chunks.reduce(function (p, chunk) {
      return p.then(function () {
        return sb.from('docs').upsert(chunk, { onConflict: 'uid,path' }).then(function (res) {
          fail(res, 'Import'); done += chunk.length; if (onProgress) onProgress(done, rows.length);
        });
      });
    }, Promise.resolve()).then(function () { return syncChanges(); }).then(function () { return rows.length; });
  }
  function importFile(file, onProgress) { return readFile(file).then(function (txt) { return importBackup(JSON.parse(txt), onProgress); }); }
  function markSetUp() { return wrapDoc('aura/setup').set({ at: new Date().toISOString() }); }

  window.AuraCloud = {
    backend: 'supabase',
    signOut: function () {
      return (sb ? sb.auth.signOut() : Promise.resolve()).then(function () {
        try { if (uid) indexedDB.deleteDatabase('aura-sb-' + uid); } catch (e) {}
        location.reload();
      });
    },
    importFile: importFile, importBackup: function (b, cb) { return authed.then(function () { return importBackup(b, cb); }); },
    geminiKey: function () { return ready.then(geminiKey); },
    setGeminiKey: function (k) { return ready.then(function () { return wrapDoc('config/gemini').set({ apiKey: k, updated: new Date().toISOString() }); }); },
    status: function () { return { uid: uid, synced: synced, lastSync: lastSync, docs: mem.size, live: !!channel }; },
    resync: function () { return syncChanges(); },
    /* Kitchen: puts a file in your private "kitchen-media" storage folder (only your account can read it). */
    upload: function (path, file) {
      return authed.then(function () {
        var full = uid + '/' + String(path).replace(/^\/+/, '').replace(/\.\./g, '');
        return sb.storage.from('kitchen-media').upload(full, file, { contentType: file.type || 'application/octet-stream', upsert: false }).then(function (res) {
          return res.error ? { ok: false, error: res.error.message || 'upload failed' } : { ok: true, path: full };
        });
      });
    },
    /* Kitchen photos: short-lived links to show your private files (1 hour), and deleting one. Only your own folder. */
    signedUrls: function (paths) {
      return authed.then(function () {
        var mine = (paths || []).filter(function (p) { return typeof p === 'string' && p.indexOf(uid + '/') === 0; });
        if (!mine.length) return {};
        return sb.storage.from('kitchen-media').createSignedUrls(mine, 3600).then(function (res) {
          var o = {}; (res.data || []).forEach(function (x) { if (x && x.path && x.signedUrl) o[x.path] = x.signedUrl; }); return o;
        });
      });
    },
    removeFile: function (path) {
      return authed.then(function () {
        if (typeof path !== 'string' || path.indexOf(uid + '/') !== 0) return { ok: false };
        return sb.storage.from('kitchen-media').remove([path]).then(function (res) { return { ok: !res.error }; });
      });
    },
    /* Calls one of your Supabase server functions as you (e.g. Opportunities research). Returns its JSON. */
    invoke: function (name, body) {
      return authed.then(function () { return sb.functions.invoke(name, { body: body }); }).then(function (res) {
        if (!res.error) return res.data;
        var ctx = res.error.context;
        if (ctx && typeof ctx.json === 'function') return ctx.json().catch(function () { return { ok: false, error: 'Server error ' + (ctx.status || '') }; });
        return { ok: false, error: /fetch|network|Failed to send/i.test(res.error.message || '') ? 'Couldn\'t reach the research function. Is it set up in Supabase?' : (res.error.message || 'Server error') };
      });
    }
  };

  /* ---------------- sign-in screen ---------------- */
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
    var m = (e && e.message) || String(e);
    if (/invalid login credentials/i.test(m)) return 'Email or password is wrong.';
    if (/email not confirmed/i.test(m)) return 'Confirm your email first: open the link Supabase emailed you, then sign in.';
    if (/already registered/i.test(m)) return 'That email already has an account — sign in instead.';
    if (/password should be/i.test(m)) return 'Use a password of at least 6 characters.';
    if (/failed to fetch|network/i.test(m)) return 'No connection. Check your internet and try again.';
    if (/rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute and try again.';
    if (/signups not allowed/i.test(m)) return 'New accounts are turned off for this AURA.';
    return m;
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
      var p = create ? sb.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: location.origin + location.pathname } })
                     : sb.auth.signInWithPassword({ email: em, password: pw });
      p.then(function (res) {
        if (res.error) { $('ag-err').textContent = errText(res.error); return; }
        if (create && !res.data.session) $('ag-err').textContent = 'Almost done: open the confirmation link Supabase just emailed you, then come back and sign in.';
      }, function (e) { $('ag-err').textContent = errText(e); });
    }
    $('ag-in').onclick = function () { go(false); };
    $('ag-new').onclick = function () { go(true); };
    $('ag-pass').onkeydown = function (e) { if (e.key === 'Enter') go(false); };
    $('ag-forgot').onclick = function () {
      var em = $('ag-email').value.trim(); if (!em) { $('ag-err').textContent = 'Type your email first.'; return; }
      sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname }).then(function (r) { $('ag-err').textContent = r.error ? errText(r.error) : 'Reset link sent — check your email.'; });
    };
  }
  function showNewPassword() {
    var g = gate('<h1>AURA</h1><p>Choose a new password.</p><input id="ag-pass" type="password" autocomplete="new-password" placeholder="New password"><div class="err" id="ag-err"></div><button class="pri" id="ag-save">Save password</button>');
    g.querySelector('#ag-save').onclick = function () {
      var pw = g.querySelector('#ag-pass').value;
      sb.auth.updateUser({ password: pw }).then(function (r) { if (r.error) g.querySelector('#ag-err').textContent = errText(r.error); else location.replace(location.pathname); });
    };
  }
  function showWelcome() {
    var g = gate('<h1>AURA</h1><p><b>Welcome!</b> Bring over your data: choose an AURA backup file (from “Back up all data” or the private aura-backups repo).</p>' +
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

  /* ---- account row under "Back up all data" on Today ---- */
  function addAccountRow() {
    var anchor = document.querySelector('.aura-backup'); if (!anchor || document.querySelector('.aura-acct')) return;
    var row = el('<div class="aura-acct"><span class="lbl">Signed in as <b id="aa-email"></b></span>' +
      '<label class="abtn ghost" style="cursor:pointer">Import backup<input type="file" accept=".json,application/json" hidden id="aa-file"></label>' +
      '<button type="button" class="abtn ghost" id="aa-out">Sign out</button><span class="lbl" id="aa-note"></span></div>');
    anchor.after(row);
    row.querySelector('#aa-email').textContent = email;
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

  /* ---------------- start up ---------------- */
  function onDom(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  var started = false;
  function startFor(user) {
    if (started) { if (user.id !== uid) location.reload(); return; }
    started = true; uid = user.id; email = user.email || '';
    idbOpen('aura-sb-' + uid).then(function (d) { idb = d; return idbAll(); }).then(function (saved) {
      lastSync = saved.meta.lastSync || '';
      // Away for 50+ days: old "deleted" markers may have been cleaned up, so start this device's copy fresh.
      if (lastSync && Date.now() - Date.parse(lastSync) > 50 * 864e5) {
        saved.docs = []; lastSync = '';
        try { idb.transaction('docs', 'readwrite').objectStore('docs').clear(); } catch (e) {}
      }
      saved.docs.forEach(function (kv) { setLocal(kv[0], kv[1]); });
      resolveAuthed();
      var open = function () { onDom(function () { closeGate(); resolveReady(); setTimeout(addAccountRow, 1500); }); };
      var haveCopy = saved.docs.length > 0;
      var first = syncChanges().then(function () { connectLive(); }, function (e) { console.warn('AURA sync:', e && e.message); connectLive(); });
      if (haveCopy) { open(); return; }                       // instant: this device already has your data
      first.then(function () {
        if (mem.has('aura/setup') || mem.size > 3) open();     // brand-new device: wait for the download
        else onDom(showWelcome);                              // brand-new account: offer to import a backup
      });
    });
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register(new URL('sw.js', document.baseURI).href).catch(function () {}); });
  }

  onDom(function () {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    if (!CFG || !CFG.url || !CFG.key) { gate('<h1>AURA</h1><p><b>Almost there.</b> Add your Supabase settings to <code>supabase-config.js</code>, then reload.</p>'); return; }
    if (!uid) gate('<h1>AURA</h1><p>Loading…</p>');
    setTimeout(function () {
      var g = document.getElementById('aura-gate');
      if (g && /Loading…/.test(g.textContent) && !g.querySelector('.pri')) g.querySelector('.box').insertAdjacentHTML('beforeend',
        '<p>This is taking longer than usual (slow connection?).</p><button class="pri" onclick="location.reload()">Try again</button>');
    }, 12000);
  });

  loadScript(SDK).then(function () {
    sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }, realtime: { params: { eventsPerSecond: 20 } } });
    var recovering = /type=recovery/.test(location.hash);
    sb.auth.onAuthStateChange(function (event, session) {
      if (event === 'PASSWORD_RECOVERY') { recovering = true; onDom(showNewPassword); return; }
      if (recovering) return;
      if (session && session.user) startFor(session.user);
      else if (event === 'SIGNED_OUT' && uid) location.reload();
      else if (!session && (event === 'INITIAL_SESSION' || event === 'SIGNED_OUT')) onDom(showSignIn);
    });
  }).catch(function (e) {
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
    box.innerHTML = '<span>Gemini key</span><input type="password" id="sy-gkey-in" autocomplete="off" data-1p-ignore data-lpignore="true" placeholder="Paste your free Gemini API key" style="flex:1 1 220px;font:inherit;padding:6px 9px;border:1px solid var(--line);border-radius:8px">' +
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
