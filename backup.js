/* ===== Full backup: every AURA document as one JSON file (used to move AURA off Claude) ===== */
(function(){
  const COLS=["inbox","assignments","events","books","quotes","stories","alerts","state","prefs","habits","caledits","config","workouts","askmoney","aura","networth","intern","studylog","itasks","contacts","weeklog","deals","opps","oppasks","krecipes","kplans","klines","kcooks","kguest","ksugg"];
  async function run(){
    const btn=document.getElementById("aura-backup-btn"), note=document.getElementById("aura-backup-note");
    const c=window.claude; if(!c||!c.use){ note.textContent="Backup needs you to be signed in."; return; }
    btn.disabled=true; note.textContent="Collecting…";
    try{
      const [db,user,dl]=await Promise.all([c.use("db"),c.use("user"),c.use("downloads")]);
      if(!db||!user||!dl){ note.textContent="Storage or downloads unavailable in this view."; btn.disabled=false; return; }
      const uid=await user.id(); const out={format:"aura-backup",version:1,exportedAt:new Date().toISOString(),uid,docs:{}};
      const grab=async path=>{ try{ const s=await db.collection(path).get(); s.docs.forEach(d=>{ out.docs[path+"/"+d.id]=d.data(); }); }catch(e){} };
      for(const col of COLS) await grab(col);
      await grab("data/users/"+uid);
      const n=Object.keys(out.docs).length;
      const blob=new Blob([JSON.stringify(out)],{type:"application/json"});
      await dl.save({filename:`AURA backup ${new Date().toISOString().slice(0,10)}.json`, data:blob});
      note.textContent=`Saved ${n} items. Keep this file — the new AURA imports it.`;
    }catch(e){ note.textContent="Backup failed: "+(e&&e.message||e); }
    btn.disabled=false;
  }
  document.addEventListener("click",e=>{ if(e.target&&e.target.id==="aura-backup-btn") run(); });
})();
