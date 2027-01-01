/* AURA type: Playfair Display italic almost everywhere. The small uppercase labels (IBM Plex Mono), the text
   typed into fields, and the AURA logo keep their own fonts. */
(function () {
  'use strict';
  var FAMILY = "'Playfair Display', Georgia, 'Times New Roman', serif";
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,400;1,500;1,600;1,700&display=swap';
  document.head.appendChild(link);

  /* 'Aura Playfair' is Playfair Display's italic drawn as the regular style, so everything that uses the main
     font turns italic while the upright mono labels stay upright. */
  var CDN = 'https://cdn.jsdelivr.net/npm/@fontsource/playfair-display@5.3.1/files/playfair-display-';
  var EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
  var LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
  var faces = [[400, '100 449'], [500, '450 549'], [600, '550 649'], [700, '650 1000']].map(function (w) {
    return ['latin-ext', 'latin'].map(function (sub) {
      return "@font-face{font-family:'Aura Playfair';font-style:normal;font-display:swap;font-weight:" + w[1] +
        ";src:url(" + CDN + sub + '-' + w[0] + "-italic.woff2) format('woff2');unicode-range:" + (sub === 'latin' ? LAT : EXT) + '}';
    }).join('');
  }).join('');
  var BODY = "'Aura Playfair', 'Playfair Display', Georgia, serif";
  var PLEX = "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

  var HEAD = [
    '.heroday', '.bio .who', '.cal-head h2', '.cal-dayttl', '.story h3',
    '#v-gym .wk-groups', '#v-gym .wk-card.open .wk-name b',
    '#v-kitchen .k-top h1', '.k-sheet h3', '#v-opps .op-head h1', '.in-hero .firm',
  ];
  var NUM = [
    '.eq .v', '.eq .ytd', '.astats .v', '.stat .v', '#v-gym .wk-stat .v',
    '#v-opps .op-score b', '.in-count b', '.in-kpi b',
  ];
  var css = faces + 'html:root{--sans:' + BODY + '}' +
    'input, textarea, select{font-family:' + PLEX + ' !important}' +
    HEAD.concat(NUM).join(',') + '{font-family:' + FAMILY + ' !important; font-style:italic !important; letter-spacing:0 !important}' +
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
  var moneyCss = ':host{--f-body:' + BODY + ' !important; --f-display:' + BODY + ' !important}' +
    '.orbit-root input, .orbit-root textarea, .orbit-root select{font-family:' + PLEX + '}' +
    MONEY.join(',') + '{font-family:' + FAMILY + ' !important; font-style:italic !important; letter-spacing:0 !important; font-variant-numeric:lining-nums tabular-nums}' +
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
