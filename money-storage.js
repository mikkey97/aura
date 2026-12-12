/* ==========================================================================
   STORAGE LAYER — swappable adapters behind one interface:
     open() · load() → state|null · commit(changeSet) · replaceAll(state) · clear()
   IndexedDB commits run in a single readwrite transaction across every store,
   so a multi-record operation (a transfer, a split expense) lands all-or-nothing.
   A cloud adapter can replace this later without touching the engine or UI.
   ========================================================================== */
(function (root) {
  'use strict';
  const E = root.FinanceEngine;
  const STORES = E.STORES;

  function idbAdapter(dbName) {
    let db = null;
    const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const txDone = tx => new Promise((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error || new Error('Storage write failed'));
      tx.onabort = () => rej(tx.error || new Error('Storage write was aborted'));
    });
    return {
      kind: 'indexeddb',
      name: dbName,
      async open() {
        if (typeof indexedDB === 'undefined') throw new Error('IndexedDB is not available in this browser view');
        db = await new Promise((res, rej) => {
          const req = indexedDB.open(dbName, 1);
          req.onupgradeneeded = () => { for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, { keyPath: 'id' }); };
          req.onsuccess = () => res(req.result);
          req.onerror = () => rej(req.error);
          req.onblocked = () => rej(new Error('Storage is blocked by another open tab'));
          setTimeout(() => rej(new Error('Storage did not respond')), 6000);
        });
      },
      async load() {
        const tx = db.transaction(STORES, 'readonly');
        const out = {};
        for (const s of STORES) out[s] = await reqP(tx.objectStore(s).getAll());
        if (!out.meta.length && !out.transactions.length) return null;
        return out;
      },
      async commit(cs) {
        const tx = db.transaction(STORES, 'readwrite');
        const done = txDone(tx);
        try {
          for (const s of STORES) {
            const os = tx.objectStore(s);
            for (const id of (cs.del && cs.del[s]) || []) os.delete(id);
            for (const r of (cs.put && cs.put[s]) || []) os.put(r);
          }
        } catch (e) { try { tx.abort(); } catch (_) {} throw e; }
        await done;
      },
      async replaceAll(state) {
        const tx = db.transaction(STORES, 'readwrite');
        const done = txDone(tx);
        for (const s of STORES) {
          const os = tx.objectStore(s);
          os.clear();
          for (const r of state[s] || []) os.put(r);
        }
        await done;
      },
      async clear() {
        const tx = db.transaction(STORES, 'readwrite');
        const done = txDone(tx);
        for (const s of STORES) tx.objectStore(s).clear();
        await done;
      },
    };
  }

  function memoryAdapter() {
    let data = null;
    const clone = x => JSON.parse(JSON.stringify(x));
    return {
      kind: 'memory',
      async open() {},
      async load() { return data ? clone(data) : null; },
      async commit(cs) { data = E.applyChangeSet(data || E.emptyState(), clone(cs)); },
      async replaceAll(state) { data = clone(state); },
      async clear() { data = null; },
    };
  }

  /* ------------------------------------------------------------------------
     CLOUD ADAPTER — the viewer's private subtree data/users/<id>/ in the
     artifact database (synced across the person's devices, invisible to
     anyone else on the artifact). The store has no multi-document
     transactions, so every commit is a new immutable version:
       1. write content-addressed chunk documents (one per month of
          transactions + one for everything else),
       2. switch the single head document to the new chunk list — one
          document write, so the commit is all-or-nothing,
       3. delete chunks no version references any more.
     A short lease on a lock document plus a revision check stops two
     devices from overwriting each other's changes.
     ------------------------------------------------------------------------ */
  const CHUNK_LIMIT = 180 * 1024;
  function hash(str) {
    let h1 = 0x811c9dc5, h2 = 0x1000193 ^ str.length;
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 + c, 2246822519) >>> 0; }
    return h1.toString(36) + h2.toString(36);
  }
  function toChunks(state) {
    const out = [];
    const push = (key, body) => { const json = JSON.stringify(body); out.push({ id: `orbit_c_${key}_${hash(json)}`, json, body }); };
    const { transactions, ...rest } = state;
    push('core', { kind: 'core', data: rest });
    const byMonth = {};
    for (const t of transactions) (byMonth[t.date.slice(0, 7)] = byMonth[t.date.slice(0, 7)] || []).push(t);
    for (const [mk, list] of Object.entries(byMonth).sort()) {
      list.sort((a, b) => (a.id < b.id ? -1 : 1));
      let part = [], size = 0, n = 1;
      for (const t of list) {
        const sz = JSON.stringify(t).length + 1;
        if (size + sz > CHUNK_LIMIT && part.length) { push(`tx${mk}p${n++}`, { kind: 'tx', month: mk, txs: part }); part = []; size = 0; }
        part.push(t); size += sz;
      }
      if (part.length) push(`tx${mk}p${n}`, { kind: 'tx', month: mk, txs: part });
    }
    for (const c of out) if (c.json.length > 240 * 1024) throw new Error('A record is too large to save');
    return out;
  }
  function fromChunks(bodies) {
    let core = null; const txs = [];
    for (const b of bodies) { if (b.kind === 'core') core = b.data; else if (b.kind === 'tx') txs.push(...b.txs); }
    if (!core) return null;
    return { ...core, transactions: txs };
  }
  class SyncConflict extends Error {}

  function cloudAdapter(db, uid) {
    const base = `data/users/${uid}`;
    const ref = id => db.doc(`${base}/${id}`);
    const holder = `tab_${Math.random().toString(36).slice(2)}`;
    let rev = 0, chunkIds = [], cache = null, unsub = null;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    async function retry(fn, tries = 3) {
      for (let i = 0; ; i++) {
        try { return await fn(); }
        catch (e) { if (i >= tries - 1 || !(e && (e.code === 'unavailable' || e.code === 'resource_exhausted'))) throw e; await sleep(400 + Math.random() * 600 * (i + 1)); }
      }
    }
    async function readHead() { const s = await retry(() => ref('orbit_head').get()); return s.exists ? s.data() : null; }
    async function readVersion(head) {
      const snaps = await Promise.all(head.chunks.map(id => retry(() => ref(id).get())));
      if (snaps.some(s => !s.exists)) return null; // a chunk was swapped mid-read
      return fromChunks(snaps.map(s => s.data()));
    }
    async function load() {
      for (let attempt = 0; attempt < 4; attempt++) {
        const head = await readHead();
        if (!head) { rev = 0; chunkIds = []; cache = null; return null; }
        const st = await readVersion(head);
        if (st) { rev = head.rev; chunkIds = head.chunks.slice(); cache = st; return JSON.parse(JSON.stringify(st)); }
        await sleep(300 * (attempt + 1));
      }
      throw new Error('Could not read your synced records. Reload to try again.');
    }
    async function lock() {
      for (let i = 0; i < 24; i++) {
        const r = await retry(() => ref('orbit_lock').acquire({ holder, ttlMs: 3000 }));
        if (r && r.acquired) return;
        await sleep(500 + Math.random() * 500);
      }
      throw new Error('Another device is saving right now. Try again in a moment.');
    }
    async function writeVersion(state, { checkRev }) {
      const chunks = toChunks(state);
      await lock();
      if (checkRev) {
        const head = await readHead();
        const remoteRev = head ? head.rev : 0;
        if (remoteRev !== rev) throw new SyncConflict('Your records changed on another device. They have been reloaded here; please make this change again.');
      }
      const have = new Set(chunkIds);
      for (const c of chunks) if (!have.has(c.id)) await retry(() => ref(c.id).set(c.body));
      const ids = chunks.map(c => c.id);
      const next = rev + 1;
      await retry(() => ref('orbit_head').set({ format: 'orbit-cloud', version: 1, rev: next, chunks: ids, updatedAt: new Date().toISOString(), by: holder }));
      const stale = chunkIds.filter(id => !ids.includes(id));
      rev = next; chunkIds = ids; cache = JSON.parse(JSON.stringify(state));
      // Old chunks are deleted after a pause so another device mid-read can finish.
      setTimeout(() => { for (const id of stale) ref(id).delete().catch(() => {}); }, 20000);
    }
    return {
      kind: 'cloud',
      name: 'synced to your account',
      SyncConflict,
      async open() { if (!db || !uid) throw new Error('Sign in to AURA to use synced finances'); },
      load,
      async commit(cs) {
        const next = root.FinanceEngine.applyChangeSet(cache || root.LedgerStorage.normalize(null), JSON.parse(JSON.stringify(cs)));
        await writeVersion(next, { checkRev: true });
      },
      async replaceAll(state) { await writeVersion(state, { checkRev: false }); },
      async clear() {
        await lock();
        const ids = chunkIds.slice();
        await retry(() => ref('orbit_head').delete());
        for (const id of ids) await ref(id).delete().catch(() => {});
        rev = 0; chunkIds = []; cache = null;
      },
      /** Call onRemote(state) when another device publishes a newer version. */
      watch(onRemote, onStatus) {
        if (unsub) unsub();
        unsub = ref('orbit_head').onSnapshot(async snap => {
          const head = snap.exists ? snap.data() : null;
          if (onStatus) onStatus(snap.metadata && snap.metadata.fromCache ? 'cached' : 'live');
          if (!head || head.rev <= rev || head.by === holder) return;
          try { const st = await load(); if (st) onRemote(st); } catch (_) {}
        }, () => { if (onStatus) onStatus('offline'); });
        return () => { if (unsub) unsub(); unsub = null; };
      },
    };
  }

  /** Fill in records a stored state may lack (older data, partial stores). */
  function normalize(loaded) {
    const base = E.emptyState();
    if (!loaded) return base;
    const s = { ...base };
    for (const k of STORES) if (Array.isArray(loaded[k]) && loaded[k].length) s[k] = loaded[k];
    for (const def of base.accounts) if (!s.accounts.some(a => a.id === def.id)) s.accounts = [...s.accounts, def];
    if (!s.meta.some(m => m.id === 'settings')) s.meta = [...s.meta, base.meta[0]];
    if (!s.meta.some(m => m.id === 'ui')) s.meta = [...s.meta, { id: 'ui', layout: null, layoutMobile: null, dismissed: {}, dateOverride: null }];
    return s;
  }

  root.LedgerStorage = { idbAdapter, memoryAdapter, cloudAdapter, normalize, SyncConflict, _chunks: { toChunks, fromChunks } };
})(typeof window !== 'undefined' ? window : globalThis);
