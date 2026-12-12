/* End-date hint: says which day the end time belongs to */
(function(){
  const d=document.getElementById("ev-date"), ed=document.getElementById("ev-enddate"), h=document.getElementById("ev-endhint");
  if(!d||!ed||!h) return;
  const nice=iso=>new Intl.DateTimeFormat("en-US",{timeZone:"UTC",weekday:"short",month:"short",day:"numeric"}).format(new Date(iso+"T12:00:00Z"));
  function upd(){
    const a=d.value, b=ed.value;
    if(!b || b===a){ h.textContent = a ? `Same day as the start (${nice(a)})` : "Same day as the start"; h.className="ev-endhint"; }
    else if(a && b<a){ h.textContent = "End date is before the start date"; h.className="ev-endhint"; }
    else { const n = a ? Math.round((new Date(b)-new Date(a))/864e5)+1 : 0; h.textContent = `Ends ${nice(b)}`+(n?` · ${n} days`:""); h.className="ev-endhint multi"; }
  }
  [d,ed].forEach(x=>{ x.addEventListener("input",upd); x.addEventListener("change",upd); });
  const desc=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value");
  [d,ed].forEach(x=>Object.defineProperty(x,"value",{configurable:true,get(){return desc.get.call(x);},set(v){desc.set.call(x,v);upd();}}));
  upd();
})();
