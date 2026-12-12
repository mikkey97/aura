/* Refresh: reload AURA so news, the quote, markets and alerts come straight from the database.
   The tab you were on is remembered (pos.view), so a pull-to-refresh keeps you where you were. */
(function(){
  const ptr=document.getElementById("ptr"), lbl=ptr.querySelector("span");
  const vis=el=>el.getClientRects().length>0;
  const busyForm=()=>{
    const a=document.activeElement;
    if(a && (a.tagName==="TEXTAREA" || (a.tagName==="INPUT" && a.type!=="checkbox" && a.type!=="radio" && a.value))) return true;
    /* unsaved text in any visible AURA form (the search box does not count) */
    if([...document.querySelectorAll('textarea, input[type="text"], input:not([type]), input[type="url"], input[type="number"]')]
        .some(el=>el.id!=="q" && !el.closest(".searchbox") && el.value.trim() && vis(el))) return true;
    const h=document.getElementById("orbit-host");
    if(h && h.shadowRoot && [...h.shadowRoot.querySelectorAll(".modal, .drawer")].some(el=>el.getClientRects().length)) return true;
    return false;
  };
  let refreshing=false;
  function refresh(toToday){
    if(refreshing) return; refreshing=true;
    ptr.classList.add("on","ready","spin"); ptr.style.transform="translate(-50%,0)"; lbl.textContent="Refreshing\u2026";
    try{ if(toToday) localStorage.setItem("pos.view","today"); }catch(_){}
    setTimeout(()=>location.reload(), 250);
  }
  window.auraRefresh=refresh;

  /* Logo: back to Today, and refresh */
  const b=document.getElementById("brand-home");
  if(b){
    b.title="Back to Today \u00b7 refresh"; b.setAttribute("aria-label","AURA \u2014 back to Today and refresh");
    const go=()=>{
      if(busyForm()){ ptr.classList.add("on"); ptr.style.transform="translate(-50%,0)"; lbl.textContent="Save or clear what you're typing first"; setTimeout(()=>{ if(!refreshing){ ptr.classList.remove("on"); ptr.style.transform=""; } },2400); return; }
      try{ show("today"); }catch(_){ const t=document.querySelector('#tabs button[data-v="today"]'); if(t) t.click(); }
      window.scrollTo({top:0});
      refresh(true);
    };
    b.addEventListener("click", go);
    b.addEventListener("keydown", e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); go(); } });
  }

  const atTop=()=> (window.scrollY||document.documentElement.scrollTop||0) <= 0;
  const PULL=90;
  const showPull=(d)=>{
    const k=Math.min(1,d/PULL);
    ptr.classList.add("on"); ptr.classList.toggle("ready",k>=1);
    ptr.style.transform=`translate(-50%,${Math.round(-70+80*k)}px)`;
    lbl.textContent=k>=1?"Release to refresh":"Pull to refresh";
  };
  const hidePull=()=>{ if(refreshing) return; ptr.classList.remove("on","ready"); ptr.style.transform=""; };

  /* Phone / touch: pull down from the very top and let go */
  let y0=null, pull=0;
  window.addEventListener("touchstart", e=>{ y0 = (atTop() && e.touches.length===1 && !busyForm()) ? e.touches[0].clientY : null; pull=0; }, {passive:true});
  window.addEventListener("touchmove", e=>{ if(y0==null) return; pull=e.touches[0].clientY-y0; if(pull>8 && atTop()) showPull(pull*0.6); else if(pull<=0) hidePull(); }, {passive:true});
  window.addEventListener("touchend", ()=>{ if(y0!=null && pull*0.6>=PULL && atTop()) refresh(false); else hidePull(); y0=null; pull=0; }, {passive:true});

  /* Computer: once you are already at the top, keep scrolling up (trackpad or mouse wheel) */
  /* A gesture only counts if it STARTS while the page is already at the top: the wheel/trackpad
     stream that carried you up to the top (including Mac momentum) never arms it. */
  let lastWheel=0, armed=false, acc=0, accT=0, hideT=0;
  window.addEventListener("scroll", ()=>{ if(!atTop()){ armed=false; acc=0; hidePull(); } }, {passive:true});
  window.addEventListener("wheel", e=>{
    const now=Date.now(), gap=now-lastWheel; lastWheel=now;
    if(refreshing || e.ctrlKey) return;
    if(gap>300) armed = atTop() && e.deltaY<0 && !busyForm();      /* a fresh gesture */
    if(!armed || e.deltaY>=0 || !atTop()){ if(e.deltaY>0){ armed=false; acc=0; hidePull(); } return; }
    if(now-accT>700) acc=0; accT=now;
    acc += Math.min(60, -e.deltaY * (e.deltaMode===1?16:1));
    const d=acc/3.2; showPull(d);
    clearTimeout(hideT); hideT=setTimeout(()=>{ if(!refreshing){ acc=0; hidePull(); } },900);
    if(d>=PULL) refresh(false);
  }, {passive:true});
})();
