/* AURA's GitHub jobs talk to your Supabase database through this small helper.
   It signs in as you (AURA_EMAIL / AURA_PASSWORD secrets) and reads or writes your private rows
   in the `docs` table, the same paths AURA uses (e.g. "stories/<id>", "state/brief").
   Row-level security means the jobs can only ever touch your own data. */
export const SB_URL = process.env.SUPABASE_URL || 'https://moxdmsustizcbbuaszvn.supabase.co';
export const SB_KEY = process.env.SUPABASE_KEY || 'sb_publishable_LWiVNheqjjIOEyb12W9yhg_P7JIRiVz';   // publishable key: safe to share

/** A database error. `down` is true when the database is unreachable or overloaded (retrying later may work). */
export class DbError extends Error {
  constructor(msg, status) { super(msg); this.status = status; this.down = status === 0 || status === 429 || status >= 500; }
}
let AUTH = null;
export const auth = () => AUTH;

export async function signIn(email, password) {
  let r;
  try {
    r = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: SB_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  } catch (e) { throw new DbError('Sign-in failed (no connection): ' + e.message, 0); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new DbError('Sign-in failed: ' + (j.error_description || j.msg || j.message || j.error || r.status), r.status);
  AUTH = { token: j.access_token, uid: j.user.id };
  return AUTH;
}

async function rest(path, { method = 'GET', body, prefer } = {}) {
  const headers = { apikey: SB_KEY, authorization: 'Bearer ' + AUTH.token, 'content-type': 'application/json' };
  if (prefer) headers.prefer = prefer;
  let r;
  try { r = await fetch(`${SB_URL}/rest/v1/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch (e) { throw new DbError(`Database unreachable: ${e.message}`, 0); }
  const t = await r.text();
  if (!r.ok) throw new DbError(`${method} ${path.split('?')[0]}: ${r.status} ${t.slice(0, 200)}`, r.status);
  return t ? JSON.parse(t) : null;
}
const q = encodeURIComponent;
const quoteList = paths => paths.map(p => '"' + String(p).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"').join(',');

/** One document's data, or null if it doesn't exist. */
export async function getDoc(path) {
  const j = await rest(`docs?select=data&deleted=is.false&path=eq.${q(path)}`);
  return j && j[0] ? j[0].data : null;
}
/** Every document in a collection, as [{id, ...data}], ordered by id. */
export async function listCol(col) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const j = await rest(`docs?select=path,data&deleted=is.false&col=eq.${q(col)}&order=path.asc&limit=1000&offset=${from}`);
    for (const d of j) out.push({ id: d.path.slice(d.path.lastIndexOf('/') + 1), ...(d.data || {}) });
    if (j.length < 1000) break;
  }
  return out;
}
/** Every document you have, as {path: data} (for backups). */
export async function listAll() {
  const out = {};
  for (let from = 0; ; from += 1000) {
    const j = await rest(`docs?select=path,data&deleted=is.false&order=path.asc&limit=1000&offset=${from}`);
    for (const d of j) out[d.path] = d.data || {};
    if (j.length < 1000) break;
  }
  return out;
}
/** Create only if missing (keeps what's already saved). Returns true if created. */
export async function createDoc(path, data) { return (await rest('rpc/doc_create', { method: 'POST', body: { p_path: path, p_data: data } })) === true; }
/** Replace a document. */
export async function setDoc(path, data) {
  await rest('docs?on_conflict=uid,path', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { uid: AUTH.uid, path, data, deleted: false } });
}
/** Change some fields of a document (creates it if missing). */
export async function mergeDoc(path, patch) { await rest('rpc/doc_merge', { method: 'POST', body: { p_path: path, p_patch: patch } }); }
/** Delete a document (kept as a small "deleted" marker so every device notices). */
export async function delDoc(path) {
  await rest('docs?on_conflict=uid,path', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { uid: AUTH.uid, path, data: {}, deleted: true } });
}
/** Paths in a collection matching a PostgREST filter, e.g. "data->>firstSeen=lt.2026-12-01". */
export async function findPaths(col, filter) {
  const j = await rest(`docs?select=path&deleted=is.false&col=eq.${q(col)}&${filter}&limit=5000`);
  return j.map(x => x.path);
}
/** Delete many documents at once. */
export async function delMany(paths) {
  for (let i = 0; i < paths.length; i += 100) {
    await rest(`docs?path=in.(${q(quoteList(paths.slice(i, i + 100)))})`, { method: 'PATCH', prefer: 'return=minimal', body: { deleted: true, data: {} } });
  }
}
/** Remove "deleted" markers older than `days` (devices away that long download everything again). */
export async function purgeDeleted(days) {
  const cut = new Date(Date.now() - days * 864e5).toISOString();
  await rest(`docs?deleted=is.true&updated_at=lt.${q(cut)}`, { method: 'DELETE', prefer: 'return=minimal' });
}
/** Every path you have, including deleted ones (used when merging an old backup, so deletions stay deleted). */
export async function allPaths() {
  const out = new Set();
  for (let from = 0; ; from += 1000) {
    const j = await rest(`docs?select=path&order=path.asc&limit=1000&offset=${from}`);
    for (const d of j) out.add(d.path);
    if (j.length < 1000) break;
  }
  return out;
}
