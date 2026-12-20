const { review } = require("../readiness/documents.js");
const assert = require("node:assert/strict");
const target = "https://release.example/about";
const now = Date.parse("2026-01-01T00:00:00Z");
const base = "Contact: mailto:team@release.example\nExpires: 2026-07-01T00:00:00Z\n";
const run = (text,status) => review("securitytxt",text,target,status,now);
assert.equal(run(base).status,"pass");
for(const invalid of ["tel:---","mailto:a?@!","https://sample.example/with spaces","mailto:..a@site.example"])
  assert.equal(run(base.replace("mailto:team@release.example",invalid)).status,"warning");
assert.equal(run(base.replace("mailto:team@release.example","tel:+4512345678")).status,"pass");
assert.equal(run(base+"Canonical: https://release.example/.well-known/security.txt").status,"pass");
for (const fixture of ["", "not a file", "Expires: 2026-06-01T00:00:00Z", base + base,
  base.replace("2026-07","2025-07"),base.replace("07-01","02-31"),base.replace("mailto:",""),
  base+"Canonical: https://other.example/.well-known/security.txt"]) assert.equal(run(fixture).status,"warning");
assert.equal(run("a".repeat(65537)).status,"unavailable");
for (const [status,expected] of [["missing","not_detected"],["blocked","unavailable"],["unreachable","unavailable"],["unknown","manual"]])
  assert.equal(run("",status).status,expected);
const hacker = text => review("hackertxt",text,target);
assert.equal(hacker("Unrecognized: abc").status,"warning");
assert.equal(hacker("# local\nSecurity-Contact: private@release.example").status,"manual");
assert.ok(!JSON.stringify(hacker("Security-Contact: private@release.example")).includes("private@"));
assert.equal(hacker("Allow-Pentesting: invalid").status,"warning");
assert.equal(hacker("Allow-Pentesting: no").status,"manual");
console.log("Optional public document fixtures passed. No external reads.");
