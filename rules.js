((root)=>{
  "use strict";
  const classify=(r, asOf, mode)=>{
    if(r.opened>asOf)return "Not filed yet";
    if(r.effective<r.opened)return "Backdated";
    if(r.prior_until>=r.effective)return "Overlap";
    if(!r.authority)return "No authority";
    if(r.maker===r.checker)return "Same approver";
    if(!r.approved||r.approved>asOf)return "Awaiting approval";
    if(r.approved<r.opened)return "Approval predates filing";
    if(r.approved>r.effective)return "Approval after effective day";
    if(!r.verified&&(mode==="strict"||r.tier==="Omnibus"))return "Evidence required";
    if(r.effective>asOf)return "Scheduled";
    return "Release eligible";
  };
  function review(rows,q){
    const scope=rows.filter(r=>r.opened<=q.day&&r.opened>q.day-q.window&&(q.venue==="all"||r.venue===q.venue)&&(q.tier==="all"||r.tier===q.tier));
    const classified=scope.map(r=>({...r,outcome:classify(r,q.day,q.policy)}));
    const counts=classified.reduce((out,r)=>{out[r.outcome]=(out[r.outcome]||0)+1;return out;},Object.create(null));
    const visible=classified.filter(r=>q.outcome==="all"||r.outcome===q.outcome);
    return {scope:scope.length, counts, visible};
  }

  function splitFlow(review){
    const count=k=>review.counts[k]||0;
    const eligible=count("Release eligible"),scheduled=count("Scheduled"),evidence=count("Evidence required");
    return {eligible,scheduled,evidence,control:review.scope-eligible-scheduled-evidence};
  }
  const fields=["ticket","venue","tier","opened","effective","prior_until","maker","checker","approved","authority","verified","outcome"];
  function csv(rows,day=180){return [fields.join(","),...rows.map(r=>fields.map(k=>k==="approved"&&(!r.approved||r.approved>day)?"":r[k]).join(","))].join("\r\n")+"\r\n";}
  const api={classify,review,splitFlow,csv};
  if(typeof module==="object"&&module.exports)module.exports=api;else root.ReleaseRules=api;
})(typeof window==="object"?window:globalThis);
