/* ===== AURA · iPhone notifications (settings card at the bottom of Today) =====
   - "Turn on for this device": asks iOS for permission, makes a push subscription and saves it to push/<id>.
     On iPhone this only works when AURA is opened from its Home Screen icon (iOS 16.4 or later).
   - The push keys are made on your phone the first time (config/vapid) and never leave your account.
   - Your choices are saved to config/notify; the GitHub job "AURA notifications" (notify-job.mjs) reads them
     every 10 minutes and sends what's due. "Send a test" asks that job for a test alert (config/notifytest).
   - sw.js shows the alerts and opens AURA when you tap one. */
(function () {
  'use strict';
  var today = document.getElementById('v-today');
  if (!today || document.getElementById('nt-card')) return;

  var DEFAULTS = { enabled: true, summary: true, summaryTime: '07:30', events: true, routine: false, leadMin: 60, reminders: true, remindersTime: '12:00', internship: true, quietStart: '22:30', quietEnd: '06:30' };
  var DB = null, cfg = Object.assign({}, DEFAULTS), devices = [], myId = null, busy = false, msg = '';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function b64url(buf) { var s = ''; new Uint8Array(buf).forEach(function (b) { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64url(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  function t12(hm) { var p = hm.split(':').map(Number), h = p[0] % 12 || 12; return h + ':' + String(p[1]).padStart(2, '0') + ' ' + (p[0] >= 12 ? 'PM' : 'AM'); }
  async function sha(s) { var d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(d)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('').slice(0, 24); }

  var isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  /* ---------- card ---------- */
  var card = document.createElement('div');
  card.id = 'nt-card'; card.className = 'card pad sec';
  var anchor = $('status');
  today.insertBefore(card, anchor || null);
  var css = document.createElement('style'); css.id = 'nt-css';
  css.textContent = [
    '#nt-card .nt-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line-3);font-size:13.5px}',
    '#nt-card .nt-row:first-of-type{border-top:none}',
    '#nt-card .nt-row small{display:block;color:var(--ink-3);font-size:11.5px;margin-top:2px}',
    '#nt-card select{font:inherit;font-size:13px;border:1px solid var(--line);border-radius:7px;padding:5px 7px;background:#fff;color:var(--ink);color-scheme:light}',
    '#nt-card .nt-sw{position:relative;width:42px;height:24px;flex:none}',
    '#nt-card .nt-sw input{opacity:0;width:0;height:0;position:absolute}',
    '#nt-card .nt-sw span{position:absolute;inset:0;border-radius:99px;background:#d9d3e2;transition:.15s;cursor:pointer}',
    '#nt-card .nt-sw span::after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.2);transition:.15s}',
    '#nt-card .nt-sw input:checked+span{background:#6a3fd1}#nt-card .nt-sw input:checked+span::after{left:21px}',
    '#nt-card .nt-ctl{display:flex;gap:8px;align-items:center}',
    '#nt-card .nt-status{font-size:13px;color:var(--ink-2);margin-bottom:10px}',
    '#nt-card .nt-btns{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 12px}',
    '#nt-card .nt-msg{font-size:12.5px;color:#6a3fd1;margin-top:6px}',
    '#nt-card .nt-help{font-size:12.5px;color:var(--ink-2);background:var(--panel-2);border-radius:10px;padding:10px 12px;margin-bottom:12px}'
  ].join('\n');
  document.head.appendChild(css);

  function sw(name, on) { return '<label class="nt-sw"><input type="checkbox" data-nt="' + name + '"' + (on ? ' checked' : '') + '><span></span></label>'; }
  function sel(name, val, opts) { return '<select data-nt="' + name + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; }
  var TIMES = ['06:30', '07:00', '07:30', '08:00', '08:30', '09:00'].map(function (t) { return [t, t12(t)]; });
  var MIDDAY = ['09:00', '10:00', '11:00', '12:00', '13:00', '15:00', '17:00'].map(function (t) { return [t, t12(t)]; });
  var LEADS = [[10, '10 min before'], [15, '15 min before'], [30, '30 min before'], [60, '1 hour before']];

  function render() {
    var on = !!myId, perm = canPush ? Notification.permission : 'unsupported';
    var status, help = '';
    if (!canPush && isIOS && !standalone) {
      status = 'Notifications can only be turned on from the AURA app on your Home Screen.';
      help = 'On your iPhone: open <b>AURA from its Home Screen icon</b> (not Safari), scroll to this card, and tap <b>Turn on for this iPhone</b>. Needs iOS 16.4 or later.';
    } else if (!canPush) {
      status = 'This browser can’t receive notifications.';
    } else if (perm === 'denied') {
      status = 'Notifications are blocked for AURA on this device.';
      help = isIOS ? 'Turn them back on in <b>Settings → Notifications → AURA</b>, then come back here.' : 'Allow notifications for this site in your browser settings, then come back here.';
    } else status = on ? '✅ On for this device.' : 'Off on this device.';
    var others = devices.filter(function (d) { return d.id !== myId; }).length;
    if (devices.length) status += ' ' + devices.length + ' device' + (devices.length === 1 ? '' : 's') + ' turned on' + (others && on ? ' (including this one)' : '') + '.';

    card.innerHTML = '<div class="cardhead"><h2>Notifications</h2><span class="rule"></span><span class="lbl">iPhone alerts</span></div>' +
      '<div class="nt-status">' + esc(status) + '</div>' + (help ? '<div class="nt-help">' + help + '</div>' : '') +
      '<div class="nt-btns">' +
        (canPush && perm !== 'denied' ? (on ? '<button class="abtn ghost" type="button" data-nta="off">Turn off on this device</button>' : '<button class="abtn" type="button" data-nta="on"' + (busy ? ' disabled' : '') + '>' + (isIOS ? 'Turn on for this iPhone' : 'Turn on for this device') + '</button>') : '') +
        (devices.length ? '<button class="abtn ghost" type="button" data-nta="test">Send a test</button>' : '') +
      '</div>' + (msg ? '<div class="nt-msg">' + esc(msg) + '</div>' : '') +
      '<div class="nt-row"><div>Morning summary<small>Reminders, assignments and bills due, first event</small></div><div class="nt-ctl">' + sel('summaryTime', cfg.summaryTime, TIMES) + sw('summary', cfg.summary) + '</div></div>' +
      '<div class="nt-row"><div>Events<small>Classes and your Looking Ahead events</small></div><div class="nt-ctl">' + sel('leadMin', cfg.leadMin, LEADS) + sw('events', cfg.events) + '</div></div>' +
      '<div class="nt-row"><div>Include daily routine<small>Gym, calls, homework blocks from your Home calendar</small></div><div class="nt-ctl">' + sw('routine', cfg.routine) + '</div></div>' +
      '<div class="nt-row"><div>Reminders &amp; bills<small>One alert each if still open on the day</small></div><div class="nt-ctl">' + sel('remindersTime', cfg.remindersTime, MIDDAY) + sw('reminders', cfg.reminders) + '</div></div>' +
      '<div class="nt-row"><div>Internship<small>Follow-ups, tasks due, Friday log, prep behind (Sundays)</small></div><div class="nt-ctl">' + sw('internship', cfg.internship) + '</div></div>' +
      '<div class="nt-row"><div>All notifications<small>Quiet 10:30 PM – 6:30 AM except events</small></div><div class="nt-ctl">' + sw('enabled', cfg.enabled) + '</div></div>';
  }

  /* ---------- data ---------- */
  function connect() {
    var c = window.claude; if (!c || !c.use) return;
    c.use('db').then(function (db) {
      if (!db) return; DB = db;
      DB.doc('config/notify').onSnapshot(function (s) { cfg = Object.assign({}, DEFAULTS, s.exists ? s.data() : {}); render(); }, function () {});
      DB.collection('push').onSnapshot(function (s) { devices = s.docs.map(function (d) { var o = d.data() || {}; o.id = d.id; return o; }); render(); }, function () {});
      checkMine();
    }).catch(function () {});
  }
  async function checkMine() {
    if (!canPush) { render(); return; }
    try {
      var reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      myId = sub && Notification.permission === 'granted' ? await sha(sub.endpoint) : null;
      if (sub && myId && DB) {   // keep this device's saved subscription current (iOS can rotate it)
        var j = sub.toJSON(); DB.doc('push/' + myId).set({ endpoint: j.endpoint, keys: j.keys, device: isIOS ? 'iPhone' : 'Browser', ua: navigator.userAgent.slice(0, 140), updated: new Date().toISOString() }, { merge: true }).catch(function () {});
      }
    } catch (e) { myId = null; }
    render();
  }
  async function vapidKey() {
    var s = await DB.doc('config/vapid').get();
    if (s.exists && s.data().publicKey) return s.data().publicKey;
    var kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    var jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
    var pub = new Uint8Array(65); pub[0] = 4; pub.set(unb64url(jwk.x), 1); pub.set(unb64url(jwk.y), 33);
    var publicKey = b64url(pub);
    await DB.doc('config/vapid').set({ publicKey: publicKey, privateKey: jwk.d, created: new Date().toISOString() });
    return publicKey;
  }
  async function turnOn() {
    if (!DB) { msg = 'Sign in to AURA first.'; render(); return; }
    busy = true; msg = 'Asking for permission…'; render();
    try {
      var perm = await Notification.requestPermission();
      if (perm !== 'granted') { msg = perm === 'denied' ? 'Notifications were blocked. You can allow them later in Settings.' : 'Permission wasn’t given.'; busy = false; render(); return; }
      var reg = await navigator.serviceWorker.ready;
      var key = await vapidKey();
      var sub = await reg.pushManager.getSubscription();
      if (sub) { try { await sub.unsubscribe(); } catch (e) {} }
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64url(key) });
      var j = sub.toJSON(); myId = await sha(j.endpoint);
      await DB.doc('push/' + myId).set({ endpoint: j.endpoint, keys: j.keys, device: isIOS ? 'iPhone' : 'Browser', ua: navigator.userAgent.slice(0, 140), created: new Date().toISOString() });
      if (!cfg.enabled) await save({ enabled: true });
      await DB.doc('config/notifytest').set({ requested: new Date().toISOString() });
      msg = 'On! A test alert will arrive within about 10 minutes.';
    } catch (e) { msg = 'Couldn’t turn on: ' + (e && e.message || e); }
    busy = false; render();
  }
  async function turnOff() {
    try { var reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
    if (DB && myId) await DB.doc('push/' + myId).delete().catch(function () {});
    myId = null; msg = 'Turned off on this device.'; render();
  }
  function save(patch) { Object.assign(cfg, patch); render(); if (DB) return DB.doc('config/notify').set(Object.assign({}, cfg, { updated: new Date().toISOString() })).catch(function () {}); }

  card.addEventListener('click', function (e) {
    var b = e.target.closest('[data-nta]'); if (!b) return;
    var a = b.dataset.nta;
    if (a === 'on') turnOn();
    else if (a === 'off') turnOff();
    else if (a === 'test' && DB) { DB.doc('config/notifytest').set({ requested: new Date().toISOString() }).then(function () { msg = 'Test requested. It arrives within about 10 minutes.'; render(); }); }
  });
  card.addEventListener('change', function (e) {
    var el = e.target.closest('[data-nt]'); if (!el) return;
    var k = el.dataset.nt, p = {};
    p[k] = el.type === 'checkbox' ? el.checked : (k === 'leadMin' ? Number(el.value) : el.value);
    save(p);
  });

  window.AuraNotify = { makeKeys: function () { return vapidKey(); }, settings: function () { return cfg; } };   // for troubleshooting
  render();
  connect();
})();
