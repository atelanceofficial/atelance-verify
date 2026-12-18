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
 let format=signatures.find(x=>starts(x[1]))?.[0]||null;
 const extension=file.name.includes(".")?file.name.split(".").pop().toLowerCase():"";
 const findings=[];let lines=null,json="not_checked",textChecked=false;
 if(!bytes.length)findings.push("empty");
 const expected={pdf:"PDF",zip:"ZIP",docx:"ZIP",xlsx:"ZIP",pptx:"ZIP",png:"PNG",jpg:"JPEG",jpeg:"JPEG",gif:"GIF",gz:"GZIP"}[extension];
 if(expected&&format!==expected)findings.push("signature");
 if(!format&&bytes.length<=4*1024*1024){
  let text=null;try{text=decode(bytes);if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))text=null;}catch{}
  if(text!==null){format="UTF-8";textChecked=true;lines=text.length===0?0:text.split(/\r\n|\n|\r/).length-( /(?:\r\n|\n|\r)$/.test(text)?1:0);
   if(extension==="json"){try{JSON.parse(text);json="valid";}catch{json="invalid";findings.push("json");}}
   if(/^(?:<{7}(?: |$)|={7}$|>{7}(?: |$))/m.test(text))findings.push("conflict");
  }
 }
 if(extension==="json"&&json==="not_checked")findings.push("json_unchecked");
 if(/^\.env(?:\.|$)/i.test(file.name)||/\.(?:pem|key|p12|pfx)$/i.test(file.name))findings.push("sensitive");
 return {name:file.name,size:bytes.length,sha256,format:format||"unknown",lines,json,text_checked:textChecked,findings};
}
 // Bound both reads and the longest-common-subsequence matrix. Retain exact
 // terminators so a CRLF conversion or missing final newline stays visible.
 async function changedLines(before, after) {
  async function read(file) {
   if (file.size > 256 * 1024) limited();
   const bytes = await file.arrayBuffer();
   const text = new TextDecoder("utf-8", {fatal:true, ignoreBOM:true}).decode(bytes);
   if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)) fail();
   const lines = [];
   for (const match of text.matchAll(/[^\r\n]*(?:\r\n|[\r\n]|$)/g)) {
    if (!match[0]) break;
    if (lines.length === 1000) limited();
    lines.push(match[0]);
   }
   return lines;
  }
  const [left, right] = await Promise.all([read(before), read(after)]);
  const width = right.length + 1;
  const lengths = new Uint16Array((left.length + 1) * width);
  for (let i = left.length - 1; i >= 0; i--) {
   for (let j = right.length - 1; j >= 0; j--) {
    const k = i * width + j;
    lengths[k] = left[i] === right[j] ? lengths[k+width+1]+1 : Math.max(lengths[k+1], lengths[k+width]);
   }
  }
  const changes = [];
  let i = 0, j = 0;
  while (i < left.length || j < right.length) {
   const k = i * width + j;
   if (left[i] === right[j]) {
    i++;
    j++;
   } else if (j === right.length || (i < left.length && lengths[k+width] >= lengths[k+1])) {
    changes.push({sign:"-", line:i+1, text:left[i++]});
   } else {
    changes.push({sign:"+", line:j+1, text:right[j++]});
   }
  }
  return changes;
 }
 return {parse,analyze,compare,visible,validate,inspect,changedLines,MAX,BYTES};
}
const VerifyEngine=makeEngine();
if(typeof module!=="undefined")module.exports=VerifyEngine;
