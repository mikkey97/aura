/* AURA notifications job: runs on GitHub Actions every 10 minutes and sends iPhone notifications (no Claude, no AI).
   1. Signs in to your AURA account (same secrets as the news job).
   2. Reads your notification settings (config/notify), the push keys your phone made (config/vapid)
      and the devices you turned on (push/...).
   3. Works out what's due right now (Eastern time):
        - Morning summary at your chosen time (default 7:30): reminders, assignments and bills due today, first event
        - Events (built-in calendar + your Looking Ahead events) your chosen minutes before they start (default 60)
        - Midday nudge (default 12:00) for each reminder and bill due today that isn't done yet
        - Internship: follow-ups and tasks due today (midday), Friday 4 PM weekly-log nudge, Sunday 6 PM "behind on prep"
   4. Sends each alert once (state/notified remembers what was sent), and reports to Today's health check.
   Run it by hand: Actions tab -> "AURA notifications" -> Run workflow. */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import webpush from 'web-push';

const API_KEY = process.env.FIREBASE_API_KEY, PROJECT = process.env.FIREBASE_PROJECT_ID;
const EMAIL = process.env.AURA_EMAIL, PASSWORD = process.env.AURA_PASSWORD;
const FS_BASE = process.env.FIRESTORE_BASE || 'https://firestore.googleapis.com/v1';   // changeable only for testing
const AUTH_BASE = process.env.AUTH_BASE || 'https://identitytoolkit.googleapis.com/v1';
const DRY = process.env.DRY_RUN === '1';
if (!API_KEY || !PROJECT || !EMAIL || !PASSWORD) { console.error('Missing settings: FIREBASE_API_KEY, FIREBASE_PROJECT_ID, AURA_EMAIL, AURA_PASSWORD'); process.exit(1); }

