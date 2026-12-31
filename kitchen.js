/* ===== AURA · Kitchen (V1, parts A + B: core + recipe reading) =====
   Save recipe links, keep a private cookbook, pick this week's two meals, tick what you already have
   (shared between both meals), and get a grocery list that updates by itself.
   Data (your account only):
     krecipes/<id>          one saved recipe: original link + what you or the source say it contains
     kplans/<planId>        one weekly plan: the two meal slots, Mon–Fri or Mon–Sat, status
     klines/<planId>__<key> one grocery line for one plan: have / removed / note (and name+category for extras)
     state/kitchen          which plan is active, and your Kitchen settings
   Checks live only on klines of ONE plan, so a new week always starts empty and old weeks never change.
   Nothing here invents ingredients: a link with no ingredients stays "Link saved only" until you add them. */
(function () {
  'use strict';
  var tabs = document.getElementById('tabs');
  if (!tabs || document.getElementById('v-kitchen')) return;

  /* ---------- tab + panel (right after Today; Mike can drag it anywhere) ---------- */
  var btn = document.createElement('button');
  btn.setAttribute('role', 'tab'); btn.dataset.v = 'kitchen'; btn.setAttribute('aria-selected', 'false');
  btn.innerHTML = 'Kitchen <span class="n" id="c-kitchen"></span>';
  var todayBtn = tabs.querySelector('button[data-v="today"]');
  tabs.insertBefore(btn, todayBtn ? todayBtn.nextSibling : tabs.firstChild);
  var sec = document.createElement('section');
  sec.className = 'panel'; sec.id = 'v-kitchen'; sec.hidden = true;
  var todayP = document.getElementById('v-today');
  (todayP && todayP.parentNode ? todayP.parentNode : document.body).insertBefore(sec, todayP ? todayP.nextSibling : null);

  var css = document.createElement('style'); css.id = 'kitchen-css';
  css.textContent = [
    '#v-kitchen{--k-acc:#6a3fd1}',
    '#v-kitchen .k-top h1{margin:0;font-size:22px;letter-spacing:-.01em}',
    '#v-kitchen .k-save{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}',
    '#v-kitchen input,#v-kitchen textarea,#v-kitchen select,.k-sheet input,.k-sheet textarea,.k-sheet select{font:inherit;font-size:15px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:11px 12px;min-width:0;box-sizing:border-box}',
    '#v-kitchen .k-save input{flex:1 1 260px}',
    '.k-btn{font-family:var(--mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;min-height:44px;padding:0 15px;border-radius:10px;border:1px solid rgba(106,63,209,.45);color:#6a3fd1;background:rgba(106,63,209,.06);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;white-space:nowrap}',
    '.k-btn.go{color:#fff;border-color:transparent;background:linear-gradient(180deg,#e0067f,#8b5cf6)}',
    '.k-btn.ghost{border-color:var(--line);color:var(--ink-2);background:transparent}',
    '.k-btn.sm{min-height:36px;padding:0 11px;font-size:10px}',
    '.k-btn.bad{color:var(--crit);border-color:rgba(196,43,66,.45);background:rgba(196,43,66,.05)}',
    '.k-btn[disabled]{opacity:.45;cursor:default}',
    '#v-kitchen .k-msg{font-size:13px;margin-top:8px;color:var(--ink-2)}#v-kitchen .k-msg.bad{color:var(--crit)}#v-kitchen .k-msg.good{color:var(--good)}',
    '#v-kitchen .k-seg{display:flex;gap:6px;margin:16px 0 12px;flex-wrap:wrap}',
    '#v-kitchen .k-seg button{font-family:var(--mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--ink-2);cursor:pointer}',
    '#v-kitchen .k-seg button[aria-pressed="true"]{border-color:rgba(214,4,122,.5);color:var(--ink);background:linear-gradient(90deg,rgba(224,6,127,.08),rgba(139,92,246,.08))}',
    '#v-kitchen .k-meals{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:14px}',
    '#v-kitchen .k-meal{padding:16px 18px}',
    '#v-kitchen .k-empty-slot{width:100%;min-height:150px;border:1.5px dashed var(--line);border-radius:14px;background:transparent;color:var(--ink-2);font:inherit;font-size:15px;cursor:pointer}',
    '#v-kitchen .k-empty-slot:hover{border-color:rgba(214,4,122,.45);color:var(--ink)}',
    '.k-mhead{display:flex;gap:12px;align-items:flex-start}',
    '.k-thumb{width:64px;height:64px;border-radius:10px;object-fit:cover;flex:none;background:var(--panel-2)}',
    '.k-mtitle{font-size:17px;font-weight:600;line-height:1.25}',
    '.k-sub{font-size:12.5px;color:var(--ink-3);margin-top:3px}',
    '.k-tag{display:inline-block;font-family:var(--mono);font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;padding:3px 7px;border-radius:6px;border:1px solid var(--line);color:var(--ink-2);margin:6px 6px 0 0}',
    '.k-tag.warn{color:var(--warn);border-color:rgba(180,83,9,.45)}.k-tag.good{color:var(--good);border-color:rgba(24,121,78,.45)}.k-tag.acc{color:#6a3fd1;border-color:rgba(106,63,209,.45)}',
    '.k-hint{font-size:13px;color:var(--ink-2);margin:14px 0 6px;font-weight:500}',
    '.k-ing{display:flex;align-items:center;gap:12px;min-height:48px;padding:4px 2px;border-top:1px solid var(--line-3);cursor:pointer;user-select:none}',
    '.k-ing:first-of-type{border-top:none}',
    '.k-ing input{width:24px;height:24px;flex:none;accent-color:#18794e;margin:0}',
    '.k-ing .nm{font-size:15px;line-height:1.3}.k-ing .amt{font-size:12px;color:var(--ink-3)}',
    '.k-ing.have .nm{text-decoration:line-through;color:var(--ink-3)}',
    '.k-both{font-family:var(--mono);font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:#6a3fd1;margin-left:6px;white-space:nowrap}',
    '.k-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}',
    '.k-steps{margin:8px 0 0;padding-left:20px;font-size:14px;line-height:1.5}',
    '.k-row{display:flex;align-items:center;gap:10px;min-height:52px;border-top:1px solid var(--line-3);padding:4px 0}',
    '.k-row:first-child{border-top:none}',
    '.k-row .main{flex:1;min-width:0}',
    '.k-row .nm{font-size:15px}.k-row .meta{font-size:12px;color:var(--ink-3);margin-top:2px}',
    '.k-row .note{font-size:12.5px;color:#6a3fd1;margin-top:3px}',
    '.k-ibtn{min-width:40px;min-height:40px;border-radius:10px;border:1px solid var(--line-3);background:transparent;color:var(--ink-2);cursor:pointer;font-size:12px;font-family:var(--mono);letter-spacing:.04em}',
    '.k-ibtn:hover{color:var(--ink);border-color:var(--line)}',
    '.k-cat{font-family:var(--mono);font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-3);margin:16px 0 4px}',
    '.k-sum{font-size:13px;color:var(--ink-2)}',
    '.k-sum b{color:var(--ink)}',
    '.k-tools{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}',
    '.k-recipes{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}',
    '.k-rc{padding:14px 16px}',
    '.k-filters{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}',
    '.k-filters button{min-height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--line-3);background:transparent;color:var(--ink-2);font-size:13px;cursor:pointer}',
    '.k-filters button[aria-pressed="true"]{border-color:rgba(106,63,209,.5);color:#6a3fd1}',
    '.k-fold{margin-top:14px;font-size:13px;color:var(--ink-3)}',
    '.k-fold summary{cursor:pointer;min-height:40px;display:flex;align-items:center}',
    '.k-sheet-bg{position:fixed;inset:0;background:rgba(40,20,50,.35);z-index:950;display:flex;align-items:flex-end;justify-content:center}',
    '@media (min-width:700px){.k-sheet-bg{align-items:center}}',
    '.k-sheet{background:var(--panel);width:min(620px,100%);max-height:88vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px 18px calc(22px + env(safe-area-inset-bottom));box-sizing:border-box;box-shadow:0 -10px 40px -20px rgba(60,20,80,.5)}',
    '@media (min-width:700px){.k-sheet{border-radius:18px}}',
    '.k-sheet h3{margin:0 0 12px;font-size:18px}',
    '.k-sheet label{display:block;font-size:12.5px;color:var(--ink-2);margin:12px 0 5px}',
    '.k-sheet input,.k-sheet textarea,.k-sheet select{width:100%}',
    '.k-sheet textarea{min-height:90px;resize:vertical}',
    '.k-sheet .k-foot{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px}',
    '.k-erow{display:grid;grid-template-columns:1fr 110px 40px;gap:6px;align-items:center;margin-top:6px}',
    '.k-erow .src{grid-column:1/-1;font-size:11px;color:var(--ink-3);margin-top:-2px}',
    '.k-pick{display:flex;gap:10px;align-items:center;width:100%;text-align:left;min-height:56px;border:1px solid var(--line-3);border-radius:12px;background:transparent;padding:8px 10px;margin-top:8px;cursor:pointer;font:inherit;color:var(--ink)}',
    '.k-pick:hover{border-color:rgba(106,63,209,.45)}',
    '.k-toast{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#24142e;color:#fff;border-radius:12px;padding:10px 12px 10px 16px;display:flex;gap:12px;align-items:center;z-index:960;font-size:14px;box-shadow:0 10px 30px -10px rgba(0,0,0,.5);max-width:92vw}',
    '.k-toast button{background:transparent;border:1px solid rgba(255,255,255,.4);color:#fff;border-radius:8px;min-height:36px;padding:0 12px;cursor:pointer;font-family:var(--mono);font-size:10.5px;letter-spacing:.08em;text-transform:uppercase}',
    '#k-todaycard .k-tdrow{display:flex;justify-content:space-between;gap:10px;align-items:center;cursor:pointer}',
    '#k-todaycard .k-tdm{font-size:15px;font-weight:600}',
    '.k-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { try { var x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'http:') ? x.toString() : ''; } catch (e) { return ''; } }
  function rid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function nowIso() { return new Date().toISOString(); }
  function niceDate(iso) { if (!iso) return ''; var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function list(snap) { return snap.docs.map(function (d) { var o = d.data() || {}; o.id = d.id; return o; }); }

  /* Recipe link: check it, name the platform, and make an id that spots the same link saved twice. */
  function checkLink(raw) {
    var s = String(raw || '').trim();
    if (!s) return { err: 'Paste a link first.' };
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    if (s.length > 2000) return { err: 'That link is too long.' };
    var u; try { u = new URL(s); } catch (e) { return { err: 'That doesn\u2019t look like a link.' }; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return { err: 'Only web links (https://) can be saved.' };
    var host = u.hostname.toLowerCase();
    if (host === 'localhost' || /^[\d.]+$/.test(host) || host.indexOf(':') >= 0 || /\.(local|internal|lan)$/.test(host) || host.indexOf('.') < 0) return { err: 'That isn\u2019t a public website link.' };
    if (u.username || u.password) return { err: 'Links with a username or password can\u2019t be saved.' };
    var h = host.replace(/^(www\.|m\.|mobile\.)/, ''), path = u.pathname.replace(/\/+$/, ''), m, plat = 'Website', key;
    if (/(^|\.)tiktok\.com$/.test(h)) { plat = 'TikTok'; m = path.match(/\/video\/(\d+)/) || path.match(/\/photo\/(\d+)/); key = m ? 'tiktok:' + m[1] : 'tiktok:' + h + path; }
    else if (/(^|\.)instagram\.com$/.test(h)) { plat = 'Instagram'; m = path.match(/\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/); key = m ? 'instagram:' + m[1] : 'instagram:' + path; }
    else if (h === 'youtu.be' || /(^|\.)youtube\.com$/.test(h)) {
      plat = 'YouTube';
      var vid = h === 'youtu.be' ? path.slice(1) : (u.searchParams.get('v') || ((path.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]+)/) || [])[1]));
      key = vid ? 'youtube:' + vid : 'youtube:' + path;
    } else { key = 'web:' + h + path.toLowerCase(); }
    return { url: u.toString(), platform: plat, key: key };
  }

  /* A first name for a website recipe from its address ("/honey-garlic-chicken/" → "Honey garlic chicken"). Videos get none. */
  function titleFromUrl(c) {
    if (c.platform !== 'Website') return '';
    try { var seg = new URL(c.url).pathname.split('/').filter(Boolean).pop() || ''; seg = decodeURIComponent(seg).replace(/\.[a-z]+$/i, '').replace(/[-_]+/g, ' ').replace(/\b\d{3,}\b/g, '').trim();
      return /[a-z]{3}/i.test(seg) ? (seg.charAt(0).toUpperCase() + seg.slice(1)).slice(0, 100) : ''; } catch (e) { return ''; }
  }
  /* Ingredient names → one id, so "chicken breasts" and "chicken breast" match, but
     garlic ≠ garlic powder, onion ≠ onion powder, ginger ≠ ground ginger, thighs ≠ breasts. */
  var DROP = { fresh: 1, freshly: 1, chopped: 1, minced: 1, diced: 1, sliced: 1, large: 1, small: 1, medium: 1, boneless: 1, skinless: 1, clove: 1, cloves: 1, finely: 1, roughly: 1, of: 1, about: 1, optional: 1, to: 0, crushed: 0 };
  var KEEP_S = { hummus: 1, couscous: 1, asparagus: 1, molasses: 1, swiss: 1, citrus: 1, bass: 1, grass: 1, lemongrass: 1, brussels: 1, hibiscus: 1, octopus: 1, swiss_: 1 };
  function single(w) {
    if (w.length <= 3 || KEEP_S[w]) return w;
    if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
    if (/oes$/.test(w)) return w.slice(0, -2);
    if (/(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
    if (/[^s]s$/.test(w)) return w.slice(0, -1);
    return w;
  }
  function canon(name) {
    var s = String(name || '').toLowerCase().replace(/\([^)]*\)/g, ' ').split(',')[0].replace(/[^a-z\s'-]/g, ' ');
    var w = s.split(/\s+/).filter(function (x) { return x && !DROP[x]; }).map(single);
    return w.join(' ').trim();
  }
  function slug(c) { return c.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'item'; }

  var UNITS = 'cups?|c\\.|tablespoons?|tbsps?|tbs|tsps?|teaspoons?|lbs?|pounds?|oz|ounces?|g|grams?|kg|ml|l|liters?|litres?|cloves?|cans?|jars?|packages?|pkgs?|packets?|pinch(?:es)?|dash(?:es)?|bunch(?:es)?|heads?|slices?|sticks?|handfuls?|sprigs?|pieces?|fillets?|bags?|boxes?|bottles?';
  var AMT_RE = new RegExp('^\\s*((?:[\\d\u00bc\u00bd\u00be\u2153\u2154\u215b]+(?:[\\s./-]+[\\d\u00bc\u00bd\u00be\u2153\u2154\u215b]+)*)\\s*(?:(?:' + UNITS + ')\\b\\.?)?(?:\\s+of)?|(?:a\\s+)?(?:pinch|dash|handful|splash|drizzle)\\s+of)\\s+(.+)$', 'i');
  /* Turn typed or dictated text into ingredient rows. One per line, or a comma list:
     "Chicken breast, broccoli, rice, honey, soy sauce and garlic powder" → 6 rows. */
  function parseIngredients(text) {
    var lines = String(text || '').split(/\n+/).map(function (l) { return l.replace(/^[\s\-*\u2022\u2013\d]+[.)]\s+/, '').replace(/^[\s\-*\u2022\u2013]+/, '').trim(); }).filter(Boolean);
    if (lines.length === 1 && lines[0].indexOf(',') >= 0) lines = lines[0].split(/,|\s+and\s+(?=[^,]*$)/i).map(function (x) { return x.replace(/^\s*and\s+/i, '').trim(); }).filter(Boolean);
    return lines.slice(0, 80).map(function (l) {
      var m = l.match(AMT_RE), amount = '', name = l;
      if (m) { amount = m[1].trim(); name = m[2].trim(); }
      name = name.replace(/\.$/, '').slice(0, 120); name = name.charAt(0).toUpperCase() + name.slice(1);
      return { id: rid(), name: name, amount: amount.slice(0, 40), src: 'mike' };
    }).filter(function (r) { return canon(r.name); });
  }

  var CATS = [
    ['Meat & seafood', /\b(chicken|beef|steak|pork|bacon|sausage|turkey|lamb|ham|salmon|shrimp|tuna|fish|cod|tilapia|ground meat|chorizo|prosciutto|meatball)\b/],
    ['Dairy & eggs', /\b(milk|cheese|butter|cream|yogurt|yoghurt|egg|mozzarella|parmesan|cheddar|feta|ricotta|sour cream|half and half)\b/],
    ['Frozen', /\bfrozen\b/],
    ['Seasonings & spices', /\b(salt|pepper|powder|paprika|cumin|oregano|thyme|basil dried|dried|seasoning|chili flake|red pepper flake|cinnamon|nutmeg|turmeric|curry|bay leaf|italian seasoning|cajun|garam masala|spice|bouillon)\b/],
    ['Sauces & condiments', /\b(sauce|ketchup|mayo|mayonnaise|mustard|vinegar|sriracha|hoisin|salsa|dressing|pesto|gochujang|teriyaki|honey|syrup|oil)\b/],
    ['Pasta, rice & grains', /\b(pasta|spaghetti|penne|noodle|rice|quinoa|couscous|oat|flour|bread|tortilla|wrap|bun|ramen|orzo|lasagna|macaroni|panko|breadcrumb)\b/],
    ['Produce', /\b(onion|garlic|ginger|tomato|potato|carrot|celery|pepper|broccoli|spinach|lettuce|kale|cucumber|zucchini|mushroom|lemon|lime|avocado|cilantro|parsley|basil|scallion|green onion|apple|banana|berry|corn|cabbage|bean sprout|jalape|herb|squash|asparagus|cauliflower|shallot)\b/],
    ['Pantry', /\b(can|canned|bean|chickpea|lentil|broth|stock|sugar|tomato paste|coconut milk|peanut butter|nut|seed|cornstarch|baking)\b/],
    ['Household', /\b(soap|detergent|paper towel|foil|wrap|trash bag|sponge|toilet|napkin|dish)\b/]
  ];
  function category(name) {
    var c = canon(name) + ' ' + String(name || '').toLowerCase();
    if (/\b(tomato paste|tomato sauce|coconut milk|chicken broth|chicken stock|beef broth)\b/.test(c)) return 'Pantry';
    if (/\b(garlic powder|onion powder|ground ginger|chili powder)\b/.test(c)) return 'Seasonings & spices';
    for (var i = 0; i < CATS.length; i++) if (CATS[i][1].test(c)) return CATS[i][0];
    return 'Other';
  }
  var CAT_ORDER = ['Produce', 'Meat & seafood', 'Dairy & eggs', 'Frozen', 'Pasta, rice & grains', 'Pantry', 'Seasonings & spices', 'Sauces & condiments', 'Household', 'Other'];

  /* An ingredient goes on the shopping list only if it is confirmed: from the creator, a written source,
     or you. Estimates wait for your OK. */
  function usable(i) { return i && canon(i.name) && (i.src !== 'estimated' || i.approved); }
  function statusOf(r) {
    if (r && busy[r.id]) return { k: 'busy', t: busy[r.id], cls: 'acc' };
    var ings = (r && r.ingredients) || [];
    if (!ings.length) return { k: 'link', t: 'Link saved only', cls: 'warn' };
    if (ings.some(function (i) { return i.src === 'estimated' && !i.approved; })) return { k: 'review', t: 'Needs review', cls: 'warn' };
    if (r.partial) return { k: 'partial', t: 'Partially confirmed', cls: 'acc' };
    return { k: 'ok', t: 'Confirmed', cls: 'good' };
  }

  /* ---------- state ---------- */
  var DB = null, recipes = [], plans = {}, lines = {}, kst = null, ready = { r: 0, p: 0, l: 0, s: 0 };
  var view = 'week', cbFilter = 'all', cbSearch = '', msg = null, openSteps = {}, toastT = null, busy = {};

  function activePlan() { var id = kst && kst.active; return id && plans[id] && plans[id].status === 'active' ? plans[id] : null; }
  function recipe(id) { for (var i = 0; i < recipes.length; i++) if (recipes[i].id === id) return recipes[i]; return null; }
  function lineId(planId, key) { return planId + '__' + key; }
  function lineOf(plan, key) { return (plan && lines[lineId(plan.id, key)]) || null; }

  function connect() {
    var c = window.claude; if (!c || !c.use) return;
    c.use('db').then(function (db) {
      DB = db;
      DB.collection('krecipes').onSnapshot(function (s) { recipes = list(s); ready.r = 1; render(); }, function () {});
      DB.collection('kplans').onSnapshot(function (s) { var o = {}; list(s).forEach(function (p) { o[p.id] = p; }); plans = o; ready.p = 1; render(); }, function () {});
      DB.collection('klines').onSnapshot(function (s) { var o = {}; list(s).forEach(function (l) { o[l.id] = l; }); lines = o; ready.l = 1; render(); }, function () {});
      DB.doc('state/kitchen').onSnapshot(function (s) { kst = s.exists ? (s.data() || {}) : {}; ready.s = 1; render(); }, function () {});
    }).catch(function () {});
  }

  /* Make the week's plan the first time it is needed. One active plan at a time. */
  var making = null;
  function ensurePlan() {
    var p = activePlan(); if (p) return Promise.resolve(p);
    if (making) return making;
    var id = 'w' + rid();
    var plan = { id: id, status: 'active', slots: [null, null], saturday: !!(kst && kst.settings && kst.settings.saturday), createdAt: nowIso() };
    making = DB.doc('kplans/' + id).set(plan).then(function () {
      plans[id] = plan;
      return DB.doc('state/kitchen').set(Object.assign({}, kst || {}, { active: id }));
    }).then(function () { making = null; return plan; }, function (e) { making = null; throw e; });
    return making;
  }

  /* ---------- the grocery list: built from the two meals + extras, every time ---------- */
  function groceries(plan) {
    var groups = {}, order = [];
    if (plan) (plan.slots || []).forEach(function (rid_, si) {
      var r = rid_ && recipe(rid_); if (!r) return;
      (r.ingredients || []).forEach(function (i) {
        if (!usable(i)) return;
        var c = canon(i.name), k = slug(c);
        if (!groups[k]) { groups[k] = { key: k, canon: c, name: i.name, amounts: [], slots: {}, cat: category(i.name) }; order.push(k); }
        groups[k].slots[si] = 1;
        if (i.amount) groups[k].amounts.push(i.amount + (plan.slots[0] && plan.slots[1] && plan.slots[0] !== plan.slots[1] ? ' (' + (r.title || 'meal').slice(0, 24) + ')' : ''));
      });
    });
    var items = order.map(function (k) {
      var g = groups[k], l = lineOf(plan, k) || {};
      return { key: k, name: g.name, cat: g.cat, amounts: g.amounts, both: Object.keys(g.slots).length > 1, have: !!l.have, removed: !!l.removed, note: l.note || '', manual: false };
    });
    if (plan) Object.keys(lines).forEach(function (id) {
      var l = lines[id];
      if (l.plan !== plan.id || !l.manual || l.deleted) return;
      items.push({ key: l.key, name: l.name, cat: l.cat || category(l.name), amounts: [], both: false, have: !!l.have, removed: !!l.removed, note: l.note || '', manual: true });
    });
    return items;
  }
  function needsReview(plan) {
    var out = [];
    if (plan) (plan.slots || []).forEach(function (id) { var r = id && recipe(id); if (r) { var s = statusOf(r); if (s.k === 'link' || s.k === 'review') out.push({ r: r, s: s }); } });
    return out;
  }
  function listText(plan) {
    var items = groceries(plan).filter(function (i) { return !i.have && !i.removed; });
    var by = {}; items.forEach(function (i) { (by[i.cat] = by[i.cat] || []).push(i); });
    var out = ['Grocery list' + (plan ? '' : '')];
    CAT_ORDER.forEach(function (c) { if (!by[c]) return; out.push('', c.toUpperCase()); by[c].forEach(function (i) { out.push('- ' + i.name + (i.note ? ' (' + i.note + ')' : '')); }); });
    return out.join('\n');
  }

  /* ---------- writes ---------- */
  function setLine(plan, key, patch, extra) {
    var id = lineId(plan.id, key), cur = lines[id];
    var data = Object.assign({ plan: plan.id, key: key }, cur || {}, extra || {}, patch, { at: nowIso() });
    delete data.id;
    lines[id] = Object.assign({ id: id }, data); render();
    return DB.doc('klines/' + id).set(data).catch(function () { say('Couldn\u2019t save that change. Check your connection and try again.', 'bad'); });
  }
  function saveRecipe(r) { var d = Object.assign({}, r); delete d.id; return DB.doc('krecipes/' + r.id).set(d); }

  function addRecipeFromLink(raw) {
    var c = checkLink(raw);
    if (c.err) { say(c.err, 'bad'); return; }
    var dup = recipes.filter(function (r) { return r.key === c.key && !r.deleted; })[0];
    if (dup) { sheetDuplicate(dup, c); return; }
    createRecipe(c);
  }
  var creating = {};
  function createRecipe(c, version) {
    var guard = c.key + (version ? ':' + version : '');
    if (creating[guard]) return;   // a double tap or retry never makes two
    creating[guard] = 1;
    var r = { id: 'r' + rid(), url: c.url, key: c.key, platform: c.platform, title: titleFromUrl(c), titleAuto: !!titleFromUrl(c), creator: '', ingredients: [], steps: [], notes: '',
      favorite: false, archived: false, createdAt: nowIso(), version: version || 1 };
    if (!recipe(r.id)) recipes = recipes.concat([r]);
    saveRecipe(r).then(function () {
      var inp = $('k-link'); if (inp) inp.value = '';
      if (r.platform === 'Instagram') { say('Saved. Instagram doesn\u2019t share captions, so add the ingredients (paste, type or dictate) or upload the video.', 'good'); sheetEdit(Object.assign({}, r)); }
      else { say('Saved. Reading the recipe in the background \u2014 you can keep going.', 'good'); readLink(r.id); }
    }, function () { say('Couldn\u2019t save the link. Check your connection and try again.', 'bad'); })
      .then(function () { setTimeout(function () { delete creating[guard]; }, 1500); });
  }

  /* ---------- part B: reading a link or an uploaded video (Supabase function "kitchen-extract") ---------- */
  function readLink(id) {
    var r = recipe(id); if (!r || busy[id]) return;
    if (!window.AuraCloud || !window.AuraCloud.invoke) { say('Recipe reading isn\u2019t available here. Add the ingredients yourself.', 'bad'); return; }
    busy[id] = 'Reading\u2026'; render();
    window.AuraCloud.invoke('kitchen-extract', { url: r.url }).then(function (res) { delete busy[id]; return applyResult(id, res || {}); },
      function () { delete busy[id]; return applyResult(id, { ok: false, note: 'Couldn\u2019t reach the recipe reader. The link is saved; try again later or add the ingredients yourself.' }); });
  }
  function readVideo(id, file) {
    var r = recipe(id); if (!r || busy[id]) return;
    if (!file) return;
    if (!/^video\//.test(file.type || '')) { toast('That file isn\u2019t a video.'); return; }
    if (file.size > 50 * 1024 * 1024) { toast('That video is over 50 MB. Trim it or save a smaller copy.'); return; }
    if (!window.AuraCloud || !window.AuraCloud.upload) { toast('Video upload isn\u2019t available here yet.'); return; }
    var mime = file.type === 'video/x-m4v' ? 'video/mp4' : file.type, ext = (mime.split('/')[1] || 'mp4').replace('quicktime', 'mov');
    busy[id] = 'Uploading video\u2026'; render();
    window.AuraCloud.upload('kitchen-tmp/' + id + '-' + rid() + '.' + ext, file).then(function (up) {
      if (!up || !up.ok) throw new Error((up && up.error) || 'upload failed');
      busy[id] = 'Gemini is watching the video\u2026'; render();
      return window.AuraCloud.invoke('kitchen-extract', { mode: 'video', path: up.path, mime: mime });
    }).then(function (res) { delete busy[id]; return applyResult(id, res || {}, true); },
      function (e) { delete busy[id]; render(); toast('The video couldn\u2019t be uploaded (' + ((e && e.message) || 'error') + '). Nothing else changed.'); });
  }
  /* Put what the reader found next to the recipe. Never overwrites ingredients or steps you already have:
     it only fills empty ones, and a watched video only adds ingredients that aren't there yet. */
  function applyResult(id, res, fromVideo) {
    var r = recipe(id); if (!r) return Promise.resolve();
    var found = [];
    if (res.lines) found = parseIngredients(res.lines.join('\n')).map(function (i) { i.src = 'written'; return i; });
    else if (res.ingredients) found = res.ingredients.map(function (i) { return { id: rid(), name: String(i.name || '').charAt(0).toUpperCase() + String(i.name || '').slice(1), amount: i.amount || '', src: i.src === 'written' ? 'written' : 'creator' }; }).filter(function (i) { return canon(i.name); });
    var out = Object.assign({}, r);
    var src = { at: nowIso(), method: res.method || 'none', watched: !!res.watched, note: res.note || res.error || '', servings: res.servings || '', finalUrl: res.finalUrl || '' };
    if (res.ok) { src.ingredients = found.map(function (i) { return { name: i.name, amount: i.amount }; }); src.steps = res.steps || []; }
    if (res.caption) src.caption = String(res.caption).slice(0, 2000);
    out.source = src;
    if ((!out.title || out.titleAuto) && res.title) { out.title = res.title; out.titleAuto = false; }
    if (!out.creator && res.creator) out.creator = res.creator;
    if (!out.thumb && res.thumb && /^https:\/\//.test(res.thumb)) out.thumb = res.thumb;
    if (res.videoId && /^tiktok:/.test(out.key || '') && !/^tiktok:\d+$/.test(out.key)) {
      var dup = recipes.filter(function (x) { return x.id !== id && x.key === 'tiktok:' + res.videoId && !x.deleted; })[0];
      out.key = 'tiktok:' + res.videoId;
      if (dup) src.note = 'You already saved this video on ' + niceDate(dup.createdAt) + ' (' + (dup.title || 'untitled') + '). ' + src.note;
    }
    var hadIngs = (out.ingredients || []).length, added = 0;
    if (res.ok && found.length) {
      if (!hadIngs) { out.ingredients = found; added = found.length; }
      else if (fromVideo) { var have = {}; out.ingredients.forEach(function (i) { have[canon(i.name)] = 1; }); found.forEach(function (i) { if (!have[canon(i.name)]) { out.ingredients = out.ingredients.concat([i]); have[canon(i.name)] = 1; added++; } }); }
      if (!(out.steps || []).length && (res.steps || []).length) out.steps = res.steps.slice(0, 60);
      out.partial = !!res.partial && !fromVideo && !(r.source && r.source.watched);
      if (res.watched) out.partial = false;
    }
    return saveRecipe(out).then(function () {
      var name = out.title || 'the recipe';
      if (res.ok) toast(added ? 'Found ' + added + ' ingredient' + (added > 1 ? 's' : '') + ' for ' + name + '.' : 'Read ' + name + '. Your own ingredients were kept.');
      else toast((src.note || 'No recipe details found.').slice(0, 140));
    }, function () { toast('Couldn\u2019t save what was found. Try again.'); });
  }
  function pickVideo(id) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'video/*';
    inp.onchange = function () { readVideo(id, inp.files && inp.files[0]); };
    inp.click();
  }
  function provenance(r) {
    var s = r.source; if (!s || !s.note) return '';
    return '<div class="k-sub" style="margin-top:8px">' + esc(s.note) + '</div>';
  }

  function putInWeek(recipeId, slot) {
    return ensurePlan().then(function (plan) {
      var slots = (plan.slots || [null, null]).slice();
      var old = slots[slot];
      slots[slot] = recipeId;
      var p2 = Object.assign({}, plan, { slots: slots }); delete p2.id;
      plans[plan.id] = Object.assign({ id: plan.id }, p2); render();
      return DB.doc('kplans/' + plan.id).set(p2).then(function () { if (old && old !== recipeId) return cleanObsolete(plans[plan.id]); });
    }).then(function () { say('Added to this week.', 'good'); view = 'week'; render(); },
      function () { say('Couldn\u2019t update this week. Try again.', 'bad'); });
  }
  /* After a recipe is replaced: drop ticks and notes for ingredients no meal uses any more.
     Shared ingredients and your own extras stay. */
  function cleanObsolete(plan) {
    var keep = {}; groceries(plan).forEach(function (i) { keep[i.key] = 1; });
    var jobs = [];
    Object.keys(lines).forEach(function (id) { var l = lines[id]; if (l.plan === plan.id && !l.manual && !keep[l.key]) { delete lines[id]; jobs.push(DB.doc('klines/' + id).delete()); } });
    render(); return Promise.all(jobs);
  }
  function addToWeek(recipeId) {
    ensurePlan().then(function (plan) {
      var s = plan.slots || [null, null];
      if (s[0] === recipeId || s[1] === recipeId) { say('That recipe is already in this week.', ''); view = 'week'; render(); return; }
      if (!s[0]) return putInWeek(recipeId, 0);
      if (!s[1]) return putInWeek(recipeId, 1);
      sheetReplace(recipeId, plan);
    });
  }

  /* ---------- small UI pieces ---------- */
  function say(t, cls) { msg = { t: t, c: cls || '' }; render(); clearTimeout(say.t); say.t = setTimeout(function () { msg = null; render(); }, 6000); }
  function toast(text, undoFn) {
    var old = document.querySelector('.k-toast'); if (old) old.remove();
    var t = document.createElement('div'); t.className = 'k-toast'; t.setAttribute('role', 'status');
    t.innerHTML = '<span>' + esc(text) + '</span>' + (undoFn ? '<button type="button">Undo</button>' : '');
    document.body.appendChild(t);
    if (undoFn) t.querySelector('button').onclick = function () { t.remove(); undoFn(); };
    clearTimeout(toastT); toastT = setTimeout(function () { t.remove(); }, 7000);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { toast('Copied.'); }, function () { fallbackCopy(text); });
    fallbackCopy(text);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Copied.'); } catch (e) { toast('Couldn\u2019t copy. Select the text and copy it yourself.'); }
    ta.remove();
  }

  /* ---------- sheets (pop-up panels) ---------- */
  function openSheet(html, onReady) {
    closeSheet();
    var bg = document.createElement('div'); bg.className = 'k-sheet-bg'; bg.id = 'k-sheet-bg';
    bg.innerHTML = '<div class="k-sheet" role="dialog" aria-modal="true">' + html + '</div>';
    bg.addEventListener('click', function (e) { if (e.target === bg) closeSheet(); });
    document.body.appendChild(bg);
    var f = bg.querySelector('input,textarea,button'); if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 40);
    if (onReady) onReady(bg.querySelector('.k-sheet'));
  }
  function closeSheet() { var b = $('k-sheet-bg'); if (b) b.remove(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('k-sheet-bg')) closeSheet(); });

  function sheetDuplicate(r, c) {
    openSheet('<h3>Already in your cookbook</h3><p style="margin:0;font-size:14px">' + esc(r.title || 'This link') + ' was saved on ' + esc(niceDate(r.createdAt)) + '.</p>' +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button><button class="k-btn" data-k="dup-new">Save another version</button><button class="k-btn go" data-k="dup-open">Open it</button></div>',
      function (el) {
        el.querySelector('[data-k="dup-open"]').onclick = function () { closeSheet(); sheetEdit(Object.assign({}, r)); };
        el.querySelector('[data-k="dup-new"]').onclick = function () { closeSheet(); var n = recipes.filter(function (x) { return x.key === r.key; }).length; createRecipe(c, n + 1); };
      });
  }

  function sheetReplace(recipeId, plan) {
    var r = recipe(recipeId);
    var b = function (i) { var x = recipe(plan.slots[i]); return '<button class="k-pick" data-slot="' + i + '"><span><b>' + esc(x ? x.title || 'Untitled recipe' : 'Empty') + '</b><div class="k-sub">Replace this one</div></span></button>'; };
    openSheet('<h3>Both meals are picked</h3><p style="margin:0;font-size:14px">Which one should ' + esc(r ? r.title || 'this recipe' : 'this recipe') + ' replace? Only this week changes.</p>' + b(0) + b(1) +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button></div>',
      function (el) { el.querySelectorAll('[data-slot]').forEach(function (x) { x.onclick = function () { closeSheet(); putInWeek(recipeId, Number(x.dataset.slot)); }; }); });
  }

  function sheetPick(slot) {
    var plan = activePlan(), other = plan && plan.slots ? plan.slots[1 - slot] : null;
    var rs = recipes.filter(function (r) { return !r.archived && !r.deleted && r.id !== other; }).sort(function (a, b) { return (b.createdAt || '') < (a.createdAt || '') ? -1 : 1; });
    function rows(q) {
      q = (q || '').toLowerCase();
      var f = rs.filter(function (r) { return !q || [r.title, r.creator, r.platform].concat((r.ingredients || []).map(function (i) { return i.name; })).join(' ').toLowerCase().indexOf(q) >= 0; });
      return f.length ? f.map(function (r) { var s = statusOf(r); return '<button class="k-pick" data-pick="' + esc(r.id) + '">' + thumb(r) + '<span><b>' + esc(r.title || 'Untitled recipe') + '</b><div class="k-sub">' + esc(r.platform) + ' \u00b7 ' + esc(s.t) + '</div></span></button>'; }).join('')
        : '<div class="k-sub" style="margin-top:12px">' + (rs.length ? 'No recipe matches.' : 'Your cookbook is empty. Paste a recipe link at the top of Kitchen first.') + '</div>';
    }
    openSheet('<h3>Pick meal ' + (slot + 1) + '</h3><input type="search" id="k-pick-q" placeholder="Search your cookbook" autocomplete="off" data-1p-ignore data-lpignore="true"><div id="k-pick-list">' + rows('') + '</div>' +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button></div>',
      function (el) {
        var wire = function () { el.querySelectorAll('[data-pick]').forEach(function (x) { x.onclick = function () { closeSheet(); putInWeek(x.dataset.pick, slot); }; }); };
        el.querySelector('#k-pick-q').oninput = function (e) { el.querySelector('#k-pick-list').innerHTML = rows(e.target.value); wire(); };
        wire();
      });
  }

  /* Edit a recipe: title, creator, ingredients (typed, pasted or dictated), steps, private notes.
     The original link is never changed. Your edits are kept apart from anything a source said. */
  function sheetEdit(r) {
    var ings = (r.ingredients || []).map(function (i) { return Object.assign({}, i); }), startedEmpty = !ings.length, stepsEmpty = !(r.steps || []).length;
    function rowsHtml() {
      if (!ings.length) return '<div class="k-sub" style="margin-top:6px">No ingredients yet.</div>';
      return ings.map(function (i, n) {
        var src = { creator: 'From the creator', written: 'From a written recipe', mike: 'Added by you', estimated: i.approved ? 'Estimate you approved' : 'Estimate \u2014 not on the list until you approve it', missing: 'Missing' }[i.src] || '';
        return '<div class="k-erow"><input aria-label="Ingredient" data-ing="' + n + '" data-f="name" value="' + esc(i.name) + '"><input aria-label="Amount (optional)" placeholder="Amount" data-ing="' + n + '" data-f="amount" value="' + esc(i.amount || '') + '">' +
          '<button class="k-ibtn" type="button" aria-label="Remove ' + esc(i.name) + '" data-del="' + n + '">\u2715</button>' +
          '<div class="src">' + esc(src) + (i.src === 'estimated' && !i.approved ? ' <button class="k-btn sm" type="button" data-ok="' + n + '">Approve</button>' : '') + '</div></div>';
      }).join('');
    }
    openSheet('<h3>' + (r.title ? 'Edit recipe' : 'New recipe') + '</h3>' +
      '<div class="k-sub">' + esc(r.platform) + ' \u00b7 <a href="' + esc(safeUrl(r.url)) + '" target="_blank" rel="noopener noreferrer">' + (r.platform === 'Website' ? 'Open original recipe' : 'Watch original video') + '</a></div>' +
      '<label for="k-e-title">Name</label><input id="k-e-title" value="' + esc(r.title || '') + '" placeholder="e.g. Honey garlic chicken" maxlength="140">' +
      '<label for="k-e-creator">Creator (optional)</label><input id="k-e-creator" value="' + esc(r.creator || '') + '" placeholder="@creator" maxlength="80">' +
      '<label>Ingredients</label><div id="k-e-rows">' + rowsHtml() + '</div>' +
      (r.platform !== 'Website' ? '<div class="k-sub" style="margin-top:10px">Have the video saved? <button class="k-btn sm" type="button" data-k="evid">Upload video</button> Gemini watches it and adds what it finds; the file is deleted after.</div>' : '') +
      '<label for="k-e-add">Add ingredients \u2014 type, paste the caption, or dictate</label><textarea id="k-e-add" placeholder="Chicken breast, broccoli, rice, honey, soy sauce and garlic powder"></textarea>' +
      '<div style="margin-top:6px"><button class="k-btn sm" type="button" data-k="parse">Add these</button></div>' +
      '<label for="k-e-steps">Steps (optional, one per line)</label><textarea id="k-e-steps">' + esc((r.steps || []).join('\n')) + '</textarea>' +
      '<label for="k-e-notes">Private notes (optional)</label><textarea id="k-e-notes" style="min-height:60px">' + esc(r.notes || '') + '</textarea>' +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button><button class="k-btn go" data-k="esave">Save recipe</button></div>',
      function (el) {
        function sync() { el.querySelectorAll('[data-ing]').forEach(function (x) { var i = ings[Number(x.dataset.ing)]; if (i) i[x.dataset.f] = x.value; }); }
        function redraw() { el.querySelector('#k-e-rows').innerHTML = rowsHtml(); wire(); }
        function wire() {
          el.querySelectorAll('[data-del]').forEach(function (x) { x.onclick = function () { sync(); ings.splice(Number(x.dataset.del), 1); redraw(); }; });
          el.querySelectorAll('[data-ok]').forEach(function (x) { x.onclick = function () { sync(); ings[Number(x.dataset.ok)].approved = true; redraw(); }; });
          el.querySelectorAll('[data-ing][data-f="name"]').forEach(function (x) { x.onchange = function () { var i = ings[Number(x.dataset.ing)]; if (i && i.src !== 'mike') { i.src = 'mike'; i.approved = true; } }; });
        }
        wire();
        var ev = el.querySelector('[data-k="evid"]'); if (ev) ev.onclick = function () { closeSheet(); pickVideo(r.id); };
        el.querySelector('[data-k="parse"]').onclick = function () {
          sync(); var ta = el.querySelector('#k-e-add'), add = parseIngredients(ta.value);
          if (!add.length) { ta.focus(); return; }
          ings = ings.concat(add); ta.value = ''; redraw();
        };
        el.querySelector('[data-k="esave"]').onclick = function () {
          sync();
          var pending = parseIngredients(el.querySelector('#k-e-add').value); if (pending.length) ings = ings.concat(pending);
          var t = el.querySelector('#k-e-title').value.trim(), live = recipe(r.id) || r;
          if (startedEmpty && !ings.length && (live.ingredients || []).length) ings = live.ingredients.map(function (i) { return Object.assign({}, i); });
          var stepTxt = el.querySelector('#k-e-steps').value;
          if (stepsEmpty && !stepTxt.trim() && (live.steps || []).length) stepTxt = live.steps.join('\n');
          r = Object.assign({}, live, { title: r.title || live.title, creator: r.creator || live.creator });
          var out = Object.assign({}, r, {
            title: t || r.title || '', creator: el.querySelector('#k-e-creator').value.trim().slice(0, 80) || r.creator || '',
            ingredients: ings.filter(function (i) { return canon(i.name); }).map(function (i) { return { id: i.id || rid(), name: String(i.name).trim().slice(0, 120), amount: String(i.amount || '').trim().slice(0, 40), src: i.src || 'mike', approved: i.src === 'estimated' ? !!i.approved : undefined }; }),
            steps: stepTxt.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 60),
            notes: el.querySelector('#k-e-notes').value.slice(0, 4000), edited: true, updatedAt: nowIso(), titleAuto: !!(r.titleAuto && (!t || t === r.title))
          });
          out.ingredients.forEach(function (i) { if (i.approved === undefined) delete i.approved; });
          var b = el.querySelector('[data-k="esave"]'); b.disabled = true;
          saveRecipe(out).then(function () { closeSheet(); toast('Recipe saved.'); }, function () { b.disabled = false; say('Couldn\u2019t save the recipe. Try again.', 'bad'); });
        };
      });
  }

  function sheetAddItem() {
    var plan = activePlan();
    openSheet('<h3>Add to the grocery list</h3><label for="k-a-name">Item</label><input id="k-a-name" placeholder="e.g. Dish soap" maxlength="80">' +
      '<label for="k-a-note">Note (optional)</label><input id="k-a-note" placeholder="e.g. Buy three boxes if on sale" maxlength="140">' +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button><button class="k-btn go" data-k="add">Add</button></div>',
      function (el) {
        var go = function () {
          var n = el.querySelector('#k-a-name').value.trim(); if (!n) { el.querySelector('#k-a-name').focus(); return; }
          var note = el.querySelector('#k-a-note').value.trim();
          ensurePlan().then(function (p) {
            var c = canon(n), dupe = groceries(p).filter(function (i) { return canon(i.name) === c && !i.removed; })[0];
            closeSheet();
            if (dupe) { if (dupe.have) setLine(p, dupe.key, { have: false }); toast(dupe.name + ' is already on the list.'); return; }
            var key = 'm-' + slug(c);
            setLine(p, key, { manual: true, name: n.slice(0, 80), cat: category(n), note: note.slice(0, 140), have: false, removed: false, deleted: false });
            toast('Added ' + n + '.');
          });
        };
        el.querySelector('[data-k="add"]').onclick = go;
        el.querySelector('#k-a-note').onkeydown = el.querySelector('#k-a-name').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } };
      });
    void plan;
  }
  function sheetNote(item) {
    var plan = activePlan(); if (!plan) return;
    openSheet('<h3>Note for ' + esc(item.name) + '</h3><input id="k-n" value="' + esc(item.note) + '" placeholder="e.g. Get the family pack" maxlength="140">' +
      '<div class="k-sub" style="margin-top:6px">Shared with whoever has this week\u2019s list. Only for this week.</div>' +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button>' + (item.note ? '<button class="k-btn ghost" data-k="clear">Clear note</button>' : '') + '<button class="k-btn go" data-k="nsave">Save note</button></div>',
      function (el) {
        var save = function (v) { closeSheet(); setLine(plan, item.key, { note: String(v || '').trim().slice(0, 140) }); };
        el.querySelector('[data-k="nsave"]').onclick = function () { save(el.querySelector('#k-n').value); };
        var c = el.querySelector('[data-k="clear"]'); if (c) c.onclick = function () { save(''); };
        el.querySelector('#k-n').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); save(e.target.value); } };
      });
  }
  function confirmSheet(title, body, label, fn) {
    openSheet('<h3>' + esc(title) + '</h3><p style="margin:0;font-size:14px">' + esc(body) + '</p><div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button><button class="k-btn bad" data-k="yes">' + esc(label) + '</button></div>',
      function (el) { el.querySelector('[data-k="yes"]').onclick = function () { closeSheet(); fn(); }; });
  }

  /* ---------- render ---------- */
  function readBtns(r) {
    if (busy[r.id]) return '';
    var b = '';
    if (r.platform !== 'Instagram' && statusOf(r).k === 'link') b += '<button class="k-btn sm ghost" data-k="read" data-id="' + esc(r.id) + '">Read link again</button>';
    if (r.platform !== 'Website' && !(r.source && r.source.watched)) b += '<button class="k-btn sm ghost" data-k="vid" data-id="' + esc(r.id) + '">Upload video</button>';
    return b;
  }
  function thumb(r) { var s = r.thumb && safeUrl(r.thumb); return s ? '<img class="k-thumb" src="' + esc(s) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : ''; }
  function origLink(r, cls) {
    var u = safeUrl(r.url); if (!u) return '';
    return '<a class="k-btn ' + (cls || 'sm') + '" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + (r.platform === 'Website' ? 'Open original recipe' : 'Watch original video') + '</a>';
  }

  function mealCard(plan, slot, items) {
    var id = plan && plan.slots ? plan.slots[slot] : null, r = id && recipe(id);
    if (!r) return '<div class="card k-meal"><button class="k-empty-slot" data-k="pick" data-slot="' + slot + '">+ Pick meal ' + (slot + 1) + ' from your cookbook</button></div>';
    var s = statusOf(r), byKey = {}; items.forEach(function (i) { byKey[i.key] = i; });
    var seen = {}, ingHtml = (r.ingredients || []).filter(usable).map(function (i) {
      var k = slug(canon(i.name)); if (seen[k]) return ''; seen[k] = 1;
      var it = byKey[k] || {}, have = !!it.have;
      return '<label class="k-ing' + (have ? ' have' : '') + '"><input type="checkbox" id="k-h-' + slot + '-' + esc(k) + '" data-have="' + esc(k) + '"' + (have ? ' checked' : '') + '><span><span class="nm">' + esc(i.name) + '</span>' +
        (it.both ? '<span class="k-both">Used in both meals</span>' : '') + (i.amount ? '<div class="amt">' + esc(i.amount) + '</div>' : '') + '</span></label>';
    }).join('');
    var pend = (r.ingredients || []).filter(function (i) { return i.src === 'estimated' && !i.approved; }).length;
    return '<div class="card k-meal"><div class="k-mhead">' + thumb(r) + '<div style="flex:1;min-width:0"><div class="k-mtitle">' + esc(r.title || 'Untitled recipe') + '</div>' +
      '<div class="k-sub">' + esc(r.platform) + (r.creator ? ' \u00b7 ' + esc(r.creator) : '') + '</div><span class="k-tag ' + s.cls + '">' + esc(s.t) + '</span></div></div>' +
      '<div class="k-acts">' + origLink(r) + readBtns(r) + '</div>' + provenance(r) +
      (s.k === 'link' ? '<div class="k-msg bad">No ingredients yet, so nothing from this meal is on the grocery list. <button class="k-btn sm" data-k="edit" data-id="' + esc(r.id) + '">Add ingredients</button></div>' : '') +
      (pend ? '<div class="k-msg bad">' + pend + ' estimated ingredient' + (pend > 1 ? 's wait' : ' waits') + ' for your OK before going on the list.</div>' : '') +
      (ingHtml ? '<div class="k-hint">Check everything you already have at home</div>' + ingHtml : '') +
      ((r.steps || []).length ? '<details class="k-fold"' + (openSteps[r.id] ? ' open' : '') + ' data-steps="' + esc(r.id) + '"><summary>Steps (' + r.steps.length + ')</summary><ol class="k-steps">' + r.steps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></details>' : '') +
      (r.notes ? '<div class="k-sub" style="margin-top:10px">Your notes: ' + esc(r.notes) + '</div>' : '') +
      '<div class="k-acts"><button class="k-btn sm ghost" data-k="pick" data-slot="' + slot + '">Change recipe</button><button class="k-btn sm ghost" data-k="edit" data-id="' + esc(r.id) + '">Edit ingredients</button></div></div>';
  }

  function groceryHtml(plan, items) {
    var buy = items.filter(function (i) { return !i.have && !i.removed; }), have = items.filter(function (i) { return i.have && !i.removed; }), gone = items.filter(function (i) { return i.removed; });
    var by = {}; buy.forEach(function (i) { (by[i.cat] = by[i.cat] || []).push(i); });
    var set = (kst && kst.settings) || {}, target = set.target || 100;
    var rows = CAT_ORDER.filter(function (c) { return by[c]; }).map(function (c) {
      return '<div class="k-cat">' + esc(c) + '</div>' + by[c].map(function (i) {
        return '<div class="k-row"><div class="main"><div class="nm">' + esc(i.name) + (i.both ? '<span class="k-both">Both meals</span>' : '') + (i.manual ? '<span class="k-both" style="color:var(--ink-3)">Extra</span>' : '') + '</div>' +
          (i.amounts.length ? '<div class="meta">' + esc(i.amounts.join(' + ')) + '</div>' : '') + (i.note ? '<div class="note">' + esc(i.note) + '</div>' : '') + '</div>' +
          '<button class="k-ibtn" data-k="have" data-key="' + esc(i.key) + '" aria-label="Have ' + esc(i.name) + ' at home">Have</button>' +
          '<button class="k-ibtn" data-k="note" data-key="' + esc(i.key) + '" aria-label="' + (i.note ? 'Edit note for ' : 'Add note for ') + esc(i.name) + '">Note</button>' +
          '<button class="k-ibtn" data-k="rm" data-key="' + esc(i.key) + '" aria-label="Remove ' + esc(i.name) + ' from this week">\u2715</button></div>';
      }).join('');
    }).join('');
    var rev = needsReview(plan);
    return '<div class="card pad">' +
      '<div class="cardhead"><h2>Grocery list</h2><span class="rule"></span></div>' +
      '<div class="k-sum"><b>' + buy.length + '</b> to buy \u00b7 ' + have.length + ' at home \u00b7 ' + items.filter(function (i) { return !i.removed; }).length + ' items in all \u00b7 target about $' + esc(target) + ' incl. fees and tip</div>' +
      (rev.length ? rev.map(function (x) { return '<div class="k-msg bad">' + esc(x.r.title || 'Untitled recipe') + (x.s.k === 'link' ? ' has no ingredients yet, so nothing from it is on this list.' : ' has estimated ingredients waiting for your OK; they aren\u2019t on this list yet.') + '</div>'; }).join('') : '') +
      '<div class="k-tools"><button class="k-btn sm" data-k="add">+ Add item</button><button class="k-btn sm ghost" data-k="copy">Copy list</button><button class="k-btn sm ghost" data-k="share">Share list</button>' +
      '<a class="k-btn sm ghost" href="https://www.instacart.com/" target="_blank" rel="noopener noreferrer">Open Instacart</a></div>' +
      (rows || '<div class="empty">' + (items.length ? 'Nothing left to buy. Everything is at home or removed.' : 'The list fills in by itself when you pick this week\u2019s meals.') + '</div>') +
      (gone.length ? '<details class="k-fold"><summary>Removed this week (' + gone.length + ')</summary>' + gone.map(function (i) { return '<div class="k-row"><div class="main"><div class="nm" style="color:var(--ink-3)">' + esc(i.name) + '</div></div><button class="k-btn sm ghost" data-k="unrm" data-key="' + esc(i.key) + '">Undo</button></div>'; }).join('') + '</details>' : '') +
      (have.length ? '<details class="k-fold"><summary>Already at home (' + have.length + ')</summary>' + have.map(function (i) { return '<div class="k-row"><div class="main"><div class="nm" style="color:var(--ink-3)">' + esc(i.name) + '</div></div><button class="k-btn sm ghost" data-k="need" data-key="' + esc(i.key) + '">Need it</button></div>'; }).join('') + '</details>' : '') +
      '</div>';
  }

  function cookbookHtml() {
    var q = cbSearch.toLowerCase();
    var rs = recipes.filter(function (r) { return !r.deleted && (cbFilter === 'archived' ? r.archived : !r.archived); });
    if (cbFilter === 'fav') rs = rs.filter(function (r) { return r.favorite; });
    if (cbFilter === 'review') rs = rs.filter(function (r) { var k = statusOf(r).k; return k === 'link' || k === 'review'; });
    if (q) rs = rs.filter(function (r) { return [r.title, r.creator, r.platform].concat((r.ingredients || []).map(function (i) { return i.name; })).join(' ').toLowerCase().indexOf(q) >= 0; });
    rs.sort(function (a, b) { return (b.createdAt || '') < (a.createdAt || '') ? -1 : 1; });
    var f = function (k, t) { return '<button data-k="cbf" data-f="' + k + '" aria-pressed="' + (cbFilter === k) + '">' + t + '</button>'; };
    return '<input type="search" id="k-cb-q" value="' + esc(cbSearch) + '" placeholder="Search by name, ingredient, creator or platform" autocomplete="off" data-1p-ignore data-lpignore="true" style="width:100%">' +
      '<div class="k-filters">' + f('all', 'All') + f('fav', 'Favorites') + f('review', 'Needs ingredients') + f('archived', 'Archived') + '</div>' +
      (rs.length ? '<div class="k-recipes">' + rs.map(function (r) {
        var s = statusOf(r);
        return '<div class="card k-rc"><div class="k-mhead">' + thumb(r) + '<div style="flex:1;min-width:0"><div class="k-mtitle" style="font-size:15.5px">' + esc(r.title || 'Untitled recipe') + '</div>' +
          '<div class="k-sub">' + esc(r.platform) + (r.creator ? ' \u00b7 ' + esc(r.creator) : '') + ' \u00b7 saved ' + esc(niceDate(r.createdAt)) + '</div>' +
          '<span class="k-tag ' + s.cls + '">' + esc(s.t) + '</span>' + (r.favorite ? '<span class="k-tag acc">\u2605 Favorite</span>' : '') + '</div></div>' +
          provenance(r) + '<div class="k-acts">' + (r.archived ? '' : '<button class="k-btn sm" data-k="toweek" data-id="' + esc(r.id) + '">Add to this week</button>') + origLink(r) + readBtns(r) +
          '<button class="k-btn sm ghost" data-k="edit" data-id="' + esc(r.id) + '">Edit</button>' +
          '<button class="k-btn sm ghost" data-k="fav" data-id="' + esc(r.id) + '" aria-pressed="' + !!r.favorite + '" aria-label="' + (r.favorite ? 'Remove from favorites' : 'Add to favorites') + '">' + (r.favorite ? '\u2605' : '\u2606') + '</button></div>' +
          '<details class="k-fold" style="margin-top:4px"><summary>More</summary><div class="k-acts" style="margin-top:4px">' +
          '<button class="k-btn sm ghost" data-k="arch" data-id="' + esc(r.id) + '">' + (r.archived ? 'Unarchive' : 'Archive') + '</button>' +
          '<button class="k-btn sm bad" data-k="del" data-id="' + esc(r.id) + '">Delete</button></div></details></div>';
      }).join('') + '</div>' : '<div class="empty">' + (recipes.length ? 'No recipe matches.' : 'No recipes yet. Paste a TikTok, Instagram, YouTube or recipe website link above.') + '</div>');
  }

  function render() {
    renderToday();
    var plan = activePlan(), items = groceries(plan), toBuy = items.filter(function (i) { return !i.have && !i.removed; }).length;
    var cnt = $('c-kitchen'); if (cnt) cnt.textContent = plan && toBuy ? String(toBuy) : '';
    if (sec.hidden && !$('k-sheet-bg')) { sec.dataset.stale = '1'; return; }
    var act = document.activeElement, keepId = act && act.id && sec.contains(act) ? act.id : null, selS = keepId && act.selectionStart;
    var loading = !(ready.r && ready.p && ready.l && ready.s);
    var seg = function (k, t) { return '<button data-k="view" data-v="' + k + '" aria-pressed="' + (view === k) + '">' + t + '</button>'; };
    var body;
    if (!DB) body = '<div class="empty">Kitchen opens once you\u2019re signed in to AURA.</div>';
    else if (loading) body = '<div class="empty">Loading your kitchen\u2026</div>';
    else if (view === 'cookbook') body = cookbookHtml();
    else if (view === 'list') body = groceryHtml(plan, items);
    else {
      body = '<div class="k-meals">' + mealCard(plan, 0, items) + mealCard(plan, 1, items) + '</div>' +
        '<div class="k-sub" style="margin:10px 2px 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap">Covers lunch and dinner, ' + (plan && plan.saturday ? 'Monday\u2013Saturday' : 'Monday\u2013Friday') +
        (plan ? ' <button class="k-btn sm ghost" data-k="sat">' + (plan.saturday ? 'Switch to Mon\u2013Fri' : 'Switch to Mon\u2013Sat') + '</button>' : '') + '</div>' +
        '<div style="margin-top:14px">' + groceryHtml(plan, items) + '</div>';
    }
    sec.innerHTML = '<div class="card pad k-top"><h1>Kitchen</h1>' +
      '<form class="k-save" id="k-save-form"><label class="k-sr" for="k-link">Recipe link</label><input id="k-link" type="url" inputmode="url" autocomplete="off" data-1p-ignore data-lpignore="true" placeholder="Paste a TikTok, Instagram, YouTube or recipe website link\u2026"><button class="k-btn go" type="submit">Save</button></form>' +
      (msg ? '<div class="k-msg ' + esc(msg.c) + '" role="status">' + esc(msg.t) + '</div>' : '') +
      '<div class="k-seg" role="group" aria-label="Kitchen sections">' + seg('week', 'This week') + seg('list', 'Grocery list' + (plan && toBuy ? ' (' + toBuy + ')' : '')) + seg('cookbook', 'Cookbook (' + recipes.filter(function (r) { return !r.deleted && !r.archived; }).length + ')') + '</div></div>' +
      '<div style="margin-top:14px">' + body + '</div>';
    if (keepId && $(keepId)) { var el = $(keepId); el.focus({ preventScroll: true }); try { if (selS != null) el.setSelectionRange(selS, selS); } catch (e) {} }
    var ln = $('k-link'); if (ln && render.linkVal) { ln.value = render.linkVal; }
  }

  function renderToday() {
    var t = $('v-today'); if (!t) return;
    var card = $('k-todaycard');
    if (!card) { card = document.createElement('div'); card.id = 'k-todaycard'; card.className = 'card pad sec'; card.hidden = true; var anchor = $('in-todaycard') || $('money-summary'); t.insertBefore(card, anchor ? anchor.nextSibling : null); }
    var plan = activePlan(), names = plan ? (plan.slots || []).map(function (id) { var r = id && recipe(id); return r ? (r.title || 'Untitled recipe') : null; }).filter(Boolean) : [];
    if (!names.length) { card.hidden = true; return; }
    var buy = groceries(plan).filter(function (i) { return !i.have && !i.removed; }).length;
    card.hidden = false;
    card.innerHTML = '<div class="cardhead"><h2>This week\u2019s meals</h2><span class="rule"></span></div><div class="k-tdrow" data-k="open" role="link" tabindex="0" title="Open Kitchen"><div>' +
      names.map(function (n) { return '<div class="k-tdm">' + esc(n) + '</div>'; }).join('') + '</div><div class="k-sub">' + (buy ? buy + ' to buy' : 'Nothing left to buy') + '</div></div>';
  }

  /* ---------- events ---------- */
  function goKitchen() { var b = tabs.querySelector('button[data-v="kitchen"]'); if (b) b.click(); }
  document.addEventListener('click', function (e) {
    var tc = e.target.closest('#k-todaycard [data-k="open"]'); if (tc) { view = 'week'; goKitchen(); return; }
    if (e.target.closest('[data-k="close"]') && e.target.closest('.k-sheet')) { closeSheet(); return; }
    var b = e.target.closest('#v-kitchen [data-k]'); if (!b) return;
    var k = b.dataset.k, plan = activePlan(), id = b.dataset.id, r = id && recipe(id);
    if (k === 'view') { view = b.dataset.v; render(); return; }
    if (k === 'pick') { sheetPick(Number(b.dataset.slot)); return; }
    if (k === 'edit' && r) { sheetEdit(Object.assign({}, r)); return; }
    if (k === 'toweek' && r) { addToWeek(r.id); return; }
    if (k === 'read' && r) { readLink(r.id); return; }
    if (k === 'vid' && r) { pickVideo(r.id); return; }
    if (k === 'fav' && r) { saveRecipe(Object.assign({}, r, { favorite: !r.favorite })); return; }
    if (k === 'arch' && r) { saveRecipe(Object.assign({}, r, { archived: !r.archived })); toast(r.archived ? 'Back in your cookbook.' : 'Archived. Find it under Archived.'); return; }
    if (k === 'del' && r) {
      var inUse = plan && (plan.slots || []).indexOf(r.id) >= 0;
      confirmSheet('Delete ' + (r.title || 'this recipe') + '?', 'It\u2019s removed from your cookbook for good' + (inUse ? ' and from this week\u2019s meals' : '') + '. Past weeks keep their record.', 'Delete', function () {
        (inUse ? putInWeekClear(plan, r.id) : Promise.resolve()).then(function () { return DB.doc('krecipes/' + r.id).delete(); }).then(function () { toast('Recipe deleted.'); });
      }); return;
    }
    if (k === 'cbf') { cbFilter = b.dataset.f; render(); return; }
    if (k === 'sat' && plan) { var p2 = Object.assign({}, plan, { saturday: !plan.saturday }); delete p2.id; plans[plan.id] = Object.assign({ id: plan.id }, p2); render(); DB.doc('kplans/' + plan.id).set(p2); return; }
    if (k === 'add') { sheetAddItem(); return; }
    if (k === 'copy') { copyText(listText(plan)); return; }
    if (k === 'share') {
      var txt = listText(plan);
      if (navigator.share) navigator.share({ title: 'Grocery list', text: txt }).catch(function () {}); else copyText(txt);
      return;
    }
    var key = b.dataset.key; if (!key || !plan) return;
    var item = groceries(plan).filter(function (i) { return i.key === key; })[0]; if (!item) return;
    if (k === 'have') { setLine(plan, key, { have: true }); toast(item.name + ' marked as at home.', function () { setLine(plan, key, { have: false }); }); }
    if (k === 'need') setLine(plan, key, { have: false });
    if (k === 'note') sheetNote(item);
    if (k === 'rm') { setLine(plan, key, { removed: true }); toast('Removed ' + item.name + ' for this week.', function () { setLine(plan, key, { removed: false }); }); }
    if (k === 'unrm') setLine(plan, key, { removed: false });
  });
  function putInWeekClear(plan, recipeId) {
    var slots = (plan.slots || []).map(function (x) { return x === recipeId ? null : x; });
    var p2 = Object.assign({}, plan, { slots: slots }); delete p2.id; plans[plan.id] = Object.assign({ id: plan.id }, p2);
    return DB.doc('kplans/' + plan.id).set(p2).then(function () { return cleanObsolete(plans[plan.id]); });
  }
  document.addEventListener('change', function (e) {
    var x = e.target.closest('#v-kitchen input[data-have]'); if (!x) return;
    var plan = activePlan(); if (!plan) return;
    setLine(plan, x.dataset.have, { have: x.checked });
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('#k-todaycard [data-k="open"]')) { e.preventDefault(); view = 'week'; goKitchen(); }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'k-save-form') return;
    e.preventDefault(); var v = $('k-link').value; render.linkVal = ''; addRecipeFromLink(v);
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'k-link') render.linkVal = e.target.value;
    if (e.target.id === 'k-cb-q') { cbSearch = e.target.value; render(); }
  });
  document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.dataset && d.dataset.steps) openSteps[d.dataset.steps] = d.open; }, true);
  new MutationObserver(function () { if (!sec.hidden && sec.dataset.stale) { delete sec.dataset.stale; render(); } }).observe(sec, { attributes: true, attributeFilter: ['hidden'] });

  /* test hooks for the offline checks (no effect in normal use) */
  window.__kitchen = { canon: canon, parseIngredients: parseIngredients, checkLink: checkLink, category: category };

  connect();
  render();
  try { if (localStorage.getItem('pos.view') === 'kitchen' && typeof window.show === 'function') window.show('kitchen'); } catch (e) {}
})();
