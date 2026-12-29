/*
 * The reports this page has saved, read again: which values their files had, or should have had.
 *
 * A report on a file that didn't match holds two values: the publisher's and the file's own, which is the wrong one. Read
 * like any other list, it would vouch for the wrong file. So only readReport() may read a report, even after a mail
 * program has quoted it, wrapped its lines or lost the first one. Where a copy leaves a doubt, it vouches for nothing.
 *
 * Texts come from outside, so every pattern takes time in proportion to their length, and none looks behind itself.
 */
import { DIGITS, isList, MAX_LIST, MAX_NAME, readChecksums, readList } from "./checksum.mjs?v=36480407";
import { inDoubt, refusal } from "./refusal.mjs?v=21515d80";

// ---- the words of a report ----
/** What the page writes in its seven languages. tests/saved-report.test.mjs compares these words with the copy of the page. */
export const WORDS = {
  expected: ["Expected checksum", "Beklenen değer", "Erwartete Prüfsumme", "Empreinte attendue", "Suma de verificación esperada", "预期校验值", "القيمة المتوقعة"],
  actual: ["This file’s checksum", "Bu dosyanın değeri", "Prüfsumme dieser Datei", "Empreinte de ce fichier", "Suma de verificación de este archivo", "实际校验值", "قيمة هذا الملف"],
  match: ["Matches", "Eşleşiyor", "Stimmt überein", "Identique", "Coincide", "匹配", "مطابق"],
  mismatch: ["Doesn’t match", "Eşleşmiyor", "Weicht ab", "Différent", "No coincide", "不匹配", "غير مطابق"],
  other: [
    "Incomplete checksum", "Missing", "Not on the list", "Unreadable", "Waiting", "Haneler eksik", "Eksik", "Listede yok", "Okunamadı", "Bekliyor",
    "Wert unvollständig", "Fehlt", "Nicht in der Liste", "Nicht lesbar", "Wartet", "Empreinte incomplète", "Manquant", "Hors liste", "Illisible", "En attente",
    "Suma incompleta", "Falta", "Fuera de la lista", "No se pudo leer", "Pendiente", "校验值不完整", "缺失", "不在清单中", "无法读取", "等待中",
    "قيمة ناقصة", "مفقود", "ليس في القائمة", "تعذّرت قراءته", "في الانتظار",
  ],
  size: ["Size", "Boyut", "Größe", "Taille", "Tamaño", "大小", "الحجم"],
  created: ["Created", "Oluşturuldu", "Erstellt am", "Créé le", "Creado el", "生成时间", "تاريخ الإنشاء"],
  // The last line of a report on one file begins like this.
  note: [
    "A match shows that the file hasn’t changed", "Eşleşme, dosyanın değişmediğini gösterir", "Eine Übereinstimmung zeigt, dass sich die Datei nicht geändert hat", "Une empreinte qui correspond montre que le fichier n’a pas changé",
    "Si la suma de verificación coincide, el archivo no ha cambiado", "校验值匹配，只表示文件没有变", "يدلّ التطابق على أن الملف لم يتغيّر",
  ],
};
// An old encoding turns "ü" into "?" or "Ã¼", and some people write "ue" or "u". The other letters of a word still tell which one it was.
const INSTEAD = { ä: "ae", ö: "oe", ü: "ue", ß: "ss|s", ı: "i", "’": "'" };
const spelled = (words) => (/[a-z]{3}/i.test(words) ? words.replace(/[^\0-\x7F]/g, (c) => `(?:${c}|${INSTEAD[c] || c.normalize("NFD")[0]}|${c.normalize("NFD")[0]}|[^\\0-\\x7F]{1,3}|[?_\\s]{1,3})?`) : words).replace(/ /g, "[\\s>|]{0,8}");
const any = (list) => list.map(spelled).join("|"), COLON = "[\\s?]?[:：][\\s?]*";
const LABELLED = [...WORDS.expected, ...WORDS.actual], STATES = [...WORDS.match, ...WORDS.mismatch, ...WORDS.other];
/** What is left on a line when a mail program breaks a label: "Expected", "Expected checksum" */
const BEGUN = new RegExp(`^(?:${any([...LABELLED, ...[...LABELLED, ...STATES].flatMap((words) => words.split(" ").slice(1).map((_, i) => words.split(" ").slice(0, i + 1).join(" ")))])})$`, "iu");
/** "Expected checksum (SHA-256): …" and "This file’s checksum (SHA-256): …". On the screen, the digits stand below. */
const KINDS = Object.keys(DIGITS).join("|"), SAYS = `(?:(${any(WORDS.expected)})|${any(WORDS.actual)})\\s{0,8}[(（]\\s?(${KINDS})\\s?[)）]`;
const LABEL = new RegExp(`^${SAYS}(?:(${COLON})|$)(.*)$`, "iu"), LABELS = new RegExp(`${SAYS}(?:${COLON}([0-9a-f]{32,128})(?![0-9a-z]))?`, "giu");
/** One file of a list. Tabs part its state, its value and its name, unless somebody has made blanks of them. */
const STATE = new RegExp(`^(?:(${any(WORDS.match)})|(${any(WORDS.mismatch)})|${any(WORDS.other)})(?:${COLON}|\\s+(?=[0-9a-f]{64}))`, "iu");
const ROW = /^([^\t]{1,60}\t)?(?:([0-9a-f]{64})|[?\u2013\u2014-]{1,3}|[^\0-\x7F]{1,3})\t(.+)$/i, BEHIND = /^(?:([0-9a-f]{64})|\S{1,3})(?:\t(.+)|\s+(\S.*))?$/i, BARE = /^()([0-9a-f]{64})\s+(\S.*)$/i, LONE = /^[0-9a-f]{64}$/i;
/** "Size: 15 bytes", "Size (bytes): 15" and the "5 B" of version 1. The line above is the name of the file, whatever it looks like. */
const SIZE = new RegExp(`^(?:(?:${any(WORDS.size)})(?:\\s?[(（][^()（）]{1,16}[)）])?${COLON}\\p{Nd}|\\d+ B$)`, "iu");
/** The value of a file. Version 1 wrote "SHA-256 fingerprint: …" in every language, and "SHA-256 …" for two files. On the screen, the digits stand below. */
const VALUE = new RegExp(`^(?:SHA-256(?: fingerprint|-Fingerabdruck| 指纹)?|(?:Empreinte|Huella|بصمة) SHA-256|Dosya parmak izi \\(SHA-256\\))(?:(${COLON})|\\s|$)([0-9a-f]{0,64})$`, "i");
// Read in a wrong encoding, a text file begins with "ï»¿Atelance Verify" or even "锘緼telance Verify".
const NAMED = "(?:[^\\p{L}\\p{N}]|[^\\0-\\x7F]){0,12}A?telance Verify[^\\p{L}\\p{N}]{0,12}", TITLE = new RegExp(`^${NAMED}$`, "iu"), CREATED = new RegExp(`^(?:${any(WORDS.created)})(?:${COLON})?(?!.{0,40}\\d{4}-\\d).{0,40}\\d{4}.{0,40}\\d`, "iu");
/**
 * What only a report on a file that failed says: "This file’s checksum (SHA-256)". In a text that was copied from a PDF,
 * the words of an Arabic line can stand in the opposite order, and so can their letters or the parts of "SHA-256".
 */