/* ---------- time (Eastern) ---------- */
const NOW = process.env.NOW ? new Date(process.env.NOW) : new Date();
const etParts = d => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(p => [p.type, p.value]));
const P = etParts(NOW);
const TODAY = `${P.year}-${P.month}-${P.day}`;
const NOWMIN = Number(P.hour) * 60 + Number(P.minute);
const mins = hm => { const [h, m] = String(hm || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
const d2n = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5;
const n2d = n => new Date(n * 864e5).toISOString().slice(0, 10);
const addDays = (d, k) => n2d(d2n(d) + k);
const weekday = d => new Date(d2n(d) * 864e5).getUTCDay();
const t12 = hm => { let [h, m] = hm.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; };
const niceDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

/* ---------- Firebase (REST) ---------- */
let AUTH;
async function signIn() {
  const r = await fetch(`${AUTH_BASE}/accounts:signInWithPassword?key=${API_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASSWORD, returnSecureToken: true }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('Sign-in failed: ' + JSON.stringify(j.error || j));
  return { token: j.idToken, uid: j.localId };
}
const root = () => `${FS_BASE}/projects/${PROJECT}/databases/(default)/documents/u/${AUTH.uid}`;
function fromValue(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue; if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue; if ('booleanValue' in v) return v.booleanValue; if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromValue(x)]));
  return null;
}
function dec(v) {   // undo AURA's nested-array wrapping (same as aura-cloud.js)
  if (Array.isArray(v)) return v.map(dec);
  if (v && typeof v === 'object') { const k = Object.keys(v); if (k.length === 1 && k[0] === '__auraArr') return dec(v.__auraArr); return Object.fromEntries(k.map(x => [x, dec(v[x])])); }
  return v;
}
function toValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, toValue(x)])) } };
}
async function call(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { authorization: 'Bearer ' + AUTH.token, 'content-type': 'application/json' } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${opts.method || 'GET'} ${url.replace(root(), '…')}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
async function getDoc(p) { const j = await call(`${root()}/${p}`); return j ? dec(fromValue({ mapValue: { fields: j.fields || {} } })) : null; }
async function listCol(p) {
  const out = []; let pageToken;
  do {
    const q = new URLSearchParams({ pageSize: '300' }); if (pageToken) q.set('pageToken', pageToken);
    const j = await call(`${root()}/${p}?${q}`); if (!j) break;
    for (const d of j.documents || []) out.push({ id: d.name.split('/').pop(), ...dec(fromValue({ mapValue: { fields: d.fields || {} } })) });
    pageToken = j.nextPageToken;
  } while (pageToken);
  return out;
}
async function setFields(p, data) {
  const mask = Object.keys(data).map(k => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&');
  return call(`${root()}/${p}?${mask}`, { method: 'PATCH', body: JSON.stringify({ fields: toValue(data).mapValue.fields }) });
}
async function delDoc(p) { return call(`${root()}/${p}`, { method: 'DELETE' }); }

/* ---------- the calendar, exactly as AURA builds it (built-in classes/routine/one-offs + your events) ---------- */
function builtins() {
  try {
    const src = readFileSync(new URL('./aura-core.js', import.meta.url), 'utf8');
    const a = src.indexOf('const CLASSES'), b = src.indexOf('// registrar deadlines');
    if (a < 0 || b < 0) return { CLASSES: [], ROUTINE: {}, ONEOFFS: [] };
    const ctx = {}; vm.runInNewContext(src.slice(a, b) + '\n;this.out={CLASSES,ROUTINE,ONEOFFS};', ctx);
    return ctx.out;
  } catch (e) { console.warn('Could not read the built-in calendar:', e.message); return { CLASSES: [], ROUTINE: {}, ONEOFFS: [] }; }
}
function evDays(ev) { const r = ev.repeat || {}; return (r.days && r.days.length) ? r.days.map(Number) : [weekday(ev.date)]; }
function evOccurs(ev, iso) {
  if (!ev || !ev.date || iso < ev.date) return false;
  const r = ev.repeat;
  if (!r || !r.freq) return ev.endDate && ev.endDate > ev.date ? iso <= ev.endDate : iso === ev.date;
  if (r.until && iso > r.until) return false;
  if ((ev.skip || []).includes(iso)) return false;
  const wd = weekday(iso);
  if (r.freq === 'daily') return true;
  if (r.freq === 'weekdays') return wd >= 1 && wd <= 5;
  if (r.freq === 'weekly') return evDays(ev).includes(wd);
  if (r.freq === 'biweekly') { if (!evDays(ev).includes(wd)) return false; const w0 = addDays(ev.date, -weekday(ev.date)), w1 = addDays(iso, -wd); return ((d2n(w1) - d2n(w0)) / 7) % 2 === 0; }
  if (r.freq === 'monthly') return iso.slice(8) === ev.date.slice(8);
  return false;
}
function eventsOn(iso, B, events, caledits, withRoutine) {
  const out = [], wd = weekday(iso);
  const hiddenDay = (caledits.days || {})[iso] || [], from = caledits.from || {};
  const keep = (bkey, skey) => !hiddenDay.includes(bkey) && !(from[skey] && iso >= from[skey]);
  B.CLASSES.filter(c => c.date === iso).forEach(c => { const skey = `c|${c.title}|${wd}|${c.s}`, bkey = `c|${iso}|${c.s}|${c.title}`; if (keep(bkey, skey)) out.push({ s: c.s, title: c.title, loc: c.loc || '', kind: 'class' }); });
  B.ONEOFFS.filter(o => o.date === iso).forEach(o => { const k = `o|${o.date}|${o.s}|${o.title}`; if (keep(k, k)) out.push({ s: o.s, title: o.title, loc: '', kind: o.kind }); });
  if (withRoutine) (B.ROUTINE[wd] || []).forEach(r => { if (r[4] && iso > r[4]) return; const skey = `r|${wd}|${r[0]}|${r[2]}`; if (keep(`${skey}|${iso}`, skey)) out.push({ s: r[0], title: r[2], loc: '', kind: 'routine' }); });
  events.forEach(ev => {
    if (!ev.s || !evOccurs(ev, iso)) return;
    const multi = !(ev.repeat && ev.repeat.freq) && ev.endDate && ev.endDate > ev.date;
    if (multi && iso !== ev.date) return;                       // a multi-day event alerts once, on its first day
    out.push({ s: ev.s, title: ev.title || '(untitled)', loc: ev.loc || '', kind: ev.kind || 'meeting' });
  });
  return out.sort((a, b) => mins(a.s) - mins(b.s));
}

/* ---------- internship prep pace (same rule as the Internship tab's "Behind") ---------- */
function prepBehind(plan, studylog) {
  if (!plan || !Array.isArray(plan.courses)) return null;
  const done = c => !!c.complete || (c.modules?.length > 0 && c.modules.every(m => m.done));
  const c = plan.courses.filter(x => x.required && !done(x) && x.start <= TODAY)[0];
  if (!c || TODAY > c.end) return c && TODAY > c.end ? { c, overdue: true } : null;
  const hours = studylog.filter(x => x.course === c.id).reduce((t, x) => t + (+x.hours || 0), 0);
  const got = c.modules?.length ? c.modules.filter(m => m.done).length / c.modules.length : (c.budget ? Math.min(1, hours / c.budget) : 0);
  const frac = Math.min(1, (d2n(TODAY) - d2n(c.start) + 1) / (d2n(c.end) - d2n(c.start) + 1));
  return got < frac - 0.2 ? { c, got, frac, hours } : null;
}

/* ---------- build what's due now ---------- */
const DEFAULTS = { enabled: true, summary: true, summaryTime: '07:30', events: true, routine: false, leadMin: 60, reminders: true, remindersTime: '12:00', internship: true, quietStart: '22:30', quietEnd: '06:30' };
const INTERN_START = '2027-06-01', INTERN_END = '2027-08-06';

async function main() {
  AUTH = await signIn();
  const cfg = Object.assign({}, DEFAULTS, (await getDoc('config/notify')) || {});
  const vapid = await getDoc('config/vapid');
  const subs = (await listCol('push')).filter(s => s.endpoint && s.keys && s.keys.p256dh && s.keys.auth);
  const health = { at: NOW.toISOString(), date: TODAY, enabled: !!cfg.enabled, devices: subs.length, sent: 0, ok: true };
  if (!cfg.enabled || !subs.length || !vapid || !vapid.publicKey || !vapid.privateKey) {
    console.log(`Nothing to do: ${!cfg.enabled ? 'notifications are off' : !subs.length ? 'no devices turned on yet' : 'no push keys yet'}.`);
    await setFields('state/health', { notify: health }); return;
  }
  webpush.setVapidDetails('mailto:' + EMAIL, vapid.publicKey, vapid.privateKey);

  const sentDoc = (await getDoc('state/notified')) || {};
  const sentToday = new Set((sentDoc.days || {})[TODAY] || []);
  const quiet = (() => { const s = mins(cfg.quietStart), e = mins(cfg.quietEnd); return s > e ? (NOWMIN >= s || NOWMIN < e) : (NOWMIN >= s && NOWMIN < e); })();
  const at = hm => NOWMIN >= mins(hm);                               // it's at or past this time today
  const out = [];                                                    // { key, title, body, tag }
  const push = (key, title, body, extra = {}) => { if (!sentToday.has(key)) out.push({ key, title, body, ...extra }); };

  // data
  const [inbox, assignments, events, caledits, money, contacts, itasks, weeklog, plan, studylog] = await Promise.all([
    listCol('inbox'), listCol('assignments'), listCol('events'), getDoc('caledits/main'),
    getDoc(`data/users/${AUTH.uid}/money_summary`),
    cfg.internship ? listCol('contacts') : [], cfg.internship ? listCol('itasks') : [], cfg.internship ? listCol('weeklog') : [],
    cfg.internship ? getDoc('intern/plan') : null, cfg.internship ? listCol('studylog') : []
  ]);
  const B = builtins();
  const today = eventsOn(TODAY, B, events, caledits || {}, !!cfg.routine);
  const remToday = inbox.filter(i => !i.done && i.date === TODAY);
  const remLate = inbox.filter(i => !i.done && i.date && i.date < TODAY);
  const dropped = new Set(((await getDoc('state/meta')) || {}).inactiveCourses || []);
  const asgToday = assignments.filter(a => !a.done && a.inactive !== true && !dropped.has(a.course) && a.due === TODAY);
  const bills = ((money && money.due) || []).filter(d => d.date === TODAY || d.kind === 'overdue');

  // 1) morning summary (once, between your time and 11 AM)
  if (cfg.summary && at(cfg.summaryTime) && NOWMIN < 11 * 60) {
    const lines = [];
    if (remToday.length) lines.push(`${remToday.length} reminder${remToday.length > 1 ? 's' : ''}: ${remToday.slice(0, 3).map(i => i.text).join(', ')}${remToday.length > 3 ? '…' : ''}`);
    if (remLate.length) lines.push(`${remLate.length} overdue reminder${remLate.length > 1 ? 's' : ''}`);
    if (asgToday.length) lines.push(`Due: ${asgToday.slice(0, 3).map(a => a.name || a.title).join(', ')}${asgToday.length > 3 ? '…' : ''}`);
    if (bills.length) lines.push(`Bills: ${bills.slice(0, 3).map(b => `${b.title} ${b.amountText || ''}${b.kind === 'overdue' ? ' (overdue)' : ''}`.trim()).join(', ')}`);
    const nextEv = today.find(e => mins(e.s) >= NOWMIN);
    if (nextEv) lines.push(`${today.length} event${today.length > 1 ? 's' : ''} · first ${nextEv.title} at ${t12(nextEv.s)}`);
    if (cfg.internship) {
      const tasks = itasks.filter(t => t.status !== 'done' && t.due && t.due <= TODAY);
      if (tasks.length) lines.push(`Internship: ${tasks.length} task${tasks.length > 1 ? 's' : ''} due`);
    }
    push('summary', `Good morning · ${niceDate(TODAY)}`, lines.length ? lines.join('\n') : 'Nothing due today. Enjoy it.', { tag: 'summary' });
  }

  // 2) events: your lead time before each one (only while it's still upcoming)
  if (cfg.events) {
    const lead = Number(cfg.leadMin) || 60;
    for (const e of today) {
      const start = mins(e.s);
      if (NOWMIN >= start - lead && NOWMIN < start) {
        const inMin = start - NOWMIN;
        push(`ev|${e.s}|${e.title}`, `${e.title} at ${t12(e.s)}`, `${inMin >= 55 ? 'In about an hour' : `In ${inMin} min`}${e.loc ? ' · ' + e.loc : ''}`, { tag: `ev-${e.s}` });
      }
    }
  }

  // 3) midday nudge: each reminder / bill due today that's still open (not in quiet hours)
  if (cfg.reminders && at(cfg.remindersTime) && !quiet) {
    for (const i of remToday) push(`rem|${i.id}`, 'Reminder', i.text, { tag: `rem-${i.id}` });
    for (const b of bills) push(`bill|${b.title}|${b.date}`, b.kind === 'overdue' ? 'Bill overdue' : 'Bill due today', `${b.title}${b.amountText ? ' · ' + b.amountText : ''}`, { tag: `bill-${b.title}` });
  }

  // 4) internship
  if (cfg.internship && !quiet) {
    if (at(cfg.remindersTime)) {
      for (const p of contacts.filter(p => p.followUp && p.followUp <= TODAY)) push(`follow|${p.id}|${p.followUp}`, 'Internship · follow up', `${p.name}${p.team ? ' (' + p.team + ')' : ''}`, { tag: `follow-${p.id}` });
      for (const t of itasks.filter(t => t.status !== 'done' && t.due && t.due <= TODAY)) push(`task|${t.id}|${t.due}`, t.due < TODAY ? 'Internship · task overdue' : 'Internship · task due today', t.title, { tag: `task-${t.id}` });
    }
    const mon = addDays(TODAY, -((weekday(TODAY) + 6) % 7));
    if (weekday(TODAY) === 5 && at('16:00') && TODAY >= INTERN_START && mon <= INTERN_END) {
      const w = weeklog.find(x => x.id === mon) || {};
      if (!['worked', 'learned', 'wins', 'feedback'].some(k => (w[k] || '').trim())) push(`weeklog|${mon}`, 'Internship · weekly log', 'Fill in what you worked on, learned, wins and feedback this week.');
    }
    if (weekday(TODAY) === 0 && at('18:00')) {
      const b = prepBehind(plan, studylog);
      if (b) push(`prep|${b.c.id}`, 'Internship prep · behind', b.overdue ? `${b.c.name} was due ${niceDate(b.c.end)}.` : `${b.c.name}: ${Math.round(b.got * 100)}% done vs ${Math.round(b.frac * 100)}% of its window.`);
    }
  }

  // test message requested from AURA
  const test = await getDoc('config/notifytest');
  if (test && test.requested && (!test.sent || test.sent < test.requested)) out.push({ key: '', title: 'AURA notifications are on', body: 'This is a test. You’ll get your summary, events, reminders and internship alerts here.', test: true });

  // send
  console.log(`${TODAY} ${P.hour}:${P.minute} ET · ${subs.length} device(s) · ${out.length} to send`);
  let sent = 0, gone = 0;
  for (const n of out) {
    const payload = JSON.stringify({ title: n.title, body: n.body, tag: n.tag || n.key || 'aura', url: './' });
    let delivered = false;
    for (const s of subs) {
      if (s.gone) continue;
      if (DRY) { console.log('[dry run]', n.title, '|', n.body.replace(/\n/g, ' / ')); delivered = true; continue; }
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 3600, urgency: 'high' }); delivered = true; }
      catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) { gone++; s.gone = true; await delDoc('push/' + s.id).catch(() => {}); console.log('Removed a device that turned notifications off.'); }
        else { console.warn('Push failed:', e.statusCode || '', (e.body || e.message || '').toString().slice(0, 200)); health.ok = false; health.error = `Push failed (${e.statusCode || e.message})`; }
      }
    }
    if (delivered) { sent++; if (n.key) sentToday.add(n.key); console.log('Sent:', n.title); }
    if (n.test) await setFields('config/notifytest', { sent: NOW.toISOString() });
  }
  // remember what was sent (today + yesterday only)
  const days = { [TODAY]: [...sentToday] }; const y = addDays(TODAY, -1); if ((sentDoc.days || {})[y]) days[y] = sentDoc.days[y];
  await setFields('state/notified', { days });
  health.sent = sent; health.devices = subs.length - gone;
  await setFields('state/health', { notify: health });
}
main().catch(async e => {
  console.error(e.message || e);
  if (AUTH) { try { await setFields('state/health', { notify: { at: NOW.toISOString(), date: TODAY, enabled: true, ok: false, error: String(e.message || e).slice(0, 300) } }); } catch (_) {} }
  process.exit(1);
});
