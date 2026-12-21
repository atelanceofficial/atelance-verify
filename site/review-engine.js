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
 // Count logical lines without allocating an array per newline. CRLF is one
 // terminator. A final terminator doesn't create an extra empty line.
 function countLines(text) {
   let lines = 0;
   for (let i = 0; i < text.length; i++) {
     const c = text.charCodeAt(i);
     if (c === 10 || c === 13) {
       lines++;
       if (c === 13 && text.charCodeAt(i + 1) === 10) i++;
     }
   }
   return lines + (text.length && !/[\r\n]$/.test(text) ? 1 : 0);
 }

 // Check RFC 8259 syntax without materializing untrusted arrays or objects.
 // A frame holds only the closing delimiter. No recursion or file text is
 // retained in the result, including on a syntax error.
 function jsonSyntax(text) {
   let i = 0;
   const end = text.length;
   const stack = [];
   const numeric = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[Ee][+-]?[0-9]+)?/y;
   const space = /[\x20\t\r\n]*/y;
   const hex = /[0-9a-fA-F]{4}/y;
   function skip() {
     space.lastIndex = i;
     space.test(text);
     i = space.lastIndex;
   }
   function string() {
     if (text[i] !== '"') return false;
     i++;
     while (i < end) {
       if (text.charCodeAt(i) < 32) return false;
       const c = text[i++];
       if (c === '"') return true;
       if (c !== "\\") continue;
       if (text[i] === "u") {
         hex.lastIndex = ++i;
         if (!hex.test(text)) return false;
         i += 4;
       } else {
         if (!'"\\/bfnrt'.includes(text[i])) return false;
         i++;
       }
     }
     return false;
   }
   function invalid(code = "value") {
     let line = 1,
       column = 1;
     for (let j = 0; j < i; j++) {
       if (text[j] === "\n" || text[j] === "\r") {
         if (text[j] === "\r" && text[j + 1] === "\n") j++;
         line++;
         column = 1;
       } else if (text.codePointAt(j) > 0xffff) {
         // Count an astral Unicode code point as one column.
         j++;
         column++;
       } else column++;
     }
     return { json: "invalid", json_error: { line, column, code } };
   }

   skip();
   const first = text[i];
   const type =
     first === "{"
       ? "object"
       : first === "["
         ? "array"
         : first === '"'
           ? "string"
           : first === "n"
             ? "null"
             : first === "t" || first === "f"
               ? "boolean"
               : "number";
   let expectValue = true;
   while (true) {
     skip();
     const closing = stack.at(-1);
     if (!expectValue) {
       if (!closing) return i === end ? { json: "valid", json_type: type } : invalid("trailing_content");
       if (text[i] === closing) {
         stack.pop();
         i++;
         continue;
       }
       if (text[i] !== ",") return invalid("separator");
       i++;
       skip();
       if (text[i] === closing) return invalid("trailing_comma");
     }
     if (closing === "}") {
       if (text[i] !== '"') return invalid("object_key");
       if (!string()) return invalid("string");
       skip();
       if (text[i] !== ":") return invalid("colon");
       i++;
       skip();
     }
     expectValue = false;
     const c = text[i];
     if (c === "{" || c === "[") {
       const delimiter = c === "{" ? "}" : "]";
       i++;
       skip();
       if (stack.length >= 4096) return { json: "depth_limit" };
       if (text[i] === delimiter) {
         i++;
       } else {
         stack.push(delimiter);
         expectValue = true;
       }
     } else if (c === '"') {
       if (!string()) return invalid("string");
     } else if (text.startsWith("true", i) || text.startsWith("null", i)) i += 4;
     else if (text.startsWith("false", i)) i += 5;
     else {
       numeric.lastIndex = i;
       if (!numeric.test(text)) return invalid();
       i = numeric.lastIndex;
     }
   }
 }

 function decodeText(bytes, decode) {
   const encoding =
     bytes[0] === 255 && bytes[1] === 254
       ? "UTF-16LE"
       : bytes[0] === 254 && bytes[1] === 255
         ? "UTF-16BE"
         : "UTF-8";
   let text;
   try {
     text =
       decode && encoding === "UTF-8"
         ? decode(bytes)
         : new TextDecoder(encoding, { fatal: true }).decode(bytes);
   } catch {
     return null;
   }
   if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)) return null;
   return { text, encoding };
 }

 function readText(bytes, isJson, decode) {
   const decoded = decodeText(bytes, decode);
   if (!decoded) return { format: "unknown", lines: null, text_checked: false, json: "not_json" };
   const { text, encoding } = decoded;
   const syntax = jsonSyntax(text);
   const json = syntax.json === "invalid" && !isJson ? { json: "not_json" } : syntax;
   return {
     format: encoding,
     text_checked: true,
     lines: countLines(text),
     ...json,
     conflict: /^(?:<{7}(?: |$)|={7}$|>{7}(?: |$))/m.test(text),
   };
 }

 async function inspect(file, hash, decode, readers = {}) {
   if (
     !file ||
     typeof file.name !== "string" ||
     !file.name ||
     !Number.isSafeInteger(file.size) ||
     file.size < 0
   )
     fail();
   if (file.size > MAXFILE) limited();
   readers.signal?.throwIfAborted();
   const bytes = new Uint8Array(await file.arrayBuffer());
   if (bytes.length !== file.size) fail();
   readers.signal?.throwIfAborted();
   const sha256 = await hash(bytes);
   readers.signal?.throwIfAborted();
   const signatures = [
     ["PDF", [37, 80, 68, 70, 45]],
     ["ZIP", [80, 75, 3, 4]],
     ["ZIP", [80, 75, 5, 6]],
     ["ZIP", [80, 75, 7, 8]],
     ["PNG", [137, 80, 78, 71, 13, 10, 26, 10]],
     ["JPEG", [255, 216, 255]],
     ["GIF", [71, 73, 70, 56]],
     ["GZIP", [31, 139]],
     ["ELF", [127, 69, 76, 70]],
   ];
   // Some exporters leave a BOM or whitespace before the PDF header.
   // Never scan arbitrary document text for an embedded signature.
   let header = bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191 ? 3 : 0;
   while (header < 1024 && [9, 10, 13, 32].includes(bytes[header])) header++;
   const format = signatures.find(([key, magic]) => {
     const start = key === "PDF" ? header : 0;
     return magic.every((v, i) => bytes[start + i] === v);
   })?.[0];
   const extension = file.name.includes(".") ? file.name.split(".").pop().toLowerCase() : "";
   const findings = [];
   if (!file.size) findings.push("empty");
   const expected = {
     pdf: "PDF",
     zip: "ZIP",
     docx: "ZIP",
     xlsx: "ZIP",
     pptx: "ZIP",
     png: "PNG",
     jpg: "JPEG",
     jpeg: "JPEG",
     gif: "GIF",
     gz: "GZIP",
   };
   if (Object.hasOwn(expected, extension) && format !== expected[extension]) findings.push("signature");

   // PDF.js and the large-text worker can take ownership of bytes.buffer.
   // Compute the digest first and use the original File size for the report.
   let facts = { format, lines: null, json: "not_json", text_checked: false };
   if (format === "PDF") {
     try {
       const pdf = readers.pdf ? await readers.pdf(bytes, readers.signal) : { pdf_status: "unavailable" };
       facts = { ...facts, ...pdf, text_checked: pdf.pdf_status === "ok" };
     } catch {
       readers.signal?.throwIfAborted();
       facts.pdf_status = "unavailable";
     }
   } else if (!format) {
     facts = readers.text
       ? await readers.text(bytes, extension === "json", readers.signal)
       : readText(bytes, extension === "json", decode);
     if (facts.conflict) findings.push("conflict");
     delete facts.conflict;
   }
   if (extension === "json" && facts.json === "not_json") facts.json = "invalid";
   if (facts.json === "invalid") findings.push("json");
   if (/^\.env(?:\.|$)/i.test(file.name) || /\.(?:pem|key|p12|pfx)$/i.test(file.name))
     findings.push("sensitive");
   return { name: file.name, size: file.size, sha256, ...facts, findings };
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
 return {parse,analyze,compare,visible,validate,inspect,readText,decodeText,countLines,jsonSyntax,changedLines,MAX,MAXFILE,BYTES};
}
const VerifyEngine=makeEngine();
if(typeof module!=="undefined")module.exports=VerifyEngine;
