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
  const ORDER = ["monday","tuesday","thursday"];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const isNum = v => /^\d+$/.test(v);
  const chev = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const up = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  const info = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>';
  let uid = 0;

  function card(ex, badge, inSS){
    const id = "wkc" + (uid++);
    const sr = isNum(ex.reps) ? `${ex.sets}<small>×</small>${ex.reps}` : `${ex.sets}<small>×</small>Fail`;
    const reps = isNum(ex.reps) ? `<div class="v">${ex.reps}</div>` : `<div class="v word">${esc(ex.reps)}</div>`;
    return `<button type="button" class="wk-card ${inSS?"":"single"}" aria-expanded="false" aria-controls="${id}" data-wkcard>
      <div class="wk-row"><span class="wk-num">${badge}</span>
        <span class="wk-name"><b>${esc(ex.name)}</b>${ex.note?`<span class="wk-note">${esc(ex.note)}</span>`:""}</span>
        <span class="wk-sr">${sr}</span></div>
      <div class="wk-col closed" id="${id}"><div><div class="wk-big">
        <div class="wk-stats"><div class="wk-stat"><div class="v">${ex.sets}</div><div class="l">Sets</div></div>
        <div class="wk-stat">${reps}<div class="l">Reps</div></div></div>
        ${ex.note?`<div class="wk-instr">${/increase/i.test(ex.note)?up:info}<span>${esc(ex.note)}</span></div>`:""}
      </div></div></div></button>`;
  }
  function body(day){
    return PLAN[day].blocks.map(b=>{
      if(b.type==="superset"){
        const sid = "wks" + (uid++);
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
  function hero(day){
    const d = PLAN[day];
    const n = d.blocks.reduce((a,b)=>a+b.items.length,0);
    const ss = d.blocks.filter(b=>b.type==="superset").length;
    return `<div class="wk-groups">${d.groups.map((g,i)=>`${i?'<span class="x">×</span>':""}<span>${g}</span>`).join("")}</div>
      <div class="wk-meta"><span class="wk-chip"><i style="background:var(--mag)"></i>${n} exercises</span>
      <span class="wk-chip"><i style="background:var(--wk-pur)"></i>${ss} superset${ss===1?"":"s"}</span></div>`;
  }

  const tabs = document.getElementById("wk-tabs"), pill = document.getElementById("wk-pill");
  const heroEl = document.getElementById("wk-hero"), bodyEl = document.getElementById("wk-body");
  const dow = new Date().getDay();
  const todayKey = ORDER.find(k=>PLAN[k].dow===dow) || null;
  let current = todayKey || "monday";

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
  function paint(){ heroEl.innerHTML = hero(current); bodyEl.innerHTML = body(current); }
  function select(k){
    if(k===current) return;
    current = k; setTabs();
    bodyEl.classList.add("out"); heroEl.style.opacity = 0;
    setTimeout(()=>{ paint(); requestAnimationFrame(()=>{ bodyEl.classList.remove("out"); heroEl.style.opacity = 1; }); }, 230);
  }
  bodyEl.addEventListener("click", e=>{
    const t = e.target.closest("[data-wkss],[data-wkcard]"); if(!t) return;
    const open = t.getAttribute("aria-expanded")==="true";
    t.setAttribute("aria-expanded", String(!open));
    if(t.hasAttribute("data-wkcard")) t.classList.toggle("open", !open);
    document.getElementById(t.getAttribute("aria-controls")).classList.toggle("closed", open);
  });
  setTabs(); paint();
})();
