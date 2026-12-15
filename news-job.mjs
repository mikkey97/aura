/* AURA daily news job — runs on GitHub Actions every morning (no Claude, no AI).
   1. Signs in to your AURA account (Firebase email + password from GitHub secrets).
   2. Reads your Google Alerts feeds (saved in AURA under Today → Manage alerts) and saves new hits as Alerts.
   3. Runs the Google News searches in news-sources.json and saves new articles as News stories.
   4. Puts today's newest stories in the Morning Brief card on Today.
   Nothing is ever deleted. Run it by hand from the repo's Actions tab → "AURA daily news" → Run workflow. */
import { readFileSync, writeFileSync } from 'node:fs';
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
/* If the database is out of its free daily quota (or can't be reached), the job keeps going without it:
   it still pulls the news, writes the Gemini summaries and saves the brief to brief.json in the repo,
   which AURA shows when the database is behind. */
let DBDOWN = false;
const quotaHit = (status, text) => status === 429 || /RESOURCE_EXHAUSTED/.test(text || '');
function dbDown(why) { if (!DBDOWN) console.warn('Database unavailable, continuing without it:', String(why).slice(0, 160)); DBDOWN = true; }
const docUrl = p => `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/u/${AUTH.uid}/${p}`;
async function getDoc(p) {
  if (DBDOWN) return null;
  const r = await fetch(docUrl(p), { headers: { authorization: 'Bearer ' + AUTH.token } });
  if (r.status === 404) return null;
  if (!r.ok) { const t = await r.text(); if (quotaHit(r.status, t)) { dbDown(`Read ${p}: ${r.status}`); return null; } throw new Error(`Read ${p}: ${r.status} ${t}`); }
  const j = await r.json(); return fromValue({ mapValue: { fields: j.fields || {} } });
}
/** Create only if missing (keeps what's already saved). Returns true if created. */
async function createDoc(p, data) {
  if (DBDOWN) return true;
  const r = await fetch(docUrl(p) + '?currentDocument.exists=false', { method: 'PATCH', headers: { authorization: 'Bearer ' + AUTH.token, 'content-type': 'application/json' }, body: JSON.stringify({ fields: toValue(data).mapValue.fields }) });
  if (r.ok) return true; if (r.status === 400 || r.status === 409 || r.status === 412) return false;
  const t = await r.text(); if (quotaHit(r.status, t)) { dbDown(`Write ${p}: ${r.status}`); return true; }
  throw new Error(`Write ${p}: ${r.status} ${t}`);
}
async function setDoc(p, data) {
  if (DBDOWN) return;
  const r = await fetch(docUrl(p), { method: 'PATCH', headers: { authorization: 'Bearer ' + AUTH.token, 'content-type': 'application/json' }, body: JSON.stringify({ fields: toValue(data).mapValue.fields }) });
  if (!r.ok) { const t = await r.text(); if (quotaHit(r.status, t)) return dbDown(`Write ${p}: ${r.status}`); throw new Error(`Write ${p}: ${r.status} ${t}`); }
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

/* ---------- Torsten Slok: The Daily Spark (apollo.com) ---------- */
const SPARK_LIST = 'https://www.apollo.com/wealth/insights-news/insights/daily-spark';
const meta = (html, key) => { const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, 'i')) || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, 'i')); return m ? decode(m[1]).trim() : ''; };
async function dailySpark() {
  const html = await getText(SPARK_LIST);
  const paths = [...new Set([...html.matchAll(/href=["']((?:https:\/\/www\.apollo\.com)?\/[a-z/-]*insights-news\/insights\/daily-spark\/[a-z0-9-]+)\/?["']/gi)].map(m => m[1].replace(/^https:\/\/www\.apollo\.com/, '')))];
  const out = [];
  for (const p of paths.slice(0, 2)) {
    try {
      const url = 'https://www.apollo.com' + p, page = await getText(url);
      const title = (meta(page, 'og:title') || text(tag(page, 'title'))).replace(/\s*\|.*$/, '').replace(/\s*[\u2013-]\s*Apollo.*$/i, '').trim();
      const summary = meta(page, 'og:description') || meta(page, 'description');
      const pubRaw = meta(page, 'article:published_time') || (page.match(/"datePublished"\s*:\s*"([^"]+)"/) || [])[1] || '';
      const pub = pubRaw && !isNaN(Date.parse(pubRaw)) ? new Date(pubRaw) : null;
      if (title) out.push({ title, url, summary, published: pub });
    } catch (e) { console.warn('Daily Spark post failed:', e.message); }
  }
  console.log(`Daily Spark: ${paths.length} links on the list page, ${out.length} read`);
  return out;
}

/* ---------- Google News links → the real article link ---------- */
async function realNewsUrl(gnUrl) {
  try {
    const u = new URL(gnUrl); if (!u.hostname.endsWith('news.google.com')) return gnUrl;
    const id = u.pathname.split('/').pop();
    const html = await getText(`https://news.google.com/rss/articles/${id}`);
    const sg = (html.match(/data-n-a-sg="([^"]+)"/) || [])[1], ts = (html.match(/data-n-a-ts="([^"]+)"/) || [])[1];
    if (!sg || !ts) return null;
    const inner = JSON.stringify(['garturlreq', [['X', 'X', ['X', 'X'], null, null, 1, 1, 'US:en', null, 1, null, null, null, null, null, 0, 1], 'X', 'X', 1, [1, 1, 1], 1, 1, null, 0, 0, null, 0], id, Number(ts), sg]);
    const r = await fetch('https://news.google.com/_/DotsSplashUi/data/batchexecute', { method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', 'user-agent': UA },
      body: 'f.req=' + encodeURIComponent(JSON.stringify([[['Fbv4je', inner, null, 'generic']]])) });
    const t = await r.text();
    for (const line of t.split('\n')) {
      if (!line.startsWith('[[')) continue;
      try { for (const row of JSON.parse(line)) { if (row[1] === 'Fbv4je' && row[2]) { const v = JSON.parse(row[2]); if (v[0] === 'garturlres' && /^https?:/.test(v[1])) return v[1]; } } } catch (_) {}
    }
  } catch (e) { console.warn('Link decode failed:', e.message); }
  return null;
}
async function articleText(url) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36', accept: 'text/html' }, redirect: 'follow' });
    if (!r.ok) return '';
    const html = await r.text();
    const desc = meta(html, 'og:description') || meta(html, 'description');
    let paras = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m => text(m[1])).filter(x => x.length > 60).slice(0, 12).join('\n');
    if (paras.length < 300) {  // pages built with JavaScript keep their text in a data script
      const data = [...html.matchAll(/<script[^>]*(?:__NEXT_DATA__|application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).join(' ');
      const strs = [...data.matchAll(/"((?:[^"\\]|\\.){80,})"/g)].map(m => { try { return text(JSON.parse('"' + m[1] + '"')); } catch (_) { return ''; } }).filter(x => x && !/^https?:|[{}<>]/.test(x));
      paras = (paras + '\n' + strs.slice(0, 15).join('\n')).trim();
    }
    return (desc + '\n' + paras).trim().slice(0, 4000);
  } catch (_) { return ''; }
}

/* ---------- Short summaries with Gemini (needs the GEMINI_API_KEY / API_KEY secret) ---------- */
const GEMINI = process.env.GEMINI_API_KEY;
const GEM = { ok: 0, fail: 0, keyProblem: '' };   // reported to AURA's health check
async function summarize(story, url, body) {
  if (!GEMINI || !url) return null;
  const prompt = `Summarize this news article for a finance student.\nHeadline: "${story.headline}"\nPublisher: ${story.sources?.[0]?.name || ''}\nArticle link: ${url}\n` +
    (body ? `Article text (may be partial):\n"""${body}"""\n` : 'Read the article at the link.\n') +
    `Reply in exactly two lines:\nSUMMARY: one or two plain sentences (max 45 words) on what the article reports, with key numbers.\nWHY: one short sentence (max 25 words) on why it matters for interest rates, credit markets or deal-making.\n` +
    `Use only what the article says. If you cannot read the article, reply only: SKIP`;
  for (const model of ['gemini-flash-lite-latest', 'gemini-flash-latest']) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI}`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], tools: body ? undefined : [{ url_context: {} }], generationConfig: { temperature: 0.2, maxOutputTokens: 2048 } }) });
      if (!r.ok) { GEM.fail++; if (r.status === 400 || r.status === 401 || r.status === 403) { const t = await r.text(); if (/API.?key|PERMISSION_DENIED|UNAUTHENTICATED/i.test(t)) GEM.keyProblem = `Gemini said ${r.status}: ${t.slice(0, 160)}`; } console.warn(`Gemini ${model}: ${r.status}`); continue; }
      GEM.ok++;
      const j = await r.json();
      const t = ((j.candidates?.[0]?.content?.parts) || []).filter(x => !x.thought).map(x => x.text || '').join('').trim();
      if (!t || /^SKIP/i.test(t)) return null;
      const sum = (t.match(/SUMMARY:\s*([\s\S]*?)(?:\n\s*WHY:|$)/i) || [])[1], why = (t.match(/WHY:\s*([\s\S]*)$/i) || [])[1];
      return sum ? { summary: sum.replace(/\s+/g, ' ').trim(), why: why ? why.replace(/\s+/g, ' ').trim() : '' } : null;
    } catch (e) { console.warn(`Gemini ${model} failed:`, e.message); }
  }
  return null;
}
async function updateDoc(p, data) {
  if (DBDOWN) return;
  const mask = Object.keys(data).map(k => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&');
  const r = await fetch(docUrl(p) + '?' + mask, { method: 'PATCH', headers: { authorization: 'Bearer ' + AUTH.token, 'content-type': 'application/json' }, body: JSON.stringify({ fields: toValue(data).mapValue.fields }) });
  if (!r.ok) { const t = await r.text(); if (quotaHit(r.status, t)) return dbDown(`Update ${p}: ${r.status}`); throw new Error(`Update ${p}: ${r.status} ${t}`); }
}
/* ---------- Morning Brew: today's newsletter (morningbrew.com/issues/latest) ---------- */
async function brewLatest() {
  const page = await getText('https://www.morningbrew.com/issues/latest');
  const title = (meta(page, 'og:title') || text(tag(page, 'title'))).replace(/\s*\|\s*Morning Brew.*$/i, '').trim();
  const summary = meta(page, 'og:description') || meta(page, 'description');
  const canon = (page.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i) || [])[1] || meta(page, 'og:url') || 'https://www.morningbrew.com/issues/latest';
  const pubRaw = meta(page, 'article:published_time') || (page.match(/"datePublished"\s*:\s*"([^"]+)"/) || [])[1] || '';
  const pub = pubRaw && !isNaN(Date.parse(pubRaw)) ? new Date(pubRaw) : new Date();
  console.log(`Morning Brew latest: ${title ? 'found' : 'not found'}`);
  return title ? { title, url: canon, summary, published: pub } : null;
}
const SLOT_OF = { 'Torsten Slok (Apollo)': 'slok', 'Morning Brew': 'brew', 'Federal Reserve': 'rates', 'Inflation': 'rates', 'Treasury yields': 'rates' };

/* ---------- Run ---------- */

/* Keep the alerts collection small: every open of AURA reads it, and the free database plan
   allows 50,000 reads a day. Deletes alerts first seen over 14 days ago, and hidden ones over 2 days old. */
async function pruneAlerts() {
  if (DBDOWN) return;
  const parent = `projects/${PROJECT}/databases/(default)/documents/u/${AUTH.uid}`;
  const base = `https://firestore.googleapis.com/v1/${parent}`;
  const minus = n => dateET(new Date(Date.now() - n * 864e5));
  const query = async where => {
    const r = await fetch(base + ':runQuery', { method: 'POST', headers: { authorization: 'Bearer ' + AUTH.token, 'content-type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'alerts' }], where, select: { fields: [{ fieldPath: '__name__' }] }, limit: 2000 } }) });
    if (!r.ok) throw new Error(`prune query: ${r.status} ${(await r.text()).slice(0, 160)}`);
    return (await r.json()).filter(x => x.document).map(x => x.document.name);
  };
  const old = await query({ fieldFilter: { field: { fieldPath: 'firstSeen' }, op: 'LESS_THAN', value: { stringValue: minus(14) } } });
  const hidden = (await query({ fieldFilter: { field: { fieldPath: 'hidden' }, op: 'EQUAL', value: { booleanValue: true } } }));
  const names = [...new Set([...old, ...hidden])];
  for (let i = 0; i < names.length; i += 400) {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:commit`, { method: 'POST',
      headers: { authorization: 'Bearer ' + AUTH.token, 'content-type': 'application/json' }, body: JSON.stringify({ writes: names.slice(i, i + 400).map(n => ({ delete: n })) }) });
    if (!r.ok) throw new Error(`prune delete: ${r.status}`);
  }
  if (names.length) console.log(`Removed ${names.length} old or hidden alerts`);
}

async function main() {
  // Scheduled runs before 6:00 AM ET do nothing (one schedule line covers both winter and summer time).
  const hourET = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  if (process.env.GITHUB_EVENT_NAME === 'schedule' && hourET < 6) { console.log('Before 6 AM ET, skipping this run.'); return; }
  try { AUTH = await signIn(); console.log('Signed in. Today (ET):', todayET); }
  catch (e) { dbDown(e.message); }

  let fileQuote = null;
  // 0) Daily Stoic quote: one per day from quotes-library.json (never overwrites)
  try {
    const lib = JSON.parse(readFileSync(new URL('./quotes-library.json', import.meta.url), 'utf8'));
    const day = Math.round((Date.parse(todayET) - Date.parse('2026-12-13')) / 864e5);
    const q = lib[((day % lib.length) + lib.length) % lib.length];
    fileQuote = { date: todayET, quote: q.quote, author: q.author, source: q.source, theme: q.theme };
    const made = await createDoc('quotes/' + todayET, { date: todayET, quote: q.quote, author: q.author, source: q.source, theme: q.theme, auto: true });
    console.log(made ? `Quote for ${todayET}: ${q.author}` : `Quote for ${todayET} already saved`);
  } catch (e) { console.warn('Quote step failed:', e.message); }
  const now = Date.now(), maxAge = (CFG.maxAgeHours || 36) * 3600e3;
  const fresh = d => { const t = Date.parse(d); return !isNaN(t) && now - t <= maxAge; };

  try { await pruneAlerts(); } catch (e) { console.warn('Alert cleanup failed:', e.message); }

  // 1) Google Alerts
  const feedsDoc = await getDoc('state/alertfeeds');
  const feeds = (feedsDoc && Array.isArray(feedsDoc.feeds)) ? feedsDoc.feeds : [];
  let newAlerts = 0; const alertPool = [];
  for (const f of feeds) {
    try {
      const items = parseAtom(await getText(f.url)).filter(x => fresh(x.published));
      for (const a of items) alertPool.push({ ...a, topic: f.topic || 'alert' });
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
        const story = { headline: it.title, summary: it.snippet ? it.snippet.slice(0, 500) : '', slot: SLOT_OF[s.name] || 'credit',
          date: dateET(pub), published: pub.toISOString(), tags: s.tag ? [s.tag] : [], feed: s.name,
          sources: [{ name: it.publisher || s.name, url: it.url }], auto: true, added: todayET };
        if (await createDoc('stories/' + id, story)) { saved.push({ id, t: pub.getTime(), slot: story.slot, story }); }
        n++;
      }
      console.log(`Search "${s.name}": ${items.length} recent, ${n} kept`);
    } catch (e) { console.warn(`Search "${s.name}" failed:`, e.message); }
  }

  // 3) Torsten Slok: newest Daily Spark post (always its own card)
  let slokId = null, slokStory = null;
  try {
    for (const sp of await dailySpark()) {
      const pub = sp.published || new Date();
      if (now - pub.getTime() > 4 * 864e5) continue;
      const id = idOf('spark ' + sp.url);
      const story = { headline: sp.title, summary: sp.summary.slice(0, 500), slot: 'slok', date: dateET(pub), published: pub.toISOString(),
        tags: ['rates'], feed: 'Torsten Slok (Apollo)', sources: [{ name: 'Apollo · The Daily Spark', url: sp.url }], auto: true, added: todayET };
      await createDoc('stories/' + id, story);
      slokId = id; slokStory = story; break;
    }
  } catch (e) { console.warn('Daily Spark failed:', e.message); }

  // 3b) Morning Brew: today's newsletter (its own card)
  let brewId = null, brewStory = null;
  try {
    const mb = await brewLatest();
    if (mb && now - mb.published.getTime() < 3 * 864e5) {
      brewId = idOf('brew ' + mb.url);
      const head = /^latest issue$/i.test(mb.title) && mb.summary ? mb.summary.replace(/^[A-Z][a-z]{2} \d{1,2}(st|nd|rd|th)?,? \d{4}\s*[-\u2013\u2014]\s*/, '') : mb.title;
      brewStory = { headline: head, summary: '', slot: 'brew', date: dateET(mb.published), published: mb.published.toISOString(),
        tags: [], feed: 'Morning Brew', sources: [{ name: 'Morning Brew', url: mb.url }], auto: true, added: todayET };
      if (!(await createDoc('stories/' + brewId, brewStory))) await updateDoc('stories/' + brewId, { headline: head });
    }
  } catch (e) { console.warn('Morning Brew failed:', e.message); }

  // 4) Today's Morning Intelligence: Slok + Rates + Morning Brew + credit stories (up to 8), each with a short summary
  const prev = await getDoc('state/brief');
  const keep = (prev && prev.date === todayET && Array.isArray(prev.storyIds)) ? prev.storyIds : [];
  const fresh8 = saved.sort((a, b) => b.t - a.t);
  const firstOf = slot => fresh8.find(x => x.slot === slot);
  const pick = [];
  if (slokId) pick.push({ id: slokId, story: slokStory });
  if (brewId) pick.push({ id: brewId, story: brewStory });
  for (const sl of brewId ? ['rates'] : ['rates', 'brew']) { const x = firstOf(sl); if (x) pick.push(x); }
  for (const x of fresh8) if (!pick.includes(x) && !(slokId && x.slot === 'slok') && !(brewId && x.slot === 'brew')) pick.push(x);
  // Fill up to 8 cards. Slok and Morning Brew always stay; every other card needs a real summary,
  // so stories whose article can't be read are swapped for the next one (then for fresh Google Alerts hits).
  const fixed = [slokId, brewId].filter(Boolean);
  const pool = [...new Set([...pick.map(x => x.id), ...keep])].filter(id => !fixed.includes(id));
  const seenUrl = new Set();
  for (const a of alertPool.sort((x, y) => Date.parse(y.published) - Date.parse(x.published))) {
    if (seenUrl.has(a.url)) continue; seenUrl.add(a.url);
    const id = idOf('alert ' + a.url);
    const st = { headline: a.title, summary: '', slot: 'credit', date: dateET(new Date(a.published)), published: new Date(a.published).toISOString(),
      tags: [], feed: 'Alert: ' + a.topic, sources: [{ name: host(a.url), url: a.url }], auto: true, added: todayET, snippet: a.snippet.slice(0, 400) };
    pick.push({ id, story: st, fromAlert: true }); pool.push(id);
    if (pool.length > 40) break;
  }
  const storyIds = [...fixed]; let tries = 0; const cardData = {};
  for (const id of [...fixed, ...pool]) {
    if (storyIds.length >= 8 && !fixed.includes(id)) break;
    if (!fixed.includes(id) && storyIds.includes(id)) continue;
    const entry = pick.find(x => x.id === id) || {};
    const d = entry.story || await getDoc('stories/' + id);
    if (!d) continue;
    let ok = (Array.isArray(d.connections) && d.connections.length) || (d.slot === 'slok' && d.summary);
    if (!ok && tries < 24) {
      tries++;
      const link = d.sources?.[0]?.url || '';
      const real = /news\.google\.com/.test(link) ? await realNewsUrl(link) : link;
      let body = real ? await articleText(real) : '';
      if (body.length < 200 && d.snippet) body = (d.snippet + '\n' + body).trim();
      const r = await summarize(d, real, body.length > 120 ? body : '');
      const upd = {};
      if (real && real !== link) upd.sources = [{ name: d.sources[0].name, url: real }, ...d.sources.slice(1)];
      if (r) Object.assign(upd, { summary: r.summary, facts: [r.summary], connections: r.why ? [r.why] : [] });
      if (entry.fromAlert) { if (r) await createDoc('stories/' + id, { ...d, ...upd }); }
      else if (Object.keys(upd).length) await updateDoc('stories/' + id, upd);
      ok = !!r;
      cardData[id] = { ...d, ...upd, fromAlert: !!entry.fromAlert };
      console.log(`Summary ${r ? 'ok' : 'skipped'}: ${d.headline.slice(0, 50)}`);
    }
    if (!cardData[id]) cardData[id] = { ...d, fromAlert: !!entry.fromAlert };
    if (fixed.includes(id) || ok) { if (!storyIds.includes(id)) storyIds.push(id); }
  }
  if (storyIds.length) await setDoc('state/brief', { date: todayET, storyIds, lede: '', auto: true });
  // Same brief, saved to brief.json in the repo (public): AURA shows it if the database is behind.
  // Cards that came from your private Google Alerts are left out of this file.
  try {
    const pick2 = k => ({ headline: k.headline, summary: k.summary || '', facts: k.facts || [], connections: k.connections || [], slot: k.slot || 'credit',
      date: k.date, published: k.published, tags: k.tags || [], feed: k.feed, sources: (k.sources || []).filter(x => x && x.url).slice(0, 3) });
    const cards = storyIds.filter(id => cardData[id] && !cardData[id].fromAlert).map(id => ({ id, ...pick2(cardData[id]) }));
    if (cards.length) {
      writeFileSync(new URL('./brief.json', import.meta.url), JSON.stringify({ date: todayET, generatedAt: new Date().toISOString(), databaseSaved: !DBDOWN, stories: cards, quote: fileQuote }, null, 1) + '\n');
      console.log(`brief.json: ${cards.length} stories`);
    }
  } catch (e) { console.warn('brief.json failed:', e.message); }
  console.log(`Brief: ${storyIds.length} stories${slokId ? ' (incl. Torsten Slok)' : ''}; summaries ${GEMINI ? 'on' : 'off (no GEMINI_API_KEY)'}`);
  console.log(`Done: ${saved.length} new stories, ${newAlerts} new alerts.`);
  if (DBDOWN) console.log('Database was unavailable: today\'s brief is in brief.json only.');
  await reportHealth({ ok: true, at: new Date().toISOString(), date: todayET, stories: saved.length, alerts: newAlerts, briefCards: storyIds.length,
    gemini: !GEMINI ? 'no key' : (GEM.keyProblem && !GEM.ok) ? 'key problem' : 'ok', geminiNote: GEM.keyProblem && !GEM.ok ? GEM.keyProblem : '' });
}
/** Tells AURA how this run went (state/health → news), so Today can warn you when something breaks. */
async function reportHealth(news) {
  if (DBDOWN) return;
  try { await updateDoc('state/health', { news }); } catch (e) { console.warn('Could not save health status:', e.message); }
}
main().catch(async e => {
  console.error(e.message || e);
  const msg = String(e.message || e); const quota = /RESOURCE_EXHAUSTED|: 429/.test(msg);
  if (AUTH) await reportHealth({ ok: false, at: new Date().toISOString(), date: todayET, error: (quota ? 'The database hit its free daily read limit (resets 3 AM ET). ' : '') + msg.slice(0, 260) });
  process.exit(1);
});
