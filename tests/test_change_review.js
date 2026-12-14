/* Apache-2.0 | Run: node --test tests/test_change_review.js */
const test=require("node:test"),assert=require("node:assert/strict"),E=require("../site/review-engine.js");
const file=(name,text)=>({name,size:Buffer.byteLength(text),arrayBuffer:async()=>Uint8Array.from(Buffer.from(text)).buffer});
test("new risks and removed functions without leaking literal",async()=>{
 const a=[file("a.js","export function old() {}")], b=[file("a.js","export function fresh() {}\nnode.innerHTML = value;\nconst api_key = 'fake_example_123456';\nconst unused = 2;")];
 const review=await E.verifyChanges(a,b,[{path:"a.js",status:" M"}],"files",["src/"]);
 for(const id of ["removed_function","added_function","removed_export","unsafe_html","secret","unused_variable","outside_scope"])assert.ok(review.findings.some(x=>x.id===id),id);
 assert.ok(!JSON.stringify(review).includes("fake_example_123456"));
});
test("unchanged patterns are not new",async()=>{
 const a=[file("a.js","node.innerHTML = value;")],b=[file("a.js","node.innerHTML = value;\n// comment")];
 const review=await E.verifyChanges(a,b,[{path:"a.js",status:" M"}],"files");
 assert.equal(review.findings.length,0);
});
test("single file and unsupported content",()=>{
 assert.ok(E.reviewText("a.js","const unused = 2;").findings.some(x=>x.id==="unused_variable"));
 assert.equal(E.reviewText("a.png",null).scanned_files,0);
});
test("test assertion reduction",async()=>{
 const a=[file("a.test.js","test('first', () => {\n expect(x).toBe(1);\n});")],b=[file("a.test.js","test('first', () => {});")];
 const review=await E.verifyChanges(a,b,[{path:"a.test.js",status:" M"}],"files");
 assert.ok(review.findings.some(x=>x.id==="reduced_assertions"));
});
