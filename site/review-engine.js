/* Apache-2.0 | Atelance Verify browser engine */
"use strict";
function makeEngine(){
 const MAX=10000, BYTES=8*1024*1024, MAXFILE=64*1024*1024, MAXTOTAL=512*1024*1024;
 const conflicts=new Set(["DD","AU","UD","UA","DU","AA","UU"]), valid=new Set(["??"," M"," T"," D"," A","M ","MM","MT","MD","T ","TM","TT","TD","A ","AM","AT","AD","D ",...conflicts]);
 const fail=()=>{throw Error("invalid")};
 const limited=()=>{throw Error("limit")};
 function validate(rows){if(!Array.isArray(rows))fail();if(rows.length>MAX)limited();const seen=new Set();return rows.map(r=>{if(!r||typeof r.path!=="string"||!r.path||r.path.length>8192||r.path.includes("\0")||!valid.has(r.status)||seen.has(r.path))fail();seen.add(r.path);return {path:r.path,status:r.status}}).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);}
 function parse(input){if(typeof input!=="string")fail();if(input.length>BYTES)limited();if(!input.trim())fail();if(input.trimStart().startsWith("{")){let j;try{j=JSON.parse(input)}catch{fail()}if(j.schema_version!==1||!Array.isArray(j.changes))fail();return validate(j.changes);}
 const nul=input.includes("\0");if(nul&&!input.endsWith("\0"))fail();const records=nul?input.slice(0,-1).split("\0"):input.replace(/\r\n/g,"\n").replace(/\n$/,"").split("\n");return validate(records.map(r=>{if(r.length<4||r[2]!==" "||(!nul&&r[3]==='"'))fail();return {status:r.slice(0,2),path:r.slice(3)}}));}
 const manifests=new Set("package.json pyproject.toml requirements.txt go.mod cargo.toml gemfile composer.json pom.xml build.gradle build.gradle.kts setup.py setup.cfg".split(" "));
 const locks=new Set("package-lock.json npm-shrinkwrap.json pnpm-lock.yaml yarn.lock bun.lock bun.lockb poetry.lock uv.lock pipfile.lock go.sum cargo.lock gemfile.lock composer.lock gradle.lockfile".split(" "));
 const sourceExt=new Set("py js jsx ts tsx go rs java kt cs c cpp h rb php swift vue svelte sh".split(" "));
 function analyze(rows,mode="git"){rows=validate(rows);const groups=Object.fromEntries(["conflict","test_removed","sensitive","manifest","lock_only","no_test_change","partial","test_changed","untracked"].map(k=>[k,[]]));const sources=[],testPaths=[],lockPaths=[];
 for(const {path,status} of rows){const parts=path.toLowerCase().split("/"),name=parts.pop(),test=parts.some(p=>["test","tests","__tests__","spec","specs"].includes(p))||/(^test_|_test\.|^test\.|\.test\.|\.spec\.)/.test(name)||/(^Test[A-Z]|Test\.java$|Tests\.cs$)/.test(path.split("/").pop()),manifest=manifests.has(name)||(/^requirements.*\.txt$/.test(name)),sensitive=name.startsWith(".env")||["dockerfile","compose.yaml","compose.yml","docker-compose.yml","docker-compose.yaml","permissions.json","vercel.json","firebase.json","nginx.conf"].includes(name)||/\.(pem|key|p12|pfx)$/.test(name)||path.toLowerCase().includes(".github/workflows/")||parts.some(p=>["auth","security","migrations"].includes(p));
 if(test){testPaths.push(path);groups[status.includes("D")?"test_removed":"test_changed"].push(path)}if(manifest)groups.manifest.push(path);if(locks.has(name))lockPaths.push(path);if(sensitive)groups.sensitive.push(path);if(!test&&!manifest&&sourceExt.has(name.split(".").pop())&&name.includes("."))sources.push(path);
 if(mode==="git"){if(conflicts.has(status))groups.conflict.push(path);else if(status==="??")groups.untracked.push(path);else if(!status.includes(" "))groups.partial.push(path);}}
 if(sources.length&&!testPaths.length)groups.no_test_change=sources;if(lockPaths.length&&!groups.manifest.length)groups.lock_only=lockPaths;return Object.entries(groups).filter(([,paths])=>paths.length).map(([id,paths])=>({id,paths}));}
 function indexFiles(files,mode="folder"){if(files.length>MAX)limited();const map=new Map();let total=0,excluded=0;for(const file of files){const parts=mode==="files"?[file.name]: (file.webkitRelativePath||"").split("/");if(parts.length<(mode==="files"?1:2)||parts.some(p=>typeof p!=="string"||!p||p==="."||p===".."||p.includes("\0")||(mode==="files"&&p.includes("/"))))fail();if(mode==="folder")parts.shift();if(mode==="folder"&&parts.some(p=>p===".git"||p==="node_modules")){excluded++;continue;}const path=parts.join("/");if(map.has(path)||path.length>8192)fail();if(!Number.isSafeInteger(file.size)||file.size<0||file.size>MAXFILE)limited();total+=file.size;if(total>MAXTOTAL)limited();map.set(path,file);}return {map,total,excluded};}
 async function compare(before,after,digest,mode="folder"){if(mode!=="folder"&&mode!=="files")fail();const a=indexFiles(before,mode),b=indexFiles(after,mode);if(!a.map.size||!b.map.size)fail();if(a.total+b.total>MAXTOTAL||new Set([...a.map.keys(),...b.map.keys()]).size>MAX)limited();const rows=[];for(const [path,f] of a.map){const g=b.map.get(path);if(!g)rows.push({path,status:" D"});else if(f.size!==g.size||await digest(f)!==await digest(g))rows.push({path,status:" M"});}for(const path of b.map.keys())if(!a.map.has(path))rows.push({path,status:"A "});return {changes:validate(rows),excluded:a.excluded+b.excluded};}
 function visible(s){return s.replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"))}
 async function inspect(file,hash,decode){
 if(!file||typeof file.name!=="string"||!file.name||!Number.isSafeInteger(file.size)||file.size<0)throw Error("invalid");
 if(file.size>64*1024*1024)throw Error("limit");
 const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length!==file.size)throw Error("invalid");
 const sha256=await hash(bytes);const starts=(arr)=>arr.every((v,i)=>bytes[i]===v);
 const signatures=[["PDF",[37,80,68,70,45]],["ZIP",[80,75,3,4]],["ZIP",[80,75,5,6]],["ZIP",[80,75,7,8]],["PNG",[137,80,78,71,13,10,26,10]],["JPEG",[255,216,255]],["GIF",[71,73,70,56]],["GZIP",[31,139]],["ELF",[127,69,76,70]]];
 let codeReview=null;
 let format=signatures.find(x=>starts(x[1]))?.[0]||null;
 const extension=file.name.includes(".")?file.name.split(".").pop().toLowerCase():"";
 const findings=[];let lines=null,json="not_checked",textChecked=false;
 if(!bytes.length)findings.push("empty");
 const expected={pdf:"PDF",zip:"ZIP",docx:"ZIP",xlsx:"ZIP",pptx:"ZIP",png:"PNG",jpg:"JPEG",jpeg:"JPEG",gif:"GIF",gz:"GZIP"}[extension];
 if(expected&&format!==expected)findings.push("signature");
 if(!format&&bytes.length<=4*1024*1024){
  let text=null;try{text=decode(bytes);if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))text=null;}catch{}
  if(text!==null){if(bytes.length<=524288)codeReview=reviewText(file.name,text);format="UTF-8";textChecked=true;lines=text.length===0?0:text.split(/\r\n|\n|\r/).length-( /(?:\r\n|\n|\r)$/.test(text)?1:0);
   if(extension==="json"){try{JSON.parse(text);json="valid";}catch{json="invalid";findings.push("json");}}
   if(/^(?:<{7}(?: |$)|={7}$|>{7}(?: |$))/m.test(text))findings.push("conflict");
  }
 }
 if(extension==="json"&&json==="not_checked")findings.push("json_unchecked");
 if(/^\.env(?:\.|$)/i.test(file.name)||/\.(?:pem|key|p12|pfx)$/i.test(file.name))findings.push("sensitive");
 return {name:file.name,size:bytes.length,sha256,format:format||"unknown",lines,json,text_checked:textChecked,findings,code_review:codeReview||reviewText(file.name,null)};
}
function sourceEvidence(path,previous,current){
 const findings=[],limit=100, ext=path.toLowerCase().split(".").pop();
 const oldLines=(previous||"").split(/\r\n|\n|\r/),newLines=(current||"").split(/\r\n|\n|\r/);
 const add=(id,line,subject="")=>{if(findings.length<limit)findings.push({id,line,subject});};
 const counts=(lines,re)=>{const m=new Map();lines.forEach((l,i)=>{const x=l.match(re);if(x){const name=x[1];const v=m.get(name)||{count:0,line:i+1};v.count++;m.set(name,v);}});return m;};
 const delta=(re,removed,added)=>{const a=counts(oldLines,re),b=counts(newLines,re);for(const [name,x] of a)if(x.count>(b.get(name)?.count||0))add(removed,x.line,name);if(added)for(const [name,x] of b)if(x.count>(a.get(name)?.count||0))add(added,x.line,name);};
 const js=["js","jsx","ts","tsx","mjs","cjs"].includes(ext);
 if(previous!==null){
  if(js) {delta(/^\s*(?:(?:export|default|async)\s+)*function\s*\*?\s*([A-Za-z_$][\w$]*)\s*(?:<[^>]+>)?\s*\(/,"removed_function","added_function");delta(/^\s*(?:(?:export|default)\s+)*class\s+([A-Za-z_$][\w$]*)/,"removed_class","added_class");delta(/^\s*export\s+(?:const|let|var|function|class|interface|type|async\s+function)\s+([A-Za-z_$][\w$]*)/,"removed_export",null);}
  if(ext==="py"){delta(/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/,"removed_function","added_function");delta(/^\s*class\s+([A-Za-z_]\w*)/,"removed_class","added_class");}
  if(ext==="go")delta(/^\s*func\s+([A-Za-z_]\w*)\s*\(/,"removed_function","added_function");
  if(ext==="rs")delta(/^\s*(?:pub\s+)?(?:async\s+)?fn\s+([A-Za-z_]\w*)\s*[\(<]/,"removed_function","added_function");
  if(/(?:^|\/)(?:test|tests|__tests__|spec|specs)(?:\/|$)|(?:^|\/)test_|(?:_test|\.test|\.spec)\./i.test(path)){
   delta(/^\s*(?:async\s+)?def\s+(test_\w+)\s*\(/,"removed_test",null);
   delta(/^\s*(?:it|test)\s*\(\s*["']([^"']{1,100})["']/,"removed_test",null);
   const assertCount=ls=>ls.filter(l=>/\b(?:assert\b|expect\s*\(|assert[A-Z]\w*\s*\()/.test(l)).length;
   if(assertCount(newLines)<assertCount(oldLines))add("reduced_assertions",null,`${assertCount(oldLines)} → ${assertCount(newLines)}`);
  }
 }
 const rules=[
 ["secret",/(?:\b(?:api[_-]?key|secret|access[_-]?token|password)\b\s*[:=]\s*["'][^"'\s]{12,}["']|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[A-Z0-9]{16})\b)/i],
 ["unsafe_html",/\b(?:innerHTML|outerHTML)\s*=|\.insertAdjacentHTML\s*\(|\bdocument\.write\s*\(/],
 ["dynamic_execution",/\b(?:eval|exec)\s*\(|\bnew\s+Function\s*\(/],
 ["conflict",/^(?:<{7}(?: |$)|={7}$|>{7}(?: |$))/]];
 for(const [id,re] of rules){
  if((id==="unsafe_html"||id==="dynamic_execution")&&!js&&!["html","vue","svelte","py"].includes(ext))continue;
  const old=new Map();for(const l of oldLines)if(re.test(l)){const k=l.trim();old.set(k,(old.get(k)||0)+1);}
  newLines.forEach((l,i)=>{if(!re.test(l))return;const k=l.trim(),n=old.get(k)||0;if(n)old.set(k,n-1);else add(id,i+1);});
 }
 if(js&&current){
  const countTokens=t=>{const m=new Map();for(const x of t.matchAll(/[A-Za-z_$][\w$]*/g))m.set(x[0],(m.get(x[0])||0)+1);return m;};
  const now=countTokens(current),old=countTokens(previous||"");
  newLines.forEach((l,i)=>{const x=l.match(/^\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/);if(x&&now.get(x[1])===1&&(previous===null||old.get(x[1])!==1))add("unused_variable",i+1,x[1]);});
 }
 return {findings,truncated:findings.length===limit};
}
function outsideScope(path,scope){return scope.length>0&&!scope.some(p=>p.endsWith("/")?path.startsWith(p):path===p);}
 function eligible(path){return /\.(?:py|js|jsx|ts|tsx|mjs|cjs|go|rs|java|kt|cs|c|cpp|h|rb|php|swift|vue|svelte|sh|html|json|ya?ml|toml|sql|css|ini|cfg|txt)$/i.test(path)||/(?:^|\/)\.env(?:\.|$)/i.test(path);}
 async function verifyChanges(before,after,rows,mode,scope=[]){
  const a=indexFiles(before,mode).map,b=indexFiles(after,mode).map;
  const findings=[],skipped=[];let scanned=0,attempted=0,budget=16*1024*1024,truncated=false;
  const decoder=new TextDecoder("utf-8",{fatal:true});
  const read=async f=>{if(!f)return "";const s=decoder.decode(await f.arrayBuffer());if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s))throw Error("binary");return s;};
  const push=x=>{if(findings.length<1000)findings.push(x);else truncated=true;};
  for(const row of rows){
   const path=row.path,old=a.get(path),fresh=b.get(path),size=(old?.size||0)+(fresh?.size||0);
   if(outsideScope(path,scope))push({path,id:"outside_scope",subject:"",line:null});
   if(!eligible(path)||attempted>=200||size>budget||(old?.size||0)>524288||(fresh?.size||0)>524288){skipped.push(path);continue;}
   attempted++;budget-=size;
   try{const previous=await read(old),next=await read(fresh);scanned++;const evidence=sourceEvidence(path,previous,next);truncated||=evidence.truncated;for(const item of evidence.findings)push({path,...item});}catch{skipped.push(path);}
  }
  return {method:"local_heuristics",scanned_files:scanned,skipped_paths:skipped,scope_paths:scope,findings,truncated};
 }
 function reviewText(path,text){
  if(!eligible(path)||text===null||text.length>524288)return {method:"local_heuristics",scanned_files:0,skipped_paths:[path],scope_paths:[],findings:[],truncated:false};
  const result=sourceEvidence(path,null,text);
  return {method:"local_heuristics",scanned_files:1,skipped_paths:[],scope_paths:[],findings:result.findings.map(x=>({path,...x})),truncated:result.truncated};
 }

 return {parse,analyze,compare,visible,validate,inspect,verifyChanges,reviewText,MAX,BYTES};
}
const VerifyEngine=makeEngine();
if(typeof module!=="undefined")module.exports=VerifyEngine;
