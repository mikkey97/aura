/* AURA · DealBook card on Today
   The daily news job files NYT DealBook as its own card (slot "dealbook"). This gives that card its label
   and colour, and puts it right after Morning Brew in the Morning intelligence list. */
(function () {
  'use strict';
  try {
    if (typeof SLOTS === 'undefined' || SLOTS.dealbook) return;
    SLOTS.dealbook = 'DealBook';
    var i = SLOT_ORDER.indexOf('brew');
    SLOT_ORDER.splice(i < 0 ? SLOT_ORDER.length : i + 1, 0, 'dealbook');
    if (typeof PUBLISHERS !== 'undefined') PUBLISHERS.push(['NYT DealBook', 'nytimes.com']);
  } catch (e) { return; }
  var css = document.createElement('style');
  css.textContent = '.slot.s-dealbook{color:#1d3f8f; border-color:rgba(29,63,143,.45); background:rgba(29,63,143,.09)}';
  document.head.appendChild(css);
  try { if (typeof renderBrief === 'function') renderBrief(); } catch (e) {}
})();
