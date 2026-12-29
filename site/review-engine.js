/* Apache-2.0 | Atelance Verify browser engine */
"use strict";
function makeEngine() {
 const MAX = 10000, BYTES = 8 * 1024 * 1024, MAXFILE = 64 * 1024 * 1024, MAXTOTAL = 512 * 1024 * 1024;
 const fail = () => { throw Error("invalid"); };
 const limited = () => { throw Error("limit"); };

 // ---- Git status ----
 const conflicts = new Set("DD AU UD UA DU AA UU".split(" "));
 const statuses = new Set(["??", " M", " T", " D", " A", "M ", "MM", "MT", "MD", "T ", "TM", "TT", "TD", "A ", "AM", "AT", "AD", "D ", "DA", ...conflicts]);
 // By code point, as the command-line tool sorts, not by the halves of an emoji.
 function byPath({ path: a }, { path: b }) {
   let i = 0;
   while (i < a.length && a[i] === b[i]) i++;
   if (i && a.charCodeAt(i - 1) >>> 10 === 0x36) i--;
   return (a.codePointAt(i) ?? -1) - (b.codePointAt(i) ?? -1);
 }
 function validate(rows) {
   if (!Array.isArray(rows)) fail();
   if (rows.length > MAX) limited();
   const seen = new Set(), named = (path) => typeof path === "string" && path && path.length <= 8192 && !path.includes("\0");
   return rows.map((row) => {
     // Only two folders say from which file another one was made. Git is asked not to guess.
     const from = row?.status === "R " && named(row.from) && row.from !== row.path;
     if (!named(row?.path) || !(from || statuses.has(row.status))) fail();
     // After "git rm --cached" one file is both deleted and untracked.
     const key = (row.status === "??") + row.path;
     if (seen.has(key)) fail();
     seen.add(key);
     // The command-line tool marks what it can't be sure of, because the file goes through a filter of Git.
     return { path: row.path, ...(from && { from: row.from }), status: row.status, ...(row.filtered === true && row.status[1] === "M" && { filtered: true }) };
   }).sort(byPath);
 }
 // Git puts a name with a space, a quote or a control character in quotes, like a string in C.
 const ESCAPES = { a: "\x07", b: "\b", t: "\t", n: "\n", v: "\v", f: "\f", r: "\r" };
 function unquote(path) {
   if (!/^".*"$/.test(path)) return path;
   return path.slice(1, -1).replace(/\\(?:([abtnvfr"\\])|([0-3][0-7]{2}(?:\\[0-3][0-7]{2})*))/g, (_, letter, octal) =>
     letter ? ESCAPES[letter] || letter : new TextDecoder().decode(Uint8Array.from(octal.split("\\"), (byte) => parseInt(byte, 8))));
 }
 /** What stands before "git … status … --porcelain" in a line from a terminal, or null if this is no such line */
 function prompt(line) {
   // A file may be called like the command, but then a status stands before its name.
   if (line[2] === " " && statuses.has(line.slice(0, 2))) return null;
   return [/--porcelain/g, /\bstatus\b/g, /\bgit\s/g].reduce((before, word) => {
     const last = before !== null && [...before.matchAll(word)].pop();
     return last ? before.slice(0, last.index) : null;
   }, line);
 }
 /** The lines that Git printed, whatever else came along when they were copied from a terminal */
 function output(text) {
   let lines = text.replace(/\r\n/g, "\n").split("\n"), start = 0, end = lines.length;
   while (start < end && !lines[start]) start++;
   while (start < end && !lines[end - 1]) end--;
   lines = lines.slice(start, end);
   start = lines.length;
   while (start && prompt(lines[start - 1]) === null) start--;
   if (start) {
     // The command alone says nothing about any file. Behind its output, the same prompt stands again.
     const own = prompt(lines[start - 1]).trim();
     lines.splice(0, start);
     if (!lines.length) fail();
     if (own && lines[lines.length - 1].trim() === own) lines.pop();
   }
   // A status and a space are three characters. If the first one is a space, whoever starts at the letter misses it.
   // Git puts a name with a space in quotes, so "A new file" is no such line.
   if (lines.length && /^[MTDA] (?:\S+|".*")$/.test(lines[0])) lines[0] = ` ${lines[0]}`;
   return lines;
 }
 function parse(input) {
   if (typeof input !== "string") fail();
   if (input.length > BYTES) limited();
   if (!input.trim()) fail();
   if (input.trimStart().startsWith("{")) {
     let report;
     try {
       report = JSON.parse(input);
     } catch {
       fail();
     }
     if (report.schema_version !== 1) fail();
     return validate(report.changes);
   }
   const exact = input.includes("\0");
   if (exact && !input.endsWith("\0")) fail();
   return validate((exact ? input.slice(0, -1).split("\0") : output(input)).map((record) => {
     if (record.length < 4 || record[2] !== " ") fail();
     const path = record.slice(3);
     return { status: record.slice(0, 2), path: exact ? path : unquote(path) };
   }));
 }

 const manifests = new Set("package.json deno.json deno.jsonc pyproject.toml requirements.txt pipfile setup.py setup.cfg go.mod cargo.toml gemfile composer.json pom.xml build.gradle build.gradle.kts pubspec.yaml podfile mix.exs".split(" "));
 const locks = new Set("package-lock.json npm-shrinkwrap.json pnpm-lock.yaml yarn.lock bun.lock bun.lockb deno.lock poetry.lock uv.lock pdm.lock pipfile.lock go.sum cargo.lock gemfile.lock composer.lock gradle.lockfile pubspec.lock podfile.lock mix.lock".split(" "));
 const sources = new Set("py js mjs cjs jsx ts mts cts tsx vue svelte astro go rs java kt scala cs c cc cpp cxx h hpp m mm swift dart rb php ex exs sh".split(" "));
 const settings = new Set("dockerfile compose.yaml compose.yml docker-compose.yml docker-compose.yaml permissions.json vercel.json firebase.json nginx.conf".split(" "));
 const testFolders = new Set("test tests __tests__ spec specs".split(" ")), secureFolders = new Set("auth security migrations".split(" "));
 /** What a path says about a file. classify() in atelance_verify/cli.py follows the same rules. */
 function classify(path) {
   // Git writes a repository inside the project as "folder/".
   const whole = path.replace(/\/$/, ""), folders = whole.toLowerCase().split("/"), name = folders.pop(), written = whole.split("/").pop();
   const test = folders.some((folder) => testFolders.has(folder)) || /^test_|_test\.|^test\.|\.test\.|\.spec\./.test(name) || /^Test[A-Z]|Test\.java$|Tests\.cs$/.test(written);
   const manifest = manifests.has(name) || /^requirements.*\.txt$/.test(name);
   return {
     test, manifest,
     lock: locks.has(name),
     sensitive: name.startsWith(".env") || settings.has(name) || /\.(?:pem|key|p12|pfx)$/.test(name) || path.toLowerCase().includes(".github/workflows/") || folders.some((folder) => secureFolders.has(folder)),
     source: !test && !manifest && sources.has(/[^.]\.([^.]+)$/.exec(name)?.[1]),
   };
 }
 function analyze(rows, mode = "git") {
   const groups = Object.fromEntries("conflict test_removed sensitive manifest lock_only no_test_change partial test_changed untracked".split(" ").map((id) => [id, new Set()]));
   const code = new Set(), tests = new Set(), manifests = new Set(), locked = new Set();
   for (const { path, status: letters, filtered } of validate(rows)) {
     // A file behind a filter may be the same as before, except for what is staged. That is no finding.
     const { test, manifest, lock, sensitive, source } = classify(path), status = filtered ? `${letters[0]} ` : letters;
     // Under another name, a file is still the same.
     if (status === "R ") {
       if (sensitive) groups.sensitive.add(path);
       continue;
     }
     // But nobody can say that no test has changed, or no list of packages.
     if (test) tests.add(path);
     if (manifest) manifests.add(path);
     if (status === "  ") continue;
     if (test) groups[status.includes("D") ? "test_removed" : "test_changed"].add(path);
     if (manifest) groups.manifest.add(path);
     if (lock) locked.add(path);
     if (sensitive) groups.sensitive.add(path);
     if (source) code.add(path);
     if (mode !== "git") continue;
     if (conflicts.has(status)) groups.conflict.add(path);
     else if (status === "??") groups.untracked.add(path);
     else if (!status.includes(" ")) groups.partial.add(path);
   }
   if (!tests.size) groups.no_test_change = code;
   if (!manifests.size) groups.lock_only = locked;
   return Object.entries(groups).filter(([, paths]) => paths.size).map(([id, paths]) => ({ id, paths: [...paths] }));
 }

 // ---- two folders or two sets of files ----
 function indexFiles(files, mode) {
   if (files.length > MAX) limited();
   const map = new Map(), alone = mode === "files";
   let total = 0, excluded = 0;
   for (const file of files) {
     const parts = alone ? [file.name] : (file.webkitRelativePath || "").split("/");
     if (parts.length < (alone ? 1 : 2) || parts.some((part) => typeof part !== "string" || !part || part === "." || part === ".." || part.includes("\0") || (alone && part.includes("/")))) fail();
     if (!alone) {
       parts.shift();
       if (parts.some((part) => part === ".git" || part === "node_modules")) {
         excluded++;
         continue;
       }
     }
     const path = parts.join("/");
     if (map.has(path) || path.length > 8192) fail();
     if (!Number.isSafeInteger(file.size) || file.size < 0) limited();
     total += file.size;
     if (total > MAXTOTAL) limited();
     map.set(path, file);
   }
   return { map, total, excluded };
 }
 /** Which new path belongs to which old one of the same contents: the same file name first, then one after the other. */
 function sameFiles(olds, news) {
   const last = (path) => path.slice(path.lastIndexOf("/") + 1), names = new Map(), pairs = new Map(), left = new Set(olds);
   const take = (path, old) => old !== undefined && left.delete(old) && pairs.set(path, old);
   for (const old of [...olds].reverse()) names.has(last(old)) ? names.get(last(old)).push(old) : names.set(last(old), [old]);
   for (const path of news) take(path, names.get(last(path))?.pop());
   const rest = left.values();
   for (const path of news) if (!pairs.has(path) && left.size) take(path, rest.next().value);
   return pairs;
 }
 async function compare(before, after, digest, mode = "folder") {
   if (mode !== "folder" && mode !== "files") fail();
   const a = indexFiles(before, mode), b = indexFiles(after, mode), rows = [];
   if (!a.map.size || !b.map.size) fail();
   if (a.total + b.total > MAXTOTAL || new Set([...a.map.keys(), ...b.map.keys()]).size > MAX) limited();
   const gone = new Map(), fresh = new Map([...b.map].filter(([path]) => !a.map.has(path)));
   for (const [path, file] of a.map) {
     const other = b.map.get(path);
     if (!other) gone.set(path, file);
     else if (file.size !== other.size || await digest(file) !== await digest(other)) rows.push({ path, status: " M" });
   }
   // A file with a new name or in another folder is known by its contents. An empty one has none.
   const [sizes, wanted] = [gone, fresh].map((side) => new Set([...side.values()].map(({ size }) => size))), contents = new Map();
   for (const [side, files] of [gone, fresh].entries()) for (const [path, file] of files) {
     if (!file.size || !sizes.has(file.size) || !wanted.has(file.size)) continue;
     const own = await digest(file);
     if (!contents.has(own)) contents.set(own, [[], []]);
     contents.get(own)[side].push(path);
   }
   for (const paths of contents.values()) for (const [path, from] of sameFiles(...paths)) {
     rows.push({ path, from, status: "R " });
     gone.delete(from);
     fresh.delete(path);
   }
   for (const path of gone.keys()) rows.push({ path, status: " D" });
   for (const path of fresh.keys()) rows.push({ path, status: "A " });
   return { changes: validate(rows), excluded: a.excluded + b.excluded };
 }

 // ---- text ----
 // Characters without a shape of their own are spelled out: control and direction marks, fillers, variants, tags, halves
 // of characters and signs that only one font knows. A name or a line can hide another one in them, or a whole program.
 // They stay where writing needs them, and never two in a row: in an emoji, and after a letter of a script that joins or
 // parts its letters with them. atelance_verify/cli.py has the same rule. tests/hidden-characters.json holds examples for both.
 const EMOJI = String.raw`[\xa9\xae\u203c\u2049\u2122\u2139\u2194-\u2199\u21a9\u21aa\u2300-\u23ff\u24c2\u25aa\u25ab\u25b6\u25c0\u25fb-\u25fe\u2600-\u27bf\u2934\u2935\u2b00-\u2bff\u3030\u303d\u3297\u3299\u{1f000}-\u{1f1e5}\u{1f200}-\u{1f3fa}\u{1f400}-\u{1faff}][\ufe0e\ufe0f]?[\u{1f3fb}-\u{1f3ff}]?`;
 const WRITING = [
   // the flags of England, Scotland and Wales, any other emoji, and a digit on a key
   String.raw`\u{1f3f4}\u{e0067}\u{e0062}(?:\u{e0065}\u{e006e}\u{e0067}|\u{e0073}\u{e0063}\u{e0074}|\u{e0077}\u{e006c}\u{e0073})\u{e007f}`,
   String.raw`${EMOJI}(?:\u200d${EMOJI})*`, String.raw`[0-9#*]\ufe0f\u20e3`,
   // Arabic to Sinhala, a Persian ending behind Latin letters or a bracket, Thai to Khmer
   String.raw`[\u0620-\u0dff][\u200c\u200d]`, String.raw`[0-9A-Za-z)\]»”]\u200c[\u0620-\u06ff]`, String.raw`[\u0e01-\u0eff\u1000-\u109f\u1780-\u17b3\u17b6-\u17ff][\u200b-\u200d]`,
   // A blank as thin as a hair beside a dash or a quotation mark is good typography. Anywhere else nobody can see it.
   String.raw`\u200a?[\u2012-\u2015\u2018-\u201d]\u200a?`,
 ].join("|");
 const UNSEEN = new RegExp(String.raw`(${WRITING})|[\0-\x1f\x7f-\x9f\xad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200a-\u200f\u2028-\u202e\u2060-\u206f\u2800\u3164\ud800-\uf8ff\ufdd0-\ufdef\ufe00-\ufe0f\ufeff\uffa0\ufff0-\ufffc\ufffe\uffff\u{13430}-\u{13442}\u{16fe4}\u{1bca0}-\u{1bca3}\u{1d159}\u{1d173}-\u{1d17a}\u{e0000}-\u{e0fff}\u{f0000}-\u{10ffff}]`, "gu");
 const visible = (text) => text.replace(UNSEEN, (own, writing) => writing || `\\u{${own.codePointAt(0).toString(16)}}`);
 // A text in the pieces it may be cut into. Half an emoji, or a joiner without its letter, would look like something hidden.
 const SIGNS = new RegExp(`(?:${WRITING}|[^])(?:\\p{M}[\\u200b-\\u200d]?)*`, "gu");
 const signs = (text) => text.match(SIGNS) || [];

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
 // What stands in the wrong place often says more than what is missing there.
 const COMMENT = /\/[/*]|#[ !#]/y, QUOTE = /['`´‘-‟′″«»‹›＂＇]/y, HIDDEN = /[\p{Cc}\p{Cf}\p{Z}]/uy;
 // "tru", "-" and "12." at the very end: the rest is missing.
 const BEGUN = /(?:t(?:ru?)?|f(?:a(?:ls?)?)?|n(?:ul?)?|-)\s*$/y, PART = /[.eE][+-]?\s*$/y;
 function mistake(text, i, code) {
   const at = (pattern) => (pattern.lastIndex = i, pattern.test(text));
   if (code === "trailing_comma") return code;
   if (i >= text.length) return text.trim() ? "cut" : code;
   // Behind a number: a value stands before the mistake, and nothing parts the two.
   const behind = (code === "separator" || code === "trailing_content") && /\d/.test(text[i - 1]);
   if (at(code === "value" ? BEGUN : PART) && (code === "value" || behind)) return "cut";
   if (code === "string") return code;
   if (at(COMMENT)) return "comment";
   if (at(HIDDEN)) return "invisible";
   if ((code === "object_key" || code === "value") && at(QUOTE)) return "quotes";
   // "2027-03-12", "007" and "5%" are no numbers, although they begin like one.
   if (behind && /[^\s"[\]{},:;]/.test(text[i])) return "value";
   if (text[i] !== "," || !["object_key", "value"].includes(code)) return code;
   let before = i - 1;
   while (/\s/.test(text[before])) before--;
   return code === "object_key" || ",[".includes(text[before]) ? "extra_comma" : code;
 }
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
     const reason = mistake(text, i, code);
     // Such a value is wrong from its beginning on.
     if (reason === "value" && code !== "value") while (i && /[\d.eE+-]/.test(text[i - 1])) i--;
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
     return { json: "invalid", json_error: { line, column, code: reason } };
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
       const comma = i++;
       skip();
       if (text[i] === closing) {
         // What has to go is the comma, not the bracket after it.
         i = comma;
         return invalid("trailing_comma");
       }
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

 // Old programs save text in the code page of their country, and the file doesn't say which one it is.
 // The language of the page decides, and the report says that it did.
 const CODE_PAGES = { ar: "Windows-1256", tr: "Windows-1254", zh: "GB18030" };
 const codePage = (lang) => CODE_PAGES[lang] || "Windows-1252";
 const CONTROLS = /[\x00-\x08\x0b\x0e-\x1f]/;
 // Any byte is a letter in a code page. Real text is mostly ASCII or mostly Arabic, other data is neither.
 const legible = ({ length, high, arabic }, legacy) => legacy === "GB18030" || (legacy === "Windows-1256" ? arabic >= high * 0.7 : high <= length * 0.3);
 function readable(text, legacy) {
   if (CONTROLS.test(text)) return false;
   let high = 0, arabic = 0;
   for (let i = 0; i < text.length; i++) {
     const code = text.charCodeAt(i);
     if (code < 128) continue;
     if (code < 160) return false;
     high++;
     if (code >= 0x600 && code < 0x700) arabic++;
   }
   return legible({ length: text.length, high, arabic }, legacy);
 }
 function decodeText(bytes, decode, legacy) {
   const encoding =
     bytes[0] === 255 && bytes[1] === 254
       ? "UTF-16LE"
       : bytes[0] === 254 && bytes[1] === 255
         ? "UTF-16BE"
         : "UTF-8";
   const read = (name) => new TextDecoder(name, { fatal: true }).decode(bytes);
   let text;
   try {
     text = decode && encoding === "UTF-8" ? decode(bytes) : read(encoding);
   } catch {
     if (!legacy || encoding !== "UTF-8") return null;
   }
   if (text !== undefined) return CONTROLS.test(text) ? null : { text, encoding };
   try {
     text = read(legacy);
   } catch {
     return null;
   }
   return readable(text, legacy) ? { text, encoding: legacy } : null;
 }

 function readText(bytes, isJson, decode, legacy) {
   // JSON is UTF-8 by definition
   const decoded = decodeText(bytes, decode, isJson ? undefined : legacy);
   if (!decoded) return { format: "unknown", lines: null, text_checked: false, json: "not_json" };
   const { text, encoding } = decoded;
   const syntax = encoding === legacy ? { json: "not_json" } : jsonSyntax(text);
   const json = syntax.json === "invalid" && !isJson ? { json: "not_json" } : syntax;
   return {
     format: encoding,
     text_checked: true,
     lines: countLines(text),
     ...json,
     // "=======" alone also underlines a heading.
     conflict: /^(?:<{7}|>{7})(?: |$)/m.test(text),
   };
 }

 // Look for known containers and file signatures in a short prefix.
 // Never trust a filename or a MIME hint enough to run a decoder or open
 // an archive. Anything unrecognized still gets a byte-level report.
 async function detectFormat(bytes, file) {
   const starts = (...magic) => magic.every((value, i) => bytes[i] === value);
   const tag = (at, text, source = bytes) => {
     for (let i = 0; i < text.length; i++) if (source[at + i] !== text.charCodeAt(i)) return false;
     return true;
   };
   const fourCC = (at) => String.fromCharCode(...bytes.subarray(at, at + 4));
   // A few PDF exporters prepend a BOM or whitespace.
   let header = starts(239, 187, 191) ? 3 : 0;
   while (header < 1024 && [9, 10, 13, 32].includes(bytes[header])) header++;
   if (tag(header, "%PDF-")) return "PDF";
   if (starts(80, 75, 3, 4) || starts(80, 75, 5, 6) || starts(80, 75, 7, 8)) return "ZIP";
   if (starts(208, 207, 17, 224, 161, 177, 26, 225)) return "OLE";
   if (starts(137, 80, 78, 71, 13, 10, 26, 10)) return "PNG";
   if (starts(255, 216, 255)) return "JPEG";
   if (tag(0, "GIF87a") || tag(0, "GIF89a")) return "GIF";
   if (starts(73, 73, 42, 0) || starts(77, 77, 0, 42)) return "TIFF";
   if (tag(0, "BM") && bytes.length >= 26 && bytes[6] === 0 && bytes[7] === 0) return "BMP";
   if (starts(0, 0, 1, 0) && bytes.length >= 22 && (bytes[4] || bytes[5])) return "ICO";
   if (tag(0, "8BPS") && bytes[4] === 0 && (bytes[5] === 1 || bytes[5] === 2)) return "PSD";
   if (starts(0, 0, 0, 12, 106, 80, 32, 32, 13, 10, 135, 10)) return "JP2";
   if (tag(0, "RIFF") && bytes.length >= 12) {
     if (tag(8, "WEBP")) return "WebP";
     if (tag(8, "WAVE")) return "WAV";
     if (tag(8, "AVI ")) return "AVI";
   }
   if (tag(4, "ftyp") && bytes.length >= 12 && bytes[0] === 0) {
     const brand = fourCC(8);
     if (["avif", "avis"].includes(brand)) return "AVIF";
     if (["heic", "heix", "hevc", "hevx"].includes(brand)) return "HEIC";
     if (["mif1", "msf1"].includes(brand)) return "HEIF";
     if (brand === "qt  ") return "MOV";
     if (brand === "M4A " || brand === "M4B ") return "M4A";
     if (brand.startsWith("3gp")) return "3GP";
     if (/^(?:iso.|mp4.|M4V |avc1|dash)$/.test(brand)) return "MP4";
     return "ISO BMFF";
   }
   if (starts(26, 69, 223, 163)) {
     const header = String.fromCharCode(...bytes.subarray(0, 256));
     if (header.includes("webm")) return "WebM";
     if (header.includes("matroska")) return "MKV";
     return "EBML";
   }
   if (tag(0, "fLaC") && (bytes[4] === 0 || bytes[4] === 128)) return "FLAC";
   if (tag(0, "OggS") && bytes[4] === 0) return "Ogg";
   if (tag(0, "FORM") && (tag(8, "AIFF") || tag(8, "AIFC"))) return "AIFF";
   if (tag(0, "ID3") && [2, 3, 4].includes(bytes[3])) return "ID3";
   if (tag(0, "MThd") && tag(4, "\0\0\0\x06")) return "MIDI";
   if (starts(31, 139)) return "GZIP";
   if (starts(55, 122, 188, 175, 39, 28)) return "7z";
   if (tag(0, "Rar!\x1a\x07")) return "RAR";
   if (starts(253, 55, 122, 88, 90, 0)) return "XZ";
   if (tag(0, "BZh") && bytes[3] >= 49 && bytes[3] <= 57 && tag(4, "1AY&SY")) return "BZIP2";
   if (starts(40, 181, 47, 253)) return "Zstd";
   if (bytes.length >= 512 && tag(257, "ustar") &&
       ((bytes[262] === 0 && tag(263, "00")) || tag(262, "  \0"))) return "TAR";
   if (tag(0, "SQLite format 3\0")) return "SQLite";
   if (tag(0, "wOFF") && bytes[8] === 0) return "WOFF";
   if (tag(0, "wOF2") && bytes[8] === 0) return "WOFF2";
   if (tag(0, "OTTO") && bytes[4] === 0) return "OTF";
   if (starts(127, 69, 76, 70)) return "ELF";
   if (tag(0, "\0asm\x01\0\0\0")) return "WASM";
   if (tag(0, "MZ") && bytes.length >= 64) {
     const start = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(60, true);
     // A DOS stub can extend past the initial slice. Read just the four
     // signature bytes when they are outside the buffer and inside the file.
     if (start < 64 || start > file.size - 4) return;
     if (start + 4 <= bytes.length) return tag(start, "PE\0\0") ? "PE" : undefined;
     const signature = new Uint8Array(await file.slice(start, start + 4).arrayBuffer());
     if (signature.length !== 4) fail();
     if (tag(0, "PE\0\0", signature)) return "PE";
   }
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
   const streamed = file.size > MAXFILE;
   if (streamed && typeof file.slice !== "function") limited();
   readers.signal?.throwIfAborted();
   const source = streamed ? file.slice(0, 4096) : file;
   const bytes = new Uint8Array(await source.arrayBuffer());
   if (bytes.length !== (streamed ? 4096 : file.size)) fail();
   readers.signal?.throwIfAborted();
   const format = await detectFormat(bytes, file);
   readers.signal?.throwIfAborted();
   const stream = streamed
     ? await (readers.large || (await import("./file-stream.mjs?v=7a981cbd")).inspectStream)(
         file, !format, readers.progress, readers.signal,
       )
     : null;
   const sha256 = stream ? stream.sha256 : await hash(bytes);
   readers.signal?.throwIfAborted();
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
   if (file.size && Object.hasOwn(expected, extension) && format !== expected[extension]) findings.push("signature");

   // PDF.js and the large-text worker can take ownership of bytes.buffer.
   // Compute the digest first and use the original File size for the report.
   let facts = { format: format || "unknown", lines: null, json: "not_json", text_checked: false };
   if (stream) {
     facts.streamed = true;
     if (format === "PDF") facts.pdf_status = "limit";
     if (stream.encoding && (!stream.letters || legible(stream.letters, stream.encoding))) {
       facts.format = stream.encoding;
       facts.lines = stream.lines;
       facts.json = "size_limit";
       facts.text_checked = true;
     }
   } else if (format === "PDF") {
     try {
       const pdf = readers.pdf ? await readers.pdf(bytes, readers.signal) : { pdf_status: "unavailable" };
       facts = { ...facts, ...pdf, text_checked: pdf.pdf_status === "ok" };
     } catch {
       readers.signal?.throwIfAborted();
       facts.pdf_status = "unavailable";
     }
   } else if ((format === "ZIP" || format === "OLE") && readers.office) {
     // Word, Excel and PowerPoint files are archives. Any other archive stays what it is.
     facts = { ...facts, ...await readers.office(bytes, readers.signal) };
     const kind = { docx: "Word", xlsx: "Excel", pptx: "PowerPoint" }[extension];
     // With a password, a file is stored in another way than its name promises, and nothing is wrong with it.
     if (facts.format === "Office" && findings.at(-1) === "signature") findings.pop();
     else if (kind && format === "ZIP" && facts.format !== "ZIP" && facts.format !== kind) findings.push("signature");
   } else if (!format) {
     facts = readers.text
       ? await readers.text(bytes, extension === "json", readers.signal)
       : readText(bytes, extension === "json", decode);
     if (facts.conflict) findings.push("conflict");
     delete facts.conflict;
   }
   if (!streamed && extension === "json" && facts.json === "not_json") facts.json = "invalid";
   // An empty file has no mistake of its own.
   if (facts.json === "invalid" && file.size) findings.push("json");
   // A Keynote presentation has the same ending as a private key, but it is an archive.
   if (/^\.env(?:\.|$)/i.test(file.name) || /\.(?:pem|p12|pfx)$/i.test(file.name) || (/\.key$/i.test(file.name) && format !== "ZIP"))
     findings.push("sensitive");
   return { name: file.name, size: file.size, sha256, ...facts, findings };
 }
 return { parse, analyze, compare, visible, signs, validate, inspect, readText, decodeText, codePage, countLines, jsonSyntax, MAX, MAXFILE, BYTES };
}
const VerifyEngine=makeEngine();
if(typeof module!=="undefined")module.exports=VerifyEngine;
