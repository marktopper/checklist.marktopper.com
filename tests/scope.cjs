const assert = require("node:assert/strict");
const {evaluate,scope} = require("../readiness/scope.js");
const d={fields:{version:"2.0",date:"2026-01-03","rollout-start":"2026-01-01","rollout-end":"2026-01-06",
  owner:"Alex","backup-owner":"Bea","support-website":"Chrome 140","confirmed-0-0":"2.0","note-0-0":"Reviewed",
  "release-notes":"2.0 Improved reader view"},platforms:["website"],checks:{"0-0":true}};
const before=scope(d);
const statuses=()=>evaluate(d,["0-0"],"2026-01-02",before).map(x=>x.status);
assert.deepEqual(statuses(),["pass","pass","pass","pass","pass","not_applicable","manual","pass"]);
d.fields.version="3.0";
d.fields.date="2026-02-31";
d.fields["backup-owner"]="alex";
d.fields.exceptions="Delayed";
d.platforms.push("desktop");
assert.deepEqual(statuses(),Array(8).fill("warning"));
d.fields.date="2026-02-20";
assert.equal(statuses()[0],"fail");
console.log("Eight scope fixtures passed, including legacy confirmations and changed build.");
