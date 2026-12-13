/* AURA · Ask Money — a Gemini chat about your money.
   Gemini sees your balances, buckets and upcoming expenses (nothing else),
   answers "should I buy X?" with a verdict, and can never change your data.
   The chat history is saved to your account (askmoney/chat) so it syncs. */
(function () {
  'use strict';
  var MAX_SAVED = 120, MAX_SENT = 24;

  /* ---------- tab + panel ---------- */
  var tabs = document.getElementById('tabs');
  if (!tabs || document.getElementById('v-askmoney')) return;
  var btn = document.createElement('button');
  btn.setAttribute('role', 'tab'); btn.dataset.v = 'askmoney'; btn.setAttribute('aria-selected', 'false');
  btn.textContent = 'Ask Money';
  var moneyBtn = tabs.querySelector('button[data-v="money"]');
  if (moneyBtn && moneyBtn.nextSibling) tabs.insertBefore(btn, moneyBtn.nextSibling); else tabs.appendChild(btn);

  var sec = document.createElement('section');
  sec.className = 'panel'; sec.id = 'v-askmoney'; sec.hidden = true;
  sec.innerHTML =
    '<div class="card am-card">' +
      '<div class="cardhead"><h2>Ask Money</h2><span class="rule"></span><button class="ed" type="button" id="am-clear">Clear chat</button></div>' +
      '<div class="am-sub">Ask Gemini anything about your money, like <i>should I buy this?</i> It sees your balances, buckets and upcoming expenses. It only answers and never changes anything.</div>' +
      '<div class="am-snap" id="am-snap"></div>' +
      '<div class="am-log" id="am-log"></div>' +
      '<div class="am-chips" id="am-chips">' +
        '<button type="button" data-q="Should I buy a $120 jacket right now?">Should I buy a $120 jacket?</button>' +
        '<button type="button" data-q="How much can I safely spend this week?">How much can I spend this week?</button>' +
        '<button type="button" data-q="What do I have coming up that I need to keep money for?">What’s coming up?</button>' +
        '<button type="button" data-q="Should I pay my Apple Card now or wait?">Pay my Apple Card now?</button>' +
      '</div>' +
      '<form class="am-form" id="am-form" autocomplete="off">' +
        '<textarea id="am-in" rows="1" placeholder="Should I buy… / Can I afford… / How much…"></textarea>' +
        '<button type="submit" id="am-send">Ask</button>' +
      '</form>' +
      '<div class="am-key" id="am-key" hidden>' +
        '<div>Add your free Gemini key to start (the same key the syllabus reader uses). <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener">Get your key</a></div>' +
        '<div class="am-keyrow"><input type="password" id="am-keyin" placeholder="Paste your Gemini key"><button type="button" id="am-keysave">Save key</button></div>' +
      '</div>' +
    '</div>';
  var moneySec = document.getElementById('v-money');
  if (moneySec && moneySec.parentNode) moneySec.parentNode.insertBefore(sec, moneySec.nextSibling);
  else { var panels = document.querySelectorAll('.panel'); var last = panels[panels.length - 1]; last.parentNode.insertBefore(sec, last.nextSibling); }

  var css = document.createElement('style');
  css.textContent =
    '.am-card{display:grid;gap:12px;padding:16px}' +
    '.am-sub{font-size:13px;color:var(--ink-2)}' +
    '.am-snap{display:flex;flex-wrap:wrap;gap:8px}' +
    '.am-snap div{padding:7px 11px;border:1px solid var(--line);border-radius:10px;background:#fff;font-size:12.5px;color:var(--ink-2)}' +
    '.am-snap b{color:var(--ink);font-variant-numeric:tabular-nums}' +
    '.am-snap .neg b{color:#c0264b}' +
    '.am-log{display:flex;flex-direction:column;gap:10px;max-height:58vh;overflow:auto;padding:2px}' +
    '.am-log:empty{display:none}' +
    '.am-m{max-width:88%;padding:10px 13px;border-radius:14px;font-size:14px;line-height:1.5;white-space:normal;word-wrap:break-word}' +
    '.am-m.u{align-self:flex-end;background:linear-gradient(90deg,#c2187a,#6a3fd1);color:#fff;border-bottom-right-radius:4px}' +
    '.am-m.a{align-self:flex-start;background:#fff;border:1px solid var(--line);border-bottom-left-radius:4px;color:var(--ink)}' +
    '.am-m.a ul{margin:6px 0;padding-left:18px}.am-m.a p{margin:0 0 6px}.am-m.a p:last-child{margin:0}' +
    '.am-m.err{border-color:#e7a1b3;background:#fff5f7}' +
    '.am-m .t{display:block;font-size:10.5px;opacity:.6;margin-top:4px}' +
    '.am-v{display:inline-block;font-weight:700;padding:1px 9px;border-radius:999px;margin-bottom:4px;font-size:13px}' +
    '.am-v.yes{background:#e3f6ea;color:#17703d}.am-v.no{background:#fde4ea;color:#b01d43}.am-v.wait{background:#fff1d6;color:#8a5a00}' +
    '.am-typing{align-self:flex-start;color:var(--ink-3);font-size:13px;padding:4px 6px}' +
    '.am-chips{display:flex;flex-wrap:wrap;gap:6px}' +
    '.am-chips button{font:inherit;font-size:12.5px;padding:6px 11px;border-radius:999px;border:1px solid var(--line-2);background:#fff;color:var(--ink-2);cursor:pointer}' +
    '.am-chips button:hover{border-color:#6a3fd1;color:#6a3fd1}' +
    '.am-form{display:flex;gap:8px;align-items:flex-end}' +
    '.am-form textarea{flex:1;font:inherit;font-size:14px;padding:10px 12px;border:1px solid var(--line-2);border-radius:12px;resize:none;max-height:140px;background:#fff;color:var(--ink)}' +
    '.am-form textarea:focus{outline:none;border-color:#6a3fd1;box-shadow:0 0 0 3px rgba(106,75,196,.13)}' +
    '.am-form button,.am-keyrow button{font:inherit;font-weight:700;padding:10px 18px;border:0;border-radius:12px;color:#fff;background:linear-gradient(90deg,#c2187a,#6a3fd1);cursor:pointer}' +
    '.am-form button:disabled{opacity:.5;cursor:default}' +
    '.am-key{display:grid;gap:8px;font-size:13px;padding:12px;border:1px dashed var(--line-2);border-radius:12px}' +
    '.am-keyrow{display:flex;gap:8px}.am-keyrow input{flex:1;font:inherit;padding:9px 11px;border:1px solid var(--line-2);border-radius:10px}' +
    '#am-clear{cursor:pointer}';
  document.head.appendChild(css);

  var $ = function (id) { return document.getElementById(id); };
  var log = $('am-log'), input = $('am-in'), send = $('am-send');
  var messages = [];          // {role:'user'|'model', text, at, err?}
  var busy = false, docRef = null, savingAt = 0;

  /* ---------- money snapshot (balances + upcoming only) ---------- */
  function usd(c) { var n = (c || 0) / 100; return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function store() { try { var s = window.OrbitMoney && window.OrbitMoney._debug.store; return s && s.ready && s.L ? s : null; } catch (e) { return null; } }
  var NAMES = { wealthfront: 'Wealthfront', checking: 'Checking', apple: 'Apple Card', chase: 'Chase card', discover: 'Discover card' };

  function snapshotText() {
    var st = store(); if (!st) return null;
    var L = st.L, b = L.balances, today = (st.today && st.today()) || new Date().toISOString().slice(0, 10);
    var accts = (st.state.accounts || []).reduce(function (m, a) { m[a.id] = a; return m; }, {});
    var lines = [];
    lines.push('Today: ' + today);
    lines.push('AVAILABLE AFTER COMMITMENTS (free money right now): ' + usd(L.available));
    lines.push('Cash: Wealthfront total ' + usd(b.wealthfront) + ' (Primary ' + usd(L.primary) + ', in trip buckets ' + usd(L.bucketReserved) + '), Checking ' + usd(b.checking));
    ['apple', 'chase', 'discover'].forEach(function (id) {
      var a = accts[id] || {};
      lines.push(NAMES[id] + ': owed ' + usd(b[id]) + (a.creditLimit ? ', limit ' + usd(a.creditLimit) : '') + (a.dueDay ? ', payment due day ' + a.dueDay + ' of the month' : ''));
    });
    lines.push('Reserved for upcoming expenses (already subtracted from available): ' + usd(L.upcomingReserved));
    var open = (L.commitments || []).filter(function (c) { return !c.removed && !c.closed && (c.remaining > 0 || c.bucket); });
    open.sort(function (x, y) { return String(x.dueDate || x.tripDate || '9999').localeCompare(String(y.dueDate || y.tripDate || '9999')); });
    if (open.length) {
      lines.push('Upcoming expenses and buckets:');
      open.forEach(function (c) {
        lines.push('- ' + (c.bucket ? '[TRIP BUCKET] ' : '') + c.name + ': ' + usd(c.remaining) + ' left' +
          (c.total && c.total !== c.remaining ? ' of ' + usd(c.total) : '') +
          (c.dueDate ? ', due ' + c.dueDate : c.tripDate ? ', trip ' + c.tripDate : ', no date') +
          (c.urgency === 'overdue' ? ' (OVERDUE)' : ''));
      });
    } else lines.push('Upcoming expenses: none');
    return lines.join('\n');
  }

  function renderSnap() {
    var st = store(), el = $('am-snap');
    if (!st) { el.innerHTML = '<div>Loading your money…</div>'; return; }
    var L = st.L, b = L.balances, cards = (b.apple || 0) + (b.chase || 0) + (b.discover || 0);
    el.innerHTML =
      '<div class="' + (L.available < 0 ? 'neg' : '') + '">Available <b>' + usd(L.available) + '</b></div>' +
      '<div>Wealthfront <b>' + usd(b.wealthfront) + '</b></div>' +
      '<div>Checking <b>' + usd(b.checking) + '</b></div>' +
      '<div>Cards owed <b>' + usd(cards) + '</b></div>' +
      '<div>Reserved <b>' + usd(L.upcomingReserved) + '</b></div>';
  }

  var SYSTEM = [
    "You are Mike's money advisor inside his AURA app. Mike is a college student. Amounts are US dollars.",
    'You only know the snapshot below (balances, trip buckets, upcoming expenses). You do NOT see his transactions, debts or future income. If an answer depends on something you cannot see (like a paycheck coming), ask him or state your assumption in one short line.',
    'HOW THE NUMBERS WORK: "Available after commitments" is his truly free money. Upcoming expenses are already subtracted from it. Available can be negative, which means he is already over-committed.',
    'TRIP BUCKETS: bucket money is already set aside and already out of available. If he pays for something FROM a bucket (he says it counts toward that trip/budget), available does NOT change at all; only that bucket shrinks. Then the real question is whether what is left in the bucket still covers the trip. Do not say available drops in that case.',
    'Ordinary spending (not from a bucket) lowers available by the full price, even on a credit card.',
    'LISTEN TO HIM: when he tells you facts you cannot see (a paycheck coming, which bill gets paid from which money, a refund date, that a bill is already planned for), accept them, redo the math with them, and say clearly if that changes your verdict. Do not repeat the same answer if his new info changes the picture.',
    'STYLE (balanced, but firm about protecting his trips, upcoming bills and savings):',
    '- For any "should I buy / can I afford" question, START with exactly one verdict word on its own line: YES, NO, or WAIT.',
    '- Then a short, complete explanation of WHY: 2 to 4 bullet points with the real numbers (where the money comes from, what would be left afterward, what it cuts into, and the next bill coming up). Every bullet must be a complete sentence. Never stop after the verdict.',
    '- If it is a NO or WAIT, give one concrete alternative (a cheaper amount that fits, a date to revisit, or what to cover first).',
    "- Be direct and friendly, like a smart friend who won't let him wreck his budget. Don't lecture and don't moralize. Aim for about 80 to 150 words, and always finish your thought.",
    '- For general questions, skip the verdict word and just answer clearly with numbers.',
    '- Use only simple formatting: **bold** and "- " bullets. No tables or headings.',
    '- You cannot change his data. Never say you logged, moved or saved anything.',
    '- Never invent balances or expenses that are not in the snapshot.'
  ].join('\n');

  /* ---------- render ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
  function md(t) {
    var out = [], list = null;
    String(t || '').replace(/\r/g, '').split('\n').forEach(function (raw, i) {
      var line = raw.trim();
      if (i === 0 || (out.length === 0 && !list)) {
        var v = line.replace(/[*#:.!]/g, '').trim().toUpperCase();
        if (v === 'YES' || v === 'NO' || v === 'WAIT') { out.push('<span class="am-v ' + v.toLowerCase() + '">' + v + '</span>'); return; }
      }
      var inline = esc(line).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)\*(\S[^*]*?)\*(?=\s|$)/g, '$1<i>$2</i>');
      if (/^[-*•]\s+/.test(line)) { if (!list) { list = []; } list.push('<li>' + inline.replace(/^[-*•]\s+/, '') + '</li>'); return; }
      if (list) { out.push('<ul>' + list.join('') + '</ul>'); list = null; }
      if (line) out.push('<p>' + inline + '</p>');
    });
    if (list) out.push('<ul>' + list.join('') + '</ul>');
    return out.join('');
  }
  function when(at) { try { var d = new Date(at); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  function render() {
    log.innerHTML = messages.map(function (m) {
      return '<div class="am-m ' + (m.role === 'user' ? 'u' : 'a') + (m.err ? ' err' : '') + '">' +
        (m.role === 'user' ? esc(m.text).replace(/\n/g, '<br>') : md(m.text)) + '<span class="t">' + when(m.at) + '</span></div>';
    }).join('') + (busy ? '<div class="am-typing">Gemini is thinking…</div>' : '');
    $('am-chips').hidden = messages.length > 0;
    log.scrollTop = log.scrollHeight;
  }

  /* ---------- history (synced) ---------- */
  function save() {
    if (!docRef) return;
    savingAt = Date.now();
    docRef.set({ messages: messages.filter(function (m) { return !m.err; }).slice(-MAX_SAVED), updated: new Date().toISOString() }).catch(function () {});
  }
  window.claude.use('db').then(function (db) {
    docRef = db.doc('askmoney/chat');
    docRef.onSnapshot(function (s) {
      if (busy && Date.now() - savingAt < 1500) return;
      var d = s.exists ? s.data() : null;
      var remote = (d && Array.isArray(d.messages)) ? d.messages : [];
      var pendingErr = messages.filter(function (m) { return m.err; });
      messages = remote.concat(pendingErr);
      render();
    }, function () {});
  }).catch(function () {});

  /* ---------- Gemini ---------- */
  function callGemini(key, model, contents, system) {
    return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key), {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: contents, generationConfig: { temperature: 0.4, maxOutputTokens: 8192 } })
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); });
  }
  function ask(q) {
    q = String(q || '').trim(); if (!q || busy) return;
    var snap = snapshotText();
    if (!snap) { messages.push({ role: 'model', text: 'Your money is still loading. Try again in a few seconds.', at: new Date().toISOString(), err: true }); render(); return; }
    messages = messages.filter(function (m) { return !m.err; });
    messages.push({ role: 'user', text: q, at: new Date().toISOString() });
    busy = true; send.disabled = true; input.value = ''; autosize(); render(); save();
    var system = SYSTEM + '\n\nMIKE\'S MONEY RIGHT NOW:\n' + snap;
    var contents = messages.slice(-MAX_SENT).map(function (m) { return { role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] }; });
    window.AuraCloud.geminiKey().then(function (key) {
      if (!key) { $('am-key').hidden = false; throw new Error('Add your Gemini key below, then ask again.'); }
      return callGemini(key, 'gemini-flash-latest', contents, system).then(function (r) {
        return (!r.ok && r.status === 404) ? callGemini(key, 'gemini-2.5-flash', contents, system) : r;
      });
    }).then(function (r) {
      if (!r.ok) {
        var msg = (r.j && r.j.error && r.j.error.message) || ('HTTP ' + r.status);
        throw new Error(r.status === 429 ? 'Gemini is busy (free limit for now). Wait a minute and ask again.'
          : /api key/i.test(msg) ? 'Your Gemini key was rejected. Paste it again below.' : 'Gemini error: ' + msg.slice(0, 160));
      }
      var cand = (r.j.candidates || [])[0] || {};
      var parts = (cand.content || {}).parts || [];
      var text = parts.filter(function (p) { return !p.thought; }).map(function (p) { return p.text || ''; }).join('').trim() || 'Gemini returned nothing. Try asking again.';
      if (cand.finishReason === 'MAX_TOKENS') text += '\n\n(Answer was cut short. Ask \u201ccontinue\u201d.)';
      messages.push({ role: 'model', text: text, at: new Date().toISOString() });
      busy = false; send.disabled = false; render(); save();
    }).catch(function (e) {
      if (/rejected/.test(e.message)) $('am-key').hidden = false;
      messages.push({ role: 'model', text: e.message || 'Something went wrong. Try again.', at: new Date().toISOString(), err: true });
      busy = false; send.disabled = false; render();
    });
  }

  /* ---------- wiring ---------- */
  function autosize() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 140) + 'px'; }
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); } });
  $('am-form').addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
  $('am-chips').addEventListener('click', function (e) { var b = e.target.closest('button[data-q]'); if (b) ask(b.dataset.q); });
  $('am-clear').addEventListener('click', function () {
    if (!messages.length || !confirm('Clear the whole Ask Money chat on all your devices?')) return;
    messages = []; render(); save();
  });
  $('am-keysave').addEventListener('click', function () {
    var k = $('am-keyin').value.trim(); if (!k) return;
    window.AuraCloud.setGeminiKey(k).then(function () { $('am-keyin').value = ''; $('am-key').hidden = true; });
  });
  btn.addEventListener('click', function () { renderSnap(); setTimeout(function () { input.focus(); }, 50); });
  if (window.OrbitMoney && window.OrbitMoney.subscribe) window.OrbitMoney.subscribe(renderSnap);
  window.AuraCloud && window.AuraCloud.geminiKey().then(function (k) { if (!k) $('am-key').hidden = false; }).catch(function () {});
  renderSnap(); render();
  /* restore the tab if it was open last time */
  try { if (localStorage.getItem('pos.view') === 'askmoney' && typeof show === 'function') show('askmoney'); } catch (e) {}
})();
