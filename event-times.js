/* Event start/end times: hour + any minute (00-59) + AM/PM, so times like 11:10 or 2:45 work on every device.
   The original #ev-s / #ev-e inputs stay as the source of truth ("HH:MM", 24h) and are hidden. */
(function(){
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  function build(id){
    const inp = document.getElementById(id); if(!inp) return;
    inp.style.display = "none";
    const w = document.createElement("span"); w.className = "tpick";
    const opt = (v,t)=>`<option value="${v}">${t}</option>`;
    w.innerHTML = `<select aria-label="Hour">${opt("","--")}${[12,1,2,3,4,5,6,7,8,9,10,11].map(h=>opt(h,h)).join("")}</select>`
      + `<span class="colon">:</span><select aria-label="Minute">${opt("","--")}${Array.from({length:60},(_,m)=>opt(m,String(m).padStart(2,"0"))).join("")}</select>`
      + `<select aria-label="AM or PM">${opt("AM","AM")}${opt("PM","PM")}</select>`;
    inp.insertAdjacentElement("afterend", w);
    const [hS,mS,aS] = w.querySelectorAll("select");
    function show(v){
      const m = /^(\d{1,2}):(\d{2})/.exec(v||"");
      if(!m){ hS.value=""; mS.value=""; return; }
      let h = +m[1]; aS.value = h>=12 ? "PM" : "AM"; h = h%12 || 12;
      hS.value = String(h); mS.value = String(+m[2]);
    }
    Object.defineProperty(inp, "value", {
      configurable:true,
      get(){ return desc.get.call(inp); },
      set(v){ desc.set.call(inp, v); show(v); }
    });
    function push(){
      if(hS.value==="" ){ desc.set.call(inp, ""); return; }
      if(mS.value==="") mS.value = "0";
      let h = +hS.value % 12; if(aS.value==="PM") h += 12;
      desc.set.call(inp, String(h).padStart(2,"0")+":"+String(+mS.value).padStart(2,"0"));
      inp.dispatchEvent(new Event("input",{bubbles:true})); inp.dispatchEvent(new Event("change",{bubbles:true}));
    }
    [hS,mS,aS].forEach(x=>x.addEventListener("change", push));
    show(desc.get.call(inp));
  }
  build("ev-s"); build("ev-e");
})();
