/* ===== AURA · Kitchen (V2: simple cookbook) =====
   Save a meal name + its original link, pick this week's two meals, rewatch the original video,
   remember how each meal went (stars, notes, photos), and share a recipe collection with Line.
   No AI and no paid services: everything here is plain app logic.
   Data (your account only):
     krecipes/<id>          one recipe: the exact link you pasted (url), a normalized key for duplicates, platform, name,
                            optional ingredients + private notes, favorite, archived, shared, addedBy, want.mike
     kplans/<planId>        one week: the two meal slots, Mon–Fri or Mon–Sat, optional spending, active/done, rev
     klines/<planId>__<key> one optional grocery line for ONE week (have / removed / note / extras) → every week starts fresh
     kcooks/<id>            one time you cooked a recipe: date, optional stars, again, notes, photos (+ name and link copied)
     kguest/<recipeId>      Line's "want to try" mark (written only by the share function)
     ksugg/<id>             Line's meal changes (kind "set": a notice with Undo) and older suggestions (written by the share function)
     kshare/link            your Our Kitchen link: the code, its hash (what the server checks), on/off
     state/kitchen          which week is active, and Kitchen settings (names, sharing default, grocery target)
   Older recipes may still carry fields from the earlier "recipe reading" version (source, partial, steps, creator):
   they are kept as they are and simply not shown as warnings any more. */
