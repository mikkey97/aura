/* AURA · Growth tab
   Workout, Habits, Books and Themes live together under one menu tab, with a switch at the top
   (like Money | Net worth). The four sections are moved here exactly as they are; nothing inside
   them changes. Growth always opens on Workout. Anything that asks for one of the old tabs
   (Studio, search, saved last view) opens Growth on that section instead. */
(function () {
  'use strict';
  var tabs = document.getElementById('tabs');
  if (!tabs || document.getElementById('v-growth') || typeof window.show !== 'function') return;
  var SECS = [['gym', 'Workout'], ['habits', 'Habits'], ['books', 'Books'], ['themes', 'Themes']];
  var IDS = SECS.map(function (s) { return s[0]; });
  var panels = {};
  IDS.forEach(function (v) { panels[v] = document.getElementById('v-' + v); });
  if (IDS.some(function (v) { return !panels[v]; })) return;
  var cur = 'gym';

  /* ---------- menu: one Growth tab where Workout was; the book count moves onto it ---------- */
  var oldBtns = IDS.map(function (v) { return tabs.querySelector('button[data-v="' + v + '"]'); });
  var gb = document.createElement('button');
  gb.type = 'button'; gb.setAttribute('role', 'tab'); gb.dataset.v = 'growth'; gb.setAttribute('aria-selected', 'false');
  gb.appendChild(document.createTextNode('Growth '));
  var count = document.getElementById('c-books');
  if (!count) { count = document.createElement('span'); count.className = 'n'; count.id = 'c-books'; }
  gb.appendChild(count);
  var anchor = oldBtns[0] || oldBtns.filter(Boolean)[0];
  if (anchor) tabs.insertBefore(gb, anchor); else tabs.appendChild(gb);
  oldBtns.forEach(function (b) { if (b) b.remove(); });

  /* a tab order saved before Growth existed: put Growth where the first of its four tabs was */
  var origOrder = window.applyTabOrder;
  if (typeof origOrder === 'function') {
    window.applyTabOrder = function (order) {
      if (Array.isArray(order) && order.indexOf('growth') < 0) {
        var at = -1;
        order.forEach(function (v, i) { if (at < 0 && IDS.indexOf(v) >= 0) at = i; });
        order = order.slice(); order.splice(at < 0 ? order.length : at, 0, 'growth');
      }
      return origOrder(order);
    };
    try { var saved = JSON.parse(localStorage.getItem('pos.tabs') || 'null'); if (saved) window.applyTabOrder(saved); } catch (e) {}
  }

  /* ---------- the Growth page: switch on top, the four sections under it ---------- */
  var sec = document.createElement('section');
  sec.className = 'panel'; sec.id = 'v-growth'; sec.hidden = true;
  var bar = document.createElement('div');
  bar.className = 'gr-switch'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Growth sections');
  bar.innerHTML = SECS.map(function (s) {
    return '<button type="button" data-g="' + s[0] + '" aria-pressed="false">' + s[1] + (s[0] === 'books' ? ' <span class="gr-n" id="gr-books-n"></span>' : '') + '</button>';
  }).join('');
  sec.appendChild(bar);
  panels.gym.parentNode.insertBefore(sec, panels.gym);
  IDS.forEach(function (v) { sec.appendChild(panels[v]); });

  var css = document.createElement('style');
  css.textContent = [
    '.gr-switch{display:flex;gap:4px;background:#f1eefb;border-radius:999px;padding:4px;width:max-content;max-width:100%;overflow-x:auto;scrollbar-width:none;margin:0 0 14px}',
    '.gr-switch::-webkit-scrollbar{display:none}',
    '.gr-switch button{font:inherit;font-weight:700;font-size:13.5px;border:0;background:none;padding:8px 18px;border-radius:999px;color:var(--ink-2);cursor:pointer;white-space:nowrap;flex:none}',
    '.gr-switch button.on{background:#fff;color:#6a3fd1;box-shadow:0 1px 4px rgba(80,50,160,.18)}',
    '.gr-n{font-size:11px;font-weight:800;color:var(--ink-3);margin-left:2px}.gr-n:empty{display:none}',
    '@media(max-width:420px){.gr-switch button{padding:8px 12px;font-size:13px}}'
  ].join('');
  document.head.appendChild(css);

  /* book count on the Books button mirrors the menu badge */
  var bn = document.getElementById('gr-books-n');
  function syncCount() { bn.textContent = count.textContent; }
  syncCount();
  new MutationObserver(syncCount).observe(count, { childList: true, characterData: true, subtree: true });

  var busy = false;
  function setSec(v) {
    cur = IDS.indexOf(v) >= 0 ? v : 'gym';
    busy = true;
    bar.querySelectorAll('button').forEach(function (b) { var on = b.dataset.g === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    IDS.forEach(function (k) { panels[k].hidden = k !== cur; });
    busy = false;
  }
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-g]'); if (!b) return;
    setSec(b.dataset.g);
    try { bar.scrollIntoView({ block: 'nearest' }); } catch (_) {}
  });

  /* show(): Growth always opens on Workout; an old tab name opens Growth on that section */
  var origShow = window.show;
  window.show = function (v) {
    var s = null;
    if (IDS.indexOf(v) >= 0) { s = v; v = 'growth'; } else if (v === 'growth') { s = 'gym'; }
    var r = origShow(v);
    if (v === 'growth') setSec(s);
    return r;
  };

  /* search hides every panel and then puts the current one back; keep the chosen section showing */
  new MutationObserver(function () {
    if (busy || sec.hidden) return;
    if (IDS.some(function (k) { return !panels[k].hidden; })) return;
    setSec(cur);
  }).observe(sec, { attributes: true, attributeFilter: ['hidden'], subtree: true });

  /* page opened on one of the old tabs (or on Growth): open Growth */
  var start = null;
  try { start = (typeof currentView !== 'undefined') ? currentView : null; } catch (e) {}
  if (IDS.indexOf(start) >= 0 || start === 'growth') window.show(start);
  else setSec('gym');
})();

/* load small add-ons (menu icons, DealBook card label) without another change to index.html */
['tab-icons.js', 'dealbook-slot.js', 'aura-fonts.js'].forEach(function (f) { if (document.querySelector('script[src="' + f + '"]')) return; var s = document.createElement('script'); s.src = f; document.body.appendChild(s); });