const TURNED = WORDS.actual.slice(-1).flatMap((words) => [words.split(" ").reverse().join(" "), [...words].reverse().join("")]);
const HASH = "(?:MD|SHA|BLAKE)", BETWEEN = "(?:[^\\p{L}]|b){0,12}(?:[0-9a-f]{32,128}(?:[^\\p{L}]|b){0,12})?";
const FAILED = new RegExp(`(?:${any([...WORDS.actual, ...TURNED])})${BETWEEN}${HASH}|${HASH}${BETWEEN}(?:${any(TURNED)})`, "giu");
/**
 * A label or a row whose letters are lost, such as "?????? (SHA-256): …", or read in a wrong encoding: "é¢„æœŸæ ¡éªŒå€¼（SHA-256）".
 * One such value can come from anywhere. Of two, one can be that of a file that failed, and nobody can tell which.
 */
const LOST = new RegExp(`^[?_:：\\s\\uFFFD\\u0080-\\u00BF\\u2010-\\u203A\\u20AC\\u2122\\u02C6\\u02DCØÙÚÛäåæçèéïƒŠŒŽšœžŸ]{3,80}(?:[(（]?\\s?(?:${KINDS.replaceAll("-", "-(?:[?_]|[^\\0-\\x7F]){0,3}")})(?:[^\\p{L}\\p{N}]|[^\\0-\\x7F]){1,30}([0-9a-f]{8})|([0-9a-f]{8})[0-9a-f]{56}\\s+\\S)`, "gimu");
const isLost = (text) => new Set(Array.from(text.matchAll(LOST), ([, label, row]) => (label || row).toLowerCase())).size > 1;
/** The title with a date below it, in any language, a whole report on one line, and the row of a file that didn't match */
const DATED = new RegExp(`^${NAMED}$(?:\\n.{0,200}){0,2}\\n.{0,80}\\d{4}\\D.{0,40}\\d\\d?[:.]\\d\\d`, "imu"), ONE_LINE = new RegExp(`telance Verify\\s.{0,80}(?:${any(WORDS.created)})`, "iu"), STATED = new RegExp(`^[^\\p{L}\\p{N}]{0,12}(?:\\d{1,3}[.)]\\s{0,4})?(?:${any(WORDS.mismatch)})(?:${COLON}|\\s+)[0-9a-f]{64}(?![0-9a-z])`, "imu");
const NOTE = new RegExp(any(WORDS.note), "iu");
/** A row in the form of a report, with a word that no report has: "Changed: 9f86… offer.pdf" */
const UNKNOWN = /^[^\d\t=]{1,40}[:：\s]\s*[0-9a-f]{64}\s+\S/i;
/** A JSON report, or a piece of one that says how its files were checked */
const QUOTE = `["“”„]`, IS = `${QUOTE}[\\s>|]{0,12}:[\\s>|]{0,12}`, JSON_SIGN = new RegExp(`${QUOTE}(?:schema_version${IS}${QUOTE}verify-|verification${IS}\\{[\\s>|]{0,12}${QUOTE}algorithm${QUOTE}|status${IS}${QUOTE}mismatch${QUOTE}|match${IS}false|(?:mismatch|not_listed|not_checked)${IS}\\d|text_checked${QUOTE}|test_status${QUOTE})`);
const JSON_FAILED = new RegExp(`${QUOTE}(?:status${IS}${QUOTE}mismatch${QUOTE}|match${IS}false)`, "g");
/** A text without any of these is no report. Most texts are read no further. */
const SIGN = new RegExp(`telance\\sVerify|schema_version|${JSON_SIGN.source}|${any([...LABELLED, ...TURNED, ...WORDS.note])}|(?:${any(WORDS.mismatch)})(?:\\s?[:：]|\\s+[0-9a-f]{8})|(?:${any(WORDS.created)})(?:${COLON})?.{0,40}\\d{4}`, "iu");
const NEWLINE = /\r\n|[\n\r]/, HEX = /^[0-9a-f]+$/i, LENGTHS = new Set(Object.values(DIGITS));
/** What stands in front of quoted lines, and what nobody sees */
const QUOTED = /^[\s>|\u200E\u200F\u202A-\u202E\u2066-\u2069]+/, UNSEEN = /[\u00AD\u200B\u2060\uFEFF]/g, MARKS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
/** The words of a text as they are meant: without marks for the direction, with "fi" in two letters, and "İ" as another "I". ASCII needs none of that. */
const meant = (text) => (/[^\0-\x7F]/.test(text) ? text.normalize("NFKC").replace(UNSEEN, "").replace(MARKS, "").replace(/İ/g, "I") : text);

