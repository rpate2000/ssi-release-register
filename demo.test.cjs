const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const rules=require("../docs/rules.js"),box={window:{}};
vm.runInNewContext(fs.readFileSync("docs/register-data.js","utf8"),box);
const data=box.window.REGISTER_FIXTURE;
const rows=Array.from(data.records,(r)=>Object.fromEntries(data.fields.map((k,i)=>[k,r[i]])));
const base={day:180,window:180,venue:"all",tier:"all",policy:"standard",outcome:"all"};
test("browser baseline and strict posture match synthetic Python/SQLite audit",()=>{
 assert.equal(rules.review(rows,base).counts["Release eligible"],863);
 assert.equal(rules.review(rows,{...base,policy:"strict"}).counts["Release eligible"],668);
});
test("cohort + historical day + gate + outcome filter share exact CSV rows",()=>{
 const q={...base,day:120,window:90,venue:"Ember",tier:"Institutional",policy:"strict",outcome:"Evidence required"};
 const out=rules.review(rows,q),csv=rules.csv(out.visible).trim().split(/\r?\n/);
 assert.ok(out.visible.length>0);
 assert.equal(csv.length,out.visible.length+1);
 for(const r of out.visible){
  assert.equal(r.venue,q.venue);assert.equal(r.tier,q.tier);
  assert.ok(r.opened<=q.day&&r.opened>q.day-q.window);
  assert.equal(r.outcome,q.outcome);
 }
 assert.equal(out.counts["Evidence required"],out.visible.length);
 assert.ok(out.scope>out.visible.length);
});
test("display decision filter does not rewrite review scope or outcome totals",()=>{
 const out=rules.review(rows,base),only=rules.review(rows,{...base,outcome:"Overlap"});
 assert.equal(out.scope,only.scope);assert.deepEqual(out.counts,only.counts);
 assert.equal(only.visible.length,101);
});

test("audit export masks approvals unavailable on the selected day",()=>{
 const row=rows.find(r=>r.approved>r.opened);
 const line=rules.csv([{...row,outcome:"Awaiting approval"}],row.opened).trim().split(/\r?\n/)[1];
 assert.equal(line.split(",")[8],"");
});
test("flow partitions scoped rows with the same denominator and ignores display-only filtering",()=>{
 const scope=rules.review(rows,base);
 const first=rules.splitFlow(scope);
 assert.deepEqual(first,{eligible:863,scheduled:43,evidence:76,control:458});
 const filtered=rules.review(rows,{...base,outcome:"Overlap"});
 assert.equal(filtered.visible.length,101);
 assert.deepEqual(rules.splitFlow(filtered),first);
 const strict=rules.splitFlow(rules.review(rows,{...base,policy:"strict"}));
 assert.deepEqual(strict,{eligible:668,scheduled:35,evidence:279,control:458});
 assert.equal(Object.values(strict).reduce((a,b)=>a+b,0),scope.scope);
});
