/* AURA type: Playfair Display italic for headings and big numbers. Lists, labels and small text keep IBM Plex.
   The AURA logo is left as it is. */
(function () {
  'use strict';
  var FAMILY = "'Playfair Display', Georgia, 'Times New Roman', serif";
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,400;1,500;1,600;1,700&display=swap';
  document.head.appendChild(link);

  var HEAD = [
    '.heroday', '.bio .who', '.cal-head h2', '.cal-dayttl', '.story h3',
    '#v-gym .wk-groups', '#v-gym .wk-card.open .wk-name b',
    '#v-kitchen .k-top h1', '.k-sheet h3', '#v-opps .op-head h1', '.in-hero .firm',
  ];
  var NUM = [
    '.eq .v', '.eq .ytd', '.astats .v', '.stat .v', '#v-gym .wk-stat .v',
    '#v-opps .op-score b', '.in-count b', '.in-kpi b',
  ];
  var css = HEAD.concat(NUM).join(',') + '{font-family:' + FAMILY + ' !important; font-style:italic !important; letter-spacing:0 !important}' +
    NUM.join(',') + '{font-variant-numeric:lining-nums tabular-nums}';
  var st = document.createElement('style');
  st.id = 'aura-fonts';
  st.textContent = css;
  document.head.appendChild(st);

  /* Money lives in its own shadow root, so it gets the same rule inside it. */
  var MONEY = [
    'h2.section-title', '.drawer-head h3', '.modal-head h3', '.cal-head h3', '.chart-head h3',
    '.center .big', '.node .val', '.big-figure', '.stat b', '.recon .r.end', '.breakdown .total', '.goal .pct', '.compare b', '.bk-grid b',
  ];
  var moneyCss = MONEY.join(',') + '{font-family:' + FAMILY + ' !important; font-style:italic !important; letter-spacing:0 !important; font-variant-numeric:lining-nums tabular-nums}' +
    '.chart-head h3{font-weight:600}';
  function addToMoney() {
    var host = document.getElementById('orbit-host');
    var root = host && host.shadowRoot;
    if (!root) return false;
    if (!root.getElementById('aura-fonts')) {
      var s = document.createElement('style');
      s.id = 'aura-fonts';
      s.textContent = moneyCss;
      root.appendChild(s);
    }
    return true;
  }
  if (!addToMoney()) {
    var tries = 0;
    var t = setInterval(function () { if (addToMoney() || ++tries > 240) clearInterval(t); }, 500);
  }
  /* The Money view can be mounted again; keep the rule there. */
  new MutationObserver(function () { addToMoney(); }).observe(document.body, { childList: true, subtree: false });
})();
