/* ===== Syllabus drop box (AURA, read by Google Gemini) =====
   Drop syllabi (PDF, Word, text) or paste text → Gemini reads them through Mike's
   "Nexus Gemini" connector (no Claude usage) → review → add to Assignments.
   The connector is text-only, so photos and scanned PDFs ask for pasted text instead. */
(function(){
  const $s = s=>document.querySelector(s);
  const TYPES=["homework","reading","quiz","exam","writing","discussion","project"];
  const TLABEL={homework:"Homework",reading:"Reading",quiz:"Quiz",exam:"Exam",writing:"Writing",discussion:"Discussion",project:"Project"};
  const ex = v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let files=[], found=[], busy=false;
  const GEMINI="Nexus Gemini", GTOOL="nexus_answer";

  // make the "Project" type available in the manual form too
  const tsel=$s("#af-type"); if(tsel && !tsel.querySelector('option[value="project"]')){ const o=document.createElement("option"); o.value="project"; o.textContent="Project"; tsel.appendChild(o); }

  function loadScript(src){ return new Promise((ok,bad)=>{ const sc=document.createElement("script"); sc.src=src; sc.onload=ok; sc.onerror=()=>bad(new Error("load "+src)); document.head.appendChild(sc); }); }
  async function pdfLib(){
    if(window.pdfjsLib) return window.pdfjsLib;
    const base="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
    await loadScript(base+"pdf.worker.min.js");   // runs pdf.js on the page itself (no separate worker needed)
    await loadScript(base+"pdf.min.js");
    window.pdfjsLib.GlobalWorkerOptions.workerSrc=base+"pdf.worker.min.js";
    return window.pdfjsLib;
  }
  async function mammothLib(){ if(!window.mammoth) await loadScript("https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js"); return window.mammoth; }

  async function shrinkImage(blob){
    try{
      const bmp=await createImageBitmap(blob); const max=1800; const k=Math.min(1,max/Math.max(bmp.width,bmp.height));
      const c=document.createElement("canvas"); c.width=Math.round(bmp.width*k); c.height=Math.round(bmp.height*k);
      c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);
      return await new Promise(r=>c.toBlob(b=>r(b||blob),"image/jpeg",0.85));
    }catch(_){ return blob; }
  }

  // Returns {text, images[]} for one file
  async function readFile(f){
    const name=f.name.toLowerCase();
    if(f.type==="application/pdf" || name.endsWith(".pdf")){
      const lib=await pdfLib();
      const pdf=await lib.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;
      let text="";
      for(let p=1;p<=pdf.numPages;p++){
        const pg=await pdf.getPage(p); const tc=await pg.getTextContent();
        let line="", out=[]; let lastY=null;
        tc.items.forEach(it=>{ const y=it.transform?Math.round(it.transform[5]):0; if(lastY!==null && Math.abs(y-lastY)>2){ out.push(line); line=""; } line+=(line&&!line.endsWith(" ")?" ":"")+it.str; lastY=y; });
        out.push(line); text+=`\n--- page ${p} ---\n`+out.join("\n");
      }
      if(text.replace(/--- page \d+ ---|\s/g,"").length>200) return {text, images:[]};
      throw new Error("This PDF is a scan (no selectable text). Gemini here reads text only — paste the text below instead.");
    }
    if(name.endsWith(".docx")){
      const m=await mammothLib(); const r=await m.extractRawText({arrayBuffer:await f.arrayBuffer()});
      return {text:r.value||"", images:[]};
    }
    if(f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic)$/.test(name)){
      throw new Error("Photos can't be read here (Gemini connector is text-only). Copy the text from the photo and paste it below.");
    }
    return {text:await f.text(), images:[]};
  }

  function parseJSON(t){
    t=String(t||"").trim().replace(/^```(?:json)?/i,"").replace(/```$/,"").trim();
    try{ return JSON.parse(t); }catch(_){}
    const a=t.indexOf("{"), b=t.lastIndexOf("}");
    if(a>=0&&b>a){ try{ return JSON.parse(t.slice(a,b+1)); }catch(_){} }
    return null;
  }

  async function askGemini(fileName, content, semStart, mcp){
    const known=(typeof courseList==="function"?courseList().map(c=>c.code):[]).join(", ")||"none yet";
    const prompt=
`You read a college course syllabus and list every graded or due item, so a student can track it.
Today is ${TODAY}.${semStart?` The semester started on ${semStart} (Week 1 begins that week).`:" The semester start date is unknown."}
Class codes the student already uses: ${known}. If this syllabus is for one of them, use that exact code.
File name: ${fileName}

Rules:
- Include homework, problem sets, labs, quizzes, exams (midterms, finals), papers/essays, projects, presentations, discussion posts and readings that have a due date.
- Skip ordinary class meetings, office hours, holidays and policies.
- Repeating items ("weekly quiz every Friday") become one entry per date when dates can be worked out.
- Due dates must be YYYY-MM-DD. Infer the year from the term on the syllabus (e.g. "Fall 2026") or from today's date.
- "Week N" dates: work them out from the semester start date if known; otherwise set due to null.
- If a date is missing, "TBA" or unclear, set due to null and explain in dateNote. Never invent a date.
- type must be one of: ${TYPES.join(", ")}.
- details: a short note (points/weight, chapters, time) or "".

Reply with ONLY this JSON, no other text:
{"course":"<class code like BUSFIN 4210, or the course title if no code>","items":[{"name":"...","due":"YYYY-MM-DD or null","type":"...","details":"...","dateNote":""}]}
\nSyllabus text:\n"""\n${content.text.slice(0,60000)}\n"""`;
    const r=await mcp.callTool(GEMINI, GTOOL, {
      system:"You extract assignments from college syllabi. Reply with only the JSON object requested — no prose, no code fences.",
      messages:[{role:"user", content:prompt}], tier:"default"}, {cache:false});
    const pay=r && r.payload;
    const text = typeof pay==="string" ? pay : (pay && pay.text) || (r.content||[]).map(b=>b.text||"").join("");
    const j=parseJSON(text);
    if(!j || !Array.isArray(j.items)) throw new Error("Gemini's answer couldn't be read — press Find assignments to try again.");
    return j;
  }

  function isDup(it){
    const n=(it.name||"").trim().toLowerCase();
    return assignments.some(a=>(a.course||"").toLowerCase()===(it.course||"").toLowerCase() && (a.name||"").trim().toLowerCase()===n && (a.due||null)===(it.due||null));
  }

  function renderFiles(){
    $s("#sy-files").innerHTML = files.length ? files.map((f,i)=>`<div class="sy-file"><span class="nm">${ex(f.file.name)}</span><span class="st ${f.state}">${ex(f.msg||"")}</span>${busy?"":`<button type="button" class="sy-x" data-syx="${i}" aria-label="Remove">×</button>`}</div>`).join("") : "";
    $s("#sy-read").disabled = busy || !(files.some(f=>f.state==="wait" || f.state==="err") || ($s("#sy-paste").value||"").trim());
  }

  function renderReview(){
    const box=$s("#sy-review");
    if(!found.length){ box.hidden=true; box.innerHTML=""; return; }
    box.hidden=false;
    const sel=found.filter(x=>x.on).length;
    box.innerHTML=`<div class="cardhead" style="margin-top:4px"><h2 class="h-assign">Review what was found</h2><span class="rule"></span><span class="lbl">${found.length} item${found.length>1?"s":""} · ${sel} selected</span></div>
      <div class="lbl" style="margin:2px 0 10px">Fix anything that looks off, untick what you don't want, then add. Duplicates and past dates start unticked.</div>
      <div class="atable"><table class="at sy-t"><thead><tr><th class="c"><input type="checkbox" id="sy-all" ${sel===found.length?"checked":""} aria-label="Select all"></th><th>Class</th><th>Assignment name</th><th>Due date</th><th>Type</th><th>Details</th><th>Flag</th></tr></thead><tbody>
      ${found.map((it,i)=>{
        const flags=[]; if(it.dup) flags.push(`<span class="sy-flag dup">Already added</span>`);
        if(!it.due) flags.push(`<span class="sy-flag nod" title="${ex(it.dateNote||"")}">No date${it.dateNote?" · "+ex(it.dateNote):""}</span>`);
        else if(it.due<TODAY) flags.push(`<span class="sy-flag past">Already past</span>`);
        return `<tr class="${it.on?"":"off"}">
          <td class="c"><input type="checkbox" data-syon="${i}" ${it.on?"checked":""} aria-label="Include"></td>
          <td><input class="sy-in" data-syf="course" data-i="${i}" value="${ex(it.course)}"></td>
          <td><input class="sy-in wide" data-syf="name" data-i="${i}" value="${ex(it.name)}"></td>
          <td><input class="sy-in" type="date" data-syf="due" data-i="${i}" value="${ex(it.due||"")}"></td>
          <td><select class="sy-in" data-syf="type" data-i="${i}">${TYPES.map(t=>`<option value="${t}" ${t===it.type?"selected":""}>${TLABEL[t]}</option>`).join("")}</select></td>
          <td><input class="sy-in" data-syf="details" data-i="${i}" value="${ex(it.details)}"></td>
          <td>${flags.join(" ")}</td></tr>`;}).join("")}
      </tbody></table></div>
      <div class="aformbtns"><button class="abtn" type="button" id="sy-add" ${sel?"":"disabled"}>Add ${sel} to Assignments</button><button class="abtn ghost" type="button" id="sy-clear">Discard</button><span class="spacer"></span><span class="lbl" id="sy-addnote"></span></div>`;
  }

  async function runRead(){
    if(busy) return;
    const note=$s("#sy-note");
    const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
    if(!mcp){ note.textContent="Reading syllabi needs an AI connection, which this version of AURA doesn't have. Add assignments by hand with “Add assignment”."; return; }
    const pasted=($s("#sy-paste").value||"").trim();
    if(pasted && !files.some(f=>f.pasted && f.text===pasted)){
      files.push({pasted:true, text:pasted, file:{name:"Pasted text"}, state:"wait", msg:"Ready"}); $s("#sy-paste").value="";
    }
    busy=true; note.textContent=""; renderFiles();
    const semStart=$s("#sy-start").value||"";
    for(const f of files){
      if(f.state!=="wait" && f.state!=="err") continue;
      try{
        f.state="run"; f.msg="Reading file…"; renderFiles();
        const content = f.pasted ? {text:f.text, images:[]} : await readFile(f.file);
        if(!content.text.trim()) throw new Error("No text found in this file.");
        f.msg = "Gemini is finding assignments…"; renderFiles();
        const j=await askGemini(f.file.name, content, semStart, mcp);
        const course=String(j.course||f.file.name.replace(/\.[^.]+$/,"")).trim();
        let n=0;
        j.items.forEach(x=>{
          const due=/^\d{4}-\d{2}-\d{2}$/.test(String(x.due||""))?x.due:null;
          const it={course, name:String(x.name||"").trim(), due, type:TYPES.includes(x.type)?x.type:"homework", details:String(x.details||"").trim(), dateNote:String(x.dateNote||"").trim()};
          if(!it.name) return;
          it.dup=isDup(it) || found.some(y=>y.course===it.course&&y.name.toLowerCase()===it.name.toLowerCase()&&y.due===it.due);
          it.on=!it.dup && !(it.due && it.due<TODAY);
          found.push(it); n++;
        });
        f.state="ok"; f.msg=`${n} item${n===1?"":"s"} found · ${course}`;
      }catch(err){
        f.state="err";
        const c = err && err.code;
        f.msg = c==="server_not_connected" ? "Nexus Gemini connector isn't connected — add it in claude.ai Settings → Connectors." :
                c==="needs_reauth" ? "Reconnect Nexus Gemini in claude.ai Settings → Connectors." :
                c==="not_in_manifest" || c==="not_granted" || c==="approval_required" || c==="consent_required" ? "AURA wasn't allowed to use Nexus Gemini — allow it when asked, then try again." :
                c==="selection_required" ? "Choose which Nexus Gemini connector to use when claude.ai asks, then try again." :
                c==="blocked_by_policy" ? "Your organization blocks this connector." :
                c==="server_unavailable" || c==="rate_limited" ? "Gemini is busy or unreachable — wait a moment and press Find assignments again." :
                c==="tool_error" ? "Gemini returned an error: "+String(err.message||"").slice(0,140) :
                (err && err.message ? err.message : "Couldn't read this file.");
        if(c && /server_not_connected|needs_reauth|not_in_manifest|not_granted|approval_required|consent_required|blocked_by_policy|selection_required|capability_disabled/.test(c)){ renderFiles(); break; }
      }
      renderFiles(); renderReview();
    }
    busy=false; renderFiles(); renderReview();
    if(!found.length && files.every(f=>f.state==="ok")) note.textContent="No dated assignments were found in these files.";
  }

  async function addSelected(){
    const btn=$s("#sy-add"), an=$s("#sy-addnote");
    if(!DB){ an.textContent="Saving needs your signed-in AURA — nothing was added."; return; }
    const pick=found.filter(x=>x.on && x.name && x.course);
    if(!pick.length) return;
    btn.disabled=true; an.textContent="Adding…";
    let ok=0;
    for(const it of pick){
      const known=(typeof courseList==="function"?courseList():[]).find(c=>c.code===it.course);
      try{
        await DB.collection("assignments").add({course:it.course, name:it.name, due:it.due||null, type:it.type, details:it.details||"",
          hours:null, office:known?known.office:"", updated:TODAY, started:false, done:false, added:TODAY, source:"syllabus"});
        ok++; it.added=true;
      }catch(_){}
    }
    found=found.filter(x=>!x.added);
    files=files.filter(f=>f.state!=="ok");
    renderFiles(); renderReview();
    $s("#sy-note").textContent = ok===pick.length ? `Added ${ok} assignment${ok===1?"":"s"}.` : `Added ${ok} of ${pick.length}. The rest didn't save — try again.`;
  }

  function addFiles(list){
    [...list].forEach(file=>{ if(!files.some(f=>f.file.name===file.name && f.file.size===file.size)) files.push({file, state:"wait", msg:"Ready"}); });
    $s("#sy-note").textContent=""; renderFiles();
  }

  // ---- wire up ----
  $s("#sy-open").addEventListener("click", ()=>{ const b=$s("#sy-box"); b.hidden=!b.hidden; if(!b.hidden) b.scrollIntoView({block:"nearest"}); });
  $s("#sy-close").addEventListener("click", ()=>{ $s("#sy-box").hidden=true; });
  const drop=$s("#sy-drop"), inp=$s("#sy-input");
  drop.addEventListener("click", ()=>inp.click());
  drop.addEventListener("keydown", e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); inp.click(); } });
  inp.addEventListener("change", ()=>{ addFiles(inp.files); inp.value=""; });
  ["dragenter","dragover"].forEach(ev=>drop.addEventListener(ev, e=>{ e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave","drop"].forEach(ev=>drop.addEventListener(ev, e=>{ e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", e=>{ if(e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });
  $s("#sy-read").addEventListener("click", runRead);
  $s("#sy-paste").addEventListener("input", renderFiles);
  $s("#sy-files").addEventListener("click", e=>{ const x=e.target.closest("[data-syx]"); if(x && !busy){ files.splice(+x.dataset.syx,1); renderFiles(); } });
  const rv=$s("#sy-review");
  rv.addEventListener("change", e=>{
    const t=e.target;
    if(t.id==="sy-all"){ found.forEach(x=>x.on=t.checked); renderReview(); return; }
    if(t.dataset.syon!==undefined){ found[+t.dataset.syon].on=t.checked; renderReview(); return; }
    if(t.dataset.syf){ const it=found[+t.dataset.i]; it[t.dataset.syf]=t.value.trim()||(t.dataset.syf==="due"?null:""); if(t.dataset.syf==="due") renderReview(); }
  });
  rv.addEventListener("click", e=>{
    if(e.target.id==="sy-add") addSelected();
    if(e.target.id==="sy-clear"){ found=[]; files=files.filter(f=>f.state!=="ok"); renderFiles(); renderReview(); }
  });
  renderFiles();
})();
