/* AURA · menu icons
   Adds a small line icon beside each tab name in the side menu (dark plum, like Mike's picture).
   Only adds the icon: tab order, names, counts and the AURA logo are untouched.
   Tabs that other scripts add later (Kitchen, Opportunities, Internship, Ask Money…) get theirs too. */
(function () {
  'use strict';
  var tabs = document.getElementById('tabs');
  if (!tabs || tabs.dataset.icons) return;
  tabs.dataset.icons = '1';
  var P = {
    today: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h4.5v-5.5h4V20h4.5V9.5"/>',
    opps: '<rect x="3.8" y="7.4" width="12.4" height="4.2" rx="2.1" transform="rotate(-22 10 9.5)"/><rect x="16" y="4.6" width="3.4" height="6.6" rx="1.4" transform="rotate(-22 17.7 7.9)"/><path d="M10.5 12.5 7 20.5M10.5 12.5l3.5 8M10.5 12.5V20.5"/>',
    kitchen: '<path d="M7 17v-3.2A4 4 0 0 1 6.5 6a4.5 4.5 0 0 1 8.5-1.6A4 4 0 0 1 17.5 13.8V17"/><path d="M7 17h10.5v2.3a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z"/>',
    ahead: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M8.5 3.5v4M15.5 3.5v4M4 10h16"/><circle cx="12" cy="14.8" r="1.2" fill="currentColor" stroke="none"/>',
    growth: '<path d="M13.5 3 6 13.5h5.5L10 21l8-11h-5.5z"/>',
    assign: '<path d="M15.5 4.5l4 4L9 19l-5 1 1-5z"/><path d="M13.5 6.5l4 4"/>',
    news: '<path d="M6 4v16M12 3v15M18 5v14"/><rect x="4.3" y="8" width="3.4" height="7" rx=".8"/><rect x="10.3" y="6" width="3.4" height="7" rx=".8"/><rect x="16.3" y="7" width="3.4" height="6" rx=".8"/>',
    inbox: '<path d="M12 3v8.5M8.8 8.3 12 11.5l3.2-3.2"/><path d="M8.5 8.5H6.8L4 13.5V18a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4.5l-2.8-5h-1.7"/><path d="M4 13.5h4.2l1.3 2.3h5l1.3-2.3H20"/>',
    money: '<ellipse cx="15" cy="6.5" rx="5" ry="2.2"/><path d="M10 6.5v6c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2v-6M10 9.5c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2"/><ellipse cx="9" cy="13" rx="5" ry="2.2"/><path d="M4 13v4.8C4 19 6.2 20 9 20s5-1 5-2.2V13M4 15.4c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2"/>',
    askmoney: '<path d="M12 4c4.7 0 8.5 3 8.5 6.8s-3.8 6.8-8.5 6.8c-1 0-2-.1-2.9-.4L5 19.5l1.2-3.6A6.5 6.5 0 0 1 3.5 10.8C3.5 7 7.3 4 12 4z"/><path d="M14 8.3c-.5-.6-1.2-.9-2-.9-1.1 0-2 .6-2 1.5 0 2 4 1 4 3 0 .9-.9 1.5-2 1.5-.9 0-1.7-.4-2.1-1M12 6.4v1M12 13.4v1"/>',
    intern: '<rect x="8" y="3.5" width="8" height="16.5" rx="1"/><path d="M8 11H4.5v9H8M16 11h3.5v9H16M11 20v-3h2v3"/><path d="M10.5 6.5h0M13.5 6.5h0M10.5 9.5h0M13.5 9.5h0M10.5 12.5h0M13.5 12.5h0" stroke-width="2.4"/>'
  };
  function svg(v) {
    return '<svg class="ti" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + P[v] + '</svg>';
  }
  function deco(b) {
    var v = b.dataset.v;
    if (!P[v] || b.querySelector(':scope > svg.ti')) return;
    b.insertAdjacentHTML('afterbegin', svg(v));
    b.classList.add('has-ti');
  }
  var css = document.createElement('style');
  css.textContent = [
    'nav.tabs button.has-ti{justify-content:flex-start !important; gap:12px}',
    'nav.tabs button.has-ti .ti{flex:none; color:#4a1838}',
    'nav.tabs button.has-ti .n{margin-left:auto}'
  ].join('');
  document.head.appendChild(css);
  function all() { tabs.querySelectorAll('button[data-v]').forEach(deco); }
  all();
  new MutationObserver(all).observe(tabs, { childList: true, subtree: true });
})();
