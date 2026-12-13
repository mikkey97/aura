(function(){
  /* Workout plan, exactly as provided */
  const PLAN = {
    monday:{ label:"Monday", short:"MON", dow:1, groups:["Abs","Chest","Shoulder","Triceps"], blocks:[
      { type:"superset", n:1, tag:"Abs", items:[
        { name:"Weighted sit up", sets:"3", reps:"10" },
        { name:"Russian twist weighted", sets:"3", reps:"10" },
        { name:"Sit up", sets:"3", reps:"10" } ]},
      { type:"single", items:[
        { num:1, name:"Push up", sets:"3", reps:"12" },
        { num:2, name:"Single hand cable overhead press", sets:"3", reps:"10", note:"Increase weight" },
        { num:3, name:"Single hand tricep pull down", sets:"3", reps:"10", note:"Increase weight" },
        { num:4, name:"Flat bench EZ curl", sets:"3", reps:"10" } ]},
      { type:"superset", n:2, items:[
        { name:"Shoulder press", sets:"3", reps:"10" },
        { name:"Forearm curl", sets:"3", reps:"10" } ]},
      { type:"single", items:[
        { num:5, name:"Curl", sets:"3", reps:"10" },
        { num:6, name:"Machine shoulder press", sets:"3", reps:"8", note:"Increase weight" },
        { num:7, name:"Weight dips", sets:"3", reps:"Until failure", note:"Minimum 8 reps" } ]}
    ]},
    tuesday:{ label:"Tuesday", short:"TUE", dow:2, groups:["Abs","Legs"], blocks:[
      { type:"superset", n:1, tag:"Abs", items:[
        { name:"Weighted sit up", sets:"2", reps:"10" },
        { name:"Russian twist weighted", sets:"2", reps:"10" },
        { name:"Sit up", sets:"2", reps:"10" } ]},
      { type:"single", items:[
        { num:1, name:"Leg curl", sets:"3", reps:"15" },
        { num:2, name:"Hack squat", sets:"3", reps:"8" },
        { num:3, name:"Squat", sets:"3", reps:"8" },
        { num:4, name:"Leg press", sets:"3", reps:"10" },
        { num:5, name:"Calf raises", sets:"3", reps:"15" },
        { num:6, name:"Hamstrings curl", sets:"3", reps:"10" },
        { num:7, name:"Leg open up", sets:"3", reps:"10" },
        { num:8, name:"Leg close up", sets:"3", reps:"10" } ]}
    ]},
    thursday:{ label:"Thursday", short:"THU", dow:4, groups:["Abs","Back","Biceps"], blocks:[
      { type:"superset", n:1, tag:"Abs", items:[
        { name:"Weighted sit up", sets:"3", reps:"10" },
        { name:"Russian twist weighted", sets:"3", reps:"10" },
        { name:"Sit up", sets:"3", reps:"10" } ]},
      { type:"single", items:[
        { num:1, name:"Pull up", sets:"3", reps:"10" },
        { num:2, name:"Barbell deadlift", sets:"3", reps:"10" } ]},
      { type:"superset", n:2, items:[
        { name:"Lateral raises", sets:"3", reps:"10" },
        { name:"Bar curl", sets:"3", reps:"10" } ]},
      { type:"superset", n:3, items:[
        { name:"Seated curl", sets:"3", reps:"10" },
        { name:"Stand up curl", sets:"3", reps:"Until failure", note:"Minimum 5 reps" } ]},
      { type:"single", singular:true, items:[
        { num:3, name:"Reverse pull up", sets:"3", reps:"10" } ]},
      { type:"superset", n:4, items:[
        { name:"Side curl", sets:"3", reps:"10" },
        { name:"Light weight curl", sets:"3", reps:"10" } ]}
    ]}
  };
  /* ===== Daily log: check off each set, change today's sets/reps, track weight.
     Saved per date in the database (workouts/<YYYY-MM-DD>), so every day starts clean
     and "Last time" shows what you did the previous time you did that exercise. ===== */
  const ORDER = ["monday","tuesday","thursday"];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const isNum = v => /^\d+$/.test(String(v));
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const chev = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const up = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  const info = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>';
  const tick = '<svg viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const pad = n => String(n).padStart(2,"0");
  const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const TODAY_KEY = dateKey(new Date());
  const niceDay = iso => { const [y,m,d] = iso.split("-").map(Number); return new Date(y,m-1,d).toLocaleDateString("en-US",{weekday:"short", month:"short", day:"numeric"}); };

  /* today's log: { ex: { "<slug>": { sets, reps, weight, done:[bool] } }, updated } */
  let log = { ex:{} };
  let history = {};            // date -> log (past days)
  const openCards = new Set(); // which exercises are expanded
  try { const c = JSON.parse(localStorage.getItem("aura.workout."+TODAY_KEY)||"null"); if (c && c.ex) log = c; } catch(_){}

  function lastTime(key){
    const days = Object.keys(history).filter(d=>d<TODAY_KEY).sort().reverse();
    for (const d of days){ const e = history[d] && history[d].ex && history[d].ex[key];
      if (e && ((e.done||[]).some(Boolean) || e.weight)) return { date:d, ...e }; }
    return null;
  }
  function state(ex){
    const key = slug(ex.name), e = log.ex[key] || {};
    const last = lastTime(key);
    const sets = e.sets != null ? e.sets : Number(ex.sets) || 3;
    const reps = e.reps != null ? e.reps : ex.reps;
    const weight = e.weight != null ? e.weight : (last && last.weight) || "";
    const done = Array.from({length:sets}, (_,i)=>!!(e.done && e.done[i]));
    const edited = (e.sets != null && e.sets !== (Number(ex.sets)||3)) || (e.reps != null && String(e.reps) !== String(ex.reps));
    return { key, sets, reps, weight, done, last, edited, weightFromLast: e.weight == null && !!(last && last.weight) };
  }
  function update(key, fn){
    const e = log.ex[key] || (log.ex[key] = {});
    fn(e); log.updated = new Date().toISOString();
    try { localStorage.setItem("aura.workout."+TODAY_KEY, JSON.stringify(log)); } catch(_){}
    save(); paint(true);
  }
  let saveTimer = null, DBREF = null;
  function save(){ clearTimeout(saveTimer); saveTimer = setTimeout(()=>{ if (DBREF) DBREF.doc("workouts/"+TODAY_KEY).set(JSON.parse(JSON.stringify(log))).catch(()=>{}); }, 600); }

  function card(ex, badge, inSS){
    const s = state(ex), n = s.done.filter(Boolean).length, all = n === s.sets && s.sets > 0;
    const repTxt = isNum(s.reps) ? s.reps : "Fail";
    const open = openCards.has(s.key);
    const lastTxt = s.last ? `Last time (${esc(niceDay(s.last.date))}): ${(s.last.done||[]).filter(Boolean).length}/${s.last.sets ?? "?"} sets × ${esc(isNum(s.last.reps)?s.last.reps:"fail")}${s.last.weight?` @ ${esc(s.last.weight)} lb`:""}` : "No history yet — this will be your first log.";
    return `<div class="wk-card ${inSS?"":"single"} ${open?"open":""} ${all?"done":""}" data-key="${s.key}">
      <div class="wk-row" role="button" tabindex="0" aria-expanded="${open}" data-wkcard>
        <span class="wk-num">${all?tick:badge}</span>
        <span class="wk-name"><b>${esc(ex.name)}</b>${ex.note?`<span class="wk-note">${esc(ex.note)}</span>`:""}</span>
        <span class="wk-sr ${s.edited?"ed":""}">${s.sets}<small>×</small>${esc(repTxt)}${s.weight?`<em>${esc(s.weight)} lb</em>`:""}</span></div>
      <div class="wk-sets" aria-label="Sets">${s.done.map((d,i)=>`<button type="button" class="wk-set ${d?"on":""}" data-set="${i}" aria-pressed="${d}" aria-label="Set ${i+1}">${d?tick:i+1}</button>`).join("")}
        <span class="wk-prog">${n}/${s.sets}</span></div>
      <div class="wk-col ${open?"":"closed"}"><div><div class="wk-big">
        <div class="wk-edit">
          <div class="wk-f"><span class="l">Sets today</span><div class="wk-step"><button type="button" data-step="sets" data-d="-1" aria-label="Fewer sets">−</button><b>${s.sets}</b><button type="button" data-step="sets" data-d="1" aria-label="More sets">+</button></div></div>
          <div class="wk-f"><span class="l">Reps today</span><div class="wk-step"><button type="button" data-step="reps" data-d="-1" aria-label="Fewer reps">−</button><b>${esc(isNum(s.reps)?s.reps:"Fail")}</b><button type="button" data-step="reps" data-d="1" aria-label="More reps">+</button></div></div>
          <label class="wk-f"><span class="l">Weight</span><span class="wk-w"><input type="text" inputmode="decimal" data-weight value="${esc(s.weight)}" placeholder="—"><i>lb</i></span></label>
        </div>
        <div class="wk-last">${lastTxt}${s.weightFromLast?" · weight filled in from last time":""}</div>
        ${s.edited?`<button type="button" class="wk-reset" data-resetplan>Back to plan (${esc(ex.sets)}×${esc(ex.reps)})</button>`:""}
        ${ex.note?`<div class="wk-instr">${/increase/i.test(ex.note)?up:info}<span>${esc(ex.note)}</span></div>`:""}
      </div></div></div></div>`;
  }
  function body(day){
    return PLAN[day].blocks.map(b=>{
      if(b.type==="superset"){
        const sid = "wks-" + day + "-" + b.n;
        return `<section class="wk-ss">
          <button type="button" class="wk-ssh" aria-expanded="true" aria-controls="${sid}" data-wkss>
            <span class="wk-ssb">S${b.n}</span>
            <span class="wk-sst"><b>Superset ${b.n}${b.tag?" — "+esc(b.tag):""}</b><span>${b.items.length} exercises together</span></span>
            <span class="wk-chev">${chev}</span></button>
          <div class="wk-col" id="${sid}"><div><div class="wk-sslist">
            ${b.items.map((ex,i)=>card(ex,String.fromCharCode(65+i),true)).join("")}
          </div></div></div></section>`;
      }
      return `<div class="wk-label">${b.singular?"Individual exercise":"Individual exercises"}</div>
        <div class="wk-list">${b.items.map(ex=>card(ex,ex.num,false)).join("")}</div>`;
    }).join("");
  }
  const exercises = day => PLAN[day].blocks.flatMap(b=>b.items);
  function hero(day){
    const d = PLAN[day], list = exercises(day);
    const ss = d.blocks.filter(b=>b.type==="superset").length;
    let total = 0, done = 0; list.forEach(ex=>{ const s = state(ex); total += s.sets; done += s.done.filter(Boolean).length; });
    const pct = total ? Math.round(done/total*100) : 0;
    return `<div class="wk-groups">${d.groups.map((g,i)=>`${i?'<span class="x">×</span>':""}<span>${g}</span>`).join("")}</div>
      <div class="wk-meta"><span class="wk-chip"><i style="background:var(--mag)"></i>${list.length} exercises</span>
      <span class="wk-chip"><i style="background:var(--wk-pur)"></i>${ss} superset${ss===1?"":"s"}</span>
      <span class="wk-chip ${pct===100?"wk-allin":""}"><i style="background:#2e9e6a"></i>${done}/${total} sets done</span></div>
      <div class="wk-bar"><i style="width:${pct}%"></i></div>`;
  }

  const css = document.createElement("style");
  css.textContent = `
#v-gym .wk-card{cursor:default}
#v-gym .wk-row{cursor:pointer}
#v-gym .wk-card:active{transform:none}
#v-gym .wk-sr em{font-style:normal; color:var(--wk-pur); margin-left:6px; font-size:12px}
#v-gym .wk-sr.ed{background:var(--wk-pur-soft); color:var(--wk-pur)}
#v-gym .wk-sets{display:flex; align-items:center; gap:7px; padding:0 15px 13px 54px; flex-wrap:wrap}
#v-gym .wk-set{width:34px; height:34px; border-radius:50%; border:1.5px solid var(--wk-pur-line); background:var(--panel); font-family:var(--mono); font-size:12px; font-weight:600; color:var(--ink-3); display:grid; place-items:center; transition:background .2s, border-color .2s, transform .15s}
#v-gym .wk-set:active{transform:scale(.92)}
#v-gym .wk-set.on{background:linear-gradient(135deg,#8a70de,var(--wk-pur)); border-color:transparent; color:#fff}
#v-gym .wk-set svg{width:15px; height:15px; stroke:#fff}
#v-gym .wk-prog{margin-left:auto; font-family:var(--mono); font-size:11px; color:var(--ink-3)}
#v-gym .wk-card.done{border-color:rgba(46,158,106,.35); background:linear-gradient(180deg,#f3fbf7,var(--panel))}
#v-gym .wk-card.done .wk-num{background:#2e9e6a; color:#fff}
#v-gym .wk-card.done .wk-num svg{width:14px; height:14px; stroke:#fff}
#v-gym .wk-card.done .wk-name b{color:var(--ink-2)}
#v-gym .wk-card.open .wk-sr{opacity:1}
#v-gym .wk-edit{display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px}
#v-gym .wk-f{border-radius:12px; padding:9px 10px; background:var(--wk-pur-soft); display:flex; flex-direction:column; gap:6px; min-width:0}
#v-gym .wk-f .l{font-family:var(--mono); font-size:9px; letter-spacing:.14em; text-transform:uppercase; color:var(--ink-2)}
#v-gym .wk-step{display:flex; align-items:center; justify-content:space-between; gap:4px}
#v-gym .wk-step b{font-size:22px; font-weight:600; color:var(--wk-pur); font-variant-numeric:tabular-nums; text-align:center; flex:1}
#v-gym .wk-step button{width:30px; height:30px; border-radius:9px; background:#fff; border:1px solid var(--wk-pur-line); font-size:18px; font-weight:600; color:var(--wk-pur); flex:none}
#v-gym .wk-w{display:flex; align-items:center; gap:4px}
#v-gym .wk-w input{width:100%; min-width:0; font:inherit; font-size:20px; font-weight:600; color:var(--wk-pur); border:1px solid var(--wk-pur-line); border-radius:9px; padding:3px 7px; background:#fff}
#v-gym .wk-w i{font-style:normal; font-family:var(--mono); font-size:11px; color:var(--ink-3)}
#v-gym .wk-last{margin-top:9px; font-size:12.5px; color:var(--ink-2)}
#v-gym .wk-reset{margin-top:8px; font-size:12px; font-weight:600; color:var(--wk-pur); padding:4px 0}
#v-gym .wk-bar{margin-top:10px; height:6px; border-radius:6px; background:var(--panel-2); overflow:hidden}
#v-gym .wk-bar i{display:block; height:100%; background:linear-gradient(90deg,#8a70de,#2e9e6a); transition:width .4s var(--wk-ease)}
#v-gym .wk-allin{border-color:rgba(46,158,106,.45); color:#2e9e6a}
@media (max-width:420px){ #v-gym .wk-edit{grid-template-columns:1fr 1fr} #v-gym .wk-edit .wk-f:last-child{grid-column:1/-1} #v-gym .wk-sets{padding-left:15px} }`;
  document.head.appendChild(css);

  const tabs = document.getElementById("wk-tabs"), pill = document.getElementById("wk-pill");
  const heroEl = document.getElementById("wk-hero"), bodyEl = document.getElementById("wk-body");
  const dow = new Date().getDay();
  const todayKey = ORDER.find(k=>PLAN[k].dow===dow) || null;
  let current = todayKey || "monday";
  const sub = document.querySelector("#v-gym .cardhead .lbl"); if (sub) sub.textContent = "Resets every day";
  const foot = document.querySelector("#v-gym .wk-foot"); if (foot) foot.textContent = "Tap a number to check off that set · tap an exercise to change today's sets, reps and weight · everything resets tomorrow";

  ORDER.forEach(k=>{
    const d = PLAN[k], b = document.createElement("button");
    b.type="button"; b.className="wk-tab"; b.setAttribute("role","tab"); b.dataset.day=k;
    b.innerHTML = `${k===todayKey?'<span class="t">Today</span>':""}<span class="d">${d.short}</span><span class="m">Abs + ${d.groups.slice(1).join(" · ")}</span>`;
    b.addEventListener("click",()=>select(k));
    tabs.appendChild(b);
  });
  function setTabs(){
    pill.style.transform = `translateX(calc(${ORDER.indexOf(current)} * (100% + 6px)))`;
    tabs.querySelectorAll(".wk-tab").forEach(t=>t.setAttribute("aria-selected", String(t.dataset.day===current)));
  }
  const closedSS = new Set();
  function paint(){
    heroEl.innerHTML = hero(current); bodyEl.innerHTML = body(current);
    closedSS.forEach(id=>{ const h = bodyEl.querySelector(`[aria-controls="${id}"]`), c = document.getElementById(id); if (h && c){ h.setAttribute("aria-expanded","false"); c.classList.add("closed"); } });
  }
  function select(k){
    if(k===current) return;
    current = k; setTabs();
    bodyEl.classList.add("out"); heroEl.style.opacity = 0;
    setTimeout(()=>{ paint(); requestAnimationFrame(()=>{ bodyEl.classList.remove("out"); heroEl.style.opacity = 1; }); }, 230);
  }
  const findEx = key => exercises(current).find(ex=>slug(ex.name)===key);
  bodyEl.addEventListener("click", e=>{
    const cardEl = e.target.closest(".wk-card"), key = cardEl && cardEl.dataset.key, ex = key && findEx(key);
    const setBtn = e.target.closest("[data-set]");
    if (setBtn && ex){ const s = state(ex), i = Number(setBtn.dataset.set);
      update(key, en=>{ const d = s.done.slice(); d[i] = !d[i]; en.done = d; if (en.sets == null) en.sets = s.sets; if (en.reps == null) en.reps = s.reps; if (en.weight == null && s.weight) en.weight = s.weight; }); return; }
    const step = e.target.closest("[data-step]");
    if (step && ex){ const s = state(ex), d = Number(step.dataset.d);
      if (step.dataset.step === "sets") update(key, en=>{ en.sets = Math.max(1, Math.min(12, s.sets + d)); en.done = s.done.slice(0, en.sets); });
      else update(key, en=>{ const cur = isNum(s.reps) ? Number(s.reps) : (d > 0 ? 0 : 1); en.reps = String(Math.max(1, Math.min(100, cur + d))); });
      return; }
    if (e.target.closest("[data-resetplan]") && ex){ update(key, en=>{ delete en.sets; delete en.reps; en.done = (en.done||[]).slice(0, Number(ex.sets)||3); }); return; }
    if (e.target.closest("[data-weight]")) return;
    const row = e.target.closest("[data-wkcard]");
    if (row && key){ openCards.has(key) ? openCards.delete(key) : openCards.add(key); paint(); return; }
    const t = e.target.closest("[data-wkss]"); if(!t) return;
    const open = t.getAttribute("aria-expanded")==="true", id = t.getAttribute("aria-controls");
    t.setAttribute("aria-expanded", String(!open));
    document.getElementById(id).classList.toggle("closed", open);
    open ? closedSS.add(id) : closedSS.delete(id);
  });
  bodyEl.addEventListener("keydown", e=>{ if ((e.key==="Enter"||e.key===" ") && e.target.matches("[data-wkcard]")){ e.preventDefault(); e.target.click(); } });
  bodyEl.addEventListener("change", e=>{
    const inp = e.target.closest("[data-weight]"); if (!inp) return;
    const key = inp.closest(".wk-card").dataset.key; const v = inp.value.trim().replace(/[^0-9.]/g,"");
    update(key, en=>{ en.weight = v; });
  });
  bodyEl.addEventListener("keydown", e=>{ if (e.key==="Enter" && e.target.matches("[data-weight]")) e.target.blur(); });
  setTabs(); paint();

  /* Connect to the database: today's log + past days for "Last time". */
  (async ()=>{
    try {
      const c = window.claude; if (!c || !c.use) return;
      const db = await c.use("db"); if (!db) return; DBREF = db;
      db.collection("workouts").onSnapshot(snap=>{
        const h = {}; snap.docs.forEach(d=>{ h[d.id] = d.data(); });
        history = h;
        const remote = h[TODAY_KEY];
        if (remote && remote.ex && (!log.updated || (remote.updated||"") > log.updated)) {
          log = remote; try { localStorage.setItem("aura.workout."+TODAY_KEY, JSON.stringify(log)); } catch(_){}
        }
        if (!document.activeElement || !document.activeElement.matches("[data-weight]")) paint();
      }, ()=>{});
    } catch(_){}
  })();
})();
