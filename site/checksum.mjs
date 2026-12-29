/*
 * Checksums the way people publish them.
 *
 * readList(text, name) finds every value in a text: bare digits in any case or grouping, sha256sum
 * and BSD lines, labels such as "sha256:…" and "SETUP_SHA256=…", Subresource Integrity, clear-signed
 * lists, verification links, tables, prose, and what certutil, openssl, 7-Zip and PowerShell print.
 * The number of digits says which algorithms could have made a value, so nobody has to choose one.
 *
 * Pasted text can be anything, so every pattern here takes time in proportion to its length. None of
 * them looks behind itself: a single lookbehind would keep the page from starting in older Safaris.
 */
const BY_LENGTH = {
  32: ["MD5"],
  40: ["SHA-1"],
  56: ["SHA-224"],
  64: ["SHA-256", "BLAKE3", "SHA3-256"],
  96: ["SHA-384"],
  128: ["SHA-512", "BLAKE2b", "SHA3-512"],
};
export const DIGITS = Object.fromEntries(Object.entries(BY_LENGTH).flatMap(([length, names]) => names.map((name) => [name, Number(length)])));
const STRENGTH = ["SHA-256", "SHA-512", "SHA-384", "BLAKE3", "BLAKE2b", "SHA3-256", "SHA3-512", "SHA-224", "SHA-1", "MD5"];
/** Collisions can be made for these, so a match is weaker evidence. */
export const WEAK = new Set(["MD5", "SHA-1"]);
export const MAX_LIST = 8 * 1024 * 1024, MAX_NAME = 4096;
// Only short texts are searched for values in groups or over several lines. Longer ones are lists.
const SHORT = 64 * 1024, NEARBY = 512;

// ---- names of algorithms ----
// Spellings without their punctuation. Whatever else ALGORITHM finds is an algorithm this page cannot
// compute. Read as SHA-256 or SHA-1, its values would end in a false "doesn't match".
const NAMES = {
  md5: "MD5", sha1: "SHA-1", sha21: "SHA-1", sha224: "SHA-224", sha2224: "SHA-224", sha256: "SHA-256", sha2256: "SHA-256",
  sha384: "SHA-384", sha2384: "SHA-384", sha512: "SHA-512", sha2512: "SHA-512", sha3: "SHA-3", sha3256: "SHA3-256", sha3512: "SHA3-512",
  blake3: "BLAKE3", blake3256: "BLAKE3", b3: "BLAKE3", blake2: "BLAKE2b", blake2b: "BLAKE2b", blake2b512: "BLAKE2b", b2: "BLAKE2b",
};
const OTHERS = { md2: 32, md4: 32, sm3: 64, tiger: 48, whirlpool: 128, blake2s: 64, blake2sp: 64, blake2bp: 128, shake128: 64, shake256: 128, btih: 40, authentihash: 64, imphash: 32, vhash: 32, xxh3: 16 };
// The short names count only as words of their own: "b3" is BLAKE3, but the end of "2.0b3" is a version.
const ALGORITHM = new RegExp(
  "(?:^|[^\\w.-])(b[23]|sm3|md[24]|tiger|btih|authentihash|imphash|vhash)(?=(?:sums?)?(?![\\w.-]))|(" + [
    "md5", "sha[-_ ]?3[-_ ]?(?:224|256|384|512)", "sha-?3", "sha[-_ ]?(?:2[-_ ]?)?512(?:/|[-_]?t/?|[-_])(?:224|256)", "sha[-_ ]?(?:2[-_ ]?)?(?:1|224|256|384|512)",
    "blake[-_ ]?(?:2(?:[bs]p?)?|3)(?:[-_]?(?:128|160|224|256|384|512))?", "ripemd-?\\d{3}", "rmd-?160", "shake-?\\d{3}", "keccak-?\\d{3}", "whirlpool", "streebog-?\\d{0,3}", "crc-?\\d{2}", "xxh(?:ash)?\\d{0,3}",
  ].join("|") + ")(?!\\d)", "gi");
/** The algorithms a text names, in order: { name, digits, able, at, end }. */
function algorithmsIn(text) {
  return Array.from(text.matchAll(ALGORITHM), (m) => {
    const word = m[1] || m[2], key = word.toLowerCase().replace(/[^a-z0-9/]/g, ""), able = Object.hasOwn(NAMES, key);
    return { name: able ? NAMES[key] : word, able, digits: able ? DIGITS[NAMES[key]] : OTHERS[key] || Number(/\d*$/.exec(key)[0]) / 4, at: m.index + m[0].length - word.length, end: m.index + m[0].length };
  });
}
/** Nothing but the name of an algorithm: "SHA256", "(md5)" */
const isLabel = (text) => text.length < 32 && !/[\p{L}\p{N}]/u.test(text.replace(ALGORITHM, " "));
/** The algorithm a label means for a value with so many digits, or null if the two don't belong together. */
function meant({ name, digits }, length) {
  if (name === "SHA-3" && length >= 56) return `SHA3-${length * 4}`;
  if (digits === length) return name;
  return name === "BLAKE3" || name === "BLAKE2b" ? `${name}-${length * 4}` : null;
}

