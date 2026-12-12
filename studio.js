/* ===== STUDIO: cozy glass-walled 3D office with AURA's agents =====
   Three.js loads only when the Studio tab is first opened. Rendering pauses when the tab is hidden. */
(function(){
  const host = document.getElementById("studio-stage");
  if(!host) return;
  let THREE=null, started=false, running=false, scene, camera, renderer, clock, raf=0;
  const agents=[], clickables=[];
  let mike=null;
  const ui = {
    card: document.getElementById("st-card"),
    msg: document.getElementById("st-msg"),
  };

  /* ---------- floor plan ---------- */
  const RW=8, RD=6, WALL_H=2.1;
  const ROOMS = [
    {id:"research",  name:"Research desk", x:-10, z:-8, door:"s", color:"#2fa39a"},
    {id:"mail",      name:"Mailroom",      x:  0, z:-8, door:"s", color:"#3b82c4"},
    {id:"positivity",name:"Positivity",    x: 10, z:-8, door:"s", color:"#f2a93b"},
    {id:"planner",   name:"Planner",       x:-10, z: 0, door:"e", color:"#8a6bd1"},
    {id:"central",   name:"Central Intel", x:  0, z: 0, door:"wes", color:"#d0822e"},
    {id:"school",    name:"School",        x: 10, z: 0, door:"w", color:"#c2466a"},
    {id:"finance",   name:"Finance",       x:-10, z: 8, door:"n", color:"#3c9a5f"},
    {id:"inbox",     name:"Inbox",         x:  0, z: 8, door:"n", color:"#e07a5f"},
    {id:"gym",       name:"Gym",           x: 10, z: 8, door:"n", color:"#d64545"},
    {id:"library",   name:"Library",       x:  0, z:16, door:"n", color:"#5a8f4e"},
  ];
  const R = Object.fromEntries(ROOMS.map(r=>[r.id,r]));
  // corridor graph (x,z) — corridors run between the rooms
  const NODES = {A:[-10,-4],B:[-5,-4],C:[0,-4],D:[5,-4],E:[10,-4],F:[-5,0],G:[5,0],
                 H:[-10,4],I:[-5,4],J:[0,4],K:[5,4],L:[10,4],M:[-5,12],N:[0,12]};
  const EDGES = [["A","B"],["B","C"],["C","D"],["D","E"],["H","I"],["I","J"],["J","K"],["K","L"],
                 ["B","F"],["F","I"],["I","M"],["D","G"],["G","K"],["M","N"]];
  // how each room connects: [corridor node, door point, inside point]
  const LINK = {
    research:["A",[-10,-5],[-10,-6]], mail:["C",[0,-5],[0,-6]], positivity:["E",[10,-5],[10,-6]],
    planner:["F",[-6,0],[-7,0]], school:["G",[6,0],[7,0]],
    finance:["H",[-10,5],[-10,6]], inbox:["J",[0,5],[0,6]], gym:["L",[10,5],[10,6]],
    library:["N",[0,13],[0,14]],
    central:["J",[0,3],[0,2]], centralW:["F",[-4,0],[-3,0]], centralE:["G",[4,0],[3,0]],
  };
  function graphPath(from,to){
    const adj={}; EDGES.forEach(([a,b])=>{(adj[a]=adj[a]||[]).push(b);(adj[b]=adj[b]||[]).push(a);});
    const dist={}, prev={}, q=new Set(Object.keys(NODES)); Object.keys(NODES).forEach(k=>dist[k]=Infinity); dist[from]=0;
    while(q.size){ let u=null; q.forEach(k=>{ if(u===null||dist[k]<dist[u]) u=k; }); q.delete(u); if(u===to) break;
      (adj[u]||[]).forEach(v=>{ const [x1,z1]=NODES[u],[x2,z2]=NODES[v], d=dist[u]+Math.hypot(x1-x2,z1-z2); if(d<dist[v]){dist[v]=d;prev[v]=u;} }); }
    const out=[]; let c=to; while(c){ out.unshift(NODES[c]); if(c===from) break; c=prev[c]; } return out;
  }
  function nearestNode(x,z){ let best=null,bd=1e9; for(const k in NODES){ const d=Math.hypot(NODES[k][0]-x,NODES[k][1]-z); if(d<bd){bd=d;best=k;} } return best; }
  // path from wherever a walker is to a target room (ending at its inside point)
  function routeToRoom(w, roomId, entry){
    const pts=[];
    const link = LINK[entry||roomId];
    let startNode;
    if(w.room && w.room!==roomId){ const exit = LINK[(w.room==="central" && w.exitKey) ? w.exitKey : w.room]; pts.push(exit[2], exit[1]); startNode=exit[0]; }
    else if(w.room===roomId){ return []; }
    else startNode = nearestNode(w.obj.position.x, w.obj.position.z);
    graphPath(startNode, link[0]).forEach(p=>pts.push(p));
    pts.push(link[1], link[2]);
    return pts;
  }


  /* ---------- shortest-path walking (grid A* + straightening) ---------- */
  const NAV={x0:-17, z0:-12, s:.25, W:137, H:129, blk:null};
  function buildNav(){
    const {x0,z0,s,W,H}=NAV, b=new Uint8Array(W*H);
    const mark=(xa,xb,za,zb)=>{ for(let i=Math.max(0,Math.floor((xa-x0)/s)); i<=Math.min(W-1,Math.ceil((xb-x0)/s)); i++) for(let j=Math.max(0,Math.floor((za-z0)/s)); j<=Math.min(H-1,Math.ceil((zb-z0)/s)); j++){ const cx=x0+i*s, cz=z0+j*s; if(cx>=xa&&cx<=xb&&cz>=za&&cz<=zb) b[j*W+i]=1; } };
    const T=.3;
    ROOMS.forEach(r=>{
      const L=r.x-RW/2, Rr=r.x+RW/2, N=r.z-RD/2, S=r.z+RD/2;
      const wall=(side, a0,a1, fixed, vert)=>{ const gap=r.door.includes(side); const segs=gap?[[a0,(a0+a1)/2-.8],[(a0+a1)/2+.8,a1]]:[[a0,a1]];
        segs.forEach(([a,c])=>{ if(vert) mark(fixed-T,fixed+T,a-T,c+T); else mark(a-T,c+T,fixed-T,fixed+T); }); };
      wall("n",L,Rr,N,false); wall("s",L,Rr,S,false); wall("w",N,S,L,true); wall("e",N,S,Rr,true);
    });
    AGENTS.forEach(def=>{ const [dx,dz]=seatFor(def).desk; mark(dx-.95,dx+.95,dz-.55,dz+.55); });
    NAV.blk=b;
  }
  function cellOf(x,z){ return [Math.round((x-NAV.x0)/NAV.s), Math.round((z-NAV.z0)/NAV.s)]; }
  function free(i,j){ return i>=0&&j>=0&&i<NAV.W&&j<NAV.H&&!NAV.blk[j*NAV.W+i]; }
  function nearestFree(i,j){ if(free(i,j)) return [i,j]; for(let r=1;r<12;r++) for(let a=-r;a<=r;a++) for(const [u,v] of [[i+a,j-r],[i+a,j+r],[i-r,j+a],[i+r,j+a]]) if(free(u,v)) return [u,v]; return [i,j]; }
  function los(ax,az,bx,bz){ const d=Math.hypot(bx-ax,bz-az), n=Math.max(1,Math.ceil(d/.08)); for(let k=0;k<=n;k++){ const t=k/n; const [i,j]=cellOf(ax+(bx-ax)*t, az+(bz-az)*t); if(!free(i,j)) return false; } return true; }
  function navPath(fx,fz,tx,tz){
    if(!NAV.blk) buildNav();
    const W=NAV.W, [si,sj]=nearestFree(...cellOf(fx,fz)), [ti,tj]=nearestFree(...cellOf(tx,tz));
    const N=W*NAV.H, start=sj*W+si, goal=tj*W+ti, g=new Float32Array(N).fill(1e9), from=new Int32Array(N).fill(-1), closed=new Uint8Array(N);
    const heap=[]; const push=(n,f)=>{ heap.push([f,n]); let i=heap.length-1; while(i>0){ const p=(i-1)>>1; if(heap[p][0]<=heap[i][0]) break; [heap[p],heap[i]]=[heap[i],heap[p]]; i=p; } };
    const pop=()=>{ const top=heap[0], last=heap.pop(); if(heap.length){ heap[0]=last; let i=0; for(;;){ const l=2*i+1, r=l+1; let m=i; if(l<heap.length&&heap[l][0]<heap[m][0]) m=l; if(r<heap.length&&heap[r][0]<heap[m][0]) m=r; if(m===i) break; [heap[m],heap[i]]=[heap[i],heap[m]]; i=m; } } return top; };
    const h=(n)=>Math.hypot((n%W)-ti, Math.floor(n/W)-tj);
    g[start]=0; push(start,h(start)); let found=false;
    const D=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
    while(heap.length){ const [,n]=pop(); if(closed[n]) continue; closed[n]=1; if(n===goal){ found=true; break; }
      const i=n%W, j=Math.floor(n/W);
      for(const [di,dj,c] of D){ const u=i+di, v=j+dj; if(!free(u,v)) continue; if(di&&dj&&(!free(i+di,j)||!free(i,j+dj))) continue; const m=v*W+u, ng=g[n]+c; if(ng<g[m]){ g[m]=ng; from[m]=n; push(m, ng+h(m)); } } }
    if(!found) return [[tx,tz]];
    const cells=[]; for(let n=goal; n!==-1; n=from[n]){ cells.push([NAV.x0+(n%W)*NAV.s, NAV.z0+Math.floor(n/W)*NAV.s]); if(n===start) break; }
    cells.reverse();
    const endFree = free(...cellOf(tx,tz)); if(endFree) cells.push([tx,tz]);
    // straighten: walk straight to the farthest point still in view, so only real corners remain
    const out=[]; let a=[fx,fz], k=-1;
    while(k<cells.length-1){ let far=k+1; for(let m=cells.length-1;m>k+1;m--){ if(los(a[0],a[1],cells[m][0],cells[m][1])){ far=m; break; } } out.push(cells[far]); a=cells[far]; k=far; }
    return out;
  }
  function goNav(w, tx, tz, done){ go(w, navPath(w.obj.position.x, w.obj.position.z, tx, tz), done); }

  /* ---------- agents ---------- */
  const AGENTS = [
    {id:"manager", name:"Manager", role:"Runs Central Intel", room:"central", tab:"today", dx:0,
     look:{skin:"#8d5a3b", hair:"short", hairC:"#1b1b1b", top:"#ffffff", coat:"#3a3f4b", pants:"#2b2e36", shoes:"#1c1c1c", tie:"#8e2b3f", beard:true, prop:"tablet"}},
    {id:"analyst", name:"Analyst", role:"Writes your Morning Brief", room:"research", tab:"news", dx:0,
     look:{skin:"#f1c7a5", hair:"bun", hairC:"#6b3f22", top:"#2fa39a", turtle:true, pants:"#3b3f48", shoes:"#f3f3f3", glasses:true, headphones:"#2b2b2b", prop:"laptop"}},
    {id:"mail", name:"Mail carrier", role:"Sends your 7:52 AM email", room:"mail", tab:"today", dx:0,
     look:{skin:"#c68a5e", hair:"short", hairC:"#151515", top:"#7fb2e5", pants:"#24365c", shoes:"#3a2a1c", hat:"cap", hatC:"#2f5fb3", prop:"satchel"}},
    {id:"optimist", name:"Optimist", role:"Picks your daily quote", room:"positivity", tab:"today", dx:0,
     look:{skin:"#e0a27a", hair:"curly", hairC:"#3b2416", top:"#ff8a3d", pants:"#5b6b8c", shoes:"#ffd24a", hat:"beanie", hatC:"#ffc94a", prop:"sunflower"}},
    {id:"journalist", name:"Journalist", role:"Keeps your calendar", room:"planner", tab:"ahead", dx:0,
     look:{skin:"#d9a37c", hair:"quiff", hairC:"#1d1d1d", top:"#f4f1ea", coat:"#c9a26b", long:true, pants:"#3a3a3a", shoes:"#6b3e26", hat:"fedora", hatC:"#6b4f3a", prop:"notepad"}},
    {id:"teacher", name:"Teacher", role:"Tracks your assignments", room:"school", tab:"assign", dx:0,
     look:{skin:"#5a3a28", hair:"bun", hairC:"#b9bcc2", top:"#f2e8d5", coat:"#9c3d54", pants:"#2f3542", shoes:"#4a2c1c", glasses:true, prop:"book", prop2:"apple"}},
    {id:"accountant", name:"Accountant", role:"Watches your accounts and bills", room:"finance", tab:"money", dx:-1.7,
     look:{skin:"#f5d0b0", hair:"side", hairC:"#5a3a22", top:"#ffffff", vest:"#2d3a5a", pants:"#2d3a5a", shoes:"#1c1c1c", hat:"visor", hatC:"#2fb36a", prop:"calculator"}},
    {id:"budget", name:"Budget keeper", role:"Sets your monthly budget", room:"finance", tab:null, dx:1.7,
     look:{skin:"#b97a56", hair:"long", hairC:"#1b1410", top:"#79d2a6", coat:"#b79ce0", pants:"#3b3350", shoes:"#f1f1f1", glasses:true, prop:"piggy"}},
    {id:"parent", name:"Parent", role:"Holds your reminders", room:"inbox", tab:"inbox", dx:0,
     look:{skin:"#e8b48f", hair:"long", hairC:"#8a3b1c", top:"#8fb996", coat:"#d9c3a5", long:true, pants:"#5a4a3a", shoes:"#7a4a2a", prop:"mug"}},
    {id:"coach", name:"Coach", role:"Runs your workout plan", room:"gym", tab:"gym", dx:0,
     look:{skin:"#6b4430", hair:"buzz", hairC:"#121212", top:"#e0473a", pants:"#1f1f24", stripe:true, shoes:"#ffffff", headband:"#ffffff", whistle:true, prop:"dumbbell"}},
    {id:"librarian", name:"Librarian", role:"Keeps your book list", room:"library", tab:"books", dx:-1.7,
     look:{skin:"#f0c9a8", hair:"bob", hairC:"#c8c8cc", top:"#efe6d2", coat:"#3f7a5a", long:true, pants:"#3a3a3a", shoes:"#5a3a26", glasses:true, prop:"books"}},
    {id:"habit", name:"Habit coach", role:"Tracks your habits", room:"library", tab:"habits", dx:1.7,
     look:{skin:"#a0663f", hair:"curly", hairC:"#161616", top:"#b7a3ff", pants:"#2e2b45", shoes:"#ff6b6b", hat:"cap", hatC:"#6a4fd0", backwards:true, prop:"clipboard"}},
  ];
  const MIKE_LOOK = {skin:"#5c3a26", hair:"afro", hairC:"#121010", top:"#ffffff", coat:"#1f2d4d", pants:"#1f2d4d", shoes:"#1a1a1a", tie:"#3a5fb0", bigSmile:true};

  /* ---------- helpers ---------- */
  const matCache={};
  function M(color, opts){ const k=color+JSON.stringify(opts||{}); if(!matCache[k]) matCache[k]=new THREE.MeshStandardMaterial(Object.assign({color, roughness:.72, metalness:0}, opts||{})); return matCache[k]; }
  function mesh(geo, color, opts){ const m=new THREE.Mesh(geo, M(color,opts)); return m; }
  function box(w,h,d,color,x,y,z,opts){ const m=mesh(new THREE.BoxGeometry(w,h,d),color,opts); m.position.set(x||0,y||0,z||0); return m; }
  function cyl(rt,rb,h,color,x,y,z,seg){ const m=mesh(new THREE.CylinderGeometry(rt,rb,h,seg||16),color); m.position.set(x||0,y||0,z||0); return m; }
  function sph(r,color,x,y,z){ const m=mesh(new THREE.SphereGeometry(r,16,12),color); m.position.set(x||0,y||0,z||0); return m; }
  function cap(r,len,color,x,y,z){ const m=mesh(new THREE.CapsuleGeometry(r,len,6,12),color); m.position.set(x||0,y||0,z||0); return m; }
  function shade(hex, f){ const c=new THREE.Color(hex); c.multiplyScalar(f); return "#"+c.getHexString(); }

  /* ---------- characters (soft, rounded "clay" style) ---------- */
  function makePerson(L){
    const root=new THREE.Group(), body=new THREE.Group(); root.add(body);
    const coatC = L.coat || L.top;
    // legs
    const legs=[];
    [-1,1].forEach(s=>{
      const g=new THREE.Group(); g.position.set(.11*s,.8,0);
      g.add(cap(.085,.5,L.pants,0,-.36,0));
      if(L.stripe) g.add(box(.015,.62,.02,"#ffffff",.085*s,-.36,0));
      const shoe=sph(.1,L.shoes,0,-.74,.05); shoe.scale.set(1,.62,1.55); g.add(shoe);
      body.add(g); legs.push(g);
    });
    // torso
    const torso=cap(.2,.36,L.top,0,1.1,0); torso.scale.set(1,1,.78); body.add(torso);
    if(L.vest){ const v=cap(.205,.28,L.vest,0,1.08,0); v.scale.set(1.02,1,.8); body.add(v); body.add(box(.13,.32,.02,L.top,0,1.14,.165)); }
    if(L.coat){
      const len=L.long?.62:.36, cy=L.long?.95:1.08;
      const c=cap(.225,len,L.coat,0,cy,0); c.scale.set(1.05,1,.82); body.add(c);
      body.add(box(.13, L.tie?.3:.34, .02, L.top, 0,1.17,.186));            // shirt showing in the opening
      [0,1,2].forEach(i=>body.add(sph(.012,"#2a2a2a",.085,1.18-i*.11,.19)));
      if(L.long){ const lap=box(.04,.5,.02,shade(L.coat,.85),-.08,.88,.19); body.add(lap); }
    }
    if(L.turtle) body.add(cyl(.085,.09,.1,L.top,0,1.42,0));
    if(L.tie){ const t=box(.05,.24,.015,L.tie,0,1.14,.2); body.add(t); body.add(box(.06,.04,.02,L.tie,0,1.27,.2)); }
    // arms
    const arms=[];
    [-1,1].forEach(s=>{
      const g=new THREE.Group(); g.position.set(.27*s,1.3,0); g.rotation.z=.12*s;
      g.add(cap(.072,.4,coatC,0,-.26,0));
      g.add(sph(.072,L.skin,0,-.52,.01));
      body.add(g); arms.push(g);
    });
    // neck + head
    body.add(cyl(.065,.07,.12,L.skin,0,1.44,0));
    const head=new THREE.Group(); head.position.set(0,1.66,0); body.add(head);
    const skull=sph(.2,L.skin); skull.scale.set(.93,1.05,.95); head.add(skull);
    [-1,1].forEach(s=>head.add(sph(.045,L.skin,.185*s,-.01,0)));
    head.add(sph(.028,shade(L.skin,.9),0,-.04,.19));                               // nose
    [-1,1].forEach(s=>head.add(sph(.024,"#1a1414",.07*s,.025,.172)));             // eyes
    const sm=mesh(new THREE.TorusGeometry(L.bigSmile?.055:.042,.01,6,14,Math.PI),"#5a2a22"); sm.position.set(0,-.08,.17); sm.rotation.z=Math.PI; head.add(sm);
    if(L.bigSmile){ const teeth=box(.08,.018,.01,"#ffffff",0,-.085,.178); head.add(teeth); }
    if(L.beard){ const b=sph(.16,L.hairC,0,-.1,.04); b.scale.set(1.05,.55,.9); head.add(b); head.add(sm); }
    if(L.glasses){ [-1,1].forEach(s=>{ const r=mesh(new THREE.TorusGeometry(.05,.008,6,16),"#2a2a2a"); r.position.set(.07*s,.025,.19); head.add(r); }); head.add(box(.04,.008,.008,"#2a2a2a",0,.03,.2)); }
    hair(head,L);
    hat(head,L);
    if(L.headphones){ const hp=mesh(new THREE.TorusGeometry(.215,.018,6,20,Math.PI),L.headphones); hp.position.y=.02; head.add(hp); [-1,1].forEach(s=>head.add(sph(.06,L.headphones,.2*s,0,0))); }
    if(L.whistle){ body.add(sph(.03,"#f2c14e",0,1.28,.2)); }
    // props
    const hand = arms[1];
    prop(L.prop, hand, body, L);
    if(L.prop2) prop(L.prop2, arms[0], body, L);
    // soft shadow
    const sh=new THREE.Mesh(new THREE.CircleGeometry(.38,20), new THREE.MeshBasicMaterial({color:"#000000",transparent:true,opacity:.16,depthWrite:false}));
    sh.rotation.x=-Math.PI/2; sh.position.y=.012; root.add(sh);
    return {root, body, legs, arms, head};
  }
  function hair(head,L){
    const C=L.hairC, top=(r,t)=>{ const m=mesh(new THREE.SphereGeometry(r,16,10,0,Math.PI*2,0,t),C); return m; };
    switch(L.hair){
      case "short": { const h=top(.212,Math.PI/2.1); h.position.set(0,.02,-.01); head.add(h); break; }
      case "buzz":  { const h=top(.206,Math.PI/2.4); h.position.set(0,.02,0); head.add(h); break; }
      case "quiff": { const h=top(.212,Math.PI/2.1); h.position.set(0,.02,-.01); head.add(h); const q=sph(.11,C,0,.19,.07); q.scale.set(1.3,.7,1); head.add(q); break; }
      case "side":  { const h=top(.212,Math.PI/2.1); h.position.set(0,.02,-.01); head.add(h); const q=sph(.1,C,-.07,.17,.08); q.scale.set(1.4,.6,1); head.add(q); break; }
      case "bun":   { const h=top(.212,Math.PI/2.05); h.position.set(0,.02,-.01); head.add(h); head.add(sph(.085,C,0,.2,-.12)); break; }
      case "long":  { const h=top(.215,Math.PI/1.9); h.position.set(0,.01,-.01); head.add(h); const b=cap(.15,.25,C,0,-.15,-.09); b.scale.set(1.25,1,.6); head.add(b); break; }
      case "bob":   { const h=top(.218,Math.PI/1.9); h.position.set(0,.01,-.01); head.add(h); [-1,1].forEach(s=>{ const c=cap(.06,.14,C,.17*s,-.08,-.01); head.add(c); }); break; }
      case "curly": case "afro": {
        const big=L.hair==="afro", n=big?22:16, R=big?.205:.2, rr=big?.075:.065;
        for(let i=0;i<n;i++){ const th=Math.acos(1-(i+.5)/n*(big?.95:.8)), ph=i*2.399;
          const y=Math.cos(th)*R, rad=Math.sin(th)*R; const x=Math.cos(ph)*rad, z=Math.sin(ph)*rad;
          if(z>.12 && y<.1) continue;
          head.add(sph(rr,C,x,y+(big?.06:.03),z-.01)); }
        if(big){ const f=top(.208,Math.PI/2.3); f.position.y=.02; head.add(f); }
        break; }
    }
  }
  function hat(head,L){
    if(L.headband){ const t=mesh(new THREE.TorusGeometry(.2,.028,8,22),L.headband); t.rotation.x=Math.PI/2; t.position.y=.09; head.add(t); }
    if(!L.hat) return; const C=L.hatC;
    if(L.hat==="fedora"){ const br=cyl(.31,.31,.025,C,0,.13,0,24); head.add(br); head.add(cyl(.17,.19,.17,C,0,.22,0)); head.add(cyl(.192,.192,.04,"#2b2018",0,.16,0)); head.add(box(.07,.04,.01,"#ffffff",.12,.18,.13)); }
    if(L.hat==="cap"){ const c=mesh(new THREE.SphereGeometry(.218,16,10,0,Math.PI*2,0,Math.PI/2),C); c.position.y=.03; head.add(c);
      const b=cyl(.16,.16,.02,C,0,.05,.16,16); b.scale.set(1,1,.9); if(L.backwards){ b.position.z=-.16; } head.add(b); head.add(sph(.025,shade(C,.7),0,.25,0)); }
    if(L.hat==="beanie"){ const c=mesh(new THREE.SphereGeometry(.222,16,10,0,Math.PI*2,0,Math.PI/2),C); c.scale.y=1.2; c.position.y=.03; head.add(c);
      const cuff=mesh(new THREE.TorusGeometry(.212,.03,8,22),shade(C,.85)); cuff.rotation.x=Math.PI/2; cuff.position.y=.05; head.add(cuff); head.add(sph(.06,"#ffffff",0,.3,0)); }
    if(L.hat==="visor"){ const b=mesh(new THREE.CylinderGeometry(.24,.24,.015,20,1,false,-Math.PI/2.2,Math.PI/1.1),C,{transparent:true,opacity:.75}); b.position.set(0,.1,.02); head.add(b);
      const t=mesh(new THREE.TorusGeometry(.205,.018,6,22),C); t.rotation.x=Math.PI/2; t.position.y=.1; head.add(t); }
  }
  function prop(kind, arm, body, L){
    const at=(o,x,y,z)=>{ o.position.set(x,y,z); arm.add(o); };
    switch(kind){
      case "tablet": at(box(.2,.26,.02,"#20242c"),0,-.55,.08); arm.rotation.x=-.5; break;
      case "laptop": { const g=new THREE.Group(); g.add(box(.3,.02,.2,"#c9ccd2")); const s=box(.3,.2,.015,"#9aa1ab",0,.1,-.1); s.rotation.x=-.25; g.add(s); at(g,0,-.56,.12); arm.rotation.x=-.9; break; }
      case "satchel": { const s=box(.26,.2,.09,"#8a5a32",0,.82,0); s.position.set(-.24,.85,.05); body.add(s); const st=box(.03,.7,.02,"#6b4424",0,1.15,.17); st.rotation.z=.6; body.add(st); break; }
      case "sunflower": { const g=new THREE.Group(); g.add(cyl(.012,.012,.5,"#3f8a3a",0,.25,0)); const p=mesh(new THREE.TorusGeometry(.07,.04,8,14),"#ffcf33"); p.position.y=.52; p.rotation.x=Math.PI/2.3; g.add(p); g.add(sph(.05,"#6b3a1c",0,.53,.01)); at(g,0,-.55,.05); break; }
      case "notepad": { at(box(.13,.17,.02,"#fffdf3"),0,-.58,.07); at(box(.012,.16,.012,"#f2b33d"),.08,-.5,.09); arm.rotation.x=-.45; break; }
      case "book": at(box(.2,.26,.06,"#c0392b"),0,-.58,.07); arm.rotation.x=-.35; break;
      case "apple": at(sph(.055,"#e23b3b"),0,-.6,.05); break;
      case "calculator": { at(box(.13,.18,.03,"#3b3f46"),0,-.58,.07); at(box(.1,.04,.005,"#a6e3b0"),0,-.52,.09); arm.rotation.x=-.5; break; }
      case "piggy": { const g=new THREE.Group(); const b=sph(.11,"#f59ac0"); b.scale.set(1.2,1,1); g.add(b); { const sn=cyl(.035,.035,.04,"#f07aa8",.13,0,0); sn.rotation.z=Math.PI/2; g.add(sn); } [-1,1].forEach(s=>g.add(sph(.03,"#f07aa8",-.04,.09,.05*s))); at(g,0,-.62,.12); arm.rotation.x=-.7; break; }
      case "mug": { at(cyl(.05,.045,.1,"#ffffff"),0,-.6,.06); const h=mesh(new THREE.TorusGeometry(.03,.01,6,10),"#ffffff"); h.position.set(.05,-.6,.06); arm.add(h); at(box(.03,.03,.005,"#e05a6a"),0,-.6,.112); arm.rotation.x=-.5; break; }
      case "dumbbell": { const g=new THREE.Group(); const bar=cyl(.015,.015,.26,"#555b66"); bar.rotation.z=Math.PI/2; g.add(bar); [-1,1].forEach(s=>{ const w=cyl(.05,.05,.05,"#2a2d33",.12*s,0,0); w.rotation.z=Math.PI/2; g.add(w); }); at(g,0,-.56,.04); break; }
      case "books": { ["#c0392b","#2f6fb3","#e0a030"].forEach((c,i)=>at(box(.22,.05,.16,c),0,-.6+i*.055,.1)); arm.rotation.x=-.75; break; }
      case "clipboard": { at(box(.16,.22,.015,"#b88a5a"),0,-.57,.08); at(box(.13,.17,.005,"#ffffff"),0,-.58,.09); at(box(.05,.02,.01,"#9a9aa0"),0,-.47,.09); arm.rotation.x=-.45; break; }
    }
  }

  /* ---------- furniture ---------- */
  const WOOD="#b07d4f", WOOD_L="#d9b48a", WOOD_D="#8a5d38", GLASS="#bfe6f2";
  function desk(x,z,rot){ const g=new THREE.Group(); g.add(box(1.4,.06,.7,WOOD_L,0,.75,0)); [[-.64,-.3],[.64,-.3],[-.64,.3],[.64,.3]].forEach(([a,b])=>g.add(box(.05,.75,.05,WOOD_D,a,.375,b)));
    g.add(box(.5,.32,.03,"#2b2f36",0,1.0,-.2)); g.add(box(.06,.16,.06,"#2b2f36",0,.84,-.2)); g.add(box(.3,.02,.1,"#e8e8e8",0,.79,.12)); g.add(cyl(.08,.08,.02,"#3a3a3a",.55,.79,-.15)); g.add(cyl(.012,.012,.28,"#3a3a3a",.55,.93,-.15)); { const ls=mesh(new THREE.ConeGeometry(.09,.12,12,1,true),"#f7d58a",{emissive:"#f7d58a",emissiveIntensity:.5,side:THREE.DoubleSide}); ls.position.set(.5,1.06,-.12); g.add(ls); } g.add(cyl(.035,.03,.07,"#ffffff",-.5,.81,.1));
    g.position.set(x,0,z); g.rotation.y=rot||0; return g; }
  function chair(x,z,rot,c){ const g=new THREE.Group(); g.add(box(.5,.07,.5,c||"#3b4252",0,.45,0)); g.add(box(.5,.5,.07,c||"#3b4252",0,.72,.24)); g.add(cyl(.03,.03,.42,"#888",0,.22,0)); g.add(cyl(.22,.22,.03,"#666",0,.03,0));
    g.position.set(x,0,z); g.rotation.y=rot||0; return g; }
  function plant(x,z,s){ s=s||1; const g=new THREE.Group(); g.add(cyl(.18*s,.14*s,.32*s,"#c8734a",0,.16*s,0)); const f=sph(.32*s,"#5fae5a",0,.55*s,0); f.scale.set(1,1.15,1); g.add(f); g.add(sph(.2*s,"#4c9a4a",.15*s,.72*s,.05*s)); g.position.set(x,0,z); return g; }
  function rug(x,z,r,c){ const m=new THREE.Mesh(new THREE.CircleGeometry(r,28),M(c)); m.rotation.x=-Math.PI/2; m.position.set(x,.015,z); return m; }
  function shelf(x,z,rot,w){ const g=new THREE.Group(); w=w||1.6; g.add(box(w,1.6,.35,WOOD,0,.8,0)); const cols=["#c0392b","#2f6fb3","#e0a030","#3c9a5f","#8a6bd1","#e07a5f"];
    for(let r=0;r<3;r++){ g.add(box(w-.08,.03,.33,WOOD_D,0,.35+r*.48,0)); for(let i=0;i<Math.floor(w/.12)-1;i++){ g.add(box(.08,.32,.24,cols[(i+r*2)%cols.length],-w/2+.14+i*.12,.53+r*.48,.02)); } }
    g.position.set(x,0,z); g.rotation.y=rot||0; return g; }

  function buildRoom(r){
    const g=new THREE.Group(); g.position.set(r.x,0,r.z);
    // floor
    const fl=box(RW,.04,RD,"#"+new THREE.Color("#f0dcbc").lerp(new THREE.Color(r.color),.12).getHexString(),0,.02,0); for(let i=-RW/2+.5;i<RW/2;i+=.5) g.add(box(.012,.002,RD,"#d4b68c",i,.041,0)); g.add(fl);
    const rg=rug(0,r.door==="n"?-1.2:1.2,1.7,r.color); rg.material=new THREE.MeshStandardMaterial({color:r.color,transparent:true,opacity:.25,roughness:1}); g.add(rg);
    // glass walls with wooden frames; gaps for doors
    const gm=new THREE.MeshStandardMaterial({color:GLASS,transparent:true,opacity:.2,roughness:.1,depthWrite:false});
    const sides={n:[0,-RD/2,RW,0],s:[0,RD/2,RW,0],w:[-RW/2,0,RD,1],e:[RW/2,0,RD,1]};
    for(const k in sides){ const [cx,cz,len,vert]=sides[k]; const hasDoor=r.door.includes(k); const segs=hasDoor?[[-len/2,-.8],[.8,len/2]]:[[-len/2,len/2]];
      segs.forEach(([a,b])=>{ const L=b-a, mid=(a+b)/2; const pane=new THREE.Mesh(new THREE.BoxGeometry(vert?.05:L,WALL_H,vert?L:.05),gm);
        pane.position.set(vert?cx:cx+mid,WALL_H/2,vert?cz+mid:cz); g.add(pane);
        const rail=box(vert?.08:L,.07,vert?L:.08,WOOD,vert?cx:cx+mid,WALL_H,vert?cz+mid:cz); g.add(rail);
        const base=box(vert?.08:L,.08,vert?L:.08,WOOD,vert?cx:cx+mid,.04,vert?cz+mid:cz); g.add(base);
        [a,b].forEach(p=>g.add(box(.08,WALL_H,.08,WOOD,vert?cx:cx+p,WALL_H/2,vert?cz+p:cz))); }); }
    // plants in two corners
    const pz = r.door==="n"? RD/2-.5 : -RD/2+.5;
    if(!["central","finance","library","gym"].includes(r.id)){ g.add(plant(-RW/2+.5,pz,.85)); g.add(plant(RW/2-.5,pz,.8)); }
    decorate(r,g); decorate2(r,g);
    // room name tag
    const tag=label(r.name, r.color); tag.position.set(0,WALL_H+.55,0); g.add(tag);
    scene.add(g);
  }
  function decorate(r,g){
    const back = r.door==="n"? RD/2-.4 : -RD/2+.4;
    switch(r.id){
      case "research": g.add(box(2.4,1.1,.06,"#20242c",0,1.35,back)); [-.8,0,.8].forEach((x,i)=>g.add(box(.7,.45,.02,["#2fa39a","#f2a93b","#3b82c4"][i],x,1.35,back+.04))); break;
      case "mail": for(let i=0;i<4;i++) for(let j=0;j<3;j++) g.add(box(.36,.3,.3,["#e8d2a8","#d9b98a"][(i+j)%2],-3.2+i*.4,.2+j*.32,back*.0+(-RD/2+.4))); g.add(box(.6,.4,.4,"#c89b62",3,.2,-2.3)); g.add(box(.5,.35,.35,"#b8874f",3.1,.58,-2.3)); break;
      case "positivity": { const s=box(1.8,.4,.7,"#f2a93b",2.2,.25,-2.2); g.add(s); g.add(box(1.8,.5,.2,"#e8962a",2.2,.6,-2.5)); [-2.8,-2.2].forEach(x=>{ const b=sph(.35,"#ffd36b",x,.3,-2.1); b.scale.y=.7; g.add(b); });
        const sun=sph(.35,"#ffcf33",-2.5,1.6,back+.05); sun.scale.z=.2; g.add(sun); break; }
      case "planner": { g.add(box(2.6,1.3,.05,"#ffffff",0,1.35,-RD/2+.35)); for(let i=0;i<7;i++) for(let j=0;j<4;j++) g.add(box(.3,.22,.01,(i+j)%5===0?"#8a6bd1":"#ece8f7",-1.05+i*.35,1.8-j*.28,-RD/2+.39)); break; }
      case "central": { g.add(plant(-3.4,2.4,1)); g.add(plant(3.4,2.4,1));
        g.add(box(2.6,1.2,.06,"#1d2128",0,1.45,-RD/2+.35)); g.add(box(2.4,1.0,.02,"#2b3a4a",0,1.45,-RD/2+.39)); break; }
      case "school": { g.add(box(2.8,1.1,.06,"#2f4f3f",0,1.45,-RD/2+.35)); g.add(box(2.9,.06,.12,WOOD,0,.88,-RD/2+.38));
        [[-2.4,1.6],[-1.2,1.6],[1.2,1.6],[2.4,1.6]].forEach(([x,z])=>g.add(box(.7,.05,.45,WOOD_L,x,.6,z))); g.add(sph(.08,"#e23b3b",-.4,.82,-.5)); break; }
      case "finance": { g.add(box(.7,.9,.6,"#5a6270",-3.2,.45,2.2)); { const dial=cyl(.12,.12,.04,"#c9ccd2",-3.2,.55,1.88); dial.rotation.x=Math.PI/2; g.add(dial); } g.add(shelf(3,2.5,Math.PI,1.4)); break; }
      case "inbox": { const a=box(1.0,.45,.9,"#d98c6f",-2.6,.25,-2.0); g.add(a); g.add(box(1.0,.6,.2,"#c97a5d",-2.6,.65,-2.4)); g.add(box(1.6,1.0,.05,"#d9b48a",2.0,1.4,-RD/2+.35));
        ["#ffe066","#ff9fb2","#9fe2bf","#a0c4ff","#ffe066","#ffd6a5"].forEach((c,i)=>g.add(box(.25,.25,.01,c,1.5+(i%3)*.4,1.6-Math.floor(i/3)*.4,-RD/2+.39))); break; }
      case "gym": { g.add(box(.8,.12,1.8,"#2a2d33",-2.8,.12,1.2)); g.add(box(.7,.02,1.6,"#444a55",-2.8,.19,1.2)); g.add(box(.06,1.0,.06,"#555b66",-2.8,.6,.35)); g.add(box(.7,.08,.08,"#555b66",-2.8,1.1,.35));
        g.add(box(1.2,.5,.35,"#555b66",2.8,.25,2.4)); for(let i=0;i<4;i++) g.add(sph(.08,"#2a2d33",2.4+i*.27,.58,2.4)); g.add(box(.7,.01,1.8,"#6fc3a0",1.0,.02,1.4)); break; }
      case "library": { g.add(shelf(-2.6,2.6,Math.PI,2)); g.add(shelf(2.6,2.6,Math.PI,2)); g.add(shelf(-3.6,-.2,Math.PI/2,1.8));
        g.add(cyl(.02,.02,1.4,"#3a3a3a",3.4,.7,-2.2)); const sh=cyl(.08,.25,.25,"#f7d58a",3.4,1.45,-2.2); g.add(sh); break; }
    }
  }

  /* ---------- extra decor: every room gets its agent's personality ---------- */
  function glow(c){ return M(c,{emissive:c, emissiveIntensity:.9}); }
  function onWall(g, side, a, y, w, h, frame, fill){   // framed picture/board on a wall; side: w,e,n(-z),s(+z); a = position along the wall
    const p=new THREE.Group();
    if(side==="w"){ p.position.set(-RW/2+.07,y,a); p.rotation.y=Math.PI/2; }
    if(side==="e"){ p.position.set( RW/2-.07,y,a); p.rotation.y=-Math.PI/2; }
    if(side==="n"){ p.position.set(a,y,-RD/2+.07); }
    if(side==="s"){ p.position.set(a,y, RD/2-.07); p.rotation.y=Math.PI; }
    p.add(box(w+.08,h+.08,.03,frame||WOOD_D,0,0,0)); p.add(box(w,h,.02,fill||"#ffffff",0,0,.02));
    g.add(p); return p;   // add children at z≈.035 to sit on the picture
  }
  function floorLamp(g,x,z,shadeC){ g.add(cyl(.18,.2,.03,"#3a3a3a",x,.015,z)); g.add(cyl(.02,.02,1.45,"#3a3a3a",x,.75,z)); const s=mesh(new THREE.CylinderGeometry(.16,.24,.26,16),shadeC||"#f7d58a",{emissive:shadeC||"#f7d58a",emissiveIntensity:.55}); s.position.set(x,1.5,z); g.add(s); }
  function armchair(g,x,z,rot,c){ const a=new THREE.Group(); a.add(box(.8,.35,.75,c,0,.25,0)); a.add(box(.8,.55,.18,c,0,.6,-.3)); [-1,1].forEach(s=>a.add(box(.14,.45,.75,shade(c,.9),.36*s,.38,0))); a.add(box(.6,.1,.55,shade(c,1.08),0,.47,.05)); a.position.set(x,0,z); a.rotation.y=rot||0; g.add(a); return a; }
  function sideTable(g,x,z,items){ g.add(cyl(.28,.28,.04,WOOD_L,x,.52,z)); g.add(cyl(.04,.04,.5,WOOD_D,x,.26,z)); if(items==="tea"){ g.add(cyl(.06,.05,.09,"#ffffff",x-.08,.58,z)); g.add(sph(.05,"#c47b3c",x+.1,.57,z+.05)); } if(items==="coffee"){ g.add(cyl(.05,.045,.1,"#2b2b2b",x,.59,z)); } }
  function stringLights(g){
    const cols=["#ffd27a","#ffb067","#fff1b8"], geo=new THREE.SphereGeometry(.045,6,5), y=WALL_H-.12;
    let i=0; const put=(x,z)=>{ const b=new THREE.Mesh(geo,glow(cols[i++%3])); b.position.set(x,y-Math.abs(Math.sin(i*1.3))*.06,z); g.add(b); };
    for(let x=-RW/2+.3;x<=RW/2-.3;x+=.6){ put(x,-RD/2+.1); put(x,RD/2-.1); }
    for(let z=-RD/2+.6;z<=RD/2-.6;z+=.6){ put(-RW/2+.1,z); put(RW/2-.1,z); }
  }
  function flowerPot(g,x,z,c){ g.add(cyl(.13,.1,.22,"#d9825b",x,.11,z)); g.add(cyl(.01,.01,.28,"#3f8a3a",x,.36,z)); g.add(sph(.08,c,x,.52,z)); g.add(sph(.05,"#ffe066",x,.52,z+.05)); }
  function trophy(g,x,y,z,c){ g.add(cyl(.05,.07,.04,"#3a3a3a",x,y+.02,z)); g.add(cyl(.015,.015,.08,c||"#e3b23c",x,y+.08,z)); g.add(cyl(.07,.03,.1,c||"#e3b23c",x,y+.17,z)); }
  function cat(g,x,z,rot){ const c=new THREE.Group(); const b=sph(.15,"#f0a04b",0,.14,0); b.scale.set(1.4,.9,1); c.add(b); c.add(sph(.1,"#f0a04b",.2,.25,0)); [-1,1].forEach(s=>{ const e=mesh(new THREE.ConeGeometry(.035,.07,8),"#f0a04b"); e.position.set(.22,.35,.05*s); c.add(e); });
    const t=cap(.025,.22,"#e08e3c",-.22,.2,0); t.rotation.z=1.1; c.add(t); c.position.set(x,0,z); c.rotation.y=rot||0; g.add(c); }

  function decorate2(r,g){
    stringLights(g);
    // big rug on the open side + floating shelves on the door wall
    const rz = r.door==="n" ? -1.35 : 1.35;
    const big=box(4.6,.012,2.2,shade(r.color,1.15),0,.03,rz); big.material=new THREE.MeshStandardMaterial({color:r.color,transparent:true,opacity:.42,roughness:1}); if(r.id!=="central") g.add(big);
    const dw = r.door.includes("s")?"s": r.door.includes("n")?"n": r.door.includes("e")?"e":"w";
    if(r.id!=="central") [-2.2,2.2].forEach((a,i)=>{ const sh=new THREE.Group(); sh.add(box(1.2,.05,.25,WOOD,0,0,0)); sh.add(cyl(.07,.06,.12,"#d9825b",-.4,.09,0)); sh.add(sph(.1,"#5fae5a",-.4,.2,0));
        ["#c0392b","#2f6fb3","#e0a030"].forEach((c,j)=>sh.add(box(.05,.22,.16,c,-.05+j*.06,.13,0))); sh.add(cyl(.05,.07,.18,i?"#8fb3d9":"#e8b4b8",.4,.11,0)); sh.add(sph(.05,i?"#ffd34d":"#ff8fab",.4,.25,0));
        if(dw==="s"){ sh.position.set(a,1.55,RD/2-.2); } else if(dw==="n"){ sh.position.set(a,1.55,-RD/2+.2); } else if(dw==="e"){ sh.position.set(RW/2-.2,1.55,a*.6); sh.rotation.y=Math.PI/2; } else { sh.position.set(-RW/2+.2,1.55,a*.6); sh.rotation.y=Math.PI/2; }
        g.add(sh); });
    switch(r.id){
      case "research": {   // data nerd: charts, a lucky bull, too much coffee
        const wb=onWall(g,"w",.3,1.3,1.6,.95,"#9aa1ab","#ffffff");
        [.25,.4,.3,.55,.7].forEach((h,i)=>wb.add(box(.16,h,.01,["#2fa39a","#3b82c4","#2fa39a","#f2a93b","#2fa39a"][i],-.5+i*.25,-.35+h/2,.04)));
        g.add(box(2.3,.06,.02,"#062b1a",0,1.98,-RD/2+.42)); g.add(mesh(new THREE.BoxGeometry(2.2,.04,.01),"#39ff88",{emissive:"#39ff88",emissiveIntensity:.8}).translateX(0).translateY(1.98).translateZ(-RD/2+.44));
        const bean=sph(.42,"#2fa39a",-2.8,.3,1.7); bean.scale.y=.65; g.add(bean);
        g.add(box(.5,.7,.5,"#e8e2d6",2.6,.35,-1.6)); const bull=new THREE.Group(); const bb=box(.32,.16,.14,"#e3b23c",0,.12,0); bull.add(bb); bull.add(box(.12,.12,.12,"#e3b23c",.2,.18,0)); [-1,1].forEach(s=>{ const h=mesh(new THREE.ConeGeometry(.02,.12,6),"#fff3c4"); h.position.set(.24,.28,.05*s); h.rotation.z=-.6; bull.add(h); }); [-.1,.1].forEach(x=>[-1,1].forEach(s=>bull.add(box(.04,.1,.04,"#e3b23c",x,.03,.05*s)))); bull.position.set(2.6,.7,-1.6); g.add(bull);
        [0,1,2,3].forEach(i=>g.add(box(.32,.04,.42,["#ffffff","#f4f4f4"][i%2],-2.6,.04+i*.045,-1.9)));
        sideTable(g,2.9,1.9,"coffee"); floorLamp(g,3.5,2.5,"#cdeee9"); break; }
      case "mail": {       // packages everywhere, a mailbox, and a dog bed (just in case)
        const mb=new THREE.Group(); mb.add(box(.5,.6,.45,"#2f5fb3",0,.55,0)); const top=cyl(.25,.25,.45,"#2f5fb3",0,.85,0,16); top.rotation.x=Math.PI/2; top.scale.x=1; mb.add(top); mb.add(box(.3,.03,.02,"#dfe7f3",0,.8,.23)); [-1,1].forEach(s=>mb.add(box(.06,.25,.06,"#1f3f80",.18*s,.12,0))); mb.position.set(-3.3,0,1.9); g.add(mb);
        const cart=new THREE.Group(); cart.add(box(.9,.05,.6,"#7a7f88",0,.2,0)); [-1,1].forEach(a=>[-1,1].forEach(b=>{ const w=cyl(.07,.07,.04,"#2a2a2a",.38*a,.07,.26*b); w.rotation.x=Math.PI/2; cart.add(w); })); cart.add(box(.04,.7,.04,"#7a7f88",-.43,.55,0)); [[.0,.35,"#d9b98a"],[.25,.32,"#c89b62"],[.1,.62,"#e8d2a8"]].forEach(([x,y,c])=>cart.add(box(.32,.28,.3,c,x-.1,y,0))); cart.position.set(2.7,0,1.6); cart.rotation.y=-.4; g.add(cart);
        const st=onWall(g,"e",-.5,1.4,1.3,.7,"#8a5d38","#fff8e8"); ["#e05a5a","#3b82c4","#3c9a5f","#f2a93b"].forEach((c,i)=>st.add(box(.22,.26,.01,c,-.42+i*.28,0,.04)));
        g.add(box(1.2,.06,.6,WOOD_L,-2.6,.72,.6)); [[-3.1,.4],[-2.1,.4],[-3.1,.85],[-2.1,.85]].forEach(([x,z])=>g.add(box(.05,.7,.05,WOOD_D,x,.36,z))); for(let i=0;i<6;i++) g.add(box(.18,.01,.12,i%2?"#ffffff":"#f3e6c8",-3.0+i*.16,.76,.55+(i%3)*.05));
        const bed=cyl(.38,.38,.1,"#c0392b",2.9,.05,-.6,20); g.add(bed); g.add(cyl(.3,.3,.06,"#f2d4c0",2.9,.1,-.6,20)); g.add(sph(.06,"#e8d2a8",2.8,.16,-.5)); break; }
      case "positivity": { // sunshine, rainbow, flowers, a guitar
        ["#e05a5a","#f2a93b","#ffd34d","#5fbf6a","#3b82c4"].forEach((c,i)=>{ const t=mesh(new THREE.TorusGeometry(.9-i*.11,.05,6,24,Math.PI),c); t.position.set(2.2,1.25,-RD/2+.1); g.add(t); });
        [0,.7,1.4,2.1].forEach((z,i)=>flowerPot(g,3.5,z,["#ff6b9a","#ffb03b","#b07cff","#ff6b6b"][i]));
        g.add(box(.7,.015,1.6,"#b07cff",-2.6,.01,1.4)); const pil=sph(.16,"#ffd34d",1.7,.62,-2.25); pil.scale.z=.5; g.add(pil); g.add(sph(.02,"#3a2a1a",1.65,.66,-2.17)); g.add(sph(.02,"#3a2a1a",1.75,.66,-2.17));
        const gtr=new THREE.Group(); const gb=sph(.2,"#c98a4a",0,.25,0); gb.scale.set(1,1.2,.35); gtr.add(gb); gtr.add(box(.06,.6,.03,"#6b3e26",0,.75,0)); gtr.add(cyl(.05,.05,.01,"#2a1a10",0,.27,.07,12).rotateX(Math.PI/2)); gtr.position.set(-3.6,0,.4); gtr.rotation.z=-.15; g.add(gtr);
        g.add(box(.9,.04,.5,WOOD_L,2.2,.4,-1.4)); [-1,1].forEach(a=>[-1,1].forEach(b=>g.add(box(.04,.38,.04,WOOD_D,2.2+.4*a,.19,-1.4+.2*b)))); sideTable(g,-1.7,-2.3,"tea"); break; }
      case "planner": {    // newsroom: corkboard with red string, typewriter, newspapers
        const cb=onWall(g,"w",.6,1.4,1.7,1.0,"#8a5d38","#c99863"); const pins=[[-.6,.3],[-.1,.15],[.45,.3],[-.4,-.25],[.3,-.2]];
        pins.forEach(([x,y],i)=>{ cb.add(box(.22,.16,.01,["#ffffff","#fff4c2","#ffffff","#ffd6d6","#ffffff"][i],x,y,.04)); cb.add(sph(.02,"#e03030",x,y+.07,.05)); });
        for(let i=0;i<pins.length-1;i++){ const [x1,y1]=pins[i],[x2,y2]=pins[i+1]; const L=Math.hypot(x2-x1,y2-y1); const s=box(L,.008,.006,"#e03030",(x1+x2)/2,(y1+y2)/2+.07,.055); s.rotation.z=Math.atan2(y2-y1,x2-x1); cb.add(s); }
        g.add(box(.9,.05,.6,WOOD,-2.8,.72,1.6)); [[-3.2,1.35],[-2.4,1.35],[-3.2,1.85],[-2.4,1.85]].forEach(([x,z])=>g.add(box(.05,.7,.05,WOOD_D,x,.36,z)));
        g.add(box(.42,.14,.3,"#2a3a2a",-2.8,.82,1.6)); g.add(box(.3,.18,.01,"#fffdf3",-2.8,.96,1.48)); for(let i=0;i<8;i++) g.add(sph(.02,"#d9d9d9",-2.95+i*.045,.9,1.72));
        [0,1,2].forEach(j=>[0,1,2,3,4].forEach(i=>g.add(box(.42,.025,.32,i%2?"#e8e6df":"#f5f3ec",-3.3+j*.0,.02+i*.03+j*0,-1.2+j*.45))));
        armchair(g,2.6,2.0,Math.PI+.5,"#7a4a2e"); floorLamp(g,3.4,2.5,"#f7d58a");
        g.add(cyl(.02,.02,1.7,"#5a3a26",-3.4,.85,2.5)); g.add(cyl(.2,.22,.03,"#5a3a26",-3.4,.015,2.5)); g.add(cyl(.17,.17,.02,"#6b4f3a",-3.4,1.72,2.5)); g.add(cyl(.1,.11,.1,"#6b4f3a",-3.4,1.78,2.5));
        g.add(box(.5,1.1,.5,"#8d939c",2.4,.55,-2.4)); [0,1,2].forEach(i=>g.add(box(.2,.03,.02,"#c9ccd2",2.4,.3+i*.35,-2.14))); break; }
      case "central": {    // the boss's office: trophies, globe, coffee bar
        g.add(box(1.4,.9,.35,WOOD,-2.6,.45,-2.6)); [-3.0,-2.6,-2.2].forEach((x,i)=>trophy(g,x,.9,-2.6,["#e3b23c","#c0c4cc","#e3b23c"][i]));
        g.add(cyl(.04,.04,.8,WOOD_D,-3.4,.4,-1.6)); g.add(cyl(.18,.22,.03,WOOD_D,-3.4,.015,-1.6)); const gl=sph(.24,"#4a90d9",-3.4,1.0,-1.6); g.add(gl); g.add(sph(.1,"#5fbf6a",-3.3,1.08,-1.42)); g.add(sph(.08,"#5fbf6a",-3.55,.95,-1.45));
        g.add(box(1.1,.9,.45,"#3a2a20",2.8,.45,-2.55)); g.add(box(1.1,.04,.5,"#d9d3c7",2.8,.92,-2.55)); g.add(box(.3,.35,.25,"#c0c4cc",2.6,1.12,-2.6)); g.add(box(.1,.05,.05,"#2a2a2a",2.6,1.0,-2.45)); [3.0,3.15].forEach(x=>g.add(cyl(.04,.035,.08,"#ffffff",x,.98,-2.5)));
        g.add(box(.5,.08,.06,"#e3b23c",0,.82,-.74)); g.add(plant(3.5,-1.3,1.15)); break; }
      case "school": {     // classroom: ABC banner, globe, bookshelf, reading corner
        "ABCDEFGHIJ".split("").forEach((ch,i)=>g.add(box(.22,.22,.02,["#e05a5a","#f2a93b","#ffd34d","#5fbf6a","#3b82c4","#b07cff"][i%6],-1.2+i*.27,2.15,-RD/2+.36)));
        [-.8,-.3,.4].forEach((x,i)=>g.add(box(.25,.02,.01,"#ffffff",x,1.5-i*.18,-RD/2+.39)));
        g.add(cyl(.03,.03,.7,WOOD_D,3.2,.35,-1.6)); g.add(sph(.22,"#4a90d9",3.2,.9,-1.6)); g.add(sph(.09,"#5fbf6a",3.3,.98,-1.45));
        g.add(shelf(3.7,.6,-Math.PI/2,1.6));
        g.add(rug(-2.4,-1.4,.9,"#ffd34d")); const bb=sph(.35,"#e05a5a",-2.6,.25,-1.5); bb.scale.y=.65; g.add(bb); const bb2=sph(.32,"#3b82c4",-1.9,.22,-1.1); bb2.scale.y=.65; g.add(bb2);
        [0,1,2,3].forEach(i=>g.add(sph(.06,"#e23b3b",-2.95+i*.12,.06,-2.2))); g.add(cyl(.05,.05,.12,"#3b82c4",.45,.84,-.55)); ["#ffd34d","#e05a5a","#5fbf6a"].forEach((c,i)=>g.add(cyl(.008,.008,.2,c,.43+i*.02,.95,-.55))); break; }
      case "finance": {    // money tree, rising chart, coin stacks, budget pie
        g.add(cyl(.2,.16,.35,"#d9825b",-3.4,.17,-2.3)); g.add(cyl(.03,.04,.6,"#6b4424",-3.4,.6,-2.3)); const ft=sph(.42,"#3c9a5f",-3.4,1.05,-2.3); ft.scale.y=.9; g.add(ft); for(let i=0;i<7;i++) g.add(sph(.045,"#e3b23c",-3.4+Math.cos(i*.9)*.38,1.0+Math.sin(i*1.7)*.25,-2.3+Math.sin(i*.9)*.38));
        const ch=onWall(g,"w",-.6,1.4,1.5,.9,"#2b2f36","#f4f7f2"); const pts=[[-.6,-.3],[-.3,-.15],[0,-.22],[.3,.05],[.6,.3]];
        for(let i=0;i<pts.length-1;i++){ const [x1,y1]=pts[i],[x2,y2]=pts[i+1]; const L=Math.hypot(x2-x1,y2-y1); const s=box(L,.04,.01,"#2fb36a",(x1+x2)/2,(y1+y2)/2,.04); s.rotation.z=Math.atan2(y2-y1,x2-x1); ch.add(s); }
        const pie=onWall(g,"e",.9,1.4,.9,.9,"#2b2f36","#ffffff"); [["#3c9a5f",0,2.2],["#f2a93b",2.2,1.6],["#3b82c4",3.8,1.4],["#e07a5f",5.2,1.08]].forEach(([c,a,l])=>{ const s=new THREE.Mesh(new THREE.CircleGeometry(.32,24,a,l),M(c)); s.position.z=.035; pie.add(s); });
        [-1.7,1.7].forEach(x=>[0,1,2].forEach(i=>g.add(cyl(.05,.05,.03+i*.03,"#e3b23c",x+.45-i*.09,.8+(.015+i*.015),.85))));
        g.add(box(.5,1.1,.5,"#8d939c",3.5,.55,-1.6)); [0,1,2].forEach(i=>g.add(box(.2,.03,.02,"#c9ccd2",3.24,.3+i*.35,-1.6).rotateY(Math.PI/2)));
        const clk=cyl(.25,.25,.04,"#ffffff",0,1.85,RD/2-.08,24); clk.rotation.x=Math.PI/2; g.add(clk); g.add(box(.02,.16,.01,"#2a2a2a",0,1.9,RD/2-.11)); g.add(box(.12,.02,.01,"#2a2a2a",.05,1.85,RD/2-.11));
        const pg=sph(.2,"#f59ac0",3.0,1.82,2.5); pg.scale.set(1.25,1,1); g.add(pg); break; }
      case "inbox": {      // home vibes: cat, knitting, family photos, fridge magnets
        cat(g,-1.9,-1.2,.6); g.add(cyl(.3,.3,.08,"#9fb7d9",-1.9,.04,-1.2,20));
        g.add(cyl(.22,.18,.25,"#b88a5a",-3.3,.12,-1.0)); ["#e05a5a","#5fbf6a","#3b82c4"].forEach((c,i)=>g.add(sph(.08,c,-3.35+i*.07,.28,-1.0+(i-1)*.06)));
        floorLamp(g,-3.5,-1.7,"#ffd9a0");
        [[.2,1.6,"#f2d4c0"],[.9,1.45,"#d9e8f5"],[1.6,1.65,"#f5e6c4"]].forEach(([z,y,c])=>{ const f=onWall(g,"w",z,y,.42,.34,"#8a5d38",c); f.add(sph(.05,"#8d5a3b",-.08,0,.04)); f.add(sph(.05,"#e8b48f",.08,0,.04)); });
        g.add(box(.6,.9,.55,"#f2f2f2",3.4,.45,.8)); g.add(box(.02,.3,.04,"#c9ccd2",3.11,.65,.65)); ["#e05a5a","#ffd34d","#3b82c4","#5fbf6a"].forEach((c,i)=>g.add(box(.01,.08,.08,c,3.09,.5+(i%2)*.18,.7+Math.floor(i/2)*.2)));
        sideTable(g,-1.7,-2.4,"tea"); break; }
      case "gym": {        // punching bag, kettlebells, water cooler, motivation
        g.add(box(.06,2.0,.06,"#3a3d44",3.6,1.0,-1.6)); g.add(box(.7,.06,.06,"#3a3d44",3.3,1.97,-1.6)); g.add(cyl(.01,.01,.3,"#888",3.0,1.8,-1.6)); g.add(cap(.2,.6,"#c0392b",3.0,1.2,-1.6)); g.add(box(.5,.04,.5,"#3a3d44",3.5,.02,-1.6));
        [0,1,2].forEach(i=>{ g.add(sph(.1+i*.02,"#2a2d33",-3.4+i*.35,.1+i*.02,-2.3)); const h=mesh(new THREE.TorusGeometry(.06+i*.01,.015,6,12),"#2a2d33"); h.position.set(-3.4+i*.35,.24+i*.04,-2.3); g.add(h); });
        ["#3c9a5f","#e0a030"].forEach((c,i)=>g.add(sph(.16,c,2.1+i*.38,.16,-2.4)));
        g.add(box(.35,.9,.35,"#e8ecf2",3.5,.45,.9)); g.add(cyl(.15,.15,.4,"#8fd3ff",3.5,1.1,.9)); g.add(box(.06,.04,.04,"#3b82c4",3.5,.7,1.08));
        const po=onWall(g,"w",-1.2,1.5,.9,1.1,"#1f1f24","#e0473a"); po.add(box(.6,.08,.01,"#ffffff",0,.2,.04)); po.add(box(.5,.08,.01,"#ffffff",0,0,.04)); po.add(box(.4,.08,.01,"#ffffff",0,-.2,.04));
        g.add(box(1.2,.08,.35,"#2a2d33",-1.6,.45,-1.6)); [-1,1].forEach(s=>g.add(box(.06,.45,.3,"#555b66",-1.6+.5*s,.22,-1.6))); g.add(cyl(.02,.02,1.6,"#9aa1ab",-1.6,.95,-1.75).rotateZ(Math.PI/2)); [-1,1].forEach(s=>{ const p=cyl(.14,.14,.06,"#1f1f24",-1.6+.7*s,.95,-1.75); p.rotation.z=Math.PI/2; g.add(p); });
        trophy(g,-.6,0,2.75); trophy(g,-.3,0,2.75,"#c0c4cc"); break; }
      case "library": {    // fireplace, reading chair, ladder, habit tracker
        const fp=new THREE.Group(); fp.add(box(.5,1.2,1.4,"#a89a8c",0,.6,0)); fp.add(box(.55,.08,1.6,WOOD_D,0,1.22,0)); fp.add(box(.3,.5,.7,"#2a2420",-.12,.35,0));
        fp.add(mesh(new THREE.ConeGeometry(.16,.34,8),"#ff8a3d",{emissive:"#ff6a1a",emissiveIntensity:1}).translateX(-.2).translateY(.3)); fp.add(mesh(new THREE.ConeGeometry(.1,.24,8),"#ffd34d",{emissive:"#ffc21a",emissiveIntensity:1}).translateX(-.22).translateY(.27).translateZ(.12));
        [-.4,0,.4].forEach(z=>{ fp.add(cyl(.03,.03,.12,"#fff3d6",-.05,1.32,z)); fp.add(mesh(new THREE.SphereGeometry(.02,6,5),"#ffd27a",{emissive:"#ffd27a",emissiveIntensity:1}).translateX(-.05).translateY(1.4).translateZ(z)); });
        fp.position.set(3.65,0,.3); g.add(fp);
        armchair(g,2.4,-1.3,-Math.PI/2-.5,"#8a3b3b"); g.add(rug(2.6,-.6,1.1,"#c9a26b"));
        const ld=new THREE.Group(); [-1,1].forEach(s=>ld.add(box(.04,1.9,.04,WOOD_D,.2*s,.95,0))); for(let i=0;i<6;i++) ld.add(box(.4,.03,.03,WOOD_D,0,.2+i*.32,0)); ld.position.set(-1.7,0,2.25); ld.rotation.x=-.18; g.add(ld);
        const ea=new THREE.Group(); [-1,1].forEach(s=>{ const l=box(.04,1.5,.04,WOOD_D,.3*s,.75,0); l.rotation.z=.08*s; ea.add(l); }); ea.add(box(.9,.75,.03,"#ffffff",0,1.15,.03));
        for(let r2=0;r2<4;r2++) for(let c=0;c<7;c++) ea.add(box(.09,.09,.01,(c+r2*2)%5===4?"#d9d9d9":"#5fbf6a",-.33+c*.11,1.38-r2*.13,.05));
        ea.position.set(0,0,2.3); ea.rotation.y=Math.PI; g.add(ea);
        [0,1,2,3,4].forEach(i=>g.add(box(.3,.06,.22,["#c0392b","#2f6fb3","#e0a030","#3c9a5f","#8a6bd1"][i],-2.6,.03+i*.06,-1.6).rotateY(i*.25))); break; }
    }
  }

  function label(text,color){
    const c=document.createElement("canvas"); c.width=512; c.height=128; const x=c.getContext("2d");
    x.font="700 54px -apple-system, Segoe UI, Roboto, sans-serif"; const w=Math.min(500, x.measureText(text).width+70);
    x.fillStyle=color; roundRect(x,(512-w)/2,22,w,84,42); x.fill();
    x.fillStyle="#ffffff"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(text,256,66);
    const t=new THREE.CanvasTexture(c); t.anisotropy=4;
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false})); s.scale.set(3.2,.8,1); s.renderOrder=10; return s;
  }
  function roundRect(x,a,b,w,h,r){ x.beginPath(); x.moveTo(a+r,b); x.arcTo(a+w,b,a+w,b+h,r); x.arcTo(a+w,b+h,a,b+h,r); x.arcTo(a,b+h,a,b,r); x.arcTo(a,b,a+w,b,r); x.closePath(); }

  /* ---------- walkers ---------- */
  function makeWalker(def, look){
    const p=makePerson(look);
    const w={def, obj:p.root, rig:p, room:def?def.room:null, path:[], speed:1.7, state:"idle", timer:2+Math.random()*10, t:Math.random()*10, seat:null, onArrive:null, face:null, seated:false};
    scene.add(p.root);
    p.root.traverse(o=>{ if(o.isMesh) { o.userData.walker=w; clickables.push(o); } });
    return w;
  }
  function seatFor(def){
    const r=R[def.room];
    if(def.id==="manager") return {x:0, z:-1.9, rot:0, desk:[0,-1.1,Math.PI]};
    const north = r.door==="n";
    const dz = north? .6 : -.6;
    return {x:r.x+def.dx, z:r.z+(north?-.3:.3), rot: north?0:Math.PI, desk:[r.x+def.dx, r.z+dz, north?Math.PI:0]};
  }
  function sitDown(w){ w.seated=true; const s=w.seat; w.obj.position.set(s.x,0,s.z); w.obj.rotation.y=s.rot; w.rig.body.position.y=-.33; w.rig.legs.forEach(l=>l.rotation.x=-Math.PI/2); w.rig.arms.forEach(a=>a.rotation.x=-.5); }
  function standUp(w){ if(!w.seated) return; w.seated=false; w.rig.body.position.y=0; w.rig.legs.forEach(l=>l.rotation.x=0); w.rig.arms.forEach(a=>a.rotation.x=0); }
  function go(w, pts, done){ standUp(w); w.path=pts.map(p=>({x:p[0],z:p[1]})); w.onArrive=done||null; w.state="walk"; }
  function step(w, dt){
    w.t+=dt;
    if(w.state==="walk"){
      const tgt=w.path[0];
      if(!tgt){ w.state="idle"; const f=w.onArrive; w.onArrive=null; f&&f(); return; }
      const dx=tgt.x-w.obj.position.x, dz=tgt.z-w.obj.position.z, d=Math.hypot(dx,dz);
      if(d<.05){ w.path.shift(); return; }
      const mv=Math.min(d, w.speed*dt); w.obj.position.x+=dx/d*mv; w.obj.position.z+=dz/d*mv;
      const want=Math.atan2(dx,dz); let diff=want-w.obj.rotation.y; diff=Math.atan2(Math.sin(diff),Math.cos(diff)); w.obj.rotation.y+=diff*Math.min(1,dt*10);
      const s=Math.sin(w.t*9); w.rig.legs[0].rotation.x=s*.55; w.rig.legs[1].rotation.x=-s*.55; w.rig.arms[0].rotation.x=-s*.45; w.rig.arms[1].rotation.x=s*.45;
      w.rig.body.position.y=Math.abs(Math.cos(w.t*9))*.03;
    } else if(!w.seated){
      w.rig.legs.forEach(l=>l.rotation.x*=.8); w.rig.arms.forEach(a=>a.rotation.x*=.8); w.rig.body.position.y*=.8;
      if(w.face){ let diff=Math.atan2(w.face.x-w.obj.position.x, w.face.z-w.obj.position.z)-w.obj.rotation.y; diff=Math.atan2(Math.sin(diff),Math.cos(diff)); w.obj.rotation.y+=diff*Math.min(1,dt*6); }
    } else {
      w.rig.head.rotation.y=Math.sin(w.t*.7)*.25; w.rig.body.position.y=-.33+Math.sin(w.t*2)*.005;
    }
  }
  // routine: sit, sometimes get up and wander around the room, then sit again
  function routine(w, dt){
    if(w===mike || w.busy) return;
    if(w.state!=="idle") return;
    w.timer-=dt;
    if(w.timer>0) return;
    if(w.seated){
      const r=R[w.def.room]; if(w.def.id==="manager"){ w.timer=20+Math.random()*20; if(Math.random()<.4) bubble(w, pick(SAY.manager), 2600); return; }
      if(Math.random()<.6 && socialize(w)) return;
      const north=r.door==="n", half=north? [ .2, 2.2] : [-2.2,-.2];   // wander on the open side of the room
      const pts=[]; for(let i=0;i<1+Math.floor(Math.random()*2);i++) pts.push([r.x+(Math.random()*6-3), r.z+(north? (Math.random()*2.0-2.4) : (Math.random()*2.0+.4))]);
      go(w, pts, ()=>{ w.timer=1+Math.random()*2; w.back=true; });
    } else {
      go(w, [[w.seat.x, w.seat.z]], ()=>{ sitDown(w); w.timer=8+Math.random()*16; w.back=false; });
    }
  }

  /* ---------- morning report ---------- */
  let reporting=false;
  function meetSpots(){ const out=[]; [-3,-1.8,-.6,.6,1.8,3].forEach(x=>out.push([x,.3])); [-2.4,-1.2,0,1.2,2.4].forEach(x=>out.push([x,1.5+(x===0?.4:0)])); return out; }
  function centralEntry(room){ const r=R[room]; if(r.x<0 && r.z<=0) return "centralW"; if(r.x>0 && r.z<=0) return "centralE"; if(room==="mail") return "centralW"; return "central"; }
  function morningReport(){
    if(reporting) return; reporting=true; closeCard(); lifeEpoch++; socialCount=0; agents.forEach(a=>{ a.social=false; a.tok=(a.tok||0)+1; });
    msg("Morning report — everyone's heading to the Manager…"); cam.goal={x:0,z:1};
    const mgr=agents.find(a=>a.def.id==="manager"); standUp(mgr); mgr.obj.position.set(0,0,-1.9); mgr.obj.rotation.y=0;
    const spots=meetSpots(); let arrived=0; const crew=agents.filter(a=>a!==mgr);
    crew.forEach((w,i)=>{
      w.busy=true; w.path=[]; w.state="idle"; w.speed=3;
      const spot=spots[i%spots.length];
      setTimeout(()=>goNav(w, spot[0], spot[1], ()=>{ w.face={x:0,z:-1.9}; w.room="central"; if(++arrived===crew.length) allIn(); }), i*250);
    });
    // Mike walks to the Manager too
    mike.speed=3; goNav(mike, 0, -.4, ()=>{ mike.room="central"; mike.exitKey="central"; mike.face={x:0,z:-1.9}; mike.speed=3; });
    function allIn(){
      setTimeout(()=>{
        msg("");
        showReport();
        crew.forEach((w,i)=>{
          setTimeout(()=>goNav(w, w.seat.x, w.seat.z, ()=>{ w.room=w.def.room; w.face=null; w.speed=1.7; sitDown(w); w.busy=false; w.timer=6+Math.random()*12; }), 1500+i*200);
        });
        setTimeout(()=>{ sitDown(mgr); reporting=false; }, 2500);
      }, 2200);
    }
    try{ localStorage.setItem("aura.studio.report", TODAY); }catch(e){}
  }

  /* ---------- status lines from AURA ---------- */
  function badge(id){ const e=document.getElementById(id); const t=e?e.textContent.trim():""; return t && !isNaN(+t) ? +t : null; }
  function status(id){
    try{
      switch(id){
        case "manager": return "Everyone reports to me each morning. I'll hand you Today.";
        case "analyst": { const n=badge("c-news"); return n? `${n} stories in the News & Markets archive. Today's brief is filed each morning at 7:17.` : "Your Morning Brief is filed each morning at 7:17."; }
        case "mail": return "I email your Morning Brief at 7:52 AM every day.";
        case "optimist": { const q=document.querySelector("#quote, .quote, #stoic, .stoic"); const t=q&&q.textContent.trim(); return t? t.slice(0,160) : "Today's quote is waiting on your Today page."; }
        case "journalist": { const n=(typeof busyItems==="function")? busyItems(TODAY).length : null; return n===null? "Your calendar is in Looking Ahead." : n? `${n} thing${n>1?"s":""} on your calendar today.` : "Nothing on your calendar today."; }
        case "teacher": { const n=badge("c-assign"); return n? `${n} assignment${n>1?"s":""} open.` : "No open assignments right now."; }
        case "accountant": { const n=badge("c-money"); return n? `${n} money item${n>1?"s":""} need a look.` : "Your accounts, cards and bills live in Money."; }
        case "budget": { const b=budgetFor(TODAY.slice(0,7)), D=budgetData(); if(b&&D){ const tot=Object.values(b.cats||{}).reduce((a,c)=>a+c,0); const spent=D.rows.filter(r=>b.cats[r.id]).reduce((a,r)=>a+r.now,0); const over=D.rows.filter(r=>b.cats[r.id]&&r.now>b.cats[r.id]).length; return `${$$(spent)} of your ${$$(tot)} budget used so far${over?` — ${over} categor${over===1?"y is":"ies are"} over`:""}.`; } return "No budget set for this month yet. Tap me to set one."; }
        case "parent": { const n=badge("c-inbox"); return n? `${n} item${n>1?"s":""} in your inbox.` : "Your inbox is clear."; }
        case "coach": { const d=new Date(TODAY+"T12:00:00").getDay(); return [1,2,4].includes(d)? "Workout day — your plan is ready." : "Rest day. Next session is on your Workout tab."; }
        case "librarian": { const n=badge("c-books"); return n? `${n} book${n>1?"s":""} on your list.` : "Your book list is in the Library."; }
        case "habit": return "Check off today's habits to keep your streak going.";
      }
    }catch(e){}
    return "";
  }
  const TABNAME={today:"Today",ahead:"Looking Ahead",gym:"Workout",assign:"Assignments",news:"News & Markets",inbox:"Inbox",books:"Book List",habits:"Habits",money:"Money"};

  /* ---------- cards ---------- */
  function esc(s){ return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }
  function openCard(html){ ui.card.innerHTML=html; ui.card.hidden=false; }
  function closeCard(){ ui.card.hidden=true; }
  function msg(t){ ui.msg.textContent=t; ui.msg.hidden=!t; }
  function talkTo(w){
    if(reporting) return;
    closeCard();
    const d=w.def, room=d.room;
    msg(`Walking to the ${R[room].name}…`); cam.goal={x:R[room].x, z:R[room].z}; if(cam.r>24) cam.r=Math.max(20, cam.r*.75);
    // the agent stops and waits
    cancelLife(w); w.busy=true; if(w.state==="walk"){ w.path=[]; w.state="idle"; }
    const north=R[room].door==="n";
    const target = d.id==="manager" ? [0,-.4]
      : w.seated ? [w.seat.x, w.seat.z+(north?-1.2:1.2)]
      : [w.obj.position.x+(R[room].x-w.obj.position.x>0?.9:-.9), w.obj.position.z];
    goNav(mike, target[0], target[1], ()=>{
      mike.room=room; if(room==="central") mike.exitKey="central"; mike.face={x:w.obj.position.x, z:w.obj.position.z};
      if(d.id!=="manager"){ if(w.seated){ standUp(w); } w.face={x:mike.obj.position.x, z:mike.obj.position.z}; }
      msg("");
      ui.card.dataset.agent=d.id;
      bubble(w, pick(["Hey Mike! 👋","Oh hi!","Boss is here!","Good to see you!"]), 2200);
      if(d.id==="budget"){ loadBudgets().then(openBudget); return; }
      const tab=d.tab, st=status(d.id);
      openCard(`<div class="st-who"><span class="st-dot" style="background:${R[room].color}"></span><b>${esc(d.name)}</b><span class="st-role">${esc(d.role)}</span></div>
        <p class="st-say">“${esc(praise(d.id))}”</p>${st?`<p class="st-stat">${esc(st)}</p>`:""}
        <div class="st-btns">${tab?`<button type="button" class="abtn" data-st-open="${tab}">Open ${esc(TABNAME[tab]||tab)}</button>`:""}<button type="button" class="abtn ghost" data-st-close>Done</button></div>`);
    });
  }
  function showReport(){
    const lines=agents.filter(a=>a.def.id!=="manager").map(a=>`<li><b>${esc(a.def.name)}:</b> ${esc(status(a.def.id))}</li>`).join("");
    openCard(`<div class="st-who"><span class="st-dot" style="background:${R.central.color}"></span><b>Manager</b><span class="st-role">Morning report</span></div>
      <p class="st-say">“Good morning, Mike. Everyone's reported in. ${esc(praise("manager"))}”</p><ul class="st-list">${lines}</ul>
      <div class="st-btns"><button type="button" class="abtn" data-st-open="today">Open Today</button><button type="button" class="abtn ghost" data-st-close>Stay in the office</button></div>`);
  }
  ui.card.addEventListener("click", e=>{
    const o=e.target.closest("[data-st-open]"); if(o){ releaseAgent(); closeCard(); show(o.dataset.stOpen); window.scrollTo({top:0}); return; }
    if(e.target.closest("[data-st-close]")){ releaseAgent(); closeCard(); }
  });
  function releaseAgent(){ const id=ui.card.dataset.agent; const w=agents.find(a=>a.def.id===id); if(w){ w.face=null; if(w.def.id==="manager"){ w.busy=false; } else goNav(w,w.seat.x,w.seat.z,()=>{ sitDown(w); w.busy=false; w.timer=6+Math.random()*10; }); } ui.card.dataset.agent=""; }


  /* ---------- office life: agents visit each other, grab coffee, stroll the halls ---------- */
  const SAY = {
    manager:["Great work, team!","Numbers look good today.","Proud of this office."],
    analyst:["Markets are moving 📈","Did you see SOFR today?","Spreads tightened again."],
    mail:["Special delivery! 📬","Inbox is sorted.","Email goes out at 7:52 sharp."],
    optimist:["You're crushing it! ☀️","Today's a good day.","Smile, it's contagious 😊"],
    journalist:["Got a scoop for you 📰","Mike's week looks busy!","Let me check the calendar."],
    teacher:["Homework check! 📚","Office hours at 3?","Pop quiz? Kidding 😄"],
    accountant:["Receipts, please 🧾","Cash flow looks healthy.","Let's reconcile later."],
    budget:["Let's stay under budget 💰","Every dollar has a job.","Saving is winning."],
    parent:["Did you eat lunch? 🍎","Don't forget your reminders!","Drink some water!"],
    coach:["Leg day tomorrow? 💪","Let's go, champ!","Stay hydrated!"],
    librarian:["Shh… good book alert 📖","Reading anything good?","New chapter, new you."],
    habit:["Streak still alive? 🔥","One small win a day.","Consistency beats intensity."],
  };
  const REPLY = ["Haha, true!","On it! 👍","Love that.","Coffee later? ☕","Big facts.","Say less 😄","You got it!","100%."];
  const pick = a => a[Math.floor(Math.random()*a.length)];
  let lifeEpoch = 0, socialCount = 0;
  function bubble(w, text, dur){
    if(w.bub){ w.obj.remove(w.bub); w.bub.material.map.dispose(); w.bub.material.dispose(); w.bub=null; }
    const c=document.createElement("canvas"); c.width=512; c.height=128; const x=c.getContext("2d");
    x.font="600 40px -apple-system, Segoe UI, Roboto, sans-serif"; const tw=Math.min(480, x.measureText(text).width+50);
    x.fillStyle="rgba(255,253,248,.97)"; roundRect(x,(512-tw)/2,14,tw,80,30); x.fill(); x.strokeStyle="rgba(60,40,20,.18)"; x.lineWidth=3; x.stroke();
    x.beginPath(); x.moveTo(246,93); x.lineTo(256,116); x.lineTo(268,93); x.fill();
    x.fillStyle="#2a2420"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(text,256,55);
    const t=new THREE.CanvasTexture(c); const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,depthTest:false}));
    s.scale.set(3.4,.85,1); s.position.y=(w.seated?2.0:2.4); s.renderOrder=20; w.obj.add(s); w.bub=s;
    const mine=s; setTimeout(()=>{ if(w.bub===mine){ w.obj.remove(mine); t.dispose(); mine.material.dispose(); w.bub=null; } }, dur||2600);
  }
  function later(w, ms, fn){ const ep=lifeEpoch, tok=w.tok; setTimeout(()=>{ if(ep===lifeEpoch && tok===w.tok) fn(); }, ms); }
  function backToDesk(w){ goNav(w, w.seat.x, w.seat.z, ()=>{ sitDown(w); w.busy=false; w.social=false; w.face=null; w.timer=6+Math.random()*14; }); }
  function socialize(w){
    const r=Math.random();
    if(r<.45 && socialCount<3){
      const others=agents.filter(a=>a!==w && !a.busy && a.state==="idle");
      if(!others.length) return false;
      const t=pick(others); socialCount++; w.busy=true; w.social=true; w.tok=(w.tok||0)+1;
      const north=R[t.def.room].door==="n", side=(Math.random()<.5?-1:1);
      const spot = t.def.id==="manager" ? [side*.9,-.6] : [t.seat.x+side*.75, t.seat.z+(north?-.95:.95)];
      goNav(w, spot[0], spot[1], ()=>{
        if(t.busy){ socialCount--; backToDesk(w); return; }
        t.busy=true; t.tok=(t.tok||0)+1; standUp(t); t.face={x:w.obj.position.x,z:w.obj.position.z}; w.face={x:t.obj.position.x,z:t.obj.position.z};
        bubble(w, pick(SAY[w.def.id]||REPLY), 2600);
        later(w, 2800, ()=>bubble(t, pick(REPLY), 2400));
        later(w, 5400, ()=>bubble(w, pick(["See you later!","Back to work 💼","Catch you at lunch!","Talk soon!"]), 2000));
        later(w, 6200, ()=>{ socialCount--; backToDesk(w); t.face=null; sitDown(t); t.busy=false; t.timer=8+Math.random()*12; });
      });
      return true;
    }
    if(r<.7){ // coffee run to the Manager's coffee bar
      w.busy=true; w.social=true; w.tok=(w.tok||0)+1;
      goNav(w, 2.3+Math.random()*.9, -1.85, ()=>{ w.face={x:2.6,z:-2.6}; bubble(w, pick(["☕","Coffee time ☕","Need this ☕"]), 2400); later(w, 3200, ()=>backToDesk(w)); });
      return true;
    }
    if(r<.85){ // stroll the hallway
      const keys=Object.keys(NODES), n=NODES[pick(keys)];
      w.busy=true; w.social=true; w.tok=(w.tok||0)+1;
      goNav(w, n[0]+(Math.random()-.5), n[1]+(Math.random()-.5), ()=>{ if(Math.random()<.5) bubble(w, pick(["🎵","Nice day!","Stretching my legs","🌿"]), 2000); later(w, 1500, ()=>backToDesk(w)); });
      return true;
    }
    return false;
  }
  function cancelLife(w){ w.tok=(w.tok||0)+1; if(w.social){ w.social=false; socialCount=Math.max(0,socialCount-1); } }

  /* ---------- praise: something good Mike did, per agent ---------- */
  function money(){ try{ const st=window.OrbitMoney&&window.OrbitMoney._debug&&window.OrbitMoney._debug.store; if(!st||!st.ready||!st.state||!st.L) return null; return {st, L:st.L, sum:window.OrbitMoney.summary()}; }catch(e){ return null; } }
  function $$(c){ const n=Math.round(c/100); return (n<0?"-$":"$")+Math.abs(n).toLocaleString(); }
  function weekAgo(n){ const d=new Date(TODAY+"T12:00:00"); d.setDate(d.getDate()-(n||7)); return d.toISOString().slice(0,10); }
  function praise(id){
    try{
      const wk=weekAgo(7);
      switch(id){
        case "manager": {
          const done=assignments.filter(a=>a.done).length, cleared=inbox.filter(i=>i.done).length, bio=Object.values(bioDone).filter(Boolean).length;
          return `Look at you, Mike: ${done} assignment${done===1?"":"s"} done, ${cleared} reminder${cleared===1?"":"s"} cleared and ${bio} biograph${bio===1?"y":"ies"} finished. The whole office is running because of you.`; }
        case "analyst": { const n=stories.filter(s=>(s.date||"")>=wk).length; return n? `You've got ${n} stor${n===1?"y":"ies"} on rates and credit from this week alone. Most people your age never read a credit spread — you read them daily.` : "You built a whole daily markets routine for yourself. That habit compounds."; }
        case "mail": return "You set up a brief that lands in your inbox every single morning. You never start the day uninformed.";
        case "optimist": { const n=quotes.length; return n? `You've started ${n} mornings with a Stoic quote. That's ${n} days of choosing your mindset on purpose. ☀️` : "You chose to start every morning with the right mindset. That's rare."; }
        case "journalist": { const n=(events||[]).length; const t=(typeof busyItems==="function")? busyItems(TODAY).length:0; return n? `You've put ${n} event${n===1?"":"s"} on your own calendar — you plan ahead instead of reacting. ${t?`Today has ${t} thing${t===1?"":"s"} lined up.`:"Today's wide open."}` : "Your calendar is in great shape — nothing's slipping through."; }
        case "teacher": { const done=assignments.filter(a=>a.done), wkDone=done.filter(a=>(a.updated||"")>=wk).length; return done.length? `You've finished ${done.length} assignment${done.length===1?"":"s"}${wkDone?`, ${wkDone} this week`:""}. A+ effort. 📚` : "Every assignment is tracked and nothing's overdue on my list. That's how A students work."; }
        case "accountant": { const m=money(); if(!m) return "You track every dollar yourself — that's the hardest part, and you're doing it.";
          const s=m.sum; const parts=[]; if(s.available>=0) parts.push(`every commitment is covered and you still have ${$$(s.available)} available`); if(s.cardsOwed<=0) parts.push("all your cards are paid off");
          const mk=TODAY.slice(0,7), cur=m.L.months&&m.L.months[mk]; if(cur&&cur.earnedIncome>0) parts.push(`you've brought in ${$$(cur.earnedIncome)} this month`);
          return parts.length? `Nice work — ${parts.join(", ")}. 💵` : "You're keeping every account up to date. That discipline pays off."; }
        case "parent": { const n=inbox.filter(i=>i.done).length; return n? `You've checked off ${n} thing${n===1?"":"s"} from your inbox. I'm proud of you, kid. 🍎` : "Your inbox is clear. You're more organized than most adults I know."; }
        case "coach": { const d=new Date(TODAY+"T12:00:00").getDay(); return [1,2,4].includes(d)? "You built your own Mon/Tue/Thu split and today's a workout day. Let's get it! 💪" : "You built your own Mon/Tue/Thu split. Rest days are part of the plan — recover well. 💪"; }
        case "librarian": { const fin=books.filter(b=>b.finished).length; return fin? `You've finished ${fin} book${fin===1?"":"s"}. Readers are leaders. 📖` : books.length? `You've got ${books.length} book${books.length===1?"":"s"} lined up. A reading list is the first step to a reading habit.` : "You made room for reading in your life. That's a big deal."; }
        case "habit": { const n=Object.values(bioDone).filter(Boolean).length; return n? `You've finished ${n} of 52 biographies. ${n>=4?"That's a real streak. 🔥":"Every week counts. 🔥"}` : "You committed to a 52-week journey. Showing up is the hardest part. 🔥"; }
        case "budget": { const b=budgetFor(TODAY.slice(0,7)); return b? `You've set a budget for ${monthName(TODAY.slice(0,7))}. Telling your money where to go is next-level.` : "Let's plan this month together. People who budget save way more — and you're about to be one of them."; }
      }
    }catch(e){}
    return "";
  }

  /* ---------- budget keeper: set this month's budget, checked against the Finance tab ---------- */
  let budgets = null, budgetUid = null;
  function monthName(mk){ return new Date(mk+"-15T12:00:00").toLocaleString("en-US",{month:"long",year:"numeric"}); }
  function addMonth(mk,n){ const d=new Date(mk+"-15T12:00:00"); d.setMonth(d.getMonth()+n); return d.toISOString().slice(0,7); }
  function budgetFor(mk){ return budgets && budgets.months && budgets.months[mk] || null; }
  async function budgetDB(){ const c=window.claude; if(!c||!c.use) return null; const db=await c.use("db"), user=await c.use("user"); if(!db||!user) return null; budgetUid = budgetUid || await user.id(); return budgetUid ? db.doc("data/users/"+budgetUid+"/budget_plan") : null; }
  async function loadBudgets(){ try{ const d=await budgetDB(); if(!d) return; const s=await d.get(); budgets = s.exists ? s.data() : {months:{}}; }catch(e){ budgets = budgets || {months:{}}; } }
  function budgetData(){
    const m=money(); if(!m) return null;
    const mk=TODAY.slice(0,7), prev=[1,2,3].map(i=>addMonth(mk,-i)), months=m.L.months||{};
    const cats=(m.st.state.categories||[]).filter(c=>!c.archived).sort((a,b)=>(a.order||0)-(b.order||0));
    const have=prev.filter(k=>months[k] && (months[k].spending||months[k].earnedIncome));
    const avg=(f)=> have.length ? Math.round(have.reduce((s,k)=>s+f(months[k]),0)/have.length) : 0;
    const rows=cats.map(c=>({id:c.id, name:c.name, avg:avg(mm=>(mm.byCategory||{})[c.id]||0), last:((months[prev[0]]||{}).byCategory||{})[c.id]||0, now:((months[mk]||{}).byCategory||{})[c.id]||0}));
    const uncat=((months[mk]||{}).byCategory||{}).uncategorized||0;
    return {mk, rows, uncat, income:avg(mm=>mm.earnedIncome||0), spendAvg:avg(mm=>mm.spending||0), monthsUsed:have.length, available:m.sum.available, nowSpent:(months[mk]||{}).spending||0};
  }
  function verdict(row, cents){
    if(!cents) return row.avg? ["none","No budget yet"] : ["ok","Not needed?"];
    if(row.now>cents) return ["bad",`Already over: ${$$(row.now)} spent`];
    if(!row.avg) return ["ok","New category — you'll learn as you go"];
    if(cents < row.avg*.7) return ["warn",`Ambitious — you usually spend ${$$(row.avg)}`];
    if(cents > row.avg*1.4 && cents-row.avg>2500) return ["info",`Generous — you usually spend ${$$(row.avg)}`];
    return ["ok","Realistic"];
  }
  function openBudget(){
    const D=budgetData(); const ov=document.getElementById("st-budget");
    if(!D){ ov.innerHTML=`<div class="bk-panel"><div class="bk-head"><b>Budget keeper</b><button type="button" class="bk-x" data-bk-close aria-label="Close">×</button></div><p class="bk-say">I need to read your Finance numbers first. Open the Money tab once so it can load, then come back and we'll set this month's budget together.</p><div class="st-btns"><button class="abtn" type="button" data-bk-money>Open Money</button></div></div>`; ov.hidden=false; return; }
    const saved=budgetFor(D.mk), last=budgetFor(addMonth(D.mk,-1));
    const start=(id,avg)=> saved&&saved.cats&&saved.cats[id]!=null ? saved.cats[id] : last&&last.cats&&last.cats[id]!=null ? last.cats[id] : 0;
    ov.innerHTML=`<div class="bk-panel">
      <div class="bk-head"><b>Budget for ${monthName(D.mk)}</b><button type="button" class="bk-x" data-bk-close aria-label="Close">×</button></div>
      <p class="bk-say">“${esc(praise("budget"))} Set a limit for each category — I'll check it against your Finance numbers.”</p>
      <div class="bk-facts">
        <div><span>Usual monthly income</span><b>${D.income?$$(D.income):"—"}</b></div>
        <div><span>Usual monthly spending</span><b>${D.spendAvg?$$(D.spendAvg):"—"}</b></div>
        <div><span>Available after commitments</span><b>${$$(D.available)}</b></div>
        <div><span>Spent so far this month</span><b>${$$(D.nowSpent)}</b></div>
      </div>
      ${D.monthsUsed<3?`<p class="bk-note">Based on ${D.monthsUsed} month${D.monthsUsed===1?"":"s"} of history in Money — my advice gets sharper as you log more.</p>`:""}
      <div class="bk-table"><div class="bk-row bk-th"><span>Category</span><span>Usual</span><span>So far</span><span>Budget</span><span></span></div>
      ${D.rows.map(r=>`<div class="bk-row" data-cat="${esc(r.id)}"><span class="bk-name">${esc(r.name)}</span><span>${r.avg?$$(r.avg):"—"}</span><span>${r.now?$$(r.now):"—"}</span>
        <span class="bk-in">$<input type="number" min="0" step="5" inputmode="numeric" value="${start(r.id,r.avg)?Math.round(start(r.id,r.avg)/100):""}" placeholder="0"></span><span class="bk-v"></span></div>`).join("")}
      </div>
      ${D.uncat?`<p class="bk-note">${$$(D.uncat)} this month has no category, so I can't count it against a budget. Tag it in Money.</p>`:""}
      <div class="bk-total" id="bk-total"></div>
      <div class="st-btns"><button class="abtn" type="button" data-bk-save>Save budget</button><button class="abtn ghost" type="button" data-bk-suggest>Suggest from my spending</button><button class="abtn ghost" type="button" data-bk-close>Close</button></div>
      <p class="bk-note" id="bk-note">Budgets reset on the 1st. Next month starts from these limits.</p>
    </div>`;
    ov.hidden=false; ov._D=D; budgetRecalc();
  }
  function budgetRecalc(){
    const ov=document.getElementById("st-budget"), D=ov._D; if(!D) return;
    let total=0;
    ov.querySelectorAll(".bk-row[data-cat]").forEach(row=>{ const r=D.rows.find(x=>x.id===row.dataset.cat); const v=Math.max(0,Math.round((+row.querySelector("input").value||0)*100)); total+=v;
      const [k,t]=verdict(r,v); const el=row.querySelector(".bk-v"); el.className="bk-v "+k; el.textContent=t; });
    const left=D.income? D.income-total : null; let msg, cls;
    if(!total){ msg="Add a limit to at least one category."; cls="info"; }
    else if(D.income && total>D.income){ msg=`Not realistic: ${$$(total)} is ${$$(total-D.income)} more than you usually earn (${$$(D.income)}).`; cls="bad"; }
    else if(total-D.nowSpent > D.available && D.available>=0){ msg=`Careful: you'd still need ${$$(total-D.nowSpent)} this month, but only ${$$(D.available)} is available after commitments.`; cls="warn"; }
    else if(D.income && left < D.income*.1){ msg=`Tight but doable: ${$$(total)} leaves only ${$$(left)} to save from your usual income.`; cls="warn"; }
    else if(D.income){ msg=`Realistic ✅ ${$$(total)} total leaves about ${$$(left)} (${Math.round(left/D.income*100)}% of your usual income) to save.`; cls="ok"; }
    else { msg=`Total budget: ${$$(total)}. Log your paychecks in Money and I'll tell you how much that leaves to save.`; cls="info"; }
    const el=document.getElementById("bk-total"); el.className="bk-total "+cls; el.textContent=msg;
  }
  async function budgetSave(){
    const ov=document.getElementById("st-budget"), D=ov._D; const note=document.getElementById("bk-note");
    const cats={}; ov.querySelectorAll(".bk-row[data-cat]").forEach(row=>{ const v=Math.round((+row.querySelector("input").value||0)*100); if(v>0) cats[row.dataset.cat]=v; });
    budgets=budgets||{months:{}}; budgets.months=budgets.months||{}; budgets.months[D.mk]={cats, updatedAt:new Date().toISOString()};
    note.textContent="Saving…";
    try{ const d=await budgetDB(); if(!d) throw 0; await d.set(budgets); note.textContent="Saved. I'll keep an eye on it all month — and start fresh on the 1st."; const bk=agents.find(a=>a.def.id==="budget"); if(bk) bubble(bk,"Budget locked in! 💰",3000); }
    catch(e){ note.textContent="That didn't save (your private data isn't available in this view). Check you're signed in and online, then try again."; }
  }
  document.addEventListener("input",e=>{ if(e.target.closest("#st-budget .bk-in")) budgetRecalc(); });
  document.addEventListener("click",e=>{
    if(!e.target.closest("#st-budget")) return;
    if(e.target.closest("[data-bk-close]") || e.target.id==="st-budget"){ document.getElementById("st-budget").hidden=true; releaseAgent(); }
    if(e.target.closest("[data-bk-save]")) budgetSave();
    if(e.target.closest("[data-bk-money]")){ document.getElementById("st-budget").hidden=true; releaseAgent(); show("money"); window.scrollTo({top:0}); }
    if(e.target.closest("[data-bk-suggest]")){ const ov=document.getElementById("st-budget"), D=ov._D; ov.querySelectorAll(".bk-row[data-cat]").forEach(row=>{ const r=D.rows.find(x=>x.id===row.dataset.cat); if(r.avg) row.querySelector("input").value=Math.ceil(r.avg/100/5)*5; }); budgetRecalc(); }
  });

  /* ---------- camera + input ---------- */
  const cam={target:{x:0,z:3}, r:30, az:.75, pol:.92};
  function homeR(){ return camera && camera.aspect<.8 ? 44 : 30; }
  function placeCam(){ if(cam.goal){ cam.target.x+=(cam.goal.x-cam.target.x)*.06; cam.target.z+=(cam.goal.z-cam.target.z)*.06; if(Math.hypot(cam.goal.x-cam.target.x,cam.goal.z-cam.target.z)<.05) cam.goal=null; } const t=cam.target; camera.position.set(t.x+cam.r*Math.sin(cam.pol)*Math.sin(cam.az), cam.r*Math.cos(cam.pol), t.z+cam.r*Math.sin(cam.pol)*Math.cos(cam.az)); camera.lookAt(t.x,0,t.z); }
  function pan(dx,dz){ cam.goal=null; const s=Math.sin(cam.az), c=Math.cos(cam.az); cam.target.x=Math.max(-16,Math.min(16,cam.target.x+dx*c+dz*s)); cam.target.z=Math.max(-14,Math.min(22,cam.target.z-dx*s+dz*c)); }
  function zoom(f){ cam.r=Math.max(9,Math.min(60,cam.r*f)); }
  function bindInput(){
    const el=renderer.domElement, ptrs=new Map(); let down=null, moved=0, pinch0=0, ang0=null, rotating=false;
    const panPx=(dx,dy)=>{ const h=el.clientHeight||500; const k=2*cam.r*Math.tan(camera.fov*Math.PI/360)/h; pan(-dx*k, -dy*k/Math.max(.45,Math.cos(cam.pol))); };
    el.addEventListener("pointerdown",e=>{ el.setPointerCapture(e.pointerId); ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY}); rotating = e.button===2 || e.shiftKey || e.altKey;
      if(ptrs.size===1){ down={x:e.clientX,y:e.clientY}; moved=0; }
      if(ptrs.size===2){ const [a,b]=[...ptrs.values()]; pinch0=Math.hypot(a.x-b.x,a.y-b.y); ang0=Math.atan2(b.y-a.y,b.x-a.x); } });
    el.addEventListener("pointermove",e=>{ if(!ptrs.has(e.pointerId)) return; const p=ptrs.get(e.pointerId), dx=e.clientX-p.x, dy=e.clientY-p.y; ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(ptrs.size===1){ moved+=Math.abs(dx)+Math.abs(dy); if(moved<6) return; if(rotating){ cam.az-=dx*.006; cam.pol=Math.max(.35,Math.min(1.25,cam.pol-dy*.004)); } else panPx(dx,dy); }
      else if(ptrs.size===2){ const [a,b]=[...ptrs.values()]; const d=Math.hypot(a.x-b.x,a.y-b.y), ang=Math.atan2(b.y-a.y,b.x-a.x);
        if(pinch0) zoom(pinch0/d); pinch0=d; if(ang0!==null){ let da=ang-ang0; da=Math.atan2(Math.sin(da),Math.cos(da)); cam.az-=da; } ang0=ang; panPx(dx/2,dy/2); moved+=10; } });
    const up=e=>{ const wasTap = ptrs.size===1 && down && moved<6; ptrs.delete(e.pointerId); if(wasTap) tap(e); if(ptrs.size<2){ pinch0=0; ang0=null; } if(!ptrs.size){ down=null; rotating=false; } };
    el.addEventListener("pointerup",up); el.addEventListener("pointercancel",e=>{ptrs.delete(e.pointerId); down=null; pinch0=0; ang0=null;});
    el.addEventListener("wheel",e=>{ e.preventDefault(); zoom(e.deltaY>0?1.1:.9); },{passive:false});
    el.addEventListener("contextmenu",e=>e.preventDefault());
  }
  const ray={rc:null, v:null, floor:null};
  function tap(e){
    const r=renderer.domElement.getBoundingClientRect(); ray.v.set(((e.clientX-r.left)/r.width)*2-1, -((e.clientY-r.top)/r.height)*2+1);
    ray.rc.setFromCamera(ray.v, camera); const hit=ray.rc.intersectObjects(clickables,false)[0];
    if(hit){ const w=hit.object.userData.walker; if(w && w!==mike){ talkTo(w); return; } if(w===mike) return; }
    const pt=new THREE.Vector3(); if(ray.rc.ray.intersectPlane(ray.floor, pt)) walkTo(pt.x, pt.z);
  }
  function roomAt(x,z){ return ROOMS.find(r=>Math.abs(x-r.x)<RW/2-.25 && Math.abs(z-r.z)<RD/2-.25) || null; }
  let marker=null;
  function walkTo(x,z){
    if(reporting) return;
    if(x<-16.5||x>16.5||z<-11.5||z>19.8) return;
    if(!roomAt(x,z) && ROOMS.some(r=>Math.abs(x-r.x)<RW/2+.15 && Math.abs(z-r.z)<RD/2+.15)) return;
    releaseAgent(); closeCard(); msg("");
    const target=roomAt(x,z);
    goNav(mike, x, z, ()=>{ mike.room = target? target.id : null; mike.face=null; });
    if(!marker){ marker=new THREE.Mesh(new THREE.RingGeometry(.25,.36,24), new THREE.MeshBasicMaterial({color:"#1f2d4d",transparent:true,opacity:.7,depthWrite:false})); marker.rotation.x=-Math.PI/2; scene.add(marker); }
    marker.position.set(x,.03,z); marker.material.opacity=.7; marker.userData.t=1.2;
  }
  function nearestCentral(w){ let x=w.obj.position.x, z=w.obj.position.z; if(w.room && w.room!=="central"){ x=R[w.room].x; z=R[w.room].z; } if(z>2) return "central"; return x<0?"centralW":x>0?"centralE":"centralW"; }
  document.getElementById("studio-ctl").addEventListener("click",e=>{
    const b=e.target.closest("button[data-c]"); if(!b||!started) return; const c=b.dataset.c;
    if(c==="l") cam.az+=.35; if(c==="r") cam.az-=.35; if(c==="u") pan(0,-2.5); if(c==="d") pan(0,2.5);
    if(c==="in") zoom(.82); if(c==="out") zoom(1.2); if(c==="home"){ cam.goal={x:0,z:3}; cam.r=homeR(); cam.az=.75; cam.pol=.92; }
    if(c==="report") morningReport();
  });

  /* ---------- world ---------- */
  function build(){
    scene=new THREE.Scene(); scene.background=new THREE.Color("#f3ebe0");
    camera=new THREE.PerspectiveCamera(40,1,.5,200);
    const mobile=matchMedia("(max-width:700px)").matches;
    renderer=new THREE.WebGLRenderer({antialias:!mobile, powerPreference:"low-power"});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, mobile?1.5:1.75));
    host.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight("#fff4e2","#b8956c",.7));
    const sun=new THREE.DirectionalLight("#ffe7c4",.6); sun.position.set(12,24,10); scene.add(sun);
    scene.add(new THREE.AmbientLight("#ffffff",.15));
    // ground: grass, building slab, corridor wood
    const grass=new THREE.Mesh(new THREE.CircleGeometry(48,48),M("#a9d18e")); grass.rotation.x=-Math.PI/2; grass.position.y=-.06; scene.add(grass);
    scene.add(box(34,.1,32,"#c79a68",0,-.05,4)); // warm wood floor everywhere between rooms
    for(let i=-15;i<=15;i+=1.2) scene.add(box(.03,.003,32,"#b3875a",i,.002,4));
    // outdoor trees
    [[-20,-10],[-21,4],[-20,18],[20,-10],[21,4],[20,18],[-8,-15],[8,-15],[-8,23],[8,23]].forEach(([x,z],i)=>{ const t=new THREE.Group(); t.add(cyl(.18,.25,1.4,"#8a5d38",0,.7,0)); const f=sph(1.3+(i%3)*.2,["#6fbf5f","#e8a05a","#5aa64f"][i%3],0,2.1,0); f.scale.y=1.1; t.add(f); t.position.set(x,0,z); scene.add(t); });
    // corridor plants & benches
    [[-5,-6.2],[5,-6.2],[-5,6.2],[5,6.2],[-15.5,-4],[15.5,4],[2.6,12],[-2.6,19.5],[2.6,19.5]].forEach(([x,z])=>scene.add(plant(x,z,1.1)));
    ROOMS.forEach(buildRoom);
    // desks + chairs per agent
    AGENTS.forEach(def=>{ const s=seatFor(def); const [dx,dz,dr]=s.desk; scene.add(desk(dx,dz,dr)); scene.add(chair(s.x,s.z+(s.rot===0?-.05:.05),s.rot===0?Math.PI:0, R[def.room].color)); });
    // agents
    AGENTS.forEach(def=>{ const w=makeWalker(def, def.look); w.seat=seatFor(def); sitDown(w); agents.push(w); });
    mike=makeWalker(null, MIKE_LOOK); mike.obj.position.set(0,0,4.2); mike.obj.rotation.y=Math.PI; mike.speed=3;
    const tag=label("You","#1f2d4d"); tag.scale.set(1.6,.4,1); tag.position.y=2.25; mike.obj.add(tag);
    ray.rc=new THREE.Raycaster(); ray.v=new THREE.Vector2(); ray.floor=new THREE.Plane(new THREE.Vector3(0,1,0),0);
    clock=new THREE.Clock();
    bindInput(); resize(); cam.r=homeR(); placeCam();
    window.addEventListener("resize", resize);
  }
  function resize(){ if(!renderer) return; const w=host.clientWidth||600, h=host.clientHeight||420; renderer.setSize(w,h,false); renderer.domElement.style.width="100%"; renderer.domElement.style.height="100%"; camera.aspect=w/h; camera.updateProjectionMatrix(); }
  function loop(){
    if(!running) return;
    const dt=Math.min(.1, clock.getDelta());
    agents.forEach(w=>{ routine(w,dt); step(w,dt); }); step(mike,dt); if(marker && marker.userData.t>0){ marker.userData.t-=dt; marker.material.opacity=Math.max(0,marker.userData.t*.6); marker.scale.setScalar(1+(1.2-marker.userData.t)*.3); }
    placeCam(); renderer.render(scene,camera);
    raf=requestAnimationFrame(loop);
  }
  function startLoop(){ if(running) return; running=true; if(clock) clock.getDelta(); resize(); raf=requestAnimationFrame(loop); }
  function stopLoop(){ running=false; cancelAnimationFrame(raf); }

  function loadThree(){
    return new Promise((ok,bad)=>{ if(window.THREE) return ok(window.THREE);
      const s=document.createElement("script"); s.src="https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js"; s.onload=()=>ok(window.THREE); s.onerror=bad; document.head.appendChild(s); });
  }
  async function open(){
    if(!started){
      started=true; msg("Opening the office…");
      try{ THREE=await loadThree(); build(); msg(""); }
      catch(e){ msg("The 3D office couldn't load here. Check your connection and open Studio again."); started=false; return; }
    }
    startLoop(); loadBudgets();
    let last=null; try{ last=localStorage.getItem("aura.studio.report"); }catch(e){}
    if(last!==TODAY) setTimeout(morningReport, 1200);
  }
  // hook into AURA's tab switching
  const baseShow = window.show;
  window.show = function(v){ if(v==="know") v="studio"; baseShow(v); if(v==="studio") open(); else stopLoop(); };
  document.addEventListener("visibilitychange",()=>{ if(document.hidden) stopLoop(); else if(currentView==="studio" && started) startLoop(); });
  if(typeof currentView!=="undefined" && (currentView==="studio"||currentView==="know")) window.show("studio");
  window.__studio = {nav:(a,b,c,d)=>navPath(a,b,c,d), morningReport, talkTo:(id)=>{ const w=agents.find(a=>a.def.id===id); if(w) talkTo(w); }, agents:()=>agents, mike:()=>mike, cam};
})();
