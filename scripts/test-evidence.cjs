const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), os=require("node:os"), path=require("node:path"), ts=require("typescript");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"thht-evidence-test-"));
for(const name of ["topic","derive","checks","activity","diagram"]) fs.writeFileSync(path.join(dir,`${name}.js`),ts.transpileModule(fs.readFileSync(path.join(__dirname,"../lib",`${name}.ts`),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText);
const {pubsubChecks,workChecks}=require(path.join(dir,"checks.js"));
const {allTrails}=require(path.join(dir,"derive.js"));
process.on("exit",()=>fs.rmSync(dir,{recursive:true,force:true}));
const base={ts:"2026-12-04T00:00:01Z",service:"academic",instance:"academic",scenario:"pubsub",event_id:"ev-abcd-001",event_type:"student.enrolled",status:"published"};
const sub=(service,binding="student.*",extra={})=>({...base,ts:"2026-12-04T00:00:00Z",service,instance:service,status:"subscribed",event_id:"",queue:`${service}.events`,binding,...extra});
const done=(service,extra={})=>({...base,ts:"2026-12-04T00:00:02Z",service,instance:service,status:"processed",...extra});
const core=["finance","notification","analytics"];
const complete=[...core.map(s=>sub(s)),base,...core.map(s=>done(s))];
const verdict=records=>pubsubChecks(records).find(c=>c.code==="T4").verdict;
test("zero subscribers never passes",()=>assert.notEqual(verdict([base]),"pass"));
test("Finance alone cannot satisfy the three required applications",()=>assert.notEqual(verdict([sub("finance"),base,done("finance")]),"pass"));
test("all required subscribers can pass",()=>assert.equal(verdict(complete),"pass"));
test("repeated processing is detected",()=>assert.equal(verdict([...complete,done("finance",{ts:"2026-12-04T00:00:03Z"})]),"fail"));
test("redelivery blocked by idempotency does not count as repeated business work",()=>assert.equal(verdict([...complete,done("finance",{status:"duplicate",ts:"2026-12-04T00:00:03Z"})]),"pass"));
test("queued events belong to expected work before publisher confirmation",()=>{
 const queued={...base,scenario:"work",status:"queued"};
 assert.equal(workChecks([queued],3)[0].verdict,"pending");
 assert.equal(allTrails([queued],"work").length,1);
});
test("partial publication cannot hide the rest of an accepted batch",()=>{
 const first={...base,scenario:"work"};
 const second={...first,event_id:"ev-abcd-002",status:"queued"};
 const processed={...done("finance-worker"),scenario:"work",instance:"W1"};
 assert.equal(workChecks([first,second,processed],3)[0].verdict,"pending");
});
test("enrollment audit does not receive cancellation events",()=>{
 const dropped=complete.map(r=>r.event_id?{...r,event_type:"student.dropped"}:r);
 const wrong=done("audit",{event_type:"student.dropped"});
 assert.equal(verdict([...dropped,sub("audit","student.enrolled"),wrong]),"fail");
});
test("audit created after publication has no historical copy obligation",()=>{
 const late=sub("audit","student.enrolled",{ts:"2026-12-04T00:00:04Z",new_queue:true});
 assert.equal(verdict([...complete,late]),"pass");
});
test("missing required subscription at publication is not a pass",()=>{
 const late=sub("analytics","#",{ts:"2026-12-04T00:00:04Z"});
 assert.notEqual(verdict([...complete.filter(r=>!(r.service==="analytics"&&r.status==="subscribed")),late]),"pass");
});

test("new subscriber proof needs publication before queue creation",()=>{
 const extra=sub("audit","student.enrolled",{ts:"2026-12-04T00:00:00.500Z",new_queue:true});
 const records=[...complete,extra,done("audit")];
 assert.equal(pubsubChecks(records).find(c=>c.code==="T6").verdict,"untried");
 assert.equal(pubsubChecks(records,"2026-12-03T00:00:00Z").find(c=>c.code==="T6").verdict,"pass");
});

const {processedBy,enrollmentChanges}=require(path.join(dir,"activity.js"));
test("a cancellation-only run remains visible without inventing a prior invoice",()=>{
 const drop=done("finance",{event_type:"student.dropped",course_id:"TH301"});
 const rows=processedBy([drop,{...drop,status:"duplicate"},drop,done("notification")],"pubsub",r=>r.service==="finance");
 assert.equal(rows.length,1);
 const changes=enrollmentChanges(rows);
 assert.equal(changes.enrolled,0); assert.equal(changes.dropped,1);
 assert.deepEqual(changes.courses.get("TH301"),{enrolled:0,dropped:1});
});
test("activity counts distinguish enrollment and cancellation and ignore unrelated events",()=>{
 const changes=enrollmentChanges([done("analytics",{course_id:"TH301"}),done("analytics",{event_type:"student.dropped",course_id:"TH301"}),done("analytics",{event_type:"payment.completed",course_id:"TH301"})]);
 assert.equal(changes.enrolled,1); assert.equal(changes.dropped,1);
});

const {diagramRecords}=require(path.join(dir,"diagram.js"));
test("diagram keeps global live activity when selected historical run changes",()=>{
 const live=done("finance-worker",{scenario:"work",instance:"W2",event_id:"ev-new-001"});
 const old=done("finance-worker",{scenario:"work",instance:"W1",event_id:"ev-old-001"});
 const subscription=sub("finance");
 assert.deepEqual(diagramRecords([live],[subscription,old]),[subscription,live]);
 assert.deepEqual(diagramRecords([subscription,live],[subscription]),[subscription,live]);
});
