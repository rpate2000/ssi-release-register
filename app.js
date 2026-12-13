"use strict";
(() => {
 const $=(id)=>document.getElementById(id),{fields,records}=window.REGISTER_FIXTURE;
 const model=records.map(r=>Object.fromEntries(fields.map((k,i)=>[k,r[i]])));
 const controlIds=["day","window","venue","tier","policy","outcome"];
 const LABEL={day:"Review day",window:"Filing lookback",venue:"Venue",tier:"Account class",policy:"Evidence policy",outcome:"Register view"};
 const reason={
 "Release eligible":"The required controls pass and the new instruction is in its eligible window.",
 Scheduled:"The required controls pass but the new instruction’s effective day is still ahead.",
 Backdated:"The new start day is earlier than the change’s filing day.",
 Overlap:"The prior record is still effective on the new record’s first day.",
 "No authority":"No filing-time authority was confirmed for this change.",
 "Same approver":"The maker and checker match. Approval must be independent.",
 "Awaiting approval":"No approval is available by the chosen review day.",
 "Approval predates filing":"The recorded approval is earlier than the filing day.",
 "Approval after effective day":"The recorded approval came after the new start day.",
 "Evidence required":"Verification evidence is missing and this policy requires it."
 };
 let past=null,current=null,page=0,size=12;
 const fmt=n=>new Intl.NumberFormat("en-IN").format(n);

 const motion=matchMedia("(prefers-reduced-motion: reduce)");
 let flowLast="",flowAnimation;
 function drawFlow(result,animate){
  const parts=ReleaseRules.splitFlow(result);
  const fingerprint=Object.values(parts).join("/");
  if(flowLast===fingerprint)return;
  flowLast=fingerprint;
  flowAnimation?.cancel();
  let y=24,end=7;
  for(const [key,n] of Object.entries(parts)){
   const share=result.scope?n/result.scope:0;
   const thickness=share*76;
   const path=$("flow-"+key);
   path.setAttribute("d",n?`M9 ${y} C91 ${y} 134 ${end} 217 ${end} V${end+thickness} C134 ${end+thickness} 91 ${y+thickness} 9 ${y+thickness}Z`:"");
   $("flow-count-"+key).textContent=fmt(n)+" · "+new Intl.NumberFormat("en-IN",{maximumFractionDigits:1,style:"percent"}).format(share);
   y+=thickness;end+=thickness+11;
  }
  $("flow-total").textContent=result.scope?fmt(result.scope)+" filings total · one exit per filing":"No filings in scope.";
  const drawing=document.querySelector(".flow-layout svg");
  if(result.scope&&animate&&!motion.matches&&typeof drawing.animate==="function"){
   flowAnimation=drawing.animate([{opacity:.55,transform:"translateY(3px)"},{opacity:1,transform:"translateY(0)"}],{duration:185,easing:"ease-out"});
  }
 }
 motion.addEventListener?.("change",()=>{if(motion.matches)flowAnimation?.cancel();});
 function get(){return Object.fromEntries(controlIds.map(k=>[k,["day","window"].includes(k)?$(k).valueAsNumber||Number($(k).value):$(k).value]));}
 function readable(k,v){
  if(v==="all")return "all";
  if(k==="window")return v+" days";
  if(k==="policy")return v==="strict"?"strict":"standard";
  return String(v);
 }
 const el=(tag,t)=>{const a=document.createElement(tag);a.textContent=t;return a;};
 function inspect(r){
  $("detail-heading").textContent=r.ticket+" · "+r.outcome;
  $("detail-note").textContent=reason[r.outcome]||"No decision at the review date.";
  const evidence={Venue:r.venue,Class:r.tier,"Filed on day":r.opened,"Prior record ends":r.prior_until,"New record starts":r.effective,
   "Approval day":r.approved&&r.approved<=past.q.day?r.approved:"Not available",
   Maker:"Analyst "+r.maker,"Assigned checker":"Analyst "+r.checker,Authority:r.authority?"Confirmed":"Not confirmed",
   "Verification evidence":r.verified?"Provided":"Missing"};
  $("evidence").replaceChildren(...Object.entries(evidence).map(([k,v])=>{const d=el("div","");d.append(el("dt",k),el("dd",v));return d;}));
  $("detail-heading").focus();
 }
 function table(){
  const first=page*size, stop=Math.min(first+size,current.visible.length),tr=[];
  current.visible.slice(first,stop).forEach(r=>{
   const line=el("tr",""),btn=el("button",r.ticket),c=el("td","");
   btn.type="button";btn.addEventListener("click",()=>inspect(r));c.append(btn);
   const d=el("td",r.outcome);d.className=r.outcome==="Release eligible"?"ok":r.outcome==="Scheduled"?"schedule":"hold";
   line.append(c,el("td",r.venue+" / "+r.tier),el("td",r.effective),d);tr.push(line);
  });
  if(!tr.length){const empty=el("tr",""),msg=el("td","No records match this view. Try another review day or widen scope.");msg.colSpan=4;empty.append(msg);tr.push(empty);}
  $("rows").replaceChildren(...tr);
  $("prev").disabled=page===0;$("next").disabled=stop>=current.visible.length;
  $("page-label").textContent=current.visible.length?fmt(first+1)+"–"+fmt(stop)+" of "+fmt(current.visible.length):"0 rows";
 }
 function run(reset=false){
  if(!$("day").validity.valid) return;
  const q=get();
  current=ReleaseRules.review(model,q);
  const eligible=current.counts["Release eligible"]||0,scheduled=current.counts.Scheduled||0,held=current.scope-eligible-scheduled;
  const stats={filed:current.scope,eligible,scheduled,held};
  drawFlow(current,Boolean(past));
  for(const [id,value] of Object.entries(stats))$(id).textContent=fmt(value);
  const changes=past?controlIds.filter(k=>q[k]!==past.q[k]):[];
  const facts="In scope "+fmt(stats.filed)+", eligible "+fmt(eligible)+", scheduled "+fmt(scheduled)+", held "+fmt(held)+", displayed "+fmt(current.visible.length)+".";
  let note=reset?"Reset to baseline.":!past?"Baseline, day 180.":changes.map(k=>LABEL[k]+": "+readable(k,past.q[k])+" → "+readable(k,q[k])).join("; ")+".";
  if(changes.length&&past){
   const policy=changes.includes("policy");
   const view=changes.length===1&&changes[0]==="outcome";
   if(!reset)note+=" "+(policy?"Policy what-if.":view?"Display filter only; gate totals stay in scope.":"Scope changed; not a policy impact.");
   const diffs=Object.keys(stats).filter(k=>stats[k]!==past.stats[k]).map(k=>k+" was "+fmt(past.stats[k]));
   if(current.visible.length!==past.visibleCount)diffs.push("displayed was "+fmt(past.visibleCount));
   note+=diffs.length?" Compared with previous view: "+diffs.join(", ")+".":" The displayed counts did not change.";
  }else if(past&&!reset)return;
  $("changed-copy").textContent=note+" "+facts;
  $("scope-note").textContent="Fictional day "+q.day+" · filings from day "+Math.max(1,q.day-q.window+1)+" to "+q.day+" inclusive. Totals reflect scope before the register-view filter.";
  $("export").textContent="Export displayed set ↓";$("export").disabled=!current.visible.length;
  $("detail-heading").textContent="Select a change";$("detail-note").textContent="Open a change to inspect its effective interval and approval record.";$("evidence").replaceChildren();
  past={q,stats,visibleCount:current.visible.length};page=0;table();
 }
 $("scope").addEventListener("submit",e=>e.preventDefault());
 $("scope").addEventListener("change",()=>run());
 $("day").addEventListener("input",()=>run());
 $("scope").addEventListener("reset",()=>setTimeout(()=>run(true),0));
 $("prev").addEventListener("click",()=>{page--;table();});
 $("next").addEventListener("click",()=>{page++;table();});
 $("export").addEventListener("click",()=>{
  const url=URL.createObjectURL(new Blob([ReleaseRules.csv(current.visible,past.q.day)],{type:"text/csv"}));
  const a=el("a","");a.href=url;a.download="fictional-settlement-release-day-"+past.q.day+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 run();
})();
