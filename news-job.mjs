/* AURA daily news job — runs on GitHub Actions every morning (no Claude, no AI).
   1. Signs in to your AURA account (Firebase email + password from GitHub secrets).
   2. Reads your Google Alerts feeds (saved in AURA under Today → Manage alerts) and saves new hits as Alerts.
   3. Runs the Google News searches in news-sources.json and saves new articles as News stories.
   4. Puts today's newest stories in the Morning Brief card on Today.
   Nothing is ever deleted. Run it by hand from the repo's Actions tab → "AURA daily news" → Run workflow. */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const API_KEY = process.env.FIREBASE_API_KEY, PROJECT = process.env.FIREBASE_PROJECT_ID;
const EMAIL = process.env.AURA_EMAIL, PASSWORD = process.env.AURA_PASSWORD;
if (!API_KEY || !PROJECT || !EMAIL || !PASSWORD) { console.error('Missing settings: FIREBASE_API_KEY, FIREBASE_PROJECT_ID, AURA_EMAIL, AURA_PASSWORD'); process.exit(1); }
const CFG = JSON.parse(readFileSync(new URL('./news-sources.json', import.meta.url), 'utf8'));
const UA = 'Mozilla/5.0 (AURA news job; +https://github.com)';
const todayET = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const dateET = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(d);
const idOf = s => createHash('sha1').update(s).digest('hex').slice(0, 20);

/* ---------- Firebase (REST) ---------- */
async function signIn() {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASSWORD, returnSecureToken: true }) });
  const j = await r.json(); if (!r.ok) throw new Error('Sign-in failed: ' + JSON.stringify(j.error || j));
  return { token: j.idToken, uid: j.localId };
}
function toValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, toValue(x)])) } };
}
function fromValue(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue; if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue; if ('booleanValue' in v) return v.booleanValue; if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromValue(x)]));
  return null;
}
let AUTH;
const docUrl = p => `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/u/${AUTH.uid}/${p}`;
async function getDoc(p) {
  const r = await fetch(docUrl(p), { headers: { authorization: 'Bearer ' + AUTH.token } });
  if (r.status === 404) return null; if (!r.ok) throw new Error(`Read ${p}: ${r.status} ${await r.text()}`);
  const j = await r.json(); return fromValue({ mapValue: { fields: j.fields || {} } });
}
/** Create only if missing (keeps what's already saved). Returns true if created. */
async function createDoc(p, data) {
  const r = await fetch(docUrl(p) + '?currentDocument.exists=false', { method: 'PATCH', headers: { authorization: 'Bearer ' + AUTH.token, 'content-type': 'application/json' }, body: JSON.stringify({ fields: toValue(data).mapValue.fields }) });
  if (r.ok) return true; if (r.status === 400 || r.status === 409 || r.status === 412) return false;
  throw new Error(`Write ${p}: ${r.status} ${await r.text()}`);
}
async function setDoc(p, data) {
  const r = await fetch(docUrl(p), { method: 'PATCH', headers: { authorization: 'Bearer ' + AUTH.token, 'content-type': 'application/json' }, body: JSON.stringify({ fields: toValue(data).mapValue.fields }) });
  if (!r.ok) throw new Error(`Write ${p}: ${r.status} ${await r.text()}`);
}

/* ---------- Feeds ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
function decode(s) { return String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x?[0-9a-f]+|[a-z]+|#39);/gi, (m, e) => { if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return isNaN(n) ? m : String.fromCodePoint(n); } return ENT[e.toLowerCase()] ?? m; }); }
const text = s => decode(decode(s)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (block, name) => { const m = block.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i')); return m ? m[1] : ''; };
const attr = (block, name, a) => { const m = block.match(new RegExp(`<${name}\\b[^>]*\\b${a}="([^"]*)"`, 'i')); return m ? decode(m[1]) : ''; };
async function getText(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/rss+xml, application/atom+xml, text/xml, */*' } });
  if (!r.ok) throw new Error(`${r.status} for ${url}`); return r.text();
}
function realUrl(u) { try { const x = new URL(u); if (x.hostname.endsWith('google.com') && x.pathname === '/url') return x.searchParams.get('url') || x.searchParams.get('q') || u; } catch (_) {} return u; }
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return ''; } };