(function () {
  'use strict';
  var tabs = document.getElementById('tabs');
  if (!tabs || document.getElementById('v-kitchen')) return;

  /* ---------- tab + panel ---------- */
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
    '#v-kitchen .k-eyebrow{font-family:var(--mono);font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-3);margin:14px 0 6px}',
    '#v-kitchen .k-save{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr) auto;gap:8px}',
    '@media (max-width:700px){#v-kitchen .k-save{grid-template-columns:1fr}}',
    '#v-kitchen input,#v-kitchen textarea,#v-kitchen select,.k-sheet input,.k-sheet textarea,.k-sheet select{font:inherit;font-size:16px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:11px 12px;min-width:0;box-sizing:border-box}',
    '.k-btn{font-family:var(--mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;min-height:44px;padding:0 15px;border-radius:10px;border:1px solid rgba(106,63,209,.45);color:#6a3fd1;background:rgba(106,63,209,.06);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;white-space:nowrap}',
    '.k-btn.go{color:#fff;border-color:transparent;background:linear-gradient(180deg,#e0067f,#8b5cf6)}',
    '.k-btn.ghost{border-color:var(--line);color:var(--ink-2);background:transparent}',
    '.k-btn.sm{min-height:38px;padding:0 12px;font-size:10px}',
    '.k-btn.bad{color:var(--crit);border-color:rgba(196,43,66,.45);background:rgba(196,43,66,.05)}',
    '.k-btn.wide{width:100%}',
    '.k-btn[disabled]{opacity:.45;cursor:default}',
    '#v-kitchen .k-msg{font-size:13px;margin-top:8px;color:var(--ink-2)}#v-kitchen .k-msg.bad{color:var(--crit)}#v-kitchen .k-msg.good{color:var(--good)}',
    '#v-kitchen .k-seg{display:flex;gap:6px;margin:16px 0 0;flex-wrap:wrap}',
    '#v-kitchen .k-seg button{font-family:var(--mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--ink-2);cursor:pointer}',
    '#v-kitchen .k-seg button[aria-pressed="true"]{border-color:rgba(214,4,122,.5);color:var(--ink);background:linear-gradient(90deg,rgba(224,6,127,.08),rgba(139,92,246,.08))}',
    '.k-note-card{border:1px solid rgba(139,92,246,.35);background:linear-gradient(90deg,rgba(224,6,127,.05),rgba(139,92,246,.07));border-radius:14px;padding:12px 14px;margin-top:12px}',
    '.k-note-card .t{font-size:14.5px;line-height:1.4}',
    '#v-kitchen .k-meals{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:14px}',
    '#v-kitchen .k-meal{padding:0;overflow:hidden}',
    '#v-kitchen .k-meal .in{padding:14px 16px 16px}',
    '#v-kitchen .k-empty-slot{width:100%;min-height:190px;border:1.5px dashed var(--line);border-radius:14px;background:transparent;color:var(--ink-2);font:inherit;font-size:15px;cursor:pointer}',
    '#v-kitchen .k-empty-slot:hover{border-color:rgba(214,4,122,.45);color:var(--ink)}',
    '.k-slotlbl{font-family:var(--mono);font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-3)}',
    '.k-cover{position:relative;display:block;width:100%;aspect-ratio:16/9;background:linear-gradient(135deg,#fbe7f3,#ece6fb);overflow:hidden}',
    '.k-cover img{width:100%;height:100%;object-fit:cover;display:block}',
    '.k-cover .ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:rgba(106,63,209,.65)}',
    '.k-thumb{width:64px;height:64px;border-radius:10px;flex:none;overflow:hidden;background:linear-gradient(135deg,#fbe7f3,#ece6fb);display:flex;align-items:center;justify-content:center;font-family:var(--mono);font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:rgba(106,63,209,.65)}',
    '.k-thumb img{width:100%;height:100%;object-fit:cover;display:block}',
    '.k-mtitle{font-size:17px;font-weight:600;line-height:1.25;background:none;border:0;padding:0;text-align:left;color:var(--ink);cursor:pointer;font-family:inherit;display:block;margin-top:4px}',
    '.k-mtitle:hover{text-decoration:underline}',
    '.k-mtitle.untitled{color:var(--ink-3);font-weight:500}',
    '.k-sub{font-size:12.5px;color:var(--ink-3);margin-top:3px;line-height:1.4}',
    '.k-tag{display:inline-block;font-family:var(--mono);font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;padding:3px 7px;border-radius:6px;border:1px solid var(--line);color:var(--ink-2);margin:6px 6px 0 0}',
    '.k-tag.acc{color:#6a3fd1;border-color:rgba(106,63,209,.45)}.k-tag.pink{color:#c2187a;border-color:rgba(214,4,122,.4)}',
    '.k-hint{font-size:13px;color:var(--ink-2);margin:10px 0 4px;font-weight:500}',
    '.k-ing{display:flex;align-items:center;gap:12px;min-height:46px;padding:4px 2px;border-top:1px solid var(--line-3);cursor:pointer;user-select:none}',
    '.k-ing:first-of-type{border-top:none}',
    '.k-ing input{width:24px;height:24px;flex:none;accent-color:#18794e;margin:0}',
    '.k-ing .nm{font-size:15px;line-height:1.3}.k-ing .amt{font-size:12px;color:var(--ink-3)}',
    '.k-ing.have .nm{text-decoration:line-through;color:var(--ink-3)}',
    '.k-both{font-family:var(--mono);font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:#6a3fd1;margin-left:6px;white-space:nowrap}',
    '.k-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}',
    '.k-row{display:flex;align-items:center;gap:10px;min-height:52px;border-top:1px solid var(--line-3);padding:4px 0}',
    '.k-row:first-child{border-top:none}',
    '.k-row .main{flex:1;min-width:0}',
    '.k-row .nm{font-size:15px}.k-row .meta{font-size:12px;color:var(--ink-3);margin-top:2px}',
    '.k-row .note{font-size:12.5px;color:#6a3fd1;margin-top:3px}',
    '.k-ibtn{min-width:40px;min-height:40px;border-radius:10px;border:1px solid var(--line-3);background:transparent;color:var(--ink-2);cursor:pointer;font-size:13px;font-family:var(--mono);letter-spacing:.04em}',
    '.k-ibtn:hover{color:var(--ink);border-color:var(--line)}',
    '.k-ibtn[aria-pressed="true"]{color:#c2187a;border-color:rgba(214,4,122,.45);background:rgba(214,4,122,.05)}',
    '.k-cat{font-family:var(--mono);font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-3);margin:16px 0 4px}',
    '.k-sum{font-size:13px;color:var(--ink-2)}.k-sum b{color:var(--ink)}',
    '.k-tools{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}',
    '.k-cbbar{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}',
    '.k-cbbar input{flex:1 1 220px}.k-cbbar select{flex:0 1 230px}',
    '.k-recipes{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}',
    '.k-rc{padding:0;overflow:hidden;display:flex;flex-direction:column}',
    '.k-rc .in{padding:12px 14px 14px;display:flex;flex-direction:column;flex:1}',
    '.k-rc .k-acts{margin-top:auto;padding-top:10px}',
    '.k-fold{margin-top:12px;font-size:13px;color:var(--ink-3)}',
    '.k-fold summary{cursor:pointer;min-height:40px;display:flex;align-items:center;gap:6px}',
    '.k-fold.big>summary{font-family:var(--mono);font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-2)}',
    '.k-stars{display:flex;gap:4px}',
    '.k-stars button{min-width:44px;min-height:44px;border-radius:10px;border:1px solid var(--line-3);background:transparent;font-size:22px;line-height:1;color:var(--ink-3);cursor:pointer}',
    '.k-stars button[aria-pressed="true"]{color:#d4a017;border-color:rgba(212,160,23,.5)}',
    '.k-choice{display:flex;gap:6px;flex-wrap:wrap}',
    '.k-choice button{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--ink-2);font:inherit;font-size:14px;cursor:pointer}',
    '.k-choice button[aria-pressed="true"]{border-color:rgba(106,63,209,.55);color:#6a3fd1;background:rgba(106,63,209,.06)}',
    '.k-photos{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}',
    '.k-ph{position:relative;width:84px;height:84px;border-radius:10px;overflow:hidden;background:var(--panel-2);flex:none;border:0;padding:0;cursor:pointer;display:inline-block}',
    '.k-ph img{width:100%;height:100%;object-fit:cover;display:block}',
    '.k-ph .x{position:absolute;top:4px;right:4px;width:28px;height:28px;border-radius:999px;border:0;background:rgba(36,20,46,.75);color:#fff;cursor:pointer;font-size:13px}',
    '.k-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}',
    '.k-gallery button{border:0;padding:0;background:var(--panel-2);border-radius:12px;overflow:hidden;cursor:pointer;aspect-ratio:1;position:relative}',
    '.k-gallery img{width:100%;height:100%;object-fit:cover;display:block}',
    '.k-gallery .cap{position:absolute;left:0;right:0;bottom:0;padding:6px 8px;background:linear-gradient(transparent,rgba(20,10,30,.7));color:#fff;font-size:12px;text-align:left}',
    '.k-sheet-bg{position:fixed;inset:0;background:rgba(40,20,50,.35);z-index:950;display:flex;align-items:flex-end;justify-content:center}',
    '@media (min-width:700px){.k-sheet-bg{align-items:center}}',
    '.k-sheet{background:var(--panel);width:min(620px,100%);max-height:88vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px 18px calc(22px + env(safe-area-inset-bottom));box-sizing:border-box;box-shadow:0 -10px 40px -20px rgba(60,20,80,.5)}',
    '@media (min-width:700px){.k-sheet{border-radius:18px}}',
    '.k-sheet h3{margin:0 0 12px;font-size:18px}',
    '.k-sheet label:not(.k-check):not(.k-btn),.k-sheet .lbl{display:block;font-size:12.5px;color:var(--ink-2);margin:14px 0 6px}',
    '.k-sheet input:not([type=checkbox]):not([type=file]),.k-sheet textarea,.k-sheet select{width:100%}',
    '.k-sheet textarea{min-height:80px;resize:vertical}',
    '.k-sheet .k-foot{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px}',
    '.k-check{display:flex;gap:10px;align-items:center;min-height:44px;font-size:14.5px;color:var(--ink);cursor:pointer}',
    '.k-check input{width:22px;height:22px;accent-color:#6a3fd1;flex:none}',
    '.k-erow{display:grid;grid-template-columns:1fr 110px 40px;gap:6px;align-items:center;margin-top:6px}',
    '.k-pick{display:flex;gap:10px;align-items:center;width:100%;text-align:left;min-height:56px;border:1px solid var(--line-3);border-radius:12px;background:transparent;padding:8px 10px;margin-top:8px;cursor:pointer;font:inherit;color:var(--ink)}',
    '.k-pick:hover{border-color:rgba(106,63,209,.45)}',
    '.k-pick .k-thumb{width:48px;height:48px}',
    '.k-sess{border-top:1px solid var(--line-3);padding:12px 0}.k-sess:first-child{border-top:0}',
    '.k-toast{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#24142e;color:#fff;border-radius:12px;padding:10px 12px 10px 16px;display:flex;gap:12px;align-items:center;z-index:960;font-size:14px;box-shadow:0 10px 30px -10px rgba(0,0,0,.5);max-width:92vw}',
    '.k-toast button{background:transparent;border:1px solid rgba(255,255,255,.4);color:#fff;border-radius:8px;min-height:36px;padding:0 12px;cursor:pointer;font-family:var(--mono);font-size:10.5px;letter-spacing:.08em;text-transform:uppercase}',
    '#k-todaycard .k-tdrow{display:flex;justify-content:space-between;gap:10px;align-items:center;cursor:pointer}',
    '#k-todaycard .k-tdm{font-size:15px;font-weight:600}',
    '#k-todaycard .k-note-card{margin:0 0 10px}',
    '.k-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { try { var x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'http:') ? String(u) : ''; } catch (e) { return ''; } }
  function rid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function nowIso() { return new Date().toISOString(); }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function niceDate(iso) { if (!iso) return ''; var d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T12:00:00') : new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }); }
  function list(snap) { return snap.docs.map(function (d) { var o = d.data() || {}; o.id = d.id; return o; }); }

  /* Recipe link: check it, name the platform, and make a key that spots the same video saved twice.
     url = exactly what you pasted (only "https://" is added if you left it out). key is separate and never replaces it. */
  function checkLink(raw) {
    var s = String(raw || '').trim();
    if (!s) return { err: 'Paste the recipe link.' };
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
    return { url: s, platform: plat, key: key };
  }
  /* YouTube publishes each video's picture at a fixed address, so no API is needed. Other platforms get a placeholder. */
  function ytThumb(key) { var m = /^youtube:([A-Za-z0-9_-]{6,20})$/.exec(key || ''); return m ? 'https://i.ytimg.com/vi/' + m[1] + '/hqdefault.jpg' : ''; }
  function watchLabel(p) { return { TikTok: 'Watch on TikTok', Instagram: 'Watch on Instagram', YouTube: 'Watch on YouTube' }[p] || 'Open original recipe'; }

  /* Ingredient names → one id, so "chicken breasts" = "chicken breast", but garlic ≠ garlic powder. */
  var DROP = { fresh: 1, freshly: 1, chopped: 1, minced: 1, diced: 1, sliced: 1, large: 1, small: 1, medium: 1, boneless: 1, skinless: 1, clove: 1, cloves: 1, finely: 1, roughly: 1, of: 1, about: 1, optional: 1 };
  var KEEP_S = { hummus: 1, couscous: 1, asparagus: 1, molasses: 1, swiss: 1, citrus: 1, bass: 1, grass: 1, lemongrass: 1, brussels: 1, hibiscus: 1, octopus: 1 };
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
    return s.split(/\s+/).filter(function (x) { return x && !DROP[x]; }).map(single).join(' ').trim();
  }
  function slug(c) { return c.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'item'; }
  var UNITS = 'cups?|c\\.|tablespoons?|tbsps?|tbs|tsps?|teaspoons?|lbs?|pounds?|oz|ounces?|g|grams?|kg|ml|l|liters?|litres?|cloves?|cans?|jars?|packages?|pkgs?|packets?|pinch(?:es)?|dash(?:es)?|bunch(?:es)?|heads?|slices?|sticks?|handfuls?|sprigs?|pieces?|fillets?|bags?|boxes?|bottles?';
  var AMT_RE = new RegExp('^\\s*((?:[\\d\u00bc\u00bd\u00be\u2153\u2154\u215b]+(?:[\\s./-]+[\\d\u00bc\u00bd\u00be\u2153\u2154\u215b]+)*)\\s*(?:(?:' + UNITS + ')\\b\\.?)?(?:\\s+of)?|(?:a\\s+)?(?:pinch|dash|handful|splash|drizzle)\\s+of)\\s+(.+)$', 'i');
  /* "Chicken breast, broccoli, rice, honey and soy" or one per line → separate rows. Plain rules, no AI. */
  function parseItems(text) {
    var ls = String(text || '').split(/\n+/).map(function (l) { return l.replace(/^[\s\-*\u2022\u2013\d]+[.)]\s+/, '').replace(/^[\s\-*\u2022\u2013]+/, '').trim(); }).filter(Boolean);
    if (ls.length === 1 && /,|\s+and\s+/i.test(ls[0])) ls = ls[0].split(/,|\s+and\s+(?=[^,]*$)/i).map(function (x) { return x.replace(/^\s*and\s+/i, '').trim(); }).filter(Boolean);
    return ls.slice(0, 80).map(function (l) {
      var m = l.match(AMT_RE), amount = '', name = l;
      if (m) { amount = m[1].trim(); name = m[2].trim(); }
      name = name.replace(/\.$/, '').slice(0, 120); name = name.charAt(0).toUpperCase() + name.slice(1);
      return { id: rid(), name: name, amount: amount.slice(0, 40), src: 'mike' };
    }).filter(function (r) { return canon(r.name); });
  }
  var CATS = [
    ['Meat & seafood', /\b(chicken|beef|steak|pork|bacon|sausage|turkey|lamb|ham|salmon|shrimp|prawn|tuna|fish|cod|tilapia|ground meat|chorizo|prosciutto|meatball|oxtail)\b/],
    ['Dairy & eggs', /\b(milk|cheese|butter|cream|yogurt|yoghurt|egg|mozzarella|parmesan|cheddar|feta|ricotta|sour cream|half and half)\b/],
    ['Frozen', /\bfrozen\b/],
    ['Seasonings & spices', /\b(salt|pepper|powder|paprika|cumin|oregano|thyme|dried|seasoning|chili flake|red pepper flake|cinnamon|nutmeg|turmeric|curry|bay leaf|cajun|garam masala|spice|bouillon)\b/],
    ['Sauces & condiments', /\b(sauce|ketchup|mayo|mayonnaise|mustard|vinegar|sriracha|hoisin|salsa|dressing|pesto|gochujang|teriyaki|honey|syrup|oil|soy)\b/],
    ['Pasta, rice & grains', /\b(pasta|spaghetti|penne|noodle|rice|quinoa|couscous|oat|flour|bread|tortilla|wrap|bun|ramen|orzo|lasagna|macaroni|panko|breadcrumb|tagliatelle|fettuccine)\b/],
    ['Produce', /\b(onion|garlic|ginger|tomato|potato|carrot|celery|pepper|broccoli|spinach|lettuce|kale|cucumber|zucchini|mushroom|lemon|lime|avocado|cilantro|parsley|basil|scallion|green onion|apple|banana|berry|corn|cabbage|jalape|herb|squash|asparagus|cauliflower|shallot|plantain)\b/],
    ['Pantry', /\b(can|canned|bean|chickpea|lentil|broth|stock|sugar|tomato paste|coconut milk|peanut butter|nut|seed|cornstarch|baking)\b/],
    ['Household', /\b(soap|detergent|paper towel|foil|trash bag|sponge|toilet|napkin|dish)\b/]
  ];
  function category(name) {
    var c = canon(name) + ' ' + String(name || '').toLowerCase();
    if (/\b(tomato paste|tomato sauce|coconut milk|chicken broth|chicken stock|beef broth)\b/.test(c)) return 'Pantry';
    if (/\b(garlic powder|onion powder|ground ginger|chili powder)\b/.test(c)) return 'Seasonings & spices';
    if (/\b(dish soap|laundry detergent)\b/.test(c)) return 'Household';
    for (var i = 0; i < CATS.length; i++) if (CATS[i][1].test(c)) return CATS[i][0];
    return 'Other';
  }
  var CAT_ORDER = ['Produce', 'Meat & seafood', 'Dairy & eggs', 'Frozen', 'Pasta, rice & grains', 'Pantry', 'Seasonings & spices', 'Sauces & condiments', 'Household', 'Other'];
  function usable(i) { return i && canon(i.name) && (i.src !== 'estimated' || i.approved); }

  /* ---------- state ---------- */
  var DB = null, recipes = [], plans = {}, lines = {}, cooks = [], guest = {}, sugg = [], share = null, kst = null;
  var ready = { r: 0, p: 0, l: 0, s: 0, c: 0 };
  var view = 'week', cbFilter = 'all', cbSearch = '', histView = 'meals', msg = null, toastT = null, openFolds = {};
  var signed = {}, signing = {};   // private photo path → { url, exp }

  function settings() { return (kst && kst.settings) || {}; }
  function names() { var n = settings().names || {}; return { mike: n.mike || 'Mike', guest: n.guest || 'Line' }; }
  function activePlan() { var id = kst && kst.active; return id && plans[id] && plans[id].status === 'active' ? plans[id] : null; }
  function recipe(id) { for (var i = 0; i < recipes.length; i++) if (recipes[i].id === id) return recipes[i]; return null; }
  function live() { return recipes.filter(function (r) { return !r.deleted; }); }
  function lineId(planId, key) { return planId + '__' + key; }
  function lineOf(plan, key) { return (plan && lines[lineId(plan.id, key)]) || null; }
  function wantOf(r) { return { mike: !!(r.want && r.want.mike), guest: !!(guest[r.id] && guest[r.id].want) }; }
  function openSugg() { return sugg.filter(function (s) { return s.status === 'open' && s.by === 'guest'; }).sort(function (a, b) { return (a.at || '') < (b.at || '') ? -1 : 1; }); }
  function cooksOf(id) { return cooks.filter(function (c) { return c.recipe === id; }).sort(function (a, b) { return (b.date || '') < (a.date || '') ? -1 : (b.date || '') > (a.date || '') ? 1 : ((b.createdAt || '') < (a.createdAt || '') ? -1 : 1); }); }
  function stats(id) {
    var cs = cooksOf(id), rated = cs.filter(function (c) { return c.rating >= 1 && c.rating <= 5; });
    var avg = rated.length ? rated.reduce(function (s, c) { return s + c.rating; }, 0) / rated.length : null;
    var noteC = cs.filter(function (c) { return c.notes; })[0];
    var againC = cs.filter(function (c) { return c.again; })[0];
    return { n: cs.length, avg: avg, rated: rated.length, last: cs[0] ? cs[0].date : '', lastNote: noteC ? noteC.notes : '', again: againC ? againC.again : '', list: cs };
  }
  function stars(avg) { if (avg == null) return ''; var r = Math.round(avg * 10) / 10; return '\u2605 ' + (r % 1 ? r.toFixed(1) : String(r)); }
  function coverPath(r) {
    if (r.cover) return r.cover;
    var cs = cooksOf(r.id); for (var i = 0; i < cs.length; i++) if (cs[i].photos && cs[i].photos.length) return cs[i].photos[0];
    return '';
  }

  /* Private photos are shown through short-lived links (1 hour), fetched in small batches. */
  function photoUrl(p) {
    if (!p) return '';
    var s = signed[p]; if (s && s.exp > Date.now()) return s.url;
    signing[p] = 1; clearTimeout(photoUrl.t); photoUrl.t = setTimeout(signNow, 30);
    return '';
  }
  function signNow() {
    var want = Object.keys(signing); signing = {};
    if (!want.length || !window.AuraCloud || !window.AuraCloud.signedUrls) return;
    want.forEach(function (p) { signed[p] = { url: (signed[p] || {}).url || '', exp: Date.now() + 15e3 }; });   // don't ask twice while waiting
    window.AuraCloud.signedUrls(want).then(function (o) {
      var exp = Date.now() + 50 * 60e3, got = 0;
      Object.keys(o || {}).forEach(function (p) { signed[p] = { url: o[p], exp: exp }; got++; });
      want.forEach(function (p) { if (!o || !o[p]) signed[p] = { url: '', exp: Date.now() + 5 * 60e3 }; });
      if (got) render();
    }, function () {});
  }
  function imgOf(r) {
    var p = coverPath(r), u = p ? photoUrl(p) : '';
    if (u) return { url: u, own: true };
    var y = ytThumb(r.key); if (y) return { url: y, own: false };
    var w = r.platform === 'Website' && /^https:\/\//.test(String(r.thumb || '')) ? r.thumb : '';
    return w ? { url: w, own: false } : null;
  }
  function coverHtml(r) {
    var im = imgOf(r), w = safeUrl(r.url);
    var inner = im ? '<img src="' + esc(im.url) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '<span class="ph">' + esc(r.platform || 'Recipe') + '</span>';
    return w ? '<a class="k-cover" href="' + esc(w) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(watchLabel(r.platform) + ': ' + (r.title || 'recipe')) + '">' + inner + '</a>'
      : '<div class="k-cover">' + inner + '</div>';
  }
  function smallThumb(r) {
    var im = imgOf(r);
    return '<span class="k-thumb">' + (im ? '<img src="' + esc(im.url) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : esc((r.platform || 'Recipe').slice(0, 9))) + '</span>';
  }
  function watchBtn(r, cls) {
    var u = safeUrl(r.url); if (!u) return '';
    return '<a class="k-btn ' + (cls || 'sm') + '" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(watchLabel(r.platform)) + ' \u2197</a>';
  }
  function titleBtn(r, extra) { return '<button class="k-mtitle' + (r.title ? '' : ' untitled') + '" data-k="detail" data-id="' + esc(r.id) + '"' + (extra || '') + '>' + esc(r.title || 'Untitled \u2014 add a name') + '</button>'; }
  function byLine(r) { var n = names(); return 'Added by ' + (r.addedBy === 'guest' ? n.guest : n.mike); }
  function wantTags(r) {
    var w = wantOf(r), n = names();
    if (w.mike && w.guest) return '<span class="k-tag pink">Both want to try</span>';
    if (w.mike) return '<span class="k-tag pink">You want to try</span>';
    if (w.guest) return '<span class="k-tag pink">' + esc(n.guest) + ' wants to try</span>';
    return '';
  }

  function connect() {
    var c = window.claude; if (!c || !c.use) return;
    c.use('db').then(function (db) {
      DB = db;
      DB.collection('krecipes').onSnapshot(function (s) { recipes = list(s); ready.r = 1; render(); }, function () {});
      DB.collection('kplans').onSnapshot(function (s) { var o = {}; list(s).forEach(function (p) { o[p.id] = p; }); plans = o; ready.p = 1; render(); }, function () {});
      DB.collection('klines').onSnapshot(function (s) { var o = {}; list(s).forEach(function (l) { o[l.id] = l; }); lines = o; ready.l = 1; render(); }, function () {});
      DB.collection('kcooks').onSnapshot(function (s) { cooks = list(s); ready.c = 1; render(); }, function () {});
      DB.collection('kguest').onSnapshot(function (s) { var o = {}; list(s).forEach(function (g) { o[g.id] = g; }); guest = o; render(); }, function () {});
      DB.collection('ksugg').onSnapshot(function (s) { sugg = list(s); render(); }, function () {});
      DB.doc('kshare/link').onSnapshot(function (s) { share = s.exists ? (s.data() || {}) : null; render(); }, function () {});
      DB.doc('state/kitchen').onSnapshot(function (s) { kst = s.exists ? (s.data() || {}) : {}; ready.s = 1; render(); }, function () {});
    }).catch(function () {});
  }
  function saveState(patch) { var d = Object.assign({}, kst || {}, patch); kst = d; render(); return DB.doc('state/kitchen').set(d); }
  function saveSettings(patch) { return saveState({ settings: Object.assign({}, settings(), patch) }); }

  /* One active week at a time; made the first time it's needed. */
  var making = null;
  function ensurePlan() {
    var p = activePlan(); if (p) return Promise.resolve(p);
    if (making) return making;
    var id = 'w' + rid();
    var plan = { id: id, status: 'active', slots: [null, null], saturday: !!settings().saturday, createdAt: nowIso(), rev: 0 };
    making = DB.doc('kplans/' + id).set(plan).then(function () { plans[id] = plan; return saveState({ active: id }); })
      .then(function () { making = null; return plan; }, function (e) { making = null; throw e; });
    return making;
  }
  /* Changing the week: re-read it first, so a change made on another device a moment ago is never silently overwritten. */
  function writePlan(plan, patch) {
    return DB.doc('kplans/' + plan.id).get().then(function (s) {
      var fresh = s.exists ? (s.data() || {}) : {};
      if ((fresh.rev || 0) !== (plan.rev || 0)) { plans[plan.id] = Object.assign({ id: plan.id }, fresh); render(); var e = new Error('changed'); e.changed = true; throw e; }
      var p2 = Object.assign({}, fresh, patch, { rev: (fresh.rev || 0) + 1 }); delete p2.id;
      plans[plan.id] = Object.assign({ id: plan.id }, p2); render();
      return DB.doc('kplans/' + plan.id).set(p2).then(function () { return plans[plan.id]; });
    });
  }
  function planErr(e) { say(e && e.changed ? 'This week just changed on another device. You\u2019re now seeing the latest \u2014 try again.' : 'Couldn\u2019t update this week. Check your connection and try again.', 'bad'); }

  /* ---------- optional grocery list ---------- */
  function groceries(plan) {
    var groups = {}, order = [];
    if (plan) (plan.slots || []).forEach(function (rid_, si) {
      var r = rid_ && recipe(rid_); if (!r) return;
      (r.ingredients || []).forEach(function (i) {
        if (!usable(i)) return;
        var c = canon(i.name), k = slug(c);
        if (!groups[k]) { groups[k] = { key: k, name: i.name, amounts: [], slots: {}, cat: category(i.name) }; order.push(k); }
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
  function listText(plan) {
    var items = groceries(plan).filter(function (i) { return !i.have && !i.removed; });
    var by = {}; items.forEach(function (i) { (by[i.cat] = by[i.cat] || []).push(i); });
    var out = ['Grocery list'];
    CAT_ORDER.forEach(function (c) { if (!by[c]) return; out.push('', c.toUpperCase()); by[c].forEach(function (i) { out.push('- ' + i.name + (i.note ? ' (' + i.note + ')' : '')); }); });
    return out.join('\n');
  }
  function setLine(plan, key, patch, extra) {
    var id = lineId(plan.id, key), cur = lines[id];
    var data = Object.assign({ plan: plan.id, key: key }, cur || {}, extra || {}, patch, { at: nowIso() });
    delete data.id;
    lines[id] = Object.assign({ id: id }, data); render();
    return DB.doc('klines/' + id).set(data).catch(function () { say('Couldn\u2019t save that change. Check your connection and try again.', 'bad'); });
  }

  /* ---------- recipes ---------- */
  function saveRecipe(r) { var d = Object.assign({}, r); delete d.id; d.updatedAt = nowIso(); return DB.doc('krecipes/' + r.id).set(d); }
  function patchRecipe(id, patch) { var cur = recipe(id); if (!cur) return Promise.resolve(); var r = Object.assign({}, cur, patch); recipes = recipes.map(function (x) { return x.id === id ? r : x; }); render(); return saveRecipe(r); }
  var creating = {};
  function saveNew(name, raw) {
    var t = String(name || '').trim().slice(0, 140), c = checkLink(raw);
    if (!t && c.err) { say('Add the meal name and paste its link.', 'bad'); focusLater('k-name'); return; }
    if (!t) { say('Add the meal name.', 'bad'); focusLater('k-name'); return; }
    if (c.err) { say(c.err, 'bad'); focusLater('k-link'); return; }
    var dup = live().filter(function (r) { return r.key === c.key; })[0];
    if (dup) { sheetDuplicate(dup); return; }
    if (creating[c.key]) return;   // a double tap never makes two
    creating[c.key] = 1;
    var r = { id: 'r' + rid(), url: c.url, key: c.key, platform: c.platform, title: t, ingredients: [], notes: '', favorite: false, archived: false,
      shared: settings().shareNew !== false, addedBy: 'mike', want: {}, createdAt: nowIso(), version: 1 };
    recipes = recipes.concat([r]); render.form = { name: '', link: '' }; render.keepForm = true;
    saveRecipe(r).then(function () { say('Saved ' + t + '.', 'good'); fetchThumb(r.id); }, function () { recipes = recipes.filter(function (x) { return x.id !== r.id; }); render.form = { name: t, link: raw }; render.keepForm = true; say('Couldn\u2019t save. Check your connection and try again.', 'bad'); })
      .then(function () { setTimeout(function () { delete creating[c.key]; }, 1500); });
    render.keepForm = true; render();
  }
  /* Recipe websites publish their own picture; a small server function reads it (no AI). TikTok/Instagram don't share one. */
  function fetchThumb(id) {
    var r = recipe(id); if (!r || r.platform !== 'Website' || !window.AuraCloud || !window.AuraCloud.invoke) return;
    window.AuraCloud.invoke('kitchen-meta', { url: r.url }).then(function (res) {
      var cur = recipe(id); if (!cur || cur.url !== r.url || cur.thumb) return;
      if (res && res.ok && res.thumb && /^https:\/\//.test(res.thumb)) patchRecipe(id, { thumb: res.thumb });
    }, function () {});
  }
  function focusLater(id) { setTimeout(function () { var x = $(id); if (x) x.focus(); }, 30); }

  function putInWeek(recipeId, slot, quiet) {
    return ensurePlan().then(function (plan) {
      var slots = (plan.slots || [null, null]).slice(), old = slots[slot];
      slots[slot] = recipeId;
      return writePlan(plan, { slots: slots }).then(function (p) { if (old && old !== recipeId) return cleanObsolete(p); });
    }).then(function () { if (!quiet) { say('Added to this week.', 'good'); } view = 'week'; render(); return true; }, function (e) { planErr(e); return false; });
  }
  /* After a meal is replaced: drop this week's ticks for ingredients no meal uses any more. Your extras stay. */
  function cleanObsolete(plan) {
    var keep = {}; groceries(plan).forEach(function (i) { keep[i.key] = 1; });
    var jobs = [];
    Object.keys(lines).forEach(function (id) { var l = lines[id]; if (l.plan === plan.id && !l.manual && !keep[l.key]) { delete lines[id]; jobs.push(DB.doc('klines/' + id).delete()); } });
    render(); return Promise.all(jobs);
  }
  function addToWeek(recipeId) {
    ensurePlan().then(function (plan) {
      var s = plan.slots || [null, null];
      if (s[0] === recipeId || s[1] === recipeId) { say('That meal is already in this week.', ''); view = 'week'; render(); return; }
      if (!s[0]) return putInWeek(recipeId, 0);
      if (!s[1]) return putInWeek(recipeId, 1);
      sheetReplace(recipeId, plan);
    }, planErr);
  }

  /* ---------- Line's suggestions ---------- */
  function setText(s) {
    var r = recipe(s.recipe), f = s.from && recipe(s.from);
    return '<b>' + esc(names().guest) + '</b> set Meal ' + (s.slot + 1) + ' to <b>' + esc(r ? r.title || 'a recipe' : 'a recipe') + '</b>' + (s.from ? ' (was ' + esc(f ? f.title || 'another recipe' : 'a removed recipe') + ')' : '') + '.';
  }
  function suggText(s) {
    var r = recipe(s.recipe), plan = activePlan(), cur = plan && plan.slots ? recipe(plan.slots[s.slot]) : null;
    return '<b>' + esc(names().guest) + '</b> suggests <b>' + esc(r ? r.title || 'a recipe' : 'a recipe') + '</b> for Meal ' + (s.slot + 1) + (cur ? ' instead of ' + esc(cur.title || 'the current one') : '') + '.';
  }
  function suggCards(where) {
    var ss = openSugg(); if (!ss.length) return '';
    return ss.map(function (s) {
      var r = recipe(s.recipe);
      if (s.kind === 'set') return '<div class="k-note-card" data-sugg="' + esc(s.id) + '"><div class="t">' + setText(s) + '</div><div class="k-acts" style="margin-top:8px">' +
        '<button class="k-btn sm go" data-k="sugg-seen" data-id="' + esc(s.id) + '">OK</button>' +
        '<button class="k-btn sm ghost" data-k="sugg-undo" data-id="' + esc(s.id) + '">Undo</button>' + (r ? watchBtn(r, 'sm ghost') : '') +
        (where === 'today' ? '<button class="k-btn sm ghost" data-k="open-kitchen">Open Kitchen</button>' : '') + '</div></div>';
      return '<div class="k-note-card" data-sugg="' + esc(s.id) + '"><div class="t">' + suggText(s) + '</div><div class="k-acts" style="margin-top:8px">' +
        '<button class="k-btn sm go" data-k="sugg-ok" data-id="' + esc(s.id) + '">Accept</button>' +
        '<button class="k-btn sm ghost" data-k="sugg-no" data-id="' + esc(s.id) + '">Dismiss</button>' + (r ? watchBtn(r, 'sm ghost') : '') +
        (where === 'today' ? '<button class="k-btn sm ghost" data-k="open-kitchen">Open Kitchen</button>' : '') + '</div></div>';
    }).join('');
  }
  function closeSugg(s, status) { var d = Object.assign({}, s, { status: status, closedAt: nowIso() }); delete d.id; sugg = sugg.map(function (x) { return x.id === s.id ? Object.assign({ id: s.id }, d) : x; }); render(); return DB.doc('ksugg/' + s.id).set(d); }
  function undoSet(s) {
    var plan = activePlan();
    if (!plan || plan.id !== s.plan || (plan.slots || [])[s.slot] !== s.recipe) { closeSugg(s, 'seen'); toast('Meal ' + (s.slot + 1) + ' has changed since, so there\u2019s nothing to undo.'); return; }
    var from = s.from && recipe(s.from) ? s.from : null;
    putInWeek(from, s.slot, true).then(function (ok) { if (ok) { closeSugg(s, 'undone'); toast('Meal ' + (s.slot + 1) + ' is back to ' + (from ? (recipe(from).title || 'the previous recipe') : 'empty') + '.'); } });
  }
  function acceptSugg(s) {
    var r = recipe(s.recipe);
    if (!r || r.deleted) { closeSugg(s, 'dismissed'); toast('That recipe was removed, so the suggestion was dismissed.'); return; }
    var plan = activePlan(), cur = plan && plan.slots ? plan.slots[s.slot] || null : null;
    var go = function () { putInWeek(s.recipe, s.slot, true).then(function (ok) { if (ok) { closeSugg(s, 'accepted'); toast((r.title || 'The recipe') + ' is now Meal ' + (s.slot + 1) + '.'); } }); };
    if ((s.from || null) !== cur) {   // the meal changed since Line suggested
      var c = cur && recipe(cur);
      confirmSheet('Meal ' + (s.slot + 1) + ' changed since then', 'It\u2019s now ' + (c ? c.title || 'another recipe' : 'empty') + '. Replace it with ' + (r.title || 'this recipe') + ' anyway?', 'Replace', go, true);
      return;
    }
    go();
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
  function copyText(text, done) {
    var ok = function () { toast(done || 'Copied.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(ok, function () { fallbackCopy(text, ok); });
    fallbackCopy(text, ok);
  }
  function fallbackCopy(text, ok) {
    var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); ok(); } catch (e) { toast('Couldn\u2019t copy. Select the text and copy it yourself.'); }
    ta.remove();
  }

  /* ---------- sheets ---------- */
  function openSheet(html, onReady, noFocus) {
    closeSheet();
    var bg = document.createElement('div'); bg.className = 'k-sheet-bg'; bg.id = 'k-sheet-bg';
    bg.innerHTML = '<div class="k-sheet" role="dialog" aria-modal="true">' + html + '</div>';
    bg.addEventListener('click', function (e) { if (e.target === bg) closeSheet(); });
    document.body.appendChild(bg);
    if (!noFocus) { var f = bg.querySelector('input:not([type=checkbox]):not([type=file]),textarea'); if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 40); }
    if (onReady) onReady(bg.querySelector('.k-sheet'));
  }
  function closeSheet() { var b = $('k-sheet-bg'); if (b) { if (b._onclose) b._onclose(); b.remove(); } }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('k-sheet-bg')) closeSheet(); });
  function confirmSheet(title, body, label, fn, safe) {
    openSheet('<h3>' + esc(title) + '</h3><p style="margin:0;font-size:14px">' + esc(body) + '</p><div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button><button class="k-btn ' + (safe ? 'go' : 'bad') + '" data-k="yes">' + esc(label) + '</button></div>',
      function (el) { el.querySelector('[data-k="yes"]').onclick = function () { closeSheet(); fn(); }; }, true);
  }

  function sheetDuplicate(r) {
    openSheet('<h3>Already saved</h3><p style="margin:0;font-size:14px"><b>' + esc(r.title || 'This link') + '</b> is in your cookbook (saved ' + esc(niceDate(r.createdAt)) + (r.archived ? ', archived' : '') + ').</p>' +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button><button class="k-btn go" data-k="dup-open">Open it</button></div>',
      function (el) { el.querySelector('[data-k="dup-open"]').onclick = function () { closeSheet(); render.form = { name: '', link: '' }; render.keepForm = true; render(); sheetDetail(r.id); }; }, true);
  }
  function sheetReplace(recipeId, plan) {
    var r = recipe(recipeId);
    var b = function (i) { var x = recipe(plan.slots[i]); return '<button class="k-pick" data-slot="' + i + '">' + (x ? smallThumb(x) : '') + '<span><b>Meal ' + (i + 1) + ': ' + esc(x ? x.title || 'Untitled' : 'Empty') + '</b><div class="k-sub">Replace this one (the recipe itself stays in your cookbook)</div></span></button>'; };
    openSheet('<h3>Both meals are picked</h3><p style="margin:0;font-size:14px">Which one should ' + esc(r ? r.title || 'this recipe' : 'this recipe') + ' replace?</p>' + b(0) + b(1) +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button></div>',
      function (el) { el.querySelectorAll('[data-slot]').forEach(function (x) { x.onclick = function () { closeSheet(); putInWeek(recipeId, Number(x.dataset.slot)); }; }); }, true);
  }
  function sheetPick(slot) {
    var plan = activePlan(), other = plan && plan.slots ? plan.slots[1 - slot] : null;
    var rs = live().filter(function (r) { return !r.archived && r.id !== other; }).sort(function (a, b) { var wa = wantOf(a), wb = wantOf(b), sa = (wa.mike ? 1 : 0) + (wa.guest ? 1 : 0), sb = (wb.mike ? 1 : 0) + (wb.guest ? 1 : 0); return sb - sa || ((b.createdAt || '') < (a.createdAt || '') ? -1 : 1); });
    function rows(q) {
      q = (q || '').toLowerCase();
      var f = rs.filter(function (r) { return !q || String(r.title || '').toLowerCase().indexOf(q) >= 0; });
      return f.length ? f.map(function (r) { var st = stats(r.id); return '<button class="k-pick" data-pick="' + esc(r.id) + '">' + smallThumb(r) + '<span><b>' + esc(r.title || 'Untitled') + '</b><div class="k-sub">' + esc(r.platform) + (st.n ? ' \u00b7 cooked ' + st.n + '\u00d7' : '') + (st.avg != null ? ' \u00b7 ' + stars(st.avg) : '') + '</div>' + wantTags(r) + '</span></button>'; }).join('')
        : '<div class="k-sub" style="margin-top:12px">' + (rs.length ? 'No recipe matches.' : 'Your cookbook is empty. Save a recipe at the top of Kitchen first.') + '</div>';
    }
    openSheet('<h3>Pick meal ' + (slot + 1) + '</h3><input type="search" id="k-pick-q" placeholder="Search by meal name" autocomplete="off" data-1p-ignore data-lpignore="true"><div id="k-pick-list">' + rows('') + '</div>' +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button></div>',
      function (el) {
        var wire = function () { el.querySelectorAll('[data-pick]').forEach(function (x) { x.onclick = function () { closeSheet(); putInWeek(x.dataset.pick, slot); }; }); };
        el.querySelector('#k-pick-q').oninput = function (e) { el.querySelector('#k-pick-list').innerHTML = rows(e.target.value); wire(); };
        wire();
      });
  }

  /* Recipe details: name, link, sharing, want to try, optional ingredients, private notes, its cooking history. */
  function sheetDetail(id) {
    var r0 = recipe(id); if (!r0) return;
    var ings = (r0.ingredients || []).filter(usable).map(function (i) { return Object.assign({}, i); });
    var st = stats(id), n = names(), plan = activePlan(), inWeek = plan && (plan.slots || []).indexOf(id) >= 0;
    function rowsHtml() {
      if (!ings.length) return '<div class="k-sub">None saved. Ingredients are optional \u2014 add them only for meals you want to keep a list for.</div>';
      return ings.map(function (i, k) { return '<div class="k-erow"><input aria-label="Ingredient" data-ing="' + k + '" data-f="name" value="' + esc(i.name) + '"><input aria-label="Amount (optional)" placeholder="Amount" data-ing="' + k + '" data-f="amount" value="' + esc(i.amount || '') + '"><button class="k-ibtn" type="button" aria-label="Remove ' + esc(i.name) + '" data-del="' + k + '">\u2715</button></div>'; }).join('');
    }
    var hist = st.list.map(function (c) { return sessHtml(c, true); }).join('');
    openSheet('<h3>' + esc(r0.title || 'Recipe') + '</h3>' +
      '<div class="k-sub">' + esc(r0.platform) + ' \u00b7 ' + esc(byLine(r0)) + ' \u00b7 saved ' + esc(niceDate(r0.createdAt)) + (r0.creator ? ' \u00b7 ' + esc(r0.creator) : '') + '</div>' +
      '<div class="k-acts">' + watchBtn(r0, 'go') + (r0.archived ? '' : '<button class="k-btn" data-k="d-week">' + (inWeek ? 'In this week' : st.n ? 'Make again' : 'Add to this week') + '</button>') + '</div>' +
      (st.n ? '<div class="k-sub" style="margin-top:10px">Cooked ' + st.n + '\u00d7 \u00b7 last ' + esc(niceDate(st.last)) + (st.avg != null ? ' \u00b7 your average ' + stars(st.avg) + ' (' + st.rated + ' rated)' : '') + '</div>' : '') +
      '<label for="k-d-title">Meal name</label><input id="k-d-title" value="' + esc(r0.title || '') + '" placeholder="e.g. Creamy Cajun chicken pasta" maxlength="140">' +
      '<label for="k-d-url">Original link</label><input id="k-d-url" type="url" inputmode="url" value="' + esc(r0.url || '') + '" autocomplete="off" data-1p-ignore data-lpignore="true">' +
      '<div class="k-sub">Fix it here if the video moves. The link you paste is kept exactly as it is.</div>' +
      '<label class="k-check" style="margin-top:12px"><input type="checkbox" id="k-d-want"' + (wantOf(r0).mike ? ' checked' : '') + '> I want to try this' + (wantOf(r0).guest ? ' <span class="k-tag pink" style="margin:0 0 0 4px">' + esc(n.guest) + ' too</span>' : '') + '</label>' +
      '<label class="k-check"><input type="checkbox" id="k-d-fav"' + (r0.favorite ? ' checked' : '') + '> Favorite</label>' +
      '<label class="k-check"><input type="checkbox" id="k-d-shared"' + (r0.shared ? ' checked' : '') + (r0.addedBy === 'guest' ? ' disabled' : '') + '> In Our Kitchen (shared with ' + esc(n.guest) + ')</label>' +
      (r0.addedBy === 'guest' ? '<div class="k-sub">' + esc(n.guest) + ' added this one, so it stays shared.</div>' : '') +
      '<label for="k-d-notes">Private notes (only you see these)</label><textarea id="k-d-notes" style="min-height:64px" placeholder="e.g. Use chicken breast instead of thighs">' + esc(r0.notes || '') + '</textarea>' +
      '<details class="k-fold"' + (ings.length ? ' open' : '') + '><summary>Ingredients (optional' + (ings.length ? ', ' + ings.length : '') + ')</summary><div id="k-d-rows">' + rowsHtml() + '</div>' +
      '<label for="k-d-add">Add ingredients \u2014 a comma list or one per line</label><textarea id="k-d-add" style="min-height:60px" placeholder="Chicken breast, paprika, garlic powder, heavy cream, parmesan and penne"></textarea>' +
      '<div style="margin-top:6px"><button class="k-btn sm" type="button" data-k="d-parse">Add these</button></div></details>' +
      (hist ? '<details class="k-fold" open><summary>Cooking history (' + st.n + ')</summary>' + hist + '</details>' : '') +
      '<div class="k-acts" style="margin-top:16px"><button class="k-btn sm ghost" data-k="d-arch">' + (r0.archived ? 'Unarchive' : 'Archive') + '</button><button class="k-btn sm bad" data-k="d-del">Delete recipe</button></div>' +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Close</button><button class="k-btn go" data-k="d-save">Save changes</button></div>',
      function (el) {
        function sync() { el.querySelectorAll('[data-ing]').forEach(function (x) { var i = ings[Number(x.dataset.ing)]; if (i) i[x.dataset.f] = x.value; }); }
        function redraw() { el.querySelector('#k-d-rows').innerHTML = rowsHtml(); wire(); }
        function wire() { el.querySelectorAll('[data-del]').forEach(function (x) { x.onclick = function () { sync(); ings.splice(Number(x.dataset.del), 1); redraw(); }; }); }
        wire(); wireSessions(el);
        el.querySelector('[data-k="d-parse"]').onclick = function () { sync(); var ta = el.querySelector('#k-d-add'), add = parseItems(ta.value); if (!add.length) { ta.focus(); return; } ings = ings.concat(add); ta.value = ''; redraw(); };
        var wk = el.querySelector('[data-k="d-week"]'); if (wk) wk.onclick = function () { closeSheet(); if (inWeek) { view = 'week'; render(); return; } addToWeek(id); };
        el.querySelector('[data-k="d-arch"]').onclick = function () { closeSheet(); var a = !(recipe(id) || {}).archived; patchRecipe(id, { archived: a }); toast(a ? 'Archived. Find it with the Archived filter.' : 'Back in your cookbook.'); };
        el.querySelector('[data-k="d-del"]').onclick = function () { closeSheet(); deleteRecipe(id); };
        el.querySelector('[data-k="d-save"]').onclick = function () {
          sync();
          var pending = parseItems(el.querySelector('#k-d-add').value); if (pending.length) ings = ings.concat(pending);
          var t = el.querySelector('#k-d-title').value.trim().slice(0, 140), rawUrl = el.querySelector('#k-d-url').value, cur = recipe(id) || r0, patch = {};
          if (!t) { el.querySelector('#k-d-title').focus(); toast('Add the meal name.'); return; }
          if (rawUrl.trim() !== String(cur.url || '').trim()) {
            var c = checkLink(rawUrl); if (c.err) { el.querySelector('#k-d-url').focus(); toast(c.err); return; }
            var dup = live().filter(function (x) { return x.key === c.key && x.id !== id; })[0];
            if (dup) { toast('That link is already saved as ' + (dup.title || 'another recipe') + '.'); return; }
            patch.url = c.url; patch.key = c.key; patch.platform = c.platform; patch.thumb = ''; patch.relinked = true;
          }
          patch.title = t; patch.notes = el.querySelector('#k-d-notes').value.slice(0, 4000);
          patch.favorite = el.querySelector('#k-d-fav').checked;
          patch.want = Object.assign({}, cur.want || {}, { mike: el.querySelector('#k-d-want').checked });
          if (cur.addedBy !== 'guest') patch.shared = el.querySelector('#k-d-shared').checked;
          patch.ingredients = ings.filter(function (i) { return canon(i.name); }).map(function (i) { return { id: i.id || rid(), name: String(i.name).trim().slice(0, 120), amount: String(i.amount || '').trim().slice(0, 40), src: 'mike' }; });
          var b = el.querySelector('[data-k="d-save"]'); b.disabled = true;
          var relinked = patch.relinked; delete patch.relinked;
          patchRecipe(id, patch).then(function () { closeSheet(); toast('Saved.'); if (relinked) fetchThumb(id); }, function () { b.disabled = false; toast('Couldn\u2019t save. Try again.'); });
        };
      }, true);
  }
  function deleteRecipe(id) {
    var r = recipe(id); if (!r) return;
    var plan = activePlan(), inUse = plan && (plan.slots || []).indexOf(id) >= 0, n = cooksOf(id).length;
    confirmSheet('Delete ' + (r.title || 'this recipe') + '?', 'It leaves your cookbook' + (r.shared ? ' and Our Kitchen' : '') + (inUse ? ' and this week\u2019s meals' : '') + '.' + (n ? ' Your ' + n + ' cooking record' + (n > 1 ? 's' : '') + ' (with the name, link, notes and photos) stay in History.' : ''), 'Delete', function () {
      var p = inUse ? writePlan(plan, { slots: (plan.slots || []).map(function (x) { return x === id ? null : x; }) }).then(function (p2) { return cleanObsolete(p2); }) : Promise.resolve();
      p.then(function () { return DB.doc('krecipes/' + id).delete(); }).then(function () { toast('Recipe deleted.'); }, planErr);
    });
  }

  /* ---------- cooking history ---------- */
  function sessHtml(c, compact) {
    var r = recipe(c.recipe), title = r ? r.title : c.title, url = r ? r.url : c.url, plat = r ? r.platform : c.platform;
    var ph = (c.photos || []).map(function (p) { var u = photoUrl(p); return '<button class="k-ph" data-k="photo" data-cook="' + esc(c.id) + '" data-p="' + esc(p) + '" aria-label="Open photo">' + (u ? '<img src="' + esc(u) + '" alt="">' : '') + '</button>'; }).join('');
    var again = { definitely: 'Would make again: definitely', maybe: 'Would make again: maybe', no: 'Wouldn\u2019t make again' }[c.again] || '';
    return '<div class="k-sess">' + (compact ? '' : '<div>' + (r ? titleBtn(r) : '<b>' + esc(title || 'Deleted recipe') + '</b>') + '</div>') +
      '<div class="k-sub">' + esc(niceDate(c.date)) + (c.rating ? ' \u00b7 ' + '\u2605'.repeat(c.rating) : ' \u00b7 not rated') + (again ? ' \u00b7 ' + esc(again) : '') + '</div>' +
      (c.notes ? '<div style="font-size:14px;margin-top:4px">' + esc(c.notes) + '</div>' : '') +
      (ph ? '<div class="k-photos">' + ph + '</div>' : '') +
      '<div class="k-acts" style="margin-top:8px">' + (safeUrl(url) ? '<a class="k-btn sm" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(watchLabel(plat)) + ' \u2197</a>' : '') +
      (r && !r.archived && !compact ? '<button class="k-btn sm" data-k="again" data-id="' + esc(r.id) + '">Make again</button>' : '') +
      '<button class="k-btn sm ghost" data-k="cook-edit" data-cook="' + esc(c.id) + '">' + (c.rating ? 'Edit' : 'Rate / edit') + '</button></div></div>';
  }
  function wireSessions(el) {
    el.querySelectorAll('[data-k="cook-edit"]').forEach(function (b) { b.onclick = function () { var c = cooks.filter(function (x) { return x.id === b.dataset.cook; })[0]; if (c) sheetCook(c.recipe, c); }; });
    el.querySelectorAll('[data-k="photo"]').forEach(function (b) { b.onclick = function () { sheetPhoto(b.dataset.cook, b.dataset.p); }; });
  }

  /* Shrink a photo on the phone before upload (max 1600 px, JPEG): about 150–400 KB each. */
  function shrink(file) {
    return new Promise(function (ok, bad) {
      var u = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(function (b) { b ? ok(b) : bad(new Error('Couldn\u2019t read that photo.')); }, 'image/jpeg', 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(u); bad(new Error('That photo type can\u2019t be opened here. Try a JPEG or PNG.')); };
      img.src = u;
    });
  }
  function uploadPhoto(file) {
    if (!window.AuraCloud || !window.AuraCloud.upload) return Promise.reject(new Error('Photos need AURA\u2019s cloud sign-in.'));
    if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|heic|heif|webp)$/i.test(file.name || '')) return Promise.reject(new Error('Pick a photo.'));
    return shrink(file).then(function (blob) {
      var f; try { f = new File([blob], 'meal.jpg', { type: 'image/jpeg' }); } catch (e) { f = blob; }
      return window.AuraCloud.upload('photos/' + rid() + '.jpg', f);
    }).then(function (res) { if (!res || !res.ok) throw new Error((res && res.error) || 'Upload failed'); return res.path; });
  }

  /* "How was the meal?" — every field optional. Also used to edit or rate a past cooking session. */
  function sheetCook(recipeId, existing) {
    var r = recipe(recipeId), c = existing ? Object.assign({}, existing, { photos: (existing.photos || []).slice() }) : { id: 'c' + rid(), recipe: recipeId, date: todayStr(), rating: null, again: null, notes: '', photos: [], sharePhotos: false };
    var added = [], removed = [], busyUp = 0;
    function starsHtml() { var s = ''; for (var i = 1; i <= 5; i++) s += '<button type="button" data-star="' + i + '" aria-label="' + i + ' star' + (i > 1 ? 's' : '') + '" aria-pressed="' + (c.rating >= i) + '">\u2605</button>'; return s; }
    function againHtml() { return [['definitely', 'Definitely'], ['maybe', 'Maybe'], ['no', 'No']].map(function (a) { return '<button type="button" data-again="' + a[0] + '" aria-pressed="' + (c.again === a[0]) + '">' + a[1] + '</button>'; }).join(''); }
    function photosHtml() {
      return (c.photos || []).map(function (p) { var u = photoUrl(p); return '<span class="k-ph">' + (u ? '<img src="' + esc(u) + '" alt="">' : '') + '<button type="button" class="x" data-rmp="' + esc(p) + '" aria-label="Remove photo">\u2715</button></span>'; }).join('') +
        (busyUp ? '<span class="k-ph" style="display:inline-flex;align-items:center;justify-content:center;font-size:11px;color:var(--ink-3)">Uploading\u2026</span>' : '');
    }
    openSheet('<h3>How was the meal?</h3><div class="k-sub">' + esc(r ? r.title || 'Untitled' : (existing && existing.title) || 'Meal') + ' \u00b7 everything here is optional</div>' +
      '<label for="k-c-date">Date cooked</label><input id="k-c-date" type="date" value="' + esc(c.date || todayStr()) + '" max="' + todayStr() + '">' +
      '<span class="lbl">Your rating</span><div class="k-stars" id="k-c-stars">' + starsHtml() + '</div><div class="k-sub">Tap the same star again to clear it. You can rate later in the week.</div>' +
      '<span class="lbl">Would you make it again?</span><div class="k-choice" id="k-c-again">' + againHtml() + '</div>' +
      '<label for="k-c-notes">Notes (only you see these)</label><textarea id="k-c-notes" placeholder="e.g. Use less honey next time">' + esc(c.notes || '') + '</textarea>' +
      '<span class="lbl">Photos</span><div class="k-photos" id="k-c-photos">' + photosHtml() + '</div>' +
      '<div class="k-acts" style="margin-top:8px"><label class="k-btn sm" for="k-c-file" style="margin:0">Add photo</label><input id="k-c-file" type="file" accept="image/*" multiple class="k-sr"></div>' +
      '<label class="k-check"><input type="checkbox" id="k-c-share"' + (c.sharePhotos ? ' checked' : '') + '> Show these photos in Our Kitchen</label>' +
      '<div class="k-foot">' + (existing ? '<button class="k-btn bad" data-k="c-del">Delete record</button>' : '') + '<button class="k-btn ghost" data-k="close">Cancel</button><button class="k-btn go" data-k="c-save">Save</button></div>',
      function (el) {
        var bg = $('k-sheet-bg'), saved = false;
        bg._onclose = function () { if (!saved) added.forEach(function (p) { window.AuraCloud.removeFile(p); }); };   // cancelled: don't keep unused uploads
        function wire() {
          el.querySelectorAll('[data-star]').forEach(function (b) { b.onclick = function () { var v = Number(b.dataset.star); c.rating = c.rating === v ? null : v; el.querySelector('#k-c-stars').innerHTML = starsHtml(); wire(); }; });
          el.querySelectorAll('[data-again]').forEach(function (b) { b.onclick = function () { c.again = c.again === b.dataset.again ? null : b.dataset.again; el.querySelector('#k-c-again').innerHTML = againHtml(); wire(); }; });
          el.querySelectorAll('[data-rmp]').forEach(function (b) { b.onclick = function () { var p = b.dataset.rmp; c.photos = c.photos.filter(function (x) { return x !== p; }); if (added.indexOf(p) >= 0) { added = added.filter(function (x) { return x !== p; }); window.AuraCloud.removeFile(p); } else removed.push(p); el.querySelector('#k-c-photos').innerHTML = photosHtml(); wire(); }; });
        }
        function redraw() { if (el.isConnected) { el.querySelector('#k-c-photos').innerHTML = photosHtml(); wire(); } }
        wire();
        el.querySelector('#k-c-file').onchange = function (e) {
          var files = Array.prototype.slice.call(e.target.files || [], 0, 6); e.target.value = '';
          files.forEach(function (f) {
            busyUp++; redraw();
            uploadPhoto(f).then(function (p) { if (!el.isConnected && !saved) { window.AuraCloud.removeFile(p); return; } added.push(p); c.photos = (c.photos || []).concat([p]); }, function (err) { toast(err.message || 'Couldn\u2019t add that photo.'); })
              .then(function () { busyUp--; redraw(); setTimeout(redraw, 1200); });
          });
        };
        var del = el.querySelector('[data-k="c-del"]');
        if (del) del.onclick = function () { saved = true; closeSheet(); confirmSheet('Delete this cooking record?', 'Its rating, notes and photos are removed. The recipe stays.', 'Delete', function () { (existing.photos || []).forEach(function (p) { window.AuraCloud.removeFile(p); }); DB.doc('kcooks/' + c.id).delete().then(function () { toast('Record deleted.'); }); }); };
        el.querySelector('[data-k="c-save"]').onclick = function () {
          if (busyUp) { toast('Wait for the photo to finish uploading.'); return; }
          var d = el.querySelector('#k-c-date').value || todayStr(), rec = recipe(c.recipe) || {};
          var out = { recipe: c.recipe, plan: c.plan || (activePlan() ? activePlan().id : null), date: d, rating: c.rating || null, again: c.again || null, notes: el.querySelector('#k-c-notes').value.slice(0, 4000),
            photos: c.photos || [], sharePhotos: el.querySelector('#k-c-share').checked, title: rec.title || c.title || '', url: rec.url || c.url || '', platform: rec.platform || c.platform || '', createdAt: c.createdAt || nowIso(), updatedAt: nowIso() };
          var b = el.querySelector('[data-k="c-save"]'); b.disabled = true;
          cooks = cooks.filter(function (x) { return x.id !== c.id; }).concat([Object.assign({ id: c.id }, out)]); render();
          DB.doc('kcooks/' + c.id).set(out).then(function () {
            saved = true; removed.forEach(function (p) { window.AuraCloud.removeFile(p); });
            if (rec.cover && removed.indexOf(rec.cover) >= 0) patchRecipe(rec.id, { cover: '' });
            closeSheet(); toast(existing ? 'Saved.' : 'Marked as cooked.');
          }, function () { b.disabled = false; toast('Couldn\u2019t save. Try again.'); });
        };
      }, true);
  }
  function sheetPhoto(cookId, path) {
    var c = cooks.filter(function (x) { return x.id === cookId; })[0]; if (!c) return;
    var r = recipe(c.recipe), u = photoUrl(path), title = r ? r.title : c.title, url = r ? r.url : c.url, plat = r ? r.platform : c.platform;
    openSheet((u ? '<img src="' + esc(u) + '" alt="" style="width:100%;border-radius:12px;display:block;max-height:60vh;object-fit:contain;background:var(--panel-2)">' : '') +
      '<h3 style="margin-top:12px">' + esc(title || 'Meal') + '</h3><div class="k-sub">' + esc(niceDate(c.date)) + (c.rating ? ' \u00b7 ' + '\u2605'.repeat(c.rating) : ' \u00b7 not rated') + '</div>' +
      (c.notes ? '<div style="font-size:14px;margin-top:6px">' + esc(c.notes) + '</div>' : '') +
      '<div class="k-acts">' + (safeUrl(url) ? '<a class="k-btn sm" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(watchLabel(plat)) + ' \u2197</a>' : '') +
      (r && !r.archived ? '<button class="k-btn sm" data-k="p-again">Make again</button><button class="k-btn sm ghost" data-k="p-cover">' + (r.cover === path ? 'Cover photo \u2713' : 'Use as cover') + '</button>' : '') + '</div>' +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Close</button></div>',
      function (el) {
        var a = el.querySelector('[data-k="p-again"]'); if (a) a.onclick = function () { closeSheet(); addToWeek(r.id); };
        var cv = el.querySelector('[data-k="p-cover"]'); if (cv) cv.onclick = function () { var was = r.cover === path; patchRecipe(r.id, { cover: was ? '' : path }); closeSheet(); toast(was ? 'Cover cleared.' : 'Cover photo set.'); };
      }, true);
  }

  /* ---------- Finish week ---------- */
  function finishWeek() {
    var plan = activePlan(); if (!plan) return;
    confirmSheet('Finish this week?', 'This week\u2019s meals move to History and Kitchen starts a fresh week: meals cleared, the grocery list and checkboxes start empty. Recipes, ratings, notes, photos and spending are all kept. Nothing is marked as cooked unless you did it.', 'Finish week', function () {
      var titles = (plan.slots || []).map(function (id) { var r = id && recipe(id); return r ? r.title || '' : ''; });
      writePlan(plan, { status: 'done', finishedAt: nowIso(), titles: titles }).then(function () { return saveState({ active: null }); })
        .then(function () { toast('Week finished. Pick next week\u2019s meals when you\u2019re ready.'); view = 'week'; render(); }, planErr);
    }, true);
  }

  /* ---------- Our Kitchen link ---------- */
  function b64url(bytes) { var s = ''; bytes.forEach(function (b) { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function sha256hex(s) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) { return Array.from(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }); }
  function shareUrl() { if (!share || !share.on || !share.token) return ''; return new URL('our-kitchen.html', location.href.split('#')[0].split('?')[0]).toString() + '#t=' + share.token; }
  function newLink() {
    var token = b64url(crypto.getRandomValues(new Uint8Array(32)));
    return sha256hex(token).then(function (h) {
      var d = { on: true, token: token, hash: h, createdAt: nowIso() };
      share = d; render();
      return DB.doc('kshare/link').set(d);
    }).then(function () { toast('Our Kitchen link ready. Any older link no longer works.'); }, function () { toast('Couldn\u2019t make the link. Try again.'); });
  }
  function linkOff() {
    var d = { on: false, token: '', hash: '', offAt: nowIso() }; share = d; render();
    return DB.doc('kshare/link').set(d).then(function () { toast('Sharing is off. The link no longer opens anything.'); });
  }

  /* ---------- render pieces ---------- */
  function mealCard(plan, slot, items) {
    var id = plan && plan.slots ? plan.slots[slot] : null, r = id && recipe(id);
    if (!r) return '<div class="card k-meal" style="padding:14px"><div class="k-slotlbl" style="margin-bottom:8px">Meal ' + (slot + 1) + '</div><button class="k-empty-slot" data-k="pick" data-slot="' + slot + '">+ Pick meal ' + (slot + 1) + ' from your cookbook</button></div>';
    var st = stats(r.id), byKey = {}; items.forEach(function (i) { byKey[i.key] = i; });
    var seen = {}, ingHtml = (r.ingredients || []).filter(usable).map(function (i) {
      var k = slug(canon(i.name)); if (seen[k]) return ''; seen[k] = 1;
      var it = byKey[k] || {}, have = !!it.have;
      return '<label class="k-ing' + (have ? ' have' : '') + '"><input type="checkbox" id="k-h-' + slot + '-' + esc(k) + '" data-have="' + esc(k) + '"' + (have ? ' checked' : '') + '><span><span class="nm">' + esc(i.name) + '</span>' +
        (it.both ? '<span class="k-both">Used in both meals</span>' : '') + (i.amount ? '<div class="amt">' + esc(i.amount) + '</div>' : '') + '</span></label>';
    }).join('');
    var photos = [];
    st.list.forEach(function (c) { (c.photos || []).forEach(function (p) { if (photos.length < 4) photos.push('<button class="k-ph" data-k="photo" data-cook="' + esc(c.id) + '" data-p="' + esc(p) + '" aria-label="Open photo">' + (photoUrl(p) ? '<img src="' + esc(photoUrl(p)) + '" alt="">' : '') + '</button>'); }); });
    var fk = 'ing-' + plan.id + '-' + slot;
    return '<div class="card k-meal">' + coverHtml(r) + '<div class="in"><div class="k-slotlbl">Meal ' + (slot + 1) + '</div>' + titleBtn(r) +
      '<div class="k-sub">' + esc(r.platform) + ' \u00b7 ' + esc(byLine(r)) + '</div>' +
      (st.n ? '<div class="k-sub">Cooked ' + st.n + '\u00d7 \u00b7 last ' + esc(niceDate(st.last)) + (st.avg != null ? ' \u00b7 ' + stars(st.avg) : '') + '</div>' : '') +
      (st.lastNote ? '<div style="font-size:13.5px;margin-top:6px;color:var(--ink-2)">Last time: ' + esc(st.lastNote) + '</div>' : '') +
      (r.notes ? '<div style="font-size:13.5px;margin-top:4px;color:var(--ink-2)">Notes: ' + esc(r.notes) + '</div>' : '') +
      (photos.length ? '<div class="k-photos">' + photos.join('') + '</div>' : '') +
      '<div class="k-acts">' + watchBtn(r, 'go wide') + '</div>' +
      '<div class="k-acts" style="margin-top:8px"><button class="k-btn sm" data-k="cooked" data-id="' + esc(r.id) + '">Mark as cooked</button><button class="k-btn sm ghost" data-k="pick" data-slot="' + slot + '">Change meal</button></div>' +
      (ingHtml ? '<details class="k-fold" data-fold="' + esc(fk) + '"' + (openFolds[fk] ? ' open' : '') + '><summary>Ingredients \u00b7 check what you have</summary><div class="k-hint">Check everything you already have at home</div>' + ingHtml + '</details>' : '') +
      '</div></div>';
  }
  function groceryHtml(plan, items) {
    var buy = items.filter(function (i) { return !i.have && !i.removed; }), have = items.filter(function (i) { return i.have && !i.removed; }), gone = items.filter(function (i) { return i.removed; });
    var by = {}; buy.forEach(function (i) { (by[i.cat] = by[i.cat] || []).push(i); });
    var rows = CAT_ORDER.filter(function (c) { return by[c]; }).map(function (c) {
      return '<div class="k-cat">' + esc(c) + '</div>' + by[c].map(function (i) {
        return '<div class="k-row"><div class="main"><div class="nm">' + esc(i.name) + (i.both ? '<span class="k-both">Both meals</span>' : '') + '</div>' +
          (i.amounts.length ? '<div class="meta">' + esc(i.amounts.join(' + ')) + '</div>' : '') + (i.note ? '<div class="note">' + esc(i.note) + '</div>' : '') + '</div>' +
          '<button class="k-ibtn" data-k="have" data-key="' + esc(i.key) + '" aria-label="Have ' + esc(i.name) + ' at home">Have</button>' +
          '<button class="k-ibtn" data-k="note" data-key="' + esc(i.key) + '" aria-label="' + (i.note ? 'Edit note for ' : 'Add note for ') + esc(i.name) + '">Note</button>' +
          '<button class="k-ibtn" data-k="rm" data-key="' + esc(i.key) + '" aria-label="Remove ' + esc(i.name) + ' from this week">\u2715</button></div>';
      }).join('');
    }).join('');
    return '<div class="k-sum"><b>' + buy.length + '</b> to buy' + (have.length ? ' \u00b7 ' + have.length + ' at home' : '') + '</div>' +
      '<div class="k-tools"><button class="k-btn sm" data-k="add">+ Add items</button>' + (buy.length ? '<button class="k-btn sm ghost" data-k="copy">Copy list</button><button class="k-btn sm ghost" data-k="share">Share list</button>' : '') +
      '<a class="k-btn sm ghost" href="https://www.instacart.com/" target="_blank" rel="noopener noreferrer">Open Instacart \u2197</a></div>' +
      (rows || '<div class="k-sub">Add groceries here only if you want a list. Meals with saved ingredients fill it in by themselves.</div>') +
      (gone.length ? '<details class="k-fold"><summary>Removed this week (' + gone.length + ')</summary>' + gone.map(function (i) { return '<div class="k-row"><div class="main"><div class="nm" style="color:var(--ink-3)">' + esc(i.name) + '</div></div><button class="k-btn sm ghost" data-k="unrm" data-key="' + esc(i.key) + '">Undo</button></div>'; }).join('') + '</details>' : '') +
      (have.length ? '<details class="k-fold"><summary>Already at home (' + have.length + ')</summary>' + have.map(function (i) { return '<div class="k-row"><div class="main"><div class="nm" style="color:var(--ink-3)">' + esc(i.name) + '</div></div><button class="k-btn sm ghost" data-k="need" data-key="' + esc(i.key) + '">Need it</button></div>'; }).join('') + '</details>' : '');
  }
  function weekHtml(plan, items) {
    var buy = items.filter(function (i) { return !i.have && !i.removed; }).length, spend = plan && plan.spend != null ? plan.spend : '';
    return '<div class="k-meals">' + mealCard(plan, 0, items) + mealCard(plan, 1, items) + '</div>' +
      '<div class="k-sub" style="margin:10px 2px 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap">Two meals, lunch and dinner, ' + (plan && plan.saturday ? 'Monday\u2013Saturday' : 'Monday\u2013Friday') +
      (plan ? ' <button class="k-btn sm ghost" data-k="sat">' + (plan.saturday ? 'Mon\u2013Fri only' : 'Add Saturday') + '</button>' : '') + '</div>' +
      '<div class="card pad" style="margin-top:14px">' +
      '<details class="k-fold big" data-fold="groc"' + (openFolds.groc ? ' open' : '') + ' style="margin-top:0"><summary>Grocery list (optional)' + (buy ? ' \u00b7 ' + buy + ' to buy' : '') + '</summary>' + groceryHtml(plan, items) + '</details>' +
      '<details class="k-fold big" data-fold="spend"' + (openFolds.spend ? ' open' : '') + '><summary>Grocery spending (optional)' + (spend !== '' ? ' \u00b7 $' + esc(spend) : '') + '</summary>' +
      '<label class="k-sub" for="k-spend" style="display:block;margin:4px 0 6px">How much did you spend on groceries this week? Target about $' + esc(settings().target || 100) + ' ($75\u2013$130) incl. fees and tip.</label>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><input id="k-spend" type="number" inputmode="decimal" min="0" step="0.01" placeholder="e.g. 96.40" value="' + esc(spend) + '" style="flex:0 1 160px"><button class="k-btn sm" data-k="spend">Save</button></div>' +
      '<div class="k-sub">Private. Not added to Money.</div></details>' +
      (plan ? '<div class="k-acts" style="margin-top:14px"><button class="k-btn sm ghost" data-k="finish">Finish week</button></div>' : '') + '</div>';
  }
  var FILTERS = [['all', 'All recipes'], ['want-me', 'I want to try'], ['want-guest', '{g} wants to try'], ['want-both', 'Both want to try'], ['untried', 'Haven\u2019t made yet'], ['cooked', 'Cooked before'],
    ['recent', 'Recently cooked'], ['top', 'Highest rated'], ['four', '4 stars and above'], ['most', 'Most often cooked'], ['again', 'Would make again'], ['fav', 'Favorites'],
    ['TikTok', 'TikTok'], ['Instagram', 'Instagram'], ['YouTube', 'YouTube'], ['Website', 'Other websites'], ['private', 'Not shared'], ['archived', 'Archived']];
  function filtered() {
    var q = cbSearch.toLowerCase().trim(), f = cbFilter;
    var rs = live().filter(function (r) { return f === 'archived' ? r.archived : !r.archived; });
    var S = {}; rs.forEach(function (r) { S[r.id] = stats(r.id); });
    rs = rs.filter(function (r) {
      var w = wantOf(r), s = S[r.id];
      switch (f) {
        case 'want-me': return w.mike; case 'want-guest': return w.guest; case 'want-both': return w.mike && w.guest;
        case 'untried': return !s.n; case 'cooked': case 'recent': case 'most': return s.n > 0;
        case 'top': return s.avg != null; case 'four': return s.avg != null && s.avg >= 4; case 'again': return s.again === 'definitely';
        case 'fav': return r.favorite; case 'private': return !r.shared;
        case 'TikTok': case 'Instagram': case 'YouTube': case 'Website': return r.platform === f;
        default: return true;
      }
    });
    if (q) rs = rs.filter(function (r) { return String(r.title || '').toLowerCase().indexOf(q) >= 0; });
    var by = { recent: function (a, b) { return S[b.id].last > S[a.id].last ? 1 : -1; }, top: function (a, b) { return S[b.id].avg - S[a.id].avg; }, most: function (a, b) { return S[b.id].n - S[a.id].n; } }[f];
    rs.sort(by || function (a, b) { return (b.createdAt || '') < (a.createdAt || '') ? -1 : 1; });
    return { rs: rs, S: S };
  }
  function cookbookHtml() {
    var n = names(), x = filtered(), plan = activePlan();
    var opts = FILTERS.map(function (f) { return '<option value="' + f[0] + '"' + (cbFilter === f[0] ? ' selected' : '') + '>' + esc(f[1].replace('{g}', n.guest)) + '</option>'; }).join('');
    return '<div class="k-cbbar"><input type="search" id="k-cb-q" value="' + esc(cbSearch) + '" placeholder="Search by meal name" autocomplete="off" data-1p-ignore data-lpignore="true"><select id="k-cb-f" aria-label="Show">' + opts + '</select></div>' +
      (x.rs.length ? '<div class="k-recipes">' + x.rs.map(function (r) {
        var s = x.S[r.id], w = wantOf(r), inWeek = plan && (plan.slots || []).indexOf(r.id) >= 0;
        return '<div class="card k-rc" data-rid="' + esc(r.id) + '">' + coverHtml(r) + '<div class="in">' + titleBtn(r, ' style="font-size:15.5px"') +
          '<div class="k-sub">' + esc(r.platform) + ' \u00b7 saved ' + esc(niceDate(r.createdAt)) + ' \u00b7 ' + esc(byLine(r)) + '</div>' +
          (s.n ? '<div class="k-sub">' + (s.avg != null ? stars(s.avg) + ' \u00b7 ' : '') + 'cooked ' + s.n + '\u00d7 \u00b7 last ' + esc(niceDate(s.last)) + '</div>' : '') +
          '<div>' + wantTags(r) + (r.favorite ? '<span class="k-tag acc">\u2605 Favorite</span>' : '') + (r.shared ? '' : '<span class="k-tag">Not shared</span>') + (inWeek ? '<span class="k-tag acc">This week</span>' : '') + '</div>' +
          '<div class="k-acts">' + watchBtn(r) +
          (r.archived || inWeek ? '' : '<button class="k-btn sm ghost" data-k="toweek" data-id="' + esc(r.id) + '">' + (s.n ? 'Make again' : 'Add to this week') + '</button>') +
          '<button class="k-ibtn" data-k="want" data-id="' + esc(r.id) + '" aria-pressed="' + w.mike + '" aria-label="' + (w.mike ? 'Remove from my want to try' : 'I want to try this') + '" title="Want to try">\u2665</button>' +
          '<button class="k-ibtn" data-k="fav" data-id="' + esc(r.id) + '" aria-pressed="' + !!r.favorite + '" aria-label="' + (r.favorite ? 'Remove from favorites' : 'Add to favorites') + '" title="Favorite">' + (r.favorite ? '\u2605' : '\u2606') + '</button>' +
          '<button class="k-ibtn" data-k="detail" data-id="' + esc(r.id) + '" aria-label="Details and edit" title="Details">\u22ef</button>' +
          '<button class="k-ibtn" data-k="del" data-id="' + esc(r.id) + '" aria-label="Delete ' + esc(r.title || 'recipe') + '" title="Delete">\ud83d\uddd1</button></div></div></div>';
      }).join('') + '</div>' : '<div class="empty">' + (live().length ? 'No recipe matches.' : 'No recipes yet. Add a meal name and its link at the top.') + '</div>');
  }
  function historyHtml() {
    var seg = function (k, t) { return '<button data-k="hview" data-v="' + k + '" aria-pressed="' + (histView === k) + '">' + t + '</button>'; };
    var cs = cooks.slice().sort(function (a, b) { return (b.date || '') < (a.date || '') ? -1 : (b.date || '') > (a.date || '') ? 1 : 0; });
    var body;
    if (histView === 'photos') {
      var ph = []; cs.forEach(function (c) { (c.photos || []).forEach(function (p) { ph.push({ c: c, p: p }); }); });
      body = ph.length ? '<div class="k-gallery">' + ph.map(function (x) { var u = photoUrl(x.p), r = recipe(x.c.recipe), t = (r ? r.title : x.c.title) || 'Meal'; return '<button data-k="photo" data-cook="' + esc(x.c.id) + '" data-p="' + esc(x.p) + '" aria-label="' + esc(t) + '">' + (u ? '<img src="' + esc(u) + '" alt="">' : '') + '<span class="cap">' + esc(t) + ' \u00b7 ' + esc(niceDate(x.c.date)) + '</span></button>'; }).join('') + '</div>'
        : '<div class="empty">No meal photos yet. Add one when you mark a meal as cooked.</div>';
    } else if (histView === 'weeks') {
      var ws = Object.keys(plans).map(function (k) { return plans[k]; }).filter(function (p) { return p.status === 'done' || p.spend != null; }).sort(function (a, b) { return (b.finishedAt || b.createdAt || '') < (a.finishedAt || a.createdAt || '') ? -1 : 1; });
      body = ws.length ? '<div class="card pad">' + ws.map(function (p) {
        var ts = (p.slots || []).map(function (id, i) { var r = id && recipe(id); return r ? r.title : (p.titles && p.titles[i]) || ''; }).filter(Boolean);
        return '<div class="k-row"><div class="main"><div class="nm">' + esc(ts.join(' + ') || 'No meals picked') + '</div><div class="meta">' + (p.status === 'done' ? 'Week finished ' + esc(niceDate(p.finishedAt)) : 'This week') + '</div></div><div class="k-sum">' + (p.spend != null ? '<b>$' + esc(p.spend) + '</b>' : '\u2014') + '</div></div>';
      }).join('') + '</div>' : '<div class="empty">Finished weeks and grocery spending show up here.</div>';
    } else {
      body = cs.length ? '<div class="card pad">' + cs.map(function (c) { return sessHtml(c, false); }).join('') + '</div>' : '<div class="empty">Nothing cooked yet. Use Mark as cooked on this week\u2019s meals.</div>';
    }
    return '<div class="k-seg" role="group" aria-label="History view" style="margin:0 0 12px">' + seg('meals', 'Meals') + seg('photos', 'Photos') + seg('weeks', 'Weeks') + '</div>' + body;
  }
  function settingsHtml() {
    var n = names(), u = shareUrl(), s = settings();
    return '<div class="card pad"><div class="cardhead"><h2>Our Kitchen</h2><span class="rule"></span></div>' +
      '<p style="margin:0 0 8px;font-size:14px;line-height:1.5">A private link for ' + esc(n.guest) + ' (works in Chrome on Android \u2014 no account or app). She can add recipes, browse and search the shared ones, open the original videos, mark what she wants to try, and suggest this week\u2019s meals; suggestions wait for you on Today and here. She never sees anything else in AURA \u2014 not your notes, ratings, spending, ingredients or unshared recipes.</p>' +
      (u ? '<input readonly id="k-share-url" value="' + esc(u) + '" style="width:100%" aria-label="Our Kitchen link"><div class="k-acts"><button class="k-btn sm go" data-k="share-copy">Copy link</button><a class="k-btn sm ghost" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">Open it \u2197</a><button class="k-btn sm ghost" data-k="share-new">Replace link</button><button class="k-btn sm bad" data-k="share-off">Turn sharing off</button></div>' +
        '<div class="k-sub" style="margin-top:8px">Made ' + esc(niceDate(share.createdAt)) + '. AURA never sends it for you \u2014 send it to ' + esc(n.guest) + ' yourself. It keeps working week after week until you replace it or turn it off.</div>'
        : '<div class="k-acts"><button class="k-btn sm go" data-k="share-new">Create link</button></div>') +
      '<details class="k-fold"><summary>How the link is protected</summary><div style="font-size:13.5px;line-height:1.55;color:var(--ink-2)">' +
      '<p>The link carries a random 256-bit code after a # sign, so it isn\u2019t sent to websites or saved in their logs. The server keeps a scrambled fingerprint of it; a Supabase server function checks it on every request and hands back only the shared Kitchen fields.</p>' +
      '<p>Because it doesn\u2019t expire, anyone who has the link can do what ' + esc(n.guest) + ' can (see and add shared recipes, suggest meals) until you replace it or turn it off. Don\u2019t post it anywhere. If it\u2019s ever forwarded, tap Replace link \u2014 the old one stops working at once. The page asks search engines not to list it.</p></div></details></div>' +
      '<div class="card pad" style="margin-top:14px"><div class="cardhead"><h2>Settings</h2><span class="rule"></span></div>' +
      '<label class="k-sub" for="k-n-mike" style="display:block">Your name in Kitchen</label><input id="k-n-mike" value="' + esc(n.mike) + '" maxlength="30" style="width:100%">' +
      '<label class="k-sub" for="k-n-guest" style="display:block;margin-top:10px">Her name in Kitchen</label><input id="k-n-guest" value="' + esc(n.guest) + '" maxlength="30" style="width:100%">' +
      '<label class="k-sub" for="k-target" style="display:block;margin-top:10px">Weekly grocery target ($)</label><input id="k-target" type="number" inputmode="decimal" min="0" value="' + esc(s.target || 100) + '" style="width:160px">' +
      '<label class="k-check" style="margin-top:8px"><input type="checkbox" id="k-sharenew"' + (s.shareNew !== false ? ' checked' : '') + '> New recipes I save go into Our Kitchen</label>' +
      '<div class="k-acts"><button class="k-btn sm" data-k="set-save">Save settings</button></div></div>';
  }

  function render() {
    renderToday();
    var plan = activePlan(), items = groceries(plan), ns = openSugg().length;
    var cnt = $('c-kitchen'); if (cnt) cnt.textContent = ns ? String(ns) : '';
    if (sec.hidden && !$('k-sheet-bg')) { sec.dataset.stale = '1'; return; }
    var act = document.activeElement, keepId = act && act.id && sec.contains(act) ? act.id : null, selS = keepId && act.selectionStart;
    if (!render.keepForm && $('k-name')) render.form = { name: $('k-name').value, link: $('k-link').value };
    render.keepForm = false;
    var loading = !(ready.r && ready.p && ready.l && ready.s);
    var seg = function (k, t) { return '<button data-k="view" data-v="' + k + '" aria-pressed="' + (view === k) + '">' + t + '</button>'; };
    var body;
    if (!DB) body = '<div class="empty">Kitchen opens once you\u2019re signed in to AURA.</div>';
    else if (loading) body = '<div class="empty">Loading your kitchen\u2026</div>';
    else if (view === 'cookbook') body = cookbookHtml();
    else if (view === 'history') body = historyHtml();
    else if (view === 'settings') body = settingsHtml();
    else body = weekHtml(plan, items);
    var f = render.form || { name: '', link: '' };
    sec.innerHTML = '<div class="card pad k-top"><h1>Kitchen</h1>' +
      '<div class="k-eyebrow">Save a recipe</div>' +
      '<form class="k-save" id="k-save-form" novalidate><label class="k-sr" for="k-name">Meal name</label><input id="k-name" autocomplete="off" data-1p-ignore data-lpignore="true" maxlength="140" placeholder="Meal name" value="' + esc(f.name) + '">' +
      '<label class="k-sr" for="k-link">Recipe link</label><input id="k-link" type="url" inputmode="url" autocomplete="off" data-1p-ignore data-lpignore="true" placeholder="TikTok, Instagram, YouTube or website link" value="' + esc(f.link) + '"><button class="k-btn go" type="submit">Save recipe</button></form>' +
      (msg ? '<div class="k-msg ' + esc(msg.c) + '" role="status">' + esc(msg.t) + '</div>' : '') +
      suggCards('kitchen') +
      '<div class="k-seg" role="group" aria-label="Kitchen sections">' + seg('week', 'This week') + seg('cookbook', 'Cookbook (' + live().filter(function (r) { return !r.archived; }).length + ')') + seg('history', 'History') + seg('settings', 'Our Kitchen & settings') + '</div></div>' +
      '<div style="margin-top:14px">' + body + '</div>';
    if (keepId && $(keepId)) { var el = $(keepId); el.focus({ preventScroll: true }); try { if (selS != null) el.setSelectionRange(selS, selS); } catch (e) {} }
  }

  function renderToday() {
    var t = $('v-today'); if (!t) return;
    var card = $('k-todaycard');
    if (!card) { card = document.createElement('div'); card.id = 'k-todaycard'; card.className = 'card pad sec'; card.hidden = true; var anchor = $('in-todaycard') || $('money-summary'); t.insertBefore(card, anchor ? anchor.nextSibling : null); }
    var plan = activePlan(), meals = plan ? (plan.slots || []).map(function (id) { return id && recipe(id); }).filter(Boolean) : [], ss = suggCards('today');
    if (!meals.length && !ss) { card.hidden = true; return; }
    card.hidden = false;
    card.innerHTML = '<div class="cardhead"><h2>This week\u2019s meals</h2><span class="rule"></span></div>' + ss +
      (meals.length ? '<div class="k-tdrow" data-k="open" role="link" tabindex="0" title="Open Kitchen"><div>' + meals.map(function (r) { return '<div class="k-tdm">' + esc(r.title || 'Untitled') + '</div>'; }).join('') + '</div><div class="k-sub">Open Kitchen</div></div>' : '');
  }

  /* ---------- events ---------- */
  function goKitchen() { var b = tabs.querySelector('button[data-v="kitchen"]'); if (b) b.click(); }
  document.addEventListener('click', function (e) {
    var tc = e.target.closest('#k-todaycard [data-k="open"],#k-todaycard [data-k="open-kitchen"]'); if (tc) { view = 'week'; goKitchen(); return; }
    var sb = e.target.closest('#k-todaycard [data-k^="sugg-"],#v-kitchen [data-k^="sugg-"]');
    if (sb) { var s = sugg.filter(function (x) { return x.id === sb.dataset.id; })[0]; if (s) { var sk = sb.dataset.k; if (sk === 'sugg-ok') acceptSugg(s); else if (sk === 'sugg-undo') undoSet(s); else if (sk === 'sugg-seen') closeSugg(s, 'seen'); else closeSugg(s, 'dismissed').then(function () { toast('Suggestion dismissed.'); }); } return; }
    if (e.target.closest('[data-k="close"]') && e.target.closest('.k-sheet')) { closeSheet(); return; }
    var b = e.target.closest('#v-kitchen [data-k]'); if (!b) return;
    var k = b.dataset.k, plan = activePlan(), id = b.dataset.id, r = id && recipe(id);
    if (k === 'view') { view = b.dataset.v; render(); return; }
    if (k === 'hview') { histView = b.dataset.v; render(); return; }
    if (k === 'pick') { sheetPick(Number(b.dataset.slot)); return; }
    if (k === 'detail' && r) { sheetDetail(r.id); return; }
    if (k === 'del' && r) { deleteRecipe(r.id); return; }
    if ((k === 'toweek' || k === 'again') && r) { addToWeek(r.id); return; }
    if (k === 'cooked' && r) { sheetCook(r.id); return; }
    if (k === 'cook-edit') { var c = cooks.filter(function (x) { return x.id === b.dataset.cook; })[0]; if (c) sheetCook(c.recipe, c); return; }
    if (k === 'photo') { sheetPhoto(b.dataset.cook, b.dataset.p); return; }
    if (k === 'fav' && r) { patchRecipe(r.id, { favorite: !r.favorite }); return; }
    if (k === 'want' && r) { patchRecipe(r.id, { want: Object.assign({}, r.want || {}, { mike: !wantOf(r).mike }) }); return; }
    if (k === 'sat' && plan) { writePlan(plan, { saturday: !plan.saturday }).catch(planErr); return; }
    if (k === 'finish') { finishWeek(); return; }
    if (k === 'spend') {
      var v = $('k-spend').value.trim(), num = v === '' ? null : Math.round(Number(v) * 100) / 100;
      if (v !== '' && !(num >= 0 && num < 100000)) { say('Enter an amount like 96.40.', 'bad'); return; }
      ensurePlan().then(function (p) { return writePlan(p, { spend: num }); }).then(function () { toast(num == null ? 'Spending cleared.' : 'Saved $' + num + ' for this week.'); }, planErr); return;
    }
    if (k === 'share-new') { if (share && share.on) confirmSheet('Replace the link?', 'The current link stops working right away. You\u2019ll need to send ' + names().guest + ' the new one.', 'Replace link', newLink); else newLink(); return; }
    if (k === 'share-off') { confirmSheet('Turn sharing off?', 'The link stops working right away. Recipes stay as they are. You can make a new link any time.', 'Turn off', linkOff); return; }
    if (k === 'share-copy') { copyText(shareUrl(), 'Link copied. Send it to ' + names().guest + ' yourself.'); return; }
    if (k === 'set-save') {
      var nm = $('k-n-mike').value.trim().slice(0, 30) || 'Mike', ng = $('k-n-guest').value.trim().slice(0, 30) || 'Line', tg = Number($('k-target').value) || 100;
      saveSettings({ names: { mike: nm, guest: ng }, target: tg, shareNew: $('k-sharenew').checked }).then(function () { toast('Settings saved.'); }); return;
    }
    if (k === 'add') { sheetAddItems(); return; }
    if (k === 'copy') { copyText(listText(plan)); return; }
    if (k === 'share') { var txt = listText(plan); if (navigator.share) navigator.share({ title: 'Grocery list', text: txt }).catch(function () {}); else copyText(txt); return; }
    var key = b.dataset.key; if (!key || !plan) return;
    var item = groceries(plan).filter(function (i) { return i.key === key; })[0]; if (!item) return;
    if (k === 'have') { setLine(plan, key, { have: true }); toast(item.name + ' marked as at home.', function () { setLine(plan, key, { have: false }); }); }
    if (k === 'need') setLine(plan, key, { have: false });
    if (k === 'note') sheetNote(item);
    if (k === 'rm') { setLine(plan, key, { removed: true }); toast('Removed ' + item.name + ' for this week.', function () { setLine(plan, key, { removed: false }); }); }
    if (k === 'unrm') setLine(plan, key, { removed: false });
  });
  /* Add one or many grocery items: "Chicken breast, broccoli, rice and dish soap" → 4 items. */
  function sheetAddItems() {
    openSheet('<h3>Add to the grocery list</h3><label for="k-a-name">Items \u2014 one, a comma list, or one per line</label><textarea id="k-a-name" style="min-height:70px" placeholder="Chicken breast, broccoli, garlic powder, rice and dish soap"></textarea>' +
      '<label for="k-a-note">Note (optional, when adding one item)</label><input id="k-a-note" placeholder="e.g. Buy three boxes if on sale" maxlength="140">' +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button><button class="k-btn go" data-k="add-go">Add</button></div>',
      function (el) {
        el.querySelector('[data-k="add-go"]').onclick = function () {
          var its = parseItems(el.querySelector('#k-a-name').value); if (!its.length) { el.querySelector('#k-a-name').focus(); return; }
          var note = its.length === 1 ? el.querySelector('#k-a-note').value.trim().slice(0, 140) : '';
          ensurePlan().then(function (p) {
            closeSheet();
            var have = {}; groceries(p).forEach(function (i) { if (!i.removed) have[canon(i.name)] = i; });
            var added = 0, already = [];
            its.forEach(function (it) {
              var c = canon(it.name), d = have[c];
              if (d) { if (d.have && d.key) setLine(p, d.key, { have: false }); already.push(d.name); return; }
              have[c] = { name: it.name }; added++;
              setLine(p, 'm-' + slug(c), { manual: true, name: it.name.slice(0, 80), cat: category(it.name), note: note, have: false, removed: false, deleted: false });
            });
            openFolds.groc = true; render();
            toast((added ? 'Added ' + added + ' item' + (added > 1 ? 's' : '') + '.' : '') + (already.length ? ' Already on the list: ' + already.slice(0, 3).join(', ') + '.' : ''));
          }, planErr);
        };
      });
  }
  function sheetNote(item) {
    var plan = activePlan(); if (!plan) return;
    openSheet('<h3>Note for ' + esc(item.name) + '</h3><input id="k-n" value="' + esc(item.note) + '" placeholder="e.g. Get the family pack" maxlength="140">' +
      '<div class="k-sub" style="margin-top:6px">Only for this week\u2019s list.</div>' +
      '<div class="k-foot"><button class="k-btn ghost" data-k="close">Cancel</button>' + (item.note ? '<button class="k-btn ghost" data-k="clear">Clear note</button>' : '') + '<button class="k-btn go" data-k="nsave">Save note</button></div>',
      function (el) {
        var save = function (v) { closeSheet(); setLine(plan, item.key, { note: String(v || '').trim().slice(0, 140) }); };
        el.querySelector('[data-k="nsave"]').onclick = function () { save(el.querySelector('#k-n').value); };
        var c = el.querySelector('[data-k="clear"]'); if (c) c.onclick = function () { save(''); };
        el.querySelector('#k-n').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); save(e.target.value); } };
      });
  }
  document.addEventListener('change', function (e) {
    var x = e.target.closest('#v-kitchen input[data-have]');
    if (x) { var plan = activePlan(); if (plan) setLine(plan, x.dataset.have, { have: x.checked }); return; }
    if (e.target.id === 'k-cb-f') { cbFilter = e.target.value; render(); }
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('#k-todaycard [data-k="open"]')) { e.preventDefault(); view = 'week'; goKitchen(); }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'k-save-form') return;
    e.preventDefault(); saveNew($('k-name').value, $('k-link').value);
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'k-cb-q') { cbSearch = e.target.value; render(); }
  });
  document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.dataset && d.dataset.fold) openFolds[d.dataset.fold] = d.open; }, true);
  new MutationObserver(function () { if (!sec.hidden && sec.dataset.stale) { delete sec.dataset.stale; render(); } }).observe(sec, { attributes: true, attributeFilter: ['hidden'] });

  /* test hooks for the offline checks (no effect in normal use) */
  window.__kitchen = { canon: canon, parseItems: parseItems, checkLink: checkLink, category: category, stats: stats };

  connect();
  render();
  try { if (localStorage.getItem('pos.view') === 'kitchen' && typeof window.show === 'function') window.show('kitchen'); } catch (e) {}
})();