// ---- names in a text report ----
/** A name for a text report. Hidden characters are written out: "\u{200f}". If the name holds such letters itself, the code of its backslash tells them apart. */
export const written = (name) => name.split(/\\(?=u\{[0-9a-f]{1,6}\})/i).map(VerifyEngine.visible).join("\\u{5c}");
/** The name as the disk has it. In an Arabic report, names are kept apart by two marks. */
const real = (name) => name.replace(/^\u2068|\u2069$/g, "").replace(/\\u\{([0-9a-f]{1,5}|10[0-9a-f]{4})\}/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
/**
 * One file of a list: "Matches:", its value and its name, with tabs between them and a dash if there is no value. A name
 * can look like such a row, but never be one: a report writes a tab in a name as "\u{9}".
 */
export const reportRow = (state, hex, name) => [...(state ? [state] : []), hex || "\u2013", name].join("\t");

// ---- reading ----
/** "offer.pdf.verify.txt", "offer.pdf.verify (1).json" and the "verify-review.json" of version 1. The content decides. */
export const isReport = (name, size) => size > 0 && size <= MAX_LIST && /(?:\.verify|^verify-(?:review|rapor))(?:[ -]?\(?\d{1,3}\)?)?\.(?:txt|json)$/i.test(name);

/** The JSON objects of a text, and the text around them. A mail program can have quoted them, wrapped their lines or curled their quotation marks. */
function objectsIn(text) {
  const plain = (/"schema_version"/.test(text) ? text : text.replace(/[“”„]/g, '"')).replace(/^[ \t\u00A0]*(?:>[ \t\u00A0]?)+/gm, ""), found = [], rest = [];
  let depth = 0, inside = false, from = 0, last = 0, piece = "";
  for (const { 0: sign, index } of plain.matchAll(/\\[^]|["{}]|[\r\n]+|\u00A0/g)) {
    if (!depth) {
      if (sign !== "{") continue;
      rest.push(plain.slice(from, index));
      [depth, inside, last, piece] = [1, false, index, ""];
    } else if (sign === '"') inside = !inside;
    else if (!inside && sign === "{") depth++;
    else if (!inside && sign === "}") {
      if (--depth) continue;
      from = index + 1;
      try {
        found.push(JSON.parse(piece + plain.slice(last, from)));
      } catch {
        // Something was lost inside.
      }
    } else if (inside ? /^[\r\n]/.test(sign) : sign === "\u00A0") {
      piece += `${plain.slice(last, index)} `;
      last = index + sign.length;
    }
  }
  return { found, rest: (depth ? rest : [...rest, plain.slice(from)]).join("\n") };
}

const count = (text, pattern) => text.match(pattern)?.length || 0;
/** Whether a text is a report or a copy of one. lines: its lines without quotation marks. texts: the same lines in one piece, as they are and as they are meant */
function isOurs(lines, texts) {
  if (TITLE.test(lines[0] ?? "") || texts.some((text) => isLost(text) || [DATED, ONE_LINE, STATED, FAILED, NOTE].some((pattern) => text.search(pattern) >= 0))) return true;
  // The title is lost, but "Created: …", "File: …" and "Size: …" are there.
  const created = lines.slice(0, 3).findIndex((line) => CREATED.test(line));
  if (created >= 0 && lines.slice(created + 1, created + 30).some((line, i, near) => i && SIZE.test(line) && /^[^:：]{1,30}[:：]/.test(near[i - 1]))) return true;
  // "Expected checksum (SHA-256): …" can stand in any text. A value beside it can be the wrong one.
  const text = texts.reduce((most, one) => (count(one, LABELS) > count(most, LABELS) ? one : most)), labels = Array.from(text.matchAll(LABELS)), due = new Set(labels.map(([, , , hex]) => hex?.toLowerCase()));
  return labels.some(([, , , hex]) => !hex) || (labels.length > 0 && (text.match(/[0-9a-z]{32,}/gi) || []).some((word) => HEX.test(word) && !due.has(word.toLowerCase())));
}
/** Lines that begin something of their own. Any other line can be the rest of the name above it. */
const begins = (line) => [STATE, LABEL, BEGUN, ROW, BARE, LONE].some((pattern) => pattern.test(line));

/**
 * One report of a text, without its title: { files, asked, own, had, lost }. files: the rows of a list, or "File: …" and what
 * stands below it, as { name, hex, due, single, wrong, right, doubt }. due: [algorithm, digits] of the values the file should
 * have had. asked: such values without a file. own: how many labels say what a file had, and had: the digits behind them, as { name, hex }.
 * lost: a row among them can't be read.
 * lines: those of the whole text. from, to: where this report begins and ends. opens: the lines below an empty one.
 * broken: a mail program has broken the long lines.
 */
function readSection({ lines, opens, broken }, from, to) {
  const files = [], said = [], at = (i) => (i < to ? lines[i] : "");
  const had = [];
  let above = [], asked = [], last = null, block = null, listed = false, own = 0, lost = false, unknown = -1;
  /** Digits that go on in the next lines, or stand below their label in groups of eight */
  function digitsAt(begun, i, need, below) {
    let hex = begun.replace(/\s/g, "");
    for (let skipped = 0; hex.length < need && HEX.test(hex || "0") && i < to; i++) {
      const part = lines[i].length <= 160 ? lines[i].replace(/\s/g, "") : "";
      if (HEX.test(part) && hex.length + part.length <= need && (hex || !below || part.length >= 8)) hex += part;
      // The button beside the digits: "Copy"
      else if (hex || !below || lines[i].length > 24 || begins(lines[i]) || ++skipped > 2) break;
    }
    return hex.length === need && HEX.test(hex) ? { hex: hex.toLowerCase(), next: i } : null;
  }
  for (let i = from, end; i < to; i = end) {
    let line = lines[i], m;
    end = i + 1;
    // The name of a file can look like anything else in a report, so it comes first. It stands above the size.
    let size = end;
    if (broken && opens.has(i)) while (size < i + 5 && at(size) && !opens.has(size) && !SIZE.test(at(size))) size++;
    if (SIZE.test(at(size)) && (size === end || !/ B$/.test(at(size)))) {
      const whole = lines.slice(i, size).join(" "), name = / B$/.test(at(size)) ? whole : /^[^:：]+[:：]\s?(.*)$/.exec(whole)?.[1] ?? whole;
      files.push((block = { name: real(name), due: above, single: true }));
      [above, last, end] = [[], null, size + 1];
      continue;
    }
    for (let next = end; next < i + 5 && line.length < 80 && BEGUN.test(line) && at(next); ) {
      line += ` ${at(next++)}`;
      if (LABEL.test(line) || STATE.test(line)) end = next;
    }
    if (end === i + 1) line = lines[i];
    if (NOTE.test(line)) {
      // The report ends here. A value below belongs to something else.
      [last, block] = [null, null];
      continue;
    }
    if ((m = LABEL.exec(line))) {
      const [, expected, kind, colon, begun] = m, algorithm = Object.keys(DIGITS).find((name) => name.toLowerCase() === kind.toLowerCase()), found = digitsAt(begun, end, DIGITS[algorithm], !colon);
      if (found) end = found.next;
      if (!expected) own++;
      if (!expected && found) had.push({ name: block?.name, hex: found.hex });
      const due = [algorithm, found?.hex];
      // What a file should have been stands below its row, or above everything else about it.
      if (expected && last) last.due.push(due);
      else if (expected && block && !block.hex) block.due.push(due);
      else if (expected) {
        block = null;
        above.push(due);
        said.push({ due });
      } else if (block) Object.assign(block, { wrong: true }, algorithm === "SHA-256" && { hex: found?.hex });
      else said.push({ own: algorithm, hex: found?.hex });
      continue;
    }
    const state = STATE.exec(line);
    let row = !state && (ROW.exec(line) || BARE.exec(line));
    if (state) {
      // Its tabs can have become blanks, or a mail program has broken it behind the state or behind the value.
      const [, hex, tabbed = "", name = tabbed] = BEHIND.exec(line.slice(state[0].length) || at(end++)) || [];
      row = ["", "", hex, name || begins(at(end)) ? name : at(end++)];
    } else if (!row && broken && LONE.test(line) && (last || opens.has(i)) && at(end) && !opens.has(end) && !begins(at(end))) row = ["", "", line, at(end++)];
    if (row) {
      let [, before = "", hex, name] = row;
      while (broken && opens.size > 1 && name && at(end) && !opens.has(end) && !begins(at(end)) && name.length < MAX_NAME) name += ` ${at(end++)}`;
      // Values above the first row were looked for among the files.
      if (above.length && !listed) asked = above;
      [above, listed] = [[], true];
      if (unknown === i && !opens.has(i)) lost = true;
      last = { name: real(name), hex: hex?.toLowerCase(), due: [], right: Boolean(state?.[1]), wrong: Boolean(state?.[2]), doubt: !state && before !== "" };
      files.push(last);
      block = null;
      continue;
    }
    // Beside the rows of files, a row that can't be read is one of them.
    if (UNKNOWN.test(line)) last && !opens.has(i) ? (lost = true) : (unknown = end);
    last = null;
    const [, colon, begun] = VALUE.exec(line) || [], value = begun !== undefined && digitsAt(begun, end, 64, !colon)?.hex;
    if (value && block) {
      // Two values for one file: nobody knows which of them is meant.
      if (block.hex && block.hex !== value) block.doubt = true;
      block.hex ??= value;
    } else if (value) said.push({ value, at: i });
    else if (line.length >= 8 && HEX.test(line)) said.push({ stray: LENGTHS.has(line.length), piece: true });
  }
  const more = { own, had, lost };
  if (!asked.length && files.length) return { files, asked, ...more };
  // A copy from the screen or from paper has neither rows nor "File: …". On one file, it begins with what the file should have been.
  const dues = files.length ? [] : said.filter(({ due }) => due), rest = said.slice(dues.length).filter(({ stray, piece }) => stray || !piece), values = asked.length ? asked : dues.map(({ due }) => due);
  const sure = asked.length > 0 || (said.slice(0, dues.length).every(({ due }) => due) && !rest.some(({ stray }) => stray) && new Set(rest.map(({ own }) => own)).size === rest.length);
  // Below "SHA-256" stands the file's own value. Where the lines above it are missing, it can be the wrong one.
  const complete = from > 0 || (rest[0]?.at >= 3 && !said[0].piece && lines.slice(from, to).some((line) => NOTE.test(line)));
  if (sure && complete && !values.length && rest.length === 1 && rest[0].value) return { files: [{ name: "", hex: rest[0].value, due: [], single: true }], asked, ...more };
  return { files: [], asked: sure && values.every(([, hex]) => hex) ? values : [], ...more };
}

/**
 * A report this page has saved, read like a list: which values its files had at that time. Any other text gives null.
 * If a file didn't match, only what it should have been counts (wanted), and failures says which value it had.
 * A report on a value that was looked for among several files asks for this value again, whatever its files were.
 * A report on two versions has the values of both, one on a folder or a Git status has none. why.report is true if a copy
 * has lost or changed so much that nobody can be sure what it says.
 */
export function readReport(text) {
  if (text.length > MAX_LIST) return null;
  // Copied from the source of a page: "Pr&#252;fsumme"
  text = text.replace(/&#(?:x([0-9a-f]{2,5})|(\d{2,6}));/gi, (_, hex, code) => String.fromCodePoint(hex ? parseInt(hex, 16) : Math.min(code, 0x10ffff)));
  if (![text, meant(text)].some((one) => SIGN.test(one) || isLost(one))) return null;
  const entries = [], failures = [], damaged = [];
  let versions = false, plain = text, spoilt = false;
  const usable = (hex, algorithm) => typeof hex === "string" && HEX.test(hex) && hex.length === DIGITS[algorithm], named = (name) => typeof name === "string" && name && name.length <= MAX_NAME && { name };
  const had = (name, hex, passed) => usable(hex, "SHA-256") && entries.push({ hex: hex.toLowerCase(), algorithms: ["SHA-256"], ...named(name), ...(passed && { passed }) });
  const failed = (name, hex) => typeof hex === "string" && failures.push({ ...named(name), hex: hex.toLowerCase() });
  /**
   * The file should have had one of these values. If the publisher didn't say how they were made, the report only says
   * what is likely, so the other algorithms are tried too. Given for one file, two values can still be a long one on two
   * lines, and a long one can be several MD5 values below each other.
   */
  function wanted(name, algorithm, values, single) {
    const good = values.filter((hex) => usable(hex, algorithm)), own = named(name), [first = ""] = good;
    for (const { hex, algorithms, joined } of readChecksums(good.join("\n")))
      if (single || !joined) entries.push({ hex, algorithms: joined ? algorithms : [...new Set([algorithm, ...algorithms])], ...own, ...(joined && { joined }), wanted: true });
    if (single && good.length === 1 && first.length > 32 && first.length % 32 === 0)
      for (const hex of first.toLowerCase().match(/.{32}/g)) entries.push({ hex, algorithms: ["MD5"], ...own, joined: true, wanted: true });
    if (!good.length && own) damaged.push({ ...own, digits: 0 });
  }
  /** values: [algorithm, digits] of each. They belong to no name: any file can have them. */
  const asked = (values) => [...new Set(values.map(([algorithm]) => algorithm))].forEach((algorithm) => wanted("", algorithm, values.filter(([own]) => own === algorithm).map(([, hex]) => hex), true));

  const marked = JSON_SIGN.test(text), { found, rest } = marked || /^\uFEFF?\s*\{/.test(text) ? objectsIn(text) : { found: [] };
  const reports = found.filter((data) => /^verify-/.test(data.schema_version) || Array.isArray(data.changes)), json = marked || reports.length > 0;
  if (json) {
    // A piece of another report says that a file failed. Nobody can say which one.
    const known = reports.flatMap(({ verification, files }) => [verification?.match === false, ...(Array.isArray(files) ? files : []).map((file) => file?.status === "mismatch")]).filter(Boolean).length;
    if (!reports.length || count(text, JSON_FAILED) > known) return { entries, failures, damaged, share: 1, why: { report: true }, saved: false, versions };
    plain = rest;
    for (const data of reports) {
      const two = data.comparison, { verification } = data;
      versions ||= Boolean(two);
      if (Array.isArray(data.values)) asked(data.values.map((value) => [value?.algorithm, value?.hex]));
      for (const file of Array.isArray(data.values) ? [] : [data.file, data.files, two?.before, two?.after].flat()) {
        if (!file) continue;
        const single = file === data.file, name = file.name ?? file.path, check = single ? verification : file, due = check?.expected ? [check.expected_any || check.expected].flat() : [];
        const passed = single ? check?.match === true : check.status === "match", bad = single ? check?.match === false && check.listed !== false : check.status === "mismatch";
        // One of its lines can be lost, such as "match": false or the expected value.
        if (!bad && (!due.length || (passed && (check.algorithm !== "SHA-256" || due.includes(file.sha256))))) had(name, file.sha256, passed);
        else {
          failed(name, file.sha256);
          wanted(name, check.algorithm, due, single);
        }
      }
    }
  }

  const lines = [], opens = new Set();
  let empty = true, indent = null;
  // "SHA-256" can be broken as well.
  for (const raw of plain.normalize("NFC").replace(UNSEEN, "").replace(/(SHA-)[\s>|]{1,8}(?=\d{3}\b)/gi, "$1").split(NEWLINE)) {
    const line = raw.replace(QUOTED, "").trimEnd();
    if (line && empty) opens.add(lines.length);
    // A tab in front of a value: the word before it is lost.
    if (line && (indent ??= /^\s*/.exec(raw)[0]) === "" && /^ *\t[0-9a-f]{64}\t/i.test(raw)) spoilt = true;
    if (line) lines.push(line);
    empty = !line;
  }
  // Written out, "¼" is "1⁄4". So a word that was read in a wrong encoding is only found in the text as it is.
  const joined = lines.join("\n"), clean = meant(joined), texts = clean === joined ? [clean] : [clean, joined];
  if (!json && !isOurs(lines, texts)) return null;
  // Lines are only put together if no line is longer than mail programs leave them.
  const copy = { lines, opens, broken: !lines.some((line) => line.length > 80 && line.lastIndexOf(" ", 80) > 0) };
  // Several reports in one text don't mix.
  const starts = [-1, ...lines.flatMap((line, i) => (TITLE.test(line) || CREATED.test(line) ? [i] : []))], sections = starts.map((start, i) => readSection(copy, start + 1, starts[i + 1] ?? lines.length));
  // Somewhere the text says what a file had, but not in a way that can be read. Then any value in it can be the wrong one.
  if (Math.max(...texts.map((text) => count(text, FAILED))) > sections.reduce((sum, { own }) => sum + own, 0) || sections.some(({ lost }) => lost) || (spoilt && TITLE.test(lines[0]))) [sections.length, entries.length, spoilt] = [0, 0, true];
  for (const section of sections) {
    asked(section.asked);
    for (const { name, hex } of section.had) failed(name, hex);
    versions ||= section.files.length === 2 && section.files.every(({ single, due }) => single && !due.length);
    for (const { name, hex, due, single = false, wrong, right, doubt } of section.files) {
      const all = due.length > 0 && due.every(([, digits]) => digits), sha = due.filter(([algorithm]) => algorithm === "SHA-256").map(([, digits]) => digits);
      // Only rows of files that didn't match have a value below them. A file with another value than the one above it didn't match either.
      const bad = wrong || doubt || (single ? sha.length > 0 && !sha.includes(hex) : due.length > 0);
      if (!bad) had(name, hex, right || (single && due.length > 0));
      else {
        if (hex) failed(name, hex);
        if (!all || right || (single && doubt)) damaged.push({ ...named(name), digits: 0 });
        else wanted(name, due[0][0], due.filter(([algorithm]) => algorithm === due[0][0]).map(([, digits]) => digits), single);
      }
    }
  }
  const kept = withoutFailures(entries, failures);
  // If nothing is known of such a file any more, the text still names it.
  return { entries: kept, failures, damaged: kept.length ? damaged.filter(({ name }) => name) : [], share: 1, why: kept.length ? null : spoilt || failures.length || /(?:[0-9a-f]{8}\s?){4}/i.test(clean) || clean.search(LABELS) >= 0 ? { report: true } : {}, saved: kept.length > 0, versions };
}
/**
 * The entries of several texts, without those that vouch for a file which failed: "9f86…  ./Downloads/setup.exe" beside a
 * report on setup.exe. So the digits of such a file count under no name, unless a file should have had them (wanted), or a
 * report says that they were right for another file (passed) and what this one should have had.
 */
export function withoutFailures(entries, failures) {
  if (!failures.length) return entries;
  const key = (name = "") => name.slice(Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\")) + 1).normalize("NFC").toLowerCase(), told = new Set(entries.filter(({ wanted }) => wanted).map(({ name }) => key(name))), wrong = new Map();
  for (const { name, hex } of failures) {
    if (!wrong.has(hex)) wrong.set(hex, new Set());
    // A name that no expected value is known for leaves only doubt.
    wrong.get(hex)?.add(key(name));
    if (!name || !told.has(key(name))) wrong.set(hex, null);
  }
  return entries.filter(({ name, hex, wanted, passed }) => wanted || !wrong.has(hex) || (passed && name && wrong.get(hex) && !wrong.get(hex).has(key(name))));
}

/** Everything a text says about checksums, whether this page has written it or somebody else. listName: the file it came from. doubt: a name such as "MISMATCH lib.zip", see inDoubt() */
export function readText(raw, listName = "") {
  // No name of a file can hold this character, and pairWithList() puts names together with it.
  const text = raw.replaceAll("\0", "\uFFFD"), report = readReport(text);
  if (report) return report;
  const list = readList(text, listName), sure = new Set(), told = refusal(text, list.entries, sure);
  // A value that was cut in two halves can be one entry here and only its first half there.
  const among = (digits = []) => {
    const sizes = [...new Set(Array.from(digits, (hex) => hex.length))], holds = (hex, size) => { for (let i = 0; i + size <= hex.length; i++) if (digits.has(hex.slice(i, i + size))) return true; return false; };
    return ({ hex }) => sizes.some((size) => holds(hex, size));
  };
  const isSure = among(sure), isDue = among(told?.due), isFound = among(told?.found), isOpen = among(told?.open), entries = list.entries.filter(isDue);
  // "Checksum mismatch for tool.zip: expected A" is a message about one file, and says itself what A is.
  const one = entries.length > 0 && !told.log && list.entries.every((entry) => isDue(entry) || isFound(entry));
  for (const entry of list.entries) entry.doubt = one || isSure(entry) ? "" : inDoubt(entry.name || entry.caption);
  if (!told) return list;
  // open: a file with one of these values is neither right nor wrong, because nobody can tell what they are.
  return { ...list, entries, why: entries.length ? list.why : { refused: true }, open: list.entries.filter((entry) => isOpen(entry) && !isDue(entry) && !isFound(entry)).map(({ hex }) => hex) };
}
export const isChecksumText = (text) => !text.includes("\0") && isList(readText(text));