/** Google Alerts (Atom) → [{title,url,published,snippet}] */
function parseAtom(xml) {
  return (xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || []).map(e => ({
    title: text(tag(e, 'title')), url: realUrl(attr(e, 'link', 'href')),
    published: tag(e, 'published') || tag(e, 'updated'), snippet: text(tag(e, 'content'))
  })).filter(x => x.title && x.url);
}
/** Google News (RSS) → [{title,url,published,publisher,snippet}] */
function parseRss(xml) {
  return (xml.match(/<item\b[\s\S]*?<\/item>/gi) || []).map(it => {
    let title = text(tag(it, 'title')); const publisher = text(tag(it, 'source'));
    if (publisher && title.endsWith(' - ' + publisher)) title = title.slice(0, -(publisher.length + 3));
    const desc = text(tag(it, 'description'));
    return { title, url: decode(tag(it, 'link')).trim(), published: tag(it, 'pubDate'), publisher, sourceUrl: attr(it, 'source', 'url'),
      snippet: desc && desc !== title && !desc.startsWith(title) ? desc : '' };
  }).filter(x => x.title && x.url);
}
const gnews = q => `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:2d')}&hl=en-US&gl=US&ceid=US:en`;

/* ---------- Run ---------- */
async function main() {
  // Scheduled runs before 6:00 AM ET do nothing (one schedule line covers both winter and summer time).
  const hourET = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  if (process.env.GITHUB_EVENT_NAME === 'schedule' && hourET < 6) { console.log('Before 6 AM ET, skipping this run.'); return; }
  AUTH = await signIn();
  console.log('Signed in. Today (ET):', todayET);

  // 0) Daily Stoic quote: one per day from quotes-library.json (never overwrites)
  try {
    const lib = JSON.parse(readFileSync(new URL('./quotes-library.json', import.meta.url), 'utf8'));
    const day = Math.round((Date.parse(todayET) - Date.parse('2026-12-13')) / 864e5);
    const q = lib[((day % lib.length) + lib.length) % lib.length];
    const made = await createDoc('quotes/' + todayET, { date: todayET, quote: q.quote, author: q.author, source: q.source, theme: q.theme, auto: true });
    console.log(made ? `Quote for ${todayET}: ${q.author}` : `Quote for ${todayET} already saved`);
  } catch (e) { console.warn('Quote step failed:', e.message); }
  const now = Date.now(), maxAge = (CFG.maxAgeHours || 36) * 3600e3;
  const fresh = d => { const t = Date.parse(d); return !isNaN(t) && now - t <= maxAge; };

  // 1) Google Alerts
  const feedsDoc = await getDoc('state/alertfeeds');
  const feeds = (feedsDoc && Array.isArray(feedsDoc.feeds)) ? feedsDoc.feeds : [];
  let newAlerts = 0;
  for (const f of feeds) {
    try {
      const items = parseAtom(await getText(f.url)).filter(x => fresh(x.published));
      for (const a of items) {
        const ok = await createDoc('alerts/' + idOf(a.url), { title: a.title, url: a.url, source: host(a.url), published: new Date(a.published).toISOString(),
          firstSeen: todayET, snippet: a.snippet.slice(0, 400), topic: f.topic || 'alert', auto: true });
        if (ok) newAlerts++;
      }
      console.log(`Alert feed "${f.topic}": ${items.length} recent`);
    } catch (e) { console.warn(`Alert feed "${f.topic}" failed:`, e.message); }
  }

  // 2) Google News searches
  const seen = new Set(); const saved = [];
  for (const s of CFG.searches || []) {
    try {
      const items = parseRss(await getText(gnews(s.q))).filter(x => fresh(x.published));
      let n = 0;
      for (const it of items) {
        const key = it.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (seen.has(key)) continue; seen.add(key);
        if (n >= (s.max || CFG.perSourceMax || 4)) break;
        const id = idOf(key);
        const pub = new Date(it.published);
        const story = { headline: it.title, summary: it.snippet ? it.snippet.slice(0, 500) : `${it.publisher || 'News'} · ${s.name}`,
          date: dateET(pub), published: pub.toISOString(), tags: s.tag ? [s.tag] : [], feed: s.name,
          sources: [{ name: it.publisher || s.name, url: it.url }], auto: true, added: todayET };
        if (await createDoc('stories/' + id, story)) { saved.push({ id, t: pub.getTime() }); }
        n++;
      }
      console.log(`Search "${s.name}": ${items.length} recent, ${n} kept`);
    } catch (e) { console.warn(`Search "${s.name}" failed:`, e.message); }
  }

  // 3) Today's brief card: newest stories saved this run
  if (saved.length) {
    const prev = await getDoc('state/brief');
    const newIds = saved.sort((a, b) => b.t - a.t).map(x => x.id);
    const keep = (prev && prev.date === todayET && Array.isArray(prev.storyIds)) ? prev.storyIds : [];
    const storyIds = [...new Set([...newIds, ...keep])].slice(0, 8);
    await setDoc('state/brief', { date: todayET, storyIds, lede: '', auto: true });
  }
  console.log(`Done: ${saved.length} new stories, ${newAlerts} new alerts.`);
}
main().catch(e => { console.error(e.message || e); process.exit(1); });