// ---- names of files ----
const INVISIBLE = "\\u00AD\\u200B-\\u200D\\u2060\\uFEFF", UNSEEN = new RegExp(`[${INVISIBLE}]`, "g"), EDGE = new RegExp(`[\\s${INVISIBLE}]`);
export const base = (path) => path.replace(/\\/g, "/").split("/").pop();
const tidy = (path) => path.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "").normalize("NFC").trim();
const fileName = (path) => tidy(base(path));
// Copying from a web page can add letters nobody sees, and lists and disks compose accents differently.
const plain = (path) => tidy(path).replace(UNSEEN, "").trim();
const plainName = (path) => plain(base(path));
// "Setup (1).exe" is setup.exe, downloaded twice.
const withoutCopy = (name) => name.replace(/ ?\(\d+\)(?=\.[^.]*$|$)/, "");
const bareName = (path) => plainName(path).replace(/[\p{Cc}\p{Cf}]/gu, "").toLowerCase();
/** What a name has in common with others for the same file: "Setup (1).exe" and "setup.exe" */
export const loosely = (path) => withoutCopy(bareName(path));
/** Two names of one download */
export const sameName = (a, b) => loosely(a) === loosely(b);
/** Whether a name on a list means a file. "photo (1).jpg" on a list doesn't mean "photo (2).jpg". */
export function means(listed, fileName) {
  const [a, b] = [listed, fileName].map(bareName);
  return a === b || a === withoutCopy(b) || withoutCopy(a) === b;
}
// A word with a file ending. The end of a version number ("2.0b3") or of an address ("example.com") is none.
const ENDING = "\\.(?:7z|[chrz]|[a-z][a-z0-9]{1,9})", LAST = new RegExp(`${ENDING}(?![\\w/\\\\-]|\\.\\w)`, "gi"), PIECE = /[^\s"'`|<>()[\]{},;=:*?#&]+/g;
const ENDS = new RegExp(`[^\\s.]${ENDING}$`, "i"), PAGE = /\.(?:com|org|net|edu|gov|io|dev|info|eu|uk|de|fr|es|it|nl|ch|at|be|tr|ru|cn|jp|kr|br|us|ca|au|se|fi|dk|cz|html?|php|aspx?)$/i;
const PATH = /^(?:[A-Za-z]:[\\/]|\\\\|\.{0,2}\/|~\/)/;
export const isFile = (text) => ENDS.test(text.slice(-20)) && !PAGE.test(text.slice(-20));
/** Every word with a file ending in it, up to that ending, goes through change. Each one is read once, however long it is. */
const eachFile = (text, change) => (text.includes(".") ? text.replace(PIECE, (word) => {
  let end = 0;
  for (const { 0: { length }, index } of word.matchAll(LAST)) if (index) end = index + length;
  return end ? change(word.slice(0, end)) + word.slice(end) : word;
}) : text);
const withoutFiles = (text) => eachFile(text, () => " ");
function filesIn(text) {
  const found = [];
  eachFile(text, (word) => {
    if (!PAGE.test(word)) found.push(base(word));
    return "";
  });
  return found;
}
/** Files in any kind of quotation marks get straight ones: “annex A.xlsx”, « annexe A.xlsx », 《附件 A.xlsx》 */
const CURLY = /[“„‟]([^“”„‟]{1,255})[“”]|«\s?([^«»]{1,255}?)\s?»|»([^«»]{1,255})«|‹\s?([^‹›]{1,255}?)\s?›|[‘‚]([^‘‚]{1,255}?)[’‘]|「([^「」]{1,255})」|『([^『』]{1,255})』|《([^《》]{1,255})》|〈([^〈〉]{1,255})〉/g;
const straight = (text) => (/[“„‟«»‹‘‚「『《〈]/.test(text) ? text.replace(CURLY, (all, ...inside) => {
  const name = inside.slice(0, 9).find(Boolean);
  return isFile(name) ? `"${name}"` : all;
}) : text);
/** Without the signs around it: "| `My setup.exe`" */
const bared = (text) => text.replace(/^[\s|*`"':•→–-]+/, "").replace(/[\s:=|*`"',;{(→–-]{1,64}$/, "");
/** Without a label in front of it and a size behind it: "Filename  : My setup.exe", "- url: 'setup.exe'", '"name": "setup.exe",', "setup.exe (14 MB):" */
const titled = (text) => bared(bared(bared(text).replace(/^\p{L}[\p{L}\p{M}\p{N} _-]{0,30}["']?\s{0,30}[:=]\s+(?=\S)/u, "")).replace(/\d[\d.,]{0,16}\s?(?:bytes?|[kmgt]i?b)[)\]]?$/i, ""));
const SIZE = /^\d[\d.,]{0,16}\s?(?:bytes?|[kmgt]i?b)?$/i;
/** The cells of a table or of a CSV line in front of a value, or behind it. Only the sign beside the value parts them: "a,b.txt: 9725…" is no table. */
function cellsIn(text, behind = false) {
  const sign = (behind ? /^[ `"'*]*([\t|;,])/ : /([\t|;,])[ `"'*]*$/).exec(text)?.[1];
  return sign ? text.split(sign).map(bared).filter((cell) => cell && !SIZE.test(cell)) : [];
}
/** The cell that is a file */
function cellIn(cells) {
  const cell = cells.find((one) => isFile(one) && !/["{}=<>]|:(?!\\)/.test(one) && !algorithmsIn(withoutFiles(one)).length);
  return cell ? fileOf(cell) || base(cell) : "";
}
// Words that say no more than "checksum" and "of the file", as certutil and others write them
const USUAL = "(?:(?:hash|check|sum|digest)[a-z]*|values?|files?|of|for|the|prüfsummen?|von|der|datei|hachage|empreintes?|sommes?|contrôle|de|du|fichier|sumas?|verificación|huella|del?|archivo|di|do|da|arquivo|karma(?:sı)?|sağlama|özet|değer[iı]?|dosya(?:sı(?:nın)?)?|is|ist|est|es|хэш|хеш|的|哈希值?|校验[和值码]|ハッシュ|対象|قيمة|بصمة)(?![\\p{L}\\p{N}])";
const LINKING = new RegExp(`^(?:${USUAL}|[\\s:：()（）"'\`*=–-])+`, "iu"), SAID = new RegExp(`(^|[^\\p{L}\\p{N}])${USUAL}`, "giu");
/** The file a line names beside an algorithm, blanks included: "SHA256 hash of My setup.exe:", "My setup.exe (SHA-256 checksum)" */
function fileBeside(text) {
  if (text.length > NEARBY) return "";
  // "SHA256 的 My setup.exe 哈希:": nothing but such words may follow the name.
  const named = (part) => {
    const last = [...part.matchAll(LAST)].pop(), name = last ? part.slice(0, last.index + last[0].length) : "";
    return isFile(name) && !part.slice(name.length).replace(LINKING, "") ? base(/(?:^|\s)((?:[A-Za-z]:[\\/]|\\\\|~?\/).*)$/.exec(name)?.[1] ?? name) : "";
  };
  for (const { at, end } of algorithmsIn(text)) {
    const before = text.slice(0, at), after = text.slice(end).replace(LINKING, "");
    if (!after) return named(titled(before));
    if (!before.replace(LINKING, "") && named(after)) return named(after);
  }
  return "";
}
/** The files that web addresses lead to: "https://example.com/My%20setup.exe". Most addresses lead to a page, so only an ending makes a file, unless any will do. */
const addressed = (text, any = false) => (text.includes("://") ? Array.from(text.matchAll(/\bhttps?:\/\/[^\s"'<>|]+/gi), ([address]) => {
  const name = address.split(/[?#]/, 1)[0].replace(/[),.;:]{1,8}$/, "").split("/").pop();
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}).filter((name) => (any ? name : isFile(name))) : []);
/** Do sizes stand between the values and the names? Debian and 7-Zip write them there. "02 Intro.mp3" and "2026 report.pdf" begin with a number too. */
function hasSizes(lines) {
  const found = [];
  for (const line of lines) {
    // 7-Zip adds a line with the sum of all sizes and no name.
    if (!/^[0-9a-f]{32,128} /i.test(line) || /^\S+ +\d+$/.test(line)) continue;
    const [, before, size, after] = /^\S+( +)(0|[1-9]\d*)( +)\S/.exec(line) || [];
    if (!size) return false;
    found.push({ before: before.length, width: before.length + size.length, after: after.length, size });
  }
  const same = (key) => found.every((one) => one[key] === found[0][key]);
  if (!found.length || found.every(({ after }) => after > 1)) return found.length > 0;
  // Sizes end below each other, names begin below each other, and sha256sum writes them after two blanks.
  if (!same("before")) return same("width");
  return found[0].before > 2 || (found[0].before === 1 && found.some(({ size }) => size > 999 && (size < 1900 || size > 2100)));
}
/** Debian writes one blank behind the value, sha256sum two. Both can stand in one text. Returns a test for a line. */
function sizesIn(lines) {
  const close = (line) => /^\S+ [^\s*]/.test(line), [near, far] = [lines.filter(close), lines.filter((line) => !close(line))].map(hasSizes);
  return (line) => (close(line) ? near : far);
}
/**
 * The file that the text in front of a value or behind it names. Quotation marks, the signs of a table, a dash or the
 * words around it show where a name with blanks begins and ends. Otherwise the word with the ending has to do.
 * Returns [name, unsure]. unsure: the first words may be no part of the name: "Download setup.exe: eea2…"
 */
function fileNear(near, behind = false, column = false) {
  const cell = cellIn(cellsIn(near, behind)), whole = titled(near);
  if (cell) return [cell];
  const certain = !behind || column || !/\s/.test(whole) || /^\s*["'`*–:→-]/.test(near);
  // "blake3-1.5.tar.gz" is a file, and "tool.zip.sha256" stands for its file.
  if (certain && isFile(whole) && !/[\t|]|:\/\//.test(whole) && !algorithmsIn(withoutFiles(whole)).length) return behind ? [whole.replace(LINKING, "") || whole] : [fileOf(whole) || whole, bared(near).startsWith(whole)];
  // JSON on one line: "name":"tool-linux-amd64","digest":"sha256:eea2…". The text can begin with the end of a quotation.
  const keyed = Array.from(near.matchAll(/"(?:file_?name|file|name|path)"\s{0,9}:\s{0,9}"([^"]{1,255})"/gi), ([, name]) => name).filter((name) => isFile(name) || !algorithmsIn(name).length);
  const quoted = Array.from(near.matchAll(/"(?=([^"]{1,255})")/g), ([, name]) => name).filter((name) => isFile(name) && !name.includes("://"));
  const told = fileBeside(near);
  if (told) return [told, true];
  for (const names of [keyed.map(base), quoted.map(base), addressed(near), filesIn(near)]) if (names.length) return [names[behind ? 0 : names.length - 1]];
  return [""];
}
// GNU coreutils marks escaped names with a leading backslash.
const unescape = (name) => name.replace(/\\([\\nr])/g, (_, c) => ({ "\\": "\\", n: "\n", r: "\r" })[c]);

// ---- values ----
const HEX = /^[0-9a-f]+$/i;
const isValue = (word) => HEX.test(word) && Object.hasOwn(BY_LENGTH, word.length);
function fromBase64(value) {
  try {
    return Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
  } catch {
    return "";
  }
}
// "0x" and "_" can stand around the digits.
const WORD = /[0-9A-Za-z+/_-]{8,}={0,2}/g, AROUND = /^(?:_+|0x)?(.*[^_=])?/i;
const LABELLED = /^(md5|sha-?3-?(?:256|512)|sha-?(?:2-?)?(?:1|224|256|384|512)|blake3|blake2b)[-_]?([0-9a-f]{32,128})$/i;
// "sha512-…" in base64. The short ones need their padding, or a name could pass for one.
const INTEGRITY = /^(sha(?:256|384|512)(?=-.{43,88}$)|(?:md5|sha1|sha224)(?=-.*=$))-([A-Za-z0-9+/_-]{22,86}={0,2})$/i;
/** What a word of a line holds: { hex, label, coded }, or { digits, cut } if they are too few or too many. */
function valueOf(line, { 0: word, index }) {
  const [, digits = ""] = AROUND.exec(word), before = line.slice(Math.max(0, index - 3), index), after = line.slice(index + word.length, index + word.length + 3);
  // "…" and ".." beside the digits: a shortened value. A single dot and a letter: the name of a file.
  if (/^(?:…|\.\.)/.test(after) || /(?:…|\.\.)$/.test(before)) return HEX.test(digits) ? { digits: digits.length, cut: true } : null;
  if (/^\.\w/.test(after) || /\w\.$/.test(before)) return null;
  if (HEX.test(digits)) return isValue(digits) ? { hex: digits } : { digits: digits.length };
  let m;
  if ((m = LABELLED.exec(word)) && algorithmsIn(m[1])[0].digits === m[2].length) return { hex: m[2], label: algorithmsIn(m[1])[0] };
  if ((m = INTEGRITY.exec(word)) && fromBase64(m[2]).length === algorithmsIn(m[1])[0].digits) return { hex: fromBase64(m[2]), label: algorithmsIn(m[1])[0] };
  // Bare base64 needs its padding or a label. Without them, a mistyped SHA-256 could pass for a SHA-384.
  if (/^[A-Za-z0-9+/_-]{22,86}={0,2}$/.test(word) && isValue(fromBase64(word))) return { hex: fromBase64(word), coded: !(word.endsWith("=") && word === line) };
  return null;
}
/** The values of a line and pieces of values, with their places: { hex: digits in small letters, whole, at, end } */
export const valuesIn = (line) => Array.from(line.matchAll(WORD), (word) => {
  const { hex } = valueOf(line, word) || {}, digits = hex || AROUND.exec(word[0])[1] || "";
  return { hex: HEX.test(digits) ? digits.toLowerCase() : "", whole: Boolean(hex), at: word.index, end: word.index + word[0].length };
}).filter(({ hex }) => hex);
/** Whether a text beside or above a value says more than how the value was made */
const saysMore = (text) => /[\p{L}\p{N}]/u.test(text.replace(ALGORITHM, " ").replace(SAID, "$1"));
/** The last algorithm in the words before a value. "sha256-tool.zip: …" names a file and no algorithm. */
function labelBefore(text) {
  const words = withoutFiles(text.slice(-NEARBY)).replace(/\s+/g, " "), label = algorithmsIn(words).pop(), gap = label ? words.length - label.end : 0;
  return label && gap <= 48 ? { ...label, gap } : null;
}

// Other signs that end a line can stand in the name of a file, and sha256sum writes them as they are.
const NEWLINE = /\r\n|[\n\r]/, HIDDEN = new RegExp(`[0-9a-f](?:[${INVISIBLE}]*[0-9a-f]){31,}`, "gi");
/** Digits in groups of one size, such as "AA:BB:CC" or "eea2745e 2867a677", become one word on each line. */
const GROUPS = [2, 4, 8, 16].map((n) => new RegExp(`(^|[^0-9a-z])((?:[0-9a-f]{${n}}[\\s:.-]{1,8}){${32 / n - 1},}[0-9a-f]{${n}})(?![0-9a-z])`, "gi"));
const ungroup = (text) => GROUPS.reduce((all, pattern) => all.replace(pattern, (_, before, run) => {
  const lines = run.split(NEWLINE).map((line) => line.replace(/[^0-9a-f]/gi, "")).filter(Boolean), whole = lines.join("");
  return before + (isValue(whole) && !lines.every(isValue) ? whole : lines.join("\n"));
}), text);
/**
 * What gpg --print-md and --print-mds write, which many projects publish: "name: 171F0C79 0D523B46 …" and
 * "name: SHA256 = 171F0C79 …". gpg fills a line up to column 79 and goes on below the first digits. A long name has
 * a line of its own. found(digits, label, name, sure) gets each value, and the rest of the text comes back.
 */
const GPG = /^(?:(.+): )?(?: {0,5}([A-Z][A-Z0-9]{2,8}) = )?((?:[0-9A-F]{2,8} {1,2})+[0-9A-F]{2,8})$/, GPG_MORE = /^ *((?:[0-9A-F]{2,8} {1,2})*[0-9A-F]{2,8})$/;
function withoutGpg(text, found) {
  const lines = text.split(NEWLINE).map((line) => line.trimEnd()), rest = [], match = (pattern, line = "") => (line.length <= 80 && pattern.exec(line)) || [];
  // gpg counts bytes, not letters.
  const columns = (line) => new TextEncoder().encode(line).length, groups = (run = "", size) => (run.split(/ {1,2}/).every((group) => group.length === size) ? run.replace(/ /g, "") : "");
  for (let i = 0; i < lines.length; i++) {
    const alone = lines[i].endsWith(":") && columns(lines[i]) > 39 ? lines[i].slice(0, -1) : "", at = alone ? i + 1 : i;
    const [, before, word, run] = match(GPG, lines[at]), name = alone || before, size = run?.indexOf(" "), label = word && algorithmsIn(word)[0];
    let digits = [2, 4, 8].includes(size) && !(alone && before) ? groups(run, size) : "", end = at;
    while (digits && digits.length !== label?.digits && columns(lines[end]) + size > 78) {
      const more = groups(match(GPG_MORE, lines[end + 1])[1], size);
      if (!more || ((before || word) && lines[end + 1][0] !== " ")) break;
      digits += more;
      end++;
    }
    // MD5 comes in groups of 2, SHA-1 in groups of 4 and everything longer in groups of 8.
    if (isValue(digits) && size === ({ 32: 2, 40: 4 }[digits.length] || 8) && (label ? label.digits === digits.length : name && !isLabel(name))) {
      // A word in front of the digits can also be a heading that somebody has written there.
      found(digits, label, name, Boolean(label) || end > at || isFile(name));
      i = end;
    } else rest.push(lines[i]);
  }
  return rest.join("\n");
}
/** Digits that go on in the next line. A hyphen or a backslash can say so. */
const GOING_ON = /^([0-9a-f]+)[-\\]?$/i;
/** A size, a day or a time below a value: "12345678 bytes", "20270312", "20270312_101530.jpg" */
const isCount = (digits, behind = "") => /^\d+$/.test(digits) && (/^\s?(?:bytes?|octets?|bayt|字节|بايت|[kmgt]i?b)(?![\p{L}\p{N}])|^[\sT_-]?\d/iu.test(behind) || /^(?:19|20)\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(?:\d{4}|\d{6})?$/.test(digits));
/** Whether the next line can only be the rest of this one: a piece that is too short or too long for a value, but too long for a CRC-32, and no number */
const isRest = (first, rest) => !isValue(first) || (rest.length > 8 && !isValue(rest) && /[a-f]/i.test(rest));
/**
 * A value that goes on in the next lines. Its label tells how long it has to be. Without one, all lines but
 * the last have to be equally long, and sure is false if the first line could just as well be a value of its own.
 * block: how many lines have been looked at. used: how many of them the value takes.
 */
function cutValue(lines, at, heading) {
  const rest = [];
  if (!/[0-9a-f]{8}[-\\]?$/i.test(lines[at])) return { block: 1 };
  for (let i = at + 1, piece; (piece = GOING_ON.exec(lines[i] ?? "")) && rest.length < 128; i++) rest.push(piece[1]);
  // The last piece can have a name, a full stop or a bracket behind it.
  const [, end = "", behind = ""] = /^([0-9a-f]{4,127})([^0-9a-z].*)$/is.exec(lines[at + 1 + rest.length] ?? "") || [];
  const [, first = "", hyphen = ""] = ((rest.length || end) && /(?:^|[^0-9a-z+/_.-])([0-9a-f]{8,127})([-\\]?)$/i.exec(lines[at])) || [];
  if (!first) return { block: 1 };
  const before = lines[at].slice(0, -(first + hyphen).length), label = (before.trim() && labelBefore(before)) || heading;
  const made = (n) => ({ hex: first + rest.slice(0, n).join(""), line: before + first + rest.slice(0, n).join(""), used: n + 1 });
  if (label?.digits === first.length || (!label && isValue(first) && isCount(rest[0] ?? end, rest.length ? "" : behind))) return { block: 1 };
  for (let n = 1, long = first.length; label && n <= rest.length && long < label.digits; n++) {
    if ((long += rest[n - 1].length) === label.digits) return { ...made(n), block: n + 1, sure: true };
  }
  if (end) {
    const hex = first + rest.join("") + end, whole = { hex, line: before + hex + behind, used: rest.length + 2, block: rest.length + 2 };
    if (label?.digits === hex.length) return { ...whole, sure: true };
    if (!/[0-9a-z]/i.test(before) && isValue(hex) && end.length <= first.length && rest.every((line) => line.length === first.length)) return { ...whole, sure: isRest(first, end) };
    if (!rest.length) return { block: 1 };
  }
  const width = before.trim() ? rest[0].length : first.length;
  // A date or another short number can stand below the value.
  for (const n of [rest.length, rest.length - 1]) {
    if (!n || rest[n]?.length > 8 || !isValue(made(n).hex)) continue;
    const last = rest[n - 1].length;
    if (last <= width && rest.slice(0, n - 1).every((line) => line.length === width)) return { ...made(n), block: rest.length + 1, sure: isRest(first, rest[n - 1]) };
  }
  return { block: rest.length + 1 };
}

// ---- texts ----
const SIGNED = /^-----BEGIN PGP SIGNED MESSAGE-----/m;
export const isSigned = (text) => SIGNED.test(text);
/** The text inside a clear-signed message. The signature itself is not checked, and the page says so. */
function unsigned(text) {
  const head = text.search(SIGNED);
  if (head < 0) return text;
  // The message begins after the first empty line.
  const own = text.slice(head), empty = /\r?\n\r?\n/.exec(own);
  return (empty ? own.slice(empty.index + empty[0].length) : text).split("-----BEGIN PGP SIGNATURE-----", 1)[0].replace(/^- /gm, "");
}
const LINK = /#(?:[^\s#"'<>]{0,512}&)?sha256=[0-9a-f]{64}(?![0-9a-z])(?:(?!https?:\/\/)[^\s"'<>()[\]|]){0,4096}/gi;
/** A link that has lost some of its digits: "https://verify.atelance.com/#sha256=9f86" */
const CUT_LINK = /https?:\/\/[^\s#"'<>]{1,512}#(?:[^\s#"'<>]{0,512}&)?sha256(?:=|%3D)[^\s"'<>]{0,4096}/gi;
// Lines around the values in the output of certutil, PowerShell, HashMyFiles and a table saved as CSV
const FILE_LABEL = /^[\s"'`*|-]{0,64}(?:file ?-?name|file|url|name|datei(?:name)?|nom(?: du fichier)?|fichier|nombre(?: del? archivo)?|archivo|nome(?: del? (?:file|arquivo))?|arquivo|dosya(?: adı)?|ad|文件名?|اسم الملف|الملف)["'`*]{0,3}\s{0,64}[:=：]/iu;
const FRAME = /^(?:certutil:.*|"?algorithm"?[\s,;]+"?hash"?[\s,;]+"?path"?|(?:full path|(?:entry )?modified time|created time|file (?:size|version|attributes)|product version|identical|extension|crc32) *:.*|[-=|+:\s]+)$/i;
/** PowerShell breaks a long path and goes on below its first letter. */
const LONG_PATH = /^path +: .*(?:\r?\n {12}.*)+/gim;
const SIGNATURE = /\.(?:asc|gpg|sign?|minisig|sigstore|torrent)$/i;
/** "SHA256","EEA2…","C:\\Users\\me\\my file.zip" */
const QUOTED = /^"(?:[^"]|"")*"(?:[,;\t]"(?:[^"]|"")*")+$/;
function trimmed(line) {
  let from = 0, to = line.length;
  while (from < to && EDGE.test(line[from])) from++;
  while (to > from && EDGE.test(line[to - 1])) to--;
  return line.slice(from, to);
}
// "SHA256 (name) = digits" and "digits  name"
const BSD = /^(\\?)([A-Za-z][\w/-]*) ?\((.+)\) ?= ?([0-9A-Za-z+/]*={0,2}(?:…|\.{2,3})?)$/s, GNU = /^(\\?)([0-9A-Za-z]{28,160}) [ *] *(\S.*)$/s;
/** Digits of which one or two are something else. A digit was lost there, or a letter stands where a digit should be. */
const isSpoilt = (word) => word.replace(/[^0-9a-f]/gi, "").length >= word.length * 0.9;
/** The same line with a value that was shortened or never filled in: "9f86d081…  setup.exe", "TBD  setup.exe". A size and a bullet are none. */
const UNFILLED = /^(\\?)([0-9a-f]{4,160}(?:…|\.{2,3})|(?=[a-f]*\d)(?=\d*[a-f])[0-9a-f]{8,27}|[?x_–—-]{3,160}|tbd|todo|n\/a|none) [ *] *(\S.*)$/is;
/** The line below the head of a table is none: "--------  ---------" */
const unfilled = (line) => { const found = UNFILLED.exec(line); return found && /[\p{L}\p{N}]/u.test(found[3]) ? found : null; };
/**
 * The lines of a text that is written like the output of sha256sum from its first line to its last, or null: what BSD
 * or GNU has found in each of them, or a bare value. In such a text, everything beside the value is a name, whatever it looks like.
 */
function summed(text) {
  const own = unsigned(text), found = [];
  let plain = false, lone = false;
  // Most texts can be told by their beginning.
  for (const most of [50, undefined]) {
    found.length = 0;
    for (const raw of own.split(NEWLINE, most)) {
      const line = trimmed(raw);
      if (!line || line[0] === "#") continue;
      // Of a file whose name is only a blank, the value is all that can be seen.
      if (isValue(line) && /^\S+ [ *][^]/.test(raw.trimStart())) {
        found.push({ bare: line });
        continue;
      }
      const bsd = BSD.exec(line), full = bsd ? null : GNU.exec(line), gnu = full || (bsd ? null : unfilled(line));
      if (bsd ? !algorithmsIn(bsd[2]).length : !gnu || (full && !isSpoilt(full[2]))) return null;
      // "digits  SHA256" and "digits  digits  name" are written in other texts.
      const words = full && !isLabel(full[3]) ? full[3].split(/\s+/) : [];
      plain ||= Boolean(bsd) || (words.length > 0 && !words.some(isValue));
      lone = words.length > 0 && !isValue(words[0]) && !isValue(words[words.length - 1]);
      found.push({ bsd, gnu });
    }
  }
  // One line alone is only taken for such a text if it has its line end. Copied from a page, it could be a whole list on one line.
  return found.length > 1 ? (plain ? found : null) : lone && /[\n\r]\s{0,8}$/.test(own) ? found : null;
}

/**
 * Do names on lines of their own stand above their values (0) or below them (1)? -1: nobody can be sure, and no value
 * gets such a name. gaps: what stands between the values. used: the places of the values that count. places: which of
 * the text's lines are not empty.
 *
 * A side is complete if every value has a file there. But a value of another kind can stand above the first name, and a
 * word such as "Thanks!" below the last value. So the names between two values count too: each belongs to the one from
 * which no empty line parts it. Without such lines, a name that is closer to the value below it belongs there.
 */
function sideOf(gaps, used, places) {
  const all = [...used], complete = (side, words = false) => all.length > 0 && all.every((i) => gaps[i + side]?.file || (words && gaps[i + side]?.word));
  const apart = (a, b) => a < 0 || places[b] - places[a] > b - a, between = all.filter((i) => used.has(i + 1) && gaps[i + 1].from !== undefined).map((i) => {
    const { from, at, top, file } = gaps[i + 1], { bottom } = gaps[i];
    return { file, up: apart(at, top), down: apart(bottom, from), near: top - at < from - bottom };
  });
  const clear = between.some(({ file }) => file) ? (test) => between.every(test) : () => false;
  const parted = clear(({ up, down }) => !up && down) ? 0 : clear(({ up, down }) => up && !down) ? 1 : -1, closer = clear(({ near }) => near);
  const above = complete(0), below = complete(1);
  if (above && !below) return parted === 1 ? -1 : 0;
  if (below && !above) return parted === 0 ? 0 : parted < 0 && closer ? -1 : 1;
  if (parted >= 0 || closer) return Math.max(parted, 0);
  if (above || complete(0, true) === complete(1, true)) return -1;
  // One word below the last value is no proof that the names stand below.
  return complete(0, true) ? 0 : all.length > 1 && all.slice(0, -1).every((i) => gaps[i + 1].file) ? -1 : 1;
}
/**
 * Everything a text says about checksums. listName: the file it came from, which can name the algorithm.
 *   entries   { hex, algorithms, name, caption, size, joined } in the order of the text. algorithms are the
 *             ones that can have made the value, the likeliest first. name is a file, kept as published;
 *             caption is a word that may be one. joined marks a second way to read the same digits.
 *   damaged   { name, digits }: lines of a list whose value is not complete
 *   why       if there is no entry: { algorithm } this page cannot compute, { digits } of a value, or { link } if a link is damaged
 *   share     how much of the text the entries explain, from 0 to 1
 */
export function readList(text, listName = "") {
  const entries = [], damaged = [], joined = [], labelled = new Set(), hint = algorithmOf(listName);
  let foreign = "", digits = 0, broken = false, heading = null, twin = "", files = false, sized = null, read = 0, all = 0;
  // Names on lines of their own: what stands in front of the first value, between two of them and behind the last one.
  // file and word: the last one there, at: its line, from: the first line with a name. top and bottom: the lines of the values below.
  const gaps = [{}];
  // The lines being read, the last one with nothing but the name of an algorithm, and which of the text's lines these are
  let line0 = -1, line1 = -1, labelAt = -1, places = [];
  /** Something new begins here. Whatever stands above belongs to the values above only. */
  const part = () => (gaps[gaps.length - 1].used && gaps.push({}), gaps[gaps.length - 1]);
  /** The name of a file, or a word that may be one. A word doesn't count beside a file. */
  function nameHere(what) {
    const gap = part();
    labelAt = -1;
    if (gap.file && !what.file) return;
    Object.assign(gap, what, { at: line0, from: (gap.file ? gap.from : what.file ? undefined : gap.from) ?? line0 });
  }
  /** A value with a name on its own line. What stands above it belongs to no value below. */
  function close() {
    const { used, file, word } = gaps[gaps.length - 1];
    if (used) gaps.push({}, {});
    else if (file || word) gaps.push({});
  }
  const result = () => ({ entries, damaged, share: all ? read / all : 0, why: entries.length ? null : foreign ? { algorithm: foreign } : digits ? { digits } : broken ? { link: true } : {} });
  if (text.length > MAX_LIST) return result();

  const named = (name, unsure = false) => (name && name.length <= MAX_NAME && !/^(?:-|\(?stdin\)?)$/i.test(name) ? { name: (/^https?:\/\//i.test(name) && addressed(name, true)[0]) || name, ...(unsure && /\s/.test(name) && { unsure }) } : {});
  const spoil = (name, value) => {
    const { length } = value.replace(/[^0-9a-z]/gi, "");
    damaged.push({ name, digits: length });
    digits = Math.max(digits, length);
  };
  /** A value that has fewer digits than its label says: { hex, label, more, size }. What follows without a label or a name of its own, and is no longer than size, is the rest of it. */
  let begun = null;
  function add(hex, label, more = {}) {
    if (begun && !label && !more.caption && hex.length <= begun.size && (!more.name || more.name === begun.more.name)) {
      const { label: told, more: first } = begun, whole = begun.hex + hex;
      begun = whole.length < told.digits ? { ...begun, hex: whole } : null;
      digits = Math.max(digits, whole.length);
      return void (whole.length === told.digits && add(whole, told, { ...more, ...first }));
    }
    begun = label?.able && label.digits > hex.length && !meant(label, hex.length) ? { hex, label, more, size: hex.length } : null;
    const possible = BY_LENGTH[hex.length], gap = gaps.length - 1;
    if (more.name || (more.caption && !more.near)) close();
    else {
      if (!gaps[gap].used) Object.assign(gaps[gap], { used: true, top: labelAt < 0 ? line0 : labelAt });
      gaps[gap].bottom = line1;
      more = { ...more, gap };
    }
    labelAt = -1;
    delete more.near;
    // The label on the line counts most, then a heading above it, then the name of the list.
    for (const told of [label && { ...label, sure: true }, heading, hint]) {
      const name = told && meant(told, hex.length);
      if (name && !Object.hasOwn(DIGITS, name)) return void (foreign ||= name);
      if (name) {
        entries.push({ hex: hex.toLowerCase(), algorithms: told.sure ? [name] : [name, ...possible.filter((other) => other !== name)], ...more });
        return void labelled.add(entries[entries.length - 1]);
      }
      // "SHA-256:" in front of 40 digits: the rest of them is missing.
      if (told?.sure && told !== hint && told.able && told.digits > hex.length) return void (digits = Math.max(digits, hex.length));
    }
    entries.push({ hex: hex.toLowerCase(), algorithms: possible, ...more });
  }

  /** "SHA256 (name) = digits", "SHA2-256(name)= digits". OpenBSD can write the value in base64. */
  function bsdLine([, escaped, word, rest, value]) {
    const [label] = algorithmsIn(word), name = escaped ? unescape(rest) : rest;
    if (!label) return false;
    const hex = HEX.test(value) ? value : fromBase64(value);
    if (isValue(hex) && meant(label, hex.length)) add(hex, label, named(name));
    else if (label.able) spoil(name, value);
    else foreign ||= label.name;
    return true;
  }
  /** "digits  name" and "digits *name". One space or a tab is less certain, because tables look like that too. */
  function gnuLine([line, escaped, value, space, beside], only) {
    const listed = space === "  " || space === " *", rest = sized(line) ? beside.replace(/^\d+ +/, "") : beside, name = escaped ? unescape(rest) : rest;
    if (!isValue(value)) {
      if (!listed || !isSpoilt(value)) return false;
      spoil(name, value);
      return true;
    }
    const words = rest.split(/\s+/), next = isValue(words[0]) && !(listed && /^\S+ \S/.test(rest));
    const label = isLabel(rest) && algorithmsIn(rest)[0], more = words.some(isValue);
    const labels = (more || !listed) && algorithmsIn(withoutFiles(rest.slice(0, NEARBY))).length > 0;
    // In a list of files, "sha256" is a file too. The same goes for "md5" beside a value that is too long for an MD5.
    if (label && !(listed && (files || (!meant(label, value.length) && label.digits < value.length)))) add(value, label);
    else if (labels) return false;
    else if (words.every(isValue)) {
      // A file can have a digest for a name. A single line of that kind is rather two values.
      const pair = listed && words.length === 1;
      if (pair) twin = rest;
      add(value, null, pair ? named(rest) : {});
      if (!pair) for (const word of words) add(word, null);
      if (!pair && words.every((word) => word.length === value.length)) joined.push({ hex: value + words.join("") });
    } else if (next || (only && isValue(words[words.length - 1]))) {
      const file = named(filesIn(rest).pop());
      for (const word of [value, ...words.filter(isValue)]) add(word, null, file);
    } else if (only && more) {
      // Several lines that were pasted as one
      let hex = value, parts = [];
      for (const word of [...words, value]) {
        if (!isValue(word)) parts.push(word);
        else {
          add(hex, null, named(parts.join(" ").replace(/^\*|[,;]$/g, "")));
          [hex, parts] = [word, []];
        }
      }
    } else if (listed) add(value, null, named(name));
    else if (more) return false;
    else {
      const file = !isFile(rest) || /[\t|]/.test(rest) ? cellIn(rest.split(/[\t|]/).map(bared)) || filesIn(rest)[0] : /^[-–:→] /.test(name) ? fileNear(name, true)[0] : name;
      add(value, null, file ? named(file) : { caption: bared(rest).slice(0, MAX_NAME) });
    }
    return true;
  }
  /** Labels, tables, attributes, sentences and several values beside each other */
  function anyLine(text) {
    // "[setup.exe](https://example.com/setup.exe)" is a file with its address.
    const line = straight(text.includes("](") ? text.replace(/\[([^\][]{1,255})\]\(([^()\s]{0,2048})\)/g, (all, name, address) => (isFile(name) || addressed(address, true)[0] === name ? name : all)) : text);
    const values = [], beside = [];
    let from = 0;
    for (const word of line.matchAll(WORD)) {
      const value = valueOf(line, word);
      if (value?.digits >= (value?.cut ? 8 : 20)) digits = Math.max(digits, value.digits);
      if (!value?.hex) continue;
      const gap = line.slice(from, word.index), label = value.label || labelBefore(gap);
      if (value.coded && !(label?.digits === value.hex.length && label.gap <= 4)) continue;
      beside.push(gap);
      values.push({ hex: value.hex, label });
      from = word.index + word[0].length;
    }
    if (!values.length) return false;
    const end = trimmed(line.slice(from));
    beside.push(end);
    // "eea2… (SHA3-256)": the label follows its value.
    if (!values[0].label) {
      const after = beside.slice(1).map((gap) => algorithmsIn(withoutFiles(gap.slice(0, 32)))[0]);
      if (values.every(({ hex }, i) => after[i] && meant(after[i], hex.length))) values.forEach((value, i) => (value.label = after[i]));
    }
    // The file stands before the values ("setup.exe: …"), after each of them, or at the end of the line.
    const front = bared(beside[0]), column = SIZE.test(front), words = column ? "" : front, [first, unsure] = fileNear(beside[0]);
    const each = beside.slice(1).map((gap) => fileNear(gap, true, column)[0]), last = /(?:…|\.\.\.)$/.test(end) ? "" : PATH.test(end) ? base(end) : each[each.length - 1];
    let name = first;
    const cell = [cellsIn(beside[0])[0], cellsIn(end, true)[0]].find((one) => one && !isLabel(one)) || "", after = values.length > 1 && each.every(Boolean), sole = values.length === 1 && !cell && (titled(words) || /^[-–:→*`"'\s]*([^-–:→*`"'\s][^\s`"']*)[`"']?$/.exec(end)?.[1]) || "";
    values.forEach(({ hex, label }, i) => {
      if (first && i) {
        // Values beside each other belong to the same file, unless something else stands between them.
        name = fileNear(beside[i])[0] || (saysMore(beside[i]) ? "" : name);
      }
      const file = first ? name : after ? each[i] : last;
      // A word without an ending can be a file too: "vmlinuz: eea2…", "eea2… - vmlinuz", "| vmlinuz | eea2… | 9725… |"
      const caption = !label && (sole || cell).slice(0, MAX_NAME);
      add(hex, label, file ? named(file, unsure && file === first) : caption ? { caption, near: true } : {});
    });
    return true;
  }
  /** A line of a CSV file. The name is a field of its own there, spaces included. */
  function quotedLine(line) {
    const fields = Array.from(line.matchAll(/"((?:[^"]|"")*)"/g), ([, field]) => field.replace(/""/g, '"').trim()), values = fields.filter(isValue);
    const name = fields.filter((field) => !isValue(field) && (PATH.test(field) || isFile(field))).pop();
    if (values.length !== 1 || !name) return false;
    add(values[0], algorithmsIn(fields.filter((field) => field !== name && !isValue(field)).join(" "))[0], named(base(name)));
    return true;
  }
  function readLine(line, only) {
    let m;
    if (QUOTED.test(line) && quotedLine(line)) return true;
    return ((m = BSD.exec(line)) && bsdLine(m))
      || ((m = /^(\\?)([0-9A-Za-z]{28,160})( [ *]|\s+\*?)(\S.*)$/s.exec(line)) && gnuLine(m, only))
      || (files && (m = unfilled(line)) && (spoil(m[1] ? unescape(m[3]) : m[3], m[2]), true))
      || anyLine(line);
  }

  // The name of one file must not bring in a value for another one.
  const list = summed(text);
  if (list) {
    sized = sizesIn(list.map(({ gnu }) => gnu?.[0] ?? ""));
    for (const { bsd, gnu, bare } of list) {
      if (bare) add(bare, null);
      else if (bsd) bsdLine(bsd);
      else {
        const [line, escaped, value, beside] = gnu, rest = sized(line) ? beside.replace(/^\d+ +/, "") : beside, name = escaped ? unescape(rest) : rest;
        if (isValue(value)) add(value, null, named(name));
        else spoil(name, value);
      }
    }
    all = read = list.length;
    return result();
  }

  // Links first: what comes after the # belongs together. A link means the same here as in the address of the page.
  let clean = text.replace(LINK, (link, at) => {
    const { sha256, size, name } = readLink(link.replace(/[.,;:/]{1,64}$/, "")) || {};
    const address = text.slice(Math.max(0, at - 2048), at).split(/[\s"'<>()]/).pop();
    if (sha256) add(sha256, { name: "SHA-256", digits: 64, able: true }, { ...named(name || addressed(address).pop() || filesIn(address).pop()), ...(size !== null && { size }) });
    else broken = true;
    return " ";
  });
  if (clean !== text) all = read = 1;
  clean = clean.replace(CUT_LINK, () => {
    broken = true;
    return " ";
  });
  clean = withoutGpg(unsigned(clean), (hex, label, name, sure) => {
    add(hex, label, sure ? named(name) : { caption: name });
    all++;
    read++;
  });
  if (clean.search(UNSEEN) >= 0) clean = clean.replace(HIDDEN, (run) => run.replace(UNSEEN, ""));
  const brief = clean.length <= SHORT;
  clean = clean.replace(LONG_PATH, (path) => path.replace(/\r?\n {12}/g, ""));
  if (brief) clean = ungroup(clean);
  const lines = clean.split(NEWLINE).map(trimmed).filter((line, i) => line && places.push(i));
  files = lines.some((line) => /^\\?[0-9a-f]{28,160} [ *]\S/i.test(line) && !isLabel(line.replace(/^\S+ [ *]/, "")));
  sized = sizesIn(lines);
  for (let i = 0, next = 0; i < lines.length; i++) {
    let line = lines[i];
    line0 = line1 = i;
    const remark = /^[#;]/.test(line);
    if (!remark) {
      all++;
      if (brief && i >= next) {
        const cut = cutValue(lines, i, heading);
        next = i + cut.block;
        if (cut.sure) {
          line = cut.line;
          line1 = i += cut.used - 1;
        } else if (cut.hex) joined.push({ hex: cut.hex, of: entries.length });
      }
      // Whatever is worth reading has at least eight characters.
      if (line.length > 7 && readLine(line, lines.length === 1)) {
        read++;
        continue;
      }
      // Groups that don't add up to a value
      const loose = line.length > 19 && /^[0-9a-f][0-9a-f\s:.-]{19,512}$/i.test(line) ? line.replace(/[^0-9a-f]/gi, "").length : 0;
      if (loose >= 20) digits = Math.max(digits, loose);
      // PowerShell's Format-List writes the path below the digits.
      const path = /^path\s*:\s*(\S.*)$/i.exec(line)?.[1], entry = entries[entries.length - 1];
      const { file, word } = gaps[entry?.gap] || {};
      if (path && entry && !entry.name && (!(file || word) || PATH.test(path))) {
        delete entry.caption;
        delete entry.gap;
        Object.assign(entry, named(base(path)));
        read++;
        continue;
      }
    }
    begun = null;
    line = straight(line);
    // A heading says how the values below it were made: "SHA3-384", "SHA256 hash of setup.exe:".
    const frame = FRAME.test(line), told = !frame && line.length > 1 && line.length <= 200 ? algorithmsIn(withoutFiles(line)) : [];
    if (told.length === 1 && (told[0].able || line.length <= 60)) {
      heading = { ...told[0], sure: !told[0].able };
      const file = fileBeside(line) || filesIn(line).pop(), more = bared(line.replace(ALGORITHM, " ").replace(SAID, "$1")), word = PATH.test(more) ? base(more) : more;
      if (file) nameHere({ file, unsure: true });
      // "SHA256 hash of vmlinuz:"
      else if (saysMore(line)) /^\S+$/.test(word) ? nameHere({ word }) : part();
      else labelAt = i;
      if (!remark) read++;
    } else if (told.length) {
      // The head of a table: "| File | MD5 | SHA-256 |"
      heading = null;
      if (!remark && /[\t|;,]/.test(line)) read++;
    } else if (frame) read += remark ? 0 : 1;
    else if (line.length <= 255) {
      // "# setup.exe", and "==> setup.exe.sha256 <==" of the command head. In a table, the file has a cell of its own.
      const own = line.replace(/^(?:[#;]+|==> )|(?: <==)$/g, ""), name = addressed(line)[0] || (own.includes("\t") && cellIn(own.split("\t").map(bared))) || base(titled(own)), above = gaps[gaps.length - 1].file || gaps[gaps.length - 1].word;
      // The signature of a file doesn't take its place, and "setup.exe.sha256" stands for its file.
      if (above && name.replace(SIGNATURE, "") === above) read += remark ? 0 : 1;
      else if (isFile(name)) nameHere({ file: fileOf(name) || name, unsure: bared(own).startsWith(name), lines: remark ? 0 : 1 });
      // "vmlinuz", "File: tool-linux-amd64": a file as well, or the title of a part
      else if (!remark && (!/[:=]./.test(line) || FILE_LABEL.test(line))) {
        const word = titled(own);
        if (/^\S+$/.test(word) && /[\p{L}\p{N}]/u.test(word)) nameHere({ word, lines: 1 });
        else part();
      }
    }
  }

  // The number of a commit and the fingerprint of a key have 40 digits like a SHA-1. Beside a value that is called a checksum, they are none.
  const isOther = (entry) => labelled.size > 0 && !labelled.has(entry) && !entry.name && entry.hex.length === 40;
  const alone = entries.filter(({ gap }) => gap !== undefined), side = sideOf(gaps, new Set((alone.every(isOther) ? alone : alone.filter((entry) => !isOther(entry))).map(({ gap }) => gap)), places);
  const beside = alone.map(({ gap }) => (side < 0 ? {} : gaps[gap + side] || {}));
  // Without any real file name, single words are no proof of a list.
  for (const { lines = 0 } of beside.some(({ file }) => file) ? new Set(beside) : []) read += lines;
  alone.forEach((entry, i) => {
    const { file, word, unsure } = beside[i];
    if (file) Object.assign(entry, named(file, unsure));
    if (file) delete entry.caption;
    else if (word) entry.caption ||= word;
    delete entry.gap;
  });

  // "digits  digits" on the only line: both are values. In a list, the second one is the name of a file.
  if (twin && entries.length === 1) {
    if (twin.length === entries[0].hex.length) joined.push({ hex: entries[0].hex + twin });
    delete entries[0].name;
    add(twin, null);
  }
  for (const pieces of joined) pieces.name = entries[pieces.of]?.name;
  const kept = entries.filter((entry) => !isOther(entry));
  kept.forEach((entry, i) => (entries[i] = entry));
  entries.length = kept.length;
  // Beside real file names, a word without an ending ("vmlinuz") is a file as well.
  if (entries.some(({ name }) => name) && entries.every(({ name, caption }) => name || caption)) {
    for (const entry of entries) {
      entry.name ||= entry.caption;
      delete entry.caption;
    }
  }
  const known = new Set(entries.map(({ hex }) => hex));
  for (const { hex: digits, name } of joined) {
    const hex = digits.toLowerCase();
    if (!isValue(hex) || known.has(hex)) continue;
    entries.push({ hex, algorithms: BY_LENGTH[hex.length], ...(name && { name }), joined: true });
    known.add(hex);
  }
  return result();
}
export const readChecksums = (text) => readList(text).entries;

// ---- which value belongs to which file ----
/** Puts together what has the same key. */
function collect(all, keyOf) {
  const found = new Map();
  for (const one of all) {
    const key = keyOf(one);
    if (found.has(key)) found.get(key).push(one);
    else found.set(key, [one]);
  }
  return found;
}
/** 0 for the strongest. A value counts as what its likeliest algorithm is worth. */
export const rank = (entry) => STRENGTH.indexOf(entry.algorithms[0]);
/** Those of the strongest algorithm given. Another reading of the same digits is tried too. */
export function strongest(entries) {
  const best = entries.reduce((least, entry) => (entry.joined ? least : Math.min(least, rank(entry))), Infinity);
  return entries.filter((entry) => entry.joined || rank(entry) === best);
}
/** The values that count, each of them once. */
export function decisive(entries) {
  const seen = new Set();
  return strongest(entries).filter(({ hex }) => !seen.has(hex) && seen.add(hex));
}
/** Returns a test: is an entry among the strongest of those with its name, and can it stand for a file with another name? However many entries are asked about, the list is read once. */
export function leaders(entries) {
  const best = new Map(), key = ({ name, caption }) => plainName(name || caption || "");
  for (const entry of entries) best.set(key(entry), Math.min(best.get(key(entry)) ?? Infinity, rank(entry)));
  return (entry) => !entry.doubt && rank(entry) === best.get(key(entry));
}
const nameOf = ({ name, caption }) => name || caption || "";
/** What is sure of such a name: "?stanbul.zip". Its case is changed afterwards, because "İ" becomes two characters in small letters. */
const lossy = (path) => plain(path).replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/[^\x20-\x7E]+/g, "?");
/** The name of a line whose letters are lost, or only guessed, as it was read without them. Otherwise nothing. */
const lostOf = (line) => line.lost ?? (nameOf(line).includes("\uFFFD") ? nameOf(line) : "");
/**
 * Returns a function: the lines that name a file. Those with its name come first, then its name in other letters, then
 * its name with or without a copy number. "photo (1).jpg" and "photo (2).jpg": such a list counts its files, so another
 * number is another file there and no second download. Last come names with other words in front, if the text doesn't
 * show where the name begins: "Download setup.exe". However many files are asked about, the list is read once.
 */
function finder(lines) {
  const named = lines.filter((line) => nameOf(line) && line.doubt !== "path"), [same, anyCase, alike] = [plainName, bareName, loosely].map((keyOf) => collect(named, (line) => keyOf(nameOf(line))));
  // A list in an old Windows encoding has lost its accented letters. The rest of the name still tells which file it means.
  const spoilt = collect(named.filter(lostOf), (line) => bareName(lossy(lostOf(line))));
  const only = new Map(), longer = [];
  for (const line of named) {
    const name = line.unsure && !line.doubt ? bareName(nameOf(line)) : "";
    for (let at = name.length, n = 0; n < 16 && (at = name.lastIndexOf(" ", at - 1)) > 0; n++) longer.push([name.slice(at + 1), line]);
  }
  const behind = collect(longer, ([name]) => name);
  for (const [key, some] of alike) {
    const names = new Set(some.map((line) => bareName(nameOf(line))));
    if (names.size === 1) only.set(key, [...names][0]);
  }
  return (fileName) => {
    const bare = bareName(fileName), original = withoutCopy(bare), rest = spoilt.size ? bareName(lossy(fileName)) : "";
    return same.get(plainName(fileName)) || anyCase.get(bare) || (only.get(original) === original && alike.get(original)) || (only.has(bare) && alike.get(bare)) || spoilt.get(rest) || spoilt.get(withoutCopy(rest)) || (behind.get(bare) || behind.get(original) || []).map(([, line]) => line);
  };
}
const finders = new WeakMap();
/** The lines of a list that name a file, damaged ones included. A list never changes, so its lines are sorted once. */
function find(list, fileName) {
  if (!finders.has(list)) finders.set(list, finder([...list.entries, ...(list.damaged || [])]));
  return finders.get(list)(fileName);
}
/** Whether a list names one of the files */
export const namesOne = (list, fileNames) => fileNames.some((name) => find(list, name).length > 0);
/** The files a list names. The same name in two folders is one file here, because a download has no folder. */
export const filesNamed = ({ entries, damaged = [] }) => new Set([...entries, ...damaged].filter(({ name }) => name).map(({ name }) => plainName(name)));
/**
 * The values that decide about one file: { listed, damaged, entries }. If no more than one file is named, everything
 * is about the file at hand, whatever it is called. Otherwise the name decides. listed is false if only other
 * files are named: then nothing but the contents can tell, and a value without a name can belong to any file.
 * damaged: the list names the file, but without a usable value.
 */
export function valuesFor(list, fileName) {
  const lines = find(list, fileName), mine = lines.filter(({ hex }) => hex);
  const pool = filesNamed(list).size < 2 && !mine.some(({ caption }) => caption) ? list.entries.filter((entry) => !entry.doubt || mine.includes(entry)) : mine;
  return { listed: pool.length > 0, damaged: !pool.length && lines.length > 0, entries: decisive(pool) };
}
/** How many digits differ. One or two usually mean a typing mistake, never a changed file. */
export function distance(a, b) {
  let count = Math.abs(a.length - b.length);
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) count++;
  return count;
}

// ---- lists as files ----
/** A list that sha256sum -c, shasum -c and this page can check. */
export function writeChecksums(rows) {
  return rows.map(({ sha256, path }) => {
    const escaped = path.replace(/[\\\n\r]/g, (c) => ({ "\\": "\\\\", "\n": "\\n", "\r": "\\r" })[c]);
    return `${escaped === path ? "" : "\\"}${sha256}  ${escaped}\n`;
  }).join("");
}

const KIND = "sha(?:2-?|3-?)?-?(?:1|224|256|384|512)?(?:sums?)?|shasums?(?:1|224|256|384|512)?|md5(?:sums?)?|b[23]sums?|blake[23]b?(?:sums?)?|(?:file-?)?hash(?:es)?|checksums?|digests?";
const LIST_NAME = new RegExp(`(?:^|[._-])(?:${KIND}|signatures)(?:[._-]|$)|\\.b[23]$`, "i"), SIDECAR = new RegExp(`\\.(?:${KIND}|b[23])$`, "i");
/** Programs, packages, pictures, signatures and source files: "md5.c", "sha256_test.go" */
const NEVER_LIST = /\.(?:exe|msi|dmg|iso|zip|gz|xz|bz2|zst|7z|jar|pdf|png|jpe?g|svg|sig|gpg|sign|minisig|sigstore|json|pem|crt|[cm]?[jt]sx?|py|[ch]|cc|cpp|cxx|hh|hpp|cs|go|rs|java|kt|swift|m|mm|rb|php|pl|pm|lua|r|jl|zig|nim|dart|scala|hs|ml|ex|exs|erl|pas|vb|fs|asm|s|sh|bash|zsh|fish|ps1|bat|cmd|html?|css|scss|vue|sql|o|obj|so|dll|class)$/i;
const stem = (listName) => withoutCopy(base(listName)).replace(/\.(?:txt|asc)$/i, "");
/** Whether a file is probably a list of checksums rather than something to be checked. */
export const isChecksumFile = (name, size) => size > 0 && size <= MAX_LIST && LIST_NAME.test(withoutCopy(name)) && !NEVER_LIST.test(name);
/**
 * Whether a text really is a list. Nearly all of it has to be explained by its values, unless the file is called like
 * a list (told): then an introduction or a line nobody can read changes nothing. The name alone never decides.
 */
export function isList({ entries, damaged, share }, { told = false } = {}) {
  const n = entries.length + damaged.length, named = damaged.length > 0 || entries.some(({ name }) => name);
  if (told && n) return named || share >= 0.2;
  return n > 0 && share >= 0.9 && (named || n === new Set(entries.map(({ hex }) => hex.length)).size);
}

/**
 * B3SUMS holds BLAKE3 values, although nothing inside the file says so. "tool-b3821.zip.sha256" does not.
 * "sha256" in full leaves no doubt. "b3" can mean something else, so the other algorithms are tried as well.
 */
function algorithmOf(listName) {
  const kinds = "b[23]|blake2b|blake3|sha-?3-?(?:256|512)|sha-?(?:2-?)?(?:1|224|256|384|512)|md5", name = stem(listName);
  const word = new RegExp(`(?:^|[._-])(${kinds})(?:sums?)?$`, "i").exec(name)?.[1] || new RegExp(`(?:^|[._-])(${kinds})sums?(?:[._-]|$)`, "i").exec(name)?.[1];
  return word ? { ...algorithmsIn(word)[0], sure: word.length > 2 } : null;
}
/** "tool.zip.sha256" is the list of tool.zip. A list for many files has no such name. */
export function fileOf(listName) {
  const name = stem(listName), file = name.replace(SIDECAR, "");
  return file === name ? "" : file;
}

/**
 * Pairs the lines of a list with the files at hand. Outside a folder, every file gets the lines it would get alone:
 * neither the other files nor their order make a difference. If several lines have its name, as "linux/tool.zip" and
 * "mac/tool.zip" do, it gets all their values and its contents decide. In a folder the path comes first: every line
 * stands for a place of its own, and a line with a subfolder means no other place. A file that has been renamed or
 * moved is found later, by its contents.
 * files: [{ path, place, step }]. place: the name on the list a file was chosen for, "" if it is for none of them.
 * step: files of the same step were chosen together. loose: the files come one by one, for a list that describes a folder.
 * Rows: { path, line, several, expected: [entries] or null, damaged: true or absent, file or null, renamed }. Rows
 * with the same line have the same values, and several is true if they come from more than one line. renamed is what
 * the list says, if the file lies in another place or its name is another one.
 */
export function pairWithList({ entries, damaged = [] }, files, { folder = false, loose = !folder } = {}) {
  const lines = new Map();
  for (const entry of entries) {
    const path = entry.name || (!folder && entry.caption), key = path && tidy(path);
    if (!path) continue;
    // Several algorithms for one file are one row. A word that only may be a name counts if a file is called like that.
    if (!lines.has(key)) lines.set(key, { path, line: key, expected: [], word: true, unsure: false, lost: entry.lost, doubt: entry.doubt });
    const line = lines.get(key);
    line.expected.push(entry);
    line.word &&= !entry.name;
    line.unsure ||= Boolean(entry.unsure);
  }
  for (const { name, lost } of damaged) if (!lines.has(tidy(name))) lines.set(tidy(name), { path: name, line: tidy(name), expected: null, damaged: true, lost });
  const rows = new Map(), left = new Set(files), open = new Set(lines.keys()), pair = folder ? pairPlaces : pairNames;
  pair([...lines].map(([name, { unsure, lost, doubt }]) => ({ name, unsure, lost, doubt })), files, loose, (paths, found, how) => {
    const { path, damaged } = lines.get(paths[0]), expected = paths.flatMap((one) => lines.get(one).expected || []), several = paths.length > 1;
    rows.set(paths[0], [...(rows.get(paths[0]) || []), ...found.map((file) => {
      const chosen = file.place !== undefined && !means(file.place, file.path), differs = folder ? tidy(path) !== tidy(file.path) : bareName(path) !== bareName(file.path);
      const renamed = !several && differs && (chosen || how === "elsewhere");
      // The path on the list tells more than the name of the file, but it must not stand for a file with another name.
      const listed = !several && !renamed && how !== "broken" && (folder || fileName(path) === fileName(file.path));
      return { path: listed ? path : file.path, line: paths.join("\0"), ...(several && { several }), ...(expected.length ? { expected } : { expected: null, damaged }), file, ...(renamed && { renamed: path }) };
    })]);
    for (const file of found) left.delete(file);
    for (const path of paths) open.delete(path);
  });
  return [
    ...[...lines].flatMap(([key, { word, unsure, lost, doubt, ...line }]) => [...(rows.get(key) || []), ...(open.has(key) && !word ? [{ ...line, file: null }] : [])]),
    ...[...left].map((file) => ({ path: file.path, expected: null, file })),
  ];
}
/** Files that were chosen one by one. put(paths of the lines, files, how): "elsewhere" if they can have another name, or "broken" if letters are lost in the names on the list. */
function pairNames(lines, files, loose, put) {
  const linesOf = finder(lines), spoilt = new Set(lines.filter(lostOf).map(({ name }) => name));
  for (const [key, found] of collect(files, ({ path, place = path }) => linesOf(place).map(({ name }) => name).join("\0"))) {
    if (!key) continue;
    const named = key.split("\0"), broken = named.some((name) => spoilt.has(name) && !found.every(({ path, place = path }) => sameName(place, name)));
    // Nobody guesses which of two files such a name means.
    if (!broken || found.length === 1) put(named, found, broken ? "broken" : "elsewhere");
  }
}
/** The files of a folder. how: "" if a file is in its place, otherwise as above. */
function pairPlaces(lines, files, loose, put) {
  const paths = lines.map(({ name }) => name), left = new Set(files), open = new Set(paths);
  // Only one side may begin with the name of the folder: "release/a.txt" on the list, "a.txt" here.
  const inside = (some) => {
    const top = `${plain(some[0] || "").split("/")[0]}/`;
    return some.every((path) => plain(path).startsWith(top)) ? (path) => plain(path).slice(top.length) : () => "";
  };
  const free = files.filter(({ place }) => place === undefined), tops = new Map([...collect(free, ({ step = 0 }) => step)].map(([step, some]) => [step, inside(some.map(({ path }) => path))]));
  const own = (keyOf) => ({ path, place = path }) => keyOf(place), inTop = ({ path, place, step = 0 }) => (place === undefined ? tops.get(step)(path) : "");
  // "MISMATCH build/lib.zip" counts for no other place, not even in a loose list.
  const vague = new Set(lines.filter(({ doubt }) => doubt === "path").map(({ name }) => name)), anyCase = (path) => plain(path).toLowerCase(), byName = (keyOf) => (path) => ((loose && !vague.has(path)) || !path.includes("/") ? keyOf(path) : `\0${path}`);
  const names = collect(paths, loosely), counted = (path) => new Set(names.get(loosely(path)).map(bareName)).size > 1;
  const steps = [
    [tidy, own(tidy), ""], [plain, own(plain), ""], [inside(paths), own(plain), ""], [plain, inTop, ""], [anyCase, own(anyCase), "elsewhere"], [byName(plainName), own(plainName), "elsewhere"],
    [byName(bareName), own(bareName), "elsewhere"], [byName(bareName), own(loosely), "elsewhere", counted], [byName(loosely), own(bareName), "elsewhere", counted],
  ];
  const lost = new Map(lines.filter(lostOf).map((line) => [line.name, lostOf(line)])), sure = (keyOf) => (path) => keyOf(lossy(path));
  const spoilt = (keyOf) => (path) => (lost.has(path) ? sure(keyOf)(lost.get(path)) : "");
  if (lost.size) steps.push([spoilt(anyCase), own(sure(anyCase)), "broken"], [spoilt(byName(bareName)), own(sure(loosely)), "broken"]);
  for (const [listed, here, how, unless = () => false] of steps) {
    const wanted = collect(open, listed);
    for (const [key, found] of collect(left, here)) {
      const fits = (key && wanted.get(key)) || [];
      // Nobody guesses which place in a folder is meant, or which letters are lost.
      if (fits.length !== 1 || found.length > 1 || unless(fits[0])) continue;
      put(fits, found, how);
      left.delete(found[0]);
      open.delete(fits[0]);
    }
  }
}
/**
 * Files that are added to a list which has been checked. A new file takes the place of the old one with its name, and of
 * those that didn't match the same line. All files that are left are paired with the list again, so the order in which
 * they came makes no difference.
 * rows: what pairWithList() has returned, with the state of each row. instead: the row a new file was chosen for.
 * The files get two marks. added: it is one of the new ones. wrong: it is an old one that didn't match, so a new one with
 * another name can still replace it.
 */
export function addFiles(list, rows, files, { folder = false, instead = null } = {}) {
  // For a folder, only the name of a single file can tell which place it is for.
  const single = folder && !files.some(({ path }) => tidy(path).includes("/")), here = rows.filter(({ file }) => file);
  const named = collect(here, ({ file }) => tidy(file.path)), lines = collect(here, ({ line }) => line), successors = new Map(instead ? [[instead, files[0]]] : []), places = new Map();
  const wrong = ({ state }) => state !== "match" && state !== "waiting";
  // "2024/photo.jpg" and "2025/photo.jpg": the right file of one place stays as long as the other place needs its own.
  const open = new Set(single ? rows.filter(wrong).map(({ path }) => fileName(path)) : []);
  for (const { file, line } of pairWithList(list, files, { folder, loose: !folder || single })) {
    if (!file) continue;
    const same = instead || file.place !== undefined ? [] : named.get(tidy(file.path)) || [], bad = same.filter(wrong), rivals = line === undefined ? [] : lines.get(line) || [];
    // A whole folder brings every place anew. A single file doesn't take a place that has the right file already.
    const right = rivals.filter((row) => !wrong(row) && !row.renamed && !same.includes(row)), beaten = [...rivals.filter(wrong), ...(folder && !single ? right : [])];
    if (single && file.place === undefined) places.set(file, right.length ? "" : line ?? "");
    for (const row of [...(bad.length ? bad : open.has(fileName(file.path)) ? [] : same), ...beaten]) if (!successors.has(row)) successors.set(row, file);
  }
  const fresh = new Set(files), next = [];
  // A new file stands where the old one stood.
  for (const row of here) {
    const file = successors.get(row);
    if (!file) next.push({ ...row.file, added: false, wrong: wrong(row) });
    else if (fresh.delete(file)) next.push(file);
  }
  return [...next, ...fresh].map((file) => (file.added === false ? file : { ...file, ...(places.has(file) && { place: places.get(file) }), added: true, wrong: false }));
}

// ---- verification links ----
const MAX_LABEL = 120;
const isSize = (text) => /^\d{1,16}$/.test(text) && Number.isSafeInteger(Number(text));
// Shown as text only, in quotation marks. Characters that could reorder or hide a part of the name, or end
// the quotation, are removed.
const cleanName = (name) => [...name.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}"“”„‟«»「」『』]/gu, "").trim()].slice(0, MAX_LABEL).join("");
/** #sha256=<64 digits>&size=<bytes>&name=<file name>. The part after # never leaves the browser. */
export function writeLink(address, { sha256, size, name = "" }) {
  const url = new URL(address);
  url.search = "";
  const label = [...name].slice(0, MAX_LABEL).join("").replace(/[\uD800-\uDFFF]/gu, "\uFFFD");
  const encoded = encodeURIComponent(label).replace(/[()'*!]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  url.hash = [`sha256=${sha256}`, Number.isSafeInteger(size) && `size=${size}`, encoded && `name=${encoded}`].filter(Boolean).join("&");
  return url.href;
}
/**
 * Reads the end of an address: null if it is no verification link, { invalid } if its value is damaged.
 * arrive.js has to recognise the same links, because it chooses the headline before this file is loaded.
 */
export function readLink(fragment) {
  if (!/^#?(?:[^#]*&)?sha256=/i.test(fragment)) return null;
  const pairs = [...new URLSearchParams(fragment.replace(/^#/, "").split("#")[0].slice(0, 65536).replace(/\+/g, "%2B"))];
  const all = (key) => pairs.filter(([name]) => name.toLowerCase() === key).map(([, value]) => value), [size = ""] = all("size");
  const [sha256, ...more] = all("sha256").map((value) => /^\s*([0-9a-f]{64})(?![0-9a-z])/i.exec(value)?.[1].toLowerCase());
  return sha256 && !more.length ? { sha256, size: isSize(size) ? Number(size) : null, name: cleanName(all("name")[0] || "") } : { invalid: true };
}
