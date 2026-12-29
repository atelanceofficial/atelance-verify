/*
 * Reads the words of a Word document, the cells of an Excel workbook and the slides of a PowerPoint
 * presentation (.docx, .xlsx, .pptx). All three are ZIP archives of XML files. Nothing is drawn,
 * calculated or loaded.
 *
 * A comparison must never leave something out in silence. So whatever this module can't make sense of
 * ends the reading, and the report says that the file couldn't be read.
 */
import { drawn } from "./symbols.mjs?v=3446a288";

const MAX_XML = 64 * 1024 * 1024;
// The two files that name the program are short. They are read on the page itself, so a file made to be slow must not hold it up.
const MAX_NAMES = 4 * 1024 * 1024, MAX_DEPTH = 1000;
const fail = (reason = "unreadable") => {
  throw new Error(reason);
};

// ---- the archive ----
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});
function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) crc = CRC[(crc ^ byte) & 255] ^ (crc >>> 8);
  return ~crc >>> 0;
}
/** has(path) and read(path), which gives a file of the archive as text. Upper and lower case are the same. */
function openArchive(bytes, left) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), files = new Map();
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) if (end-- < bytes.length - 65557) fail();
  if (end < 0) fail();
  for (let n = view.getUint16(end + 10, true), at = view.getUint32(end + 16, true); n--; ) {
    if (view.getUint32(at, true) !== 0x02014b50) fail();
    const [name, extra, comment] = [28, 30, 32].map((field) => view.getUint16(at + field, true));
    const path = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name)).toLowerCase();
    // With two files of the same name, another program could show the one that isn't read here.
    if (files.has(path)) fail();
    // Some programs write every size as if the file were larger than 4 GiB: the number itself follows in an extra field.
    let long = at + 46 + name;
    const extras = long + extra;
    while (long < extras && view.getUint16(long, true) !== 1) long += 4 + view.getUint16(long + 2, true);
    long += 4;
    const [, packed, start] = [24, 20, 42].map((field) => {
      const own = view.getUint32(at + field, true);
      return own < 0xffffffff || long > extras ? own : Number(view.getBigUint64((long += 8) - 8, true));
    });
    files.set(path, { flags: view.getUint16(at + 8, true), method: view.getUint16(at + 10, true), crc: view.getUint32(at + 16, true), packed, start });
    at = extras + comment;
  }
  async function unpack({ flags, method, crc, packed, start }) {
    if (flags & 1 || (method !== 0 && method !== 8) || view.getUint32(start, true) !== 0x04034b50) fail();
    const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
    const stored = new Blob([bytes.subarray(from, from + packed)]).stream(), parts = [];
    const reader = (method ? stored.pipeThrough(new DecompressionStream("deflate-raw")) : stored).getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      parts.push(value);
      if ((left -= value.length) >= 0) continue;
      reader.cancel().catch(() => {});
      fail("limit");
    }
    const whole = new Uint8Array(await new Blob(parts).arrayBuffer());
    return crc32(whole) === crc ? whole : fail();
  }
  return {
    has: (path) => files.has(path.toLowerCase()),
    async read(path) {
      const data = await unpack(files.get(path.toLowerCase()) || fail());
      const encoding = data[0] === 255 && data[1] === 254 ? "UTF-16LE" : data[0] === 254 && data[1] === 255 ? "UTF-16BE" : "UTF-8";
      return new TextDecoder(encoding, { fatal: true }).decode(data);
    },
  };
}

/** Adds rows to a list. A long sheet has more of them than a function can take at once. */
const append = (list, more) => more.forEach((row) => list.push(row));

// ---- XML ----
// Every expression here goes through a text once, however it was made.
const ENTITIES = new Map(Object.entries({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })), ATTRIBUTE = /\s+([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gy;
const plain = (text) => (text.includes("&") ? text.replace(/&(?:#x([\da-f]+);|#(\d+);|([a-z]+);)?/gi, (_, hex, number, name) =>
  (hex || number ? String.fromCodePoint(hex ? parseInt(hex, 16) : +number) : ENTITIES.get(name) ?? fail())) : text);
/** By their names without a prefix */
function attributes(raw) {
  const own = {};
  for (const [, name, a, b] of raw.matchAll(ATTRIBUTE)) if (!name.startsWith("xmlns")) own[name.slice(name.lastIndexOf(":") + 1)] = plain(a ?? b);
  return own;
}
const on = (value = "1") => !["0", "false", "off"].includes(value);
// Every program may choose its own prefixes. What counts is the address behind them.
const SPACES = [["w", /\/wordprocessingml\/(?:2006\/)?main$/], ["x", /\/spreadsheetml\/(?:2006\/)?main$/], ["p", /\/presentationml\/(?:2006\/)?main$/], ["a", /\/drawingml\/(?:2006\/)?main$/], ["m", /\/officeDocument\/(?:2006\/)?math$/], ["mc", /\/markup-compatibility\/2006$/]];

/** Goes through a file from start to end: open(name, raw attributes, parent), close(name), words(text, parent). */
function walk(xml, { open = () => {}, close = () => {}, words = () => {} }) {
  const token = /<(?:\?[^]*?\?>|!--[^]*?-->|!\[CDATA\[([^]*?)\]\]>|(\/?)([^\s/<>!?]+)((?:\s+[^\s=/<>]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>)|[^<]+/y;
  const stack = [];
  let scope = { spaces: Object.create(null), names: new Map() };
  while (token.lastIndex < xml.length) {
    const [all, data, end, tag, given, empty] = token.exec(xml) || fail();
    if (tag === undefined) {
      if (data === undefined && all[0] === "<") continue;
      if (stack.length) words(data ?? plain(all), stack.at(-1).name);
      else if (all.trim()) fail();
    } else if (end) {
      const own = stack.pop();
      if (own?.tag !== tag) fail();
      close(own.name);
      scope = own.outer;
    } else {
      const outer = scope;
      if (given.includes("xmlns")) {
        scope = { spaces: Object.create(outer.spaces), names: new Map() };
        for (const [, own, a, b] of given.matchAll(ATTRIBUTE)) if (/^xmlns(?::|$)/.test(own)) scope.spaces[own.slice(6)] = SPACES.find(([, address]) => address.test(a ?? b))?.[0];
      }
      let name = scope.names.get(tag);
      if (!name) {
        const [local, prefix = ""] = tag.split(":").reverse();
        scope.names.set(tag, (name = `${scope.spaces[prefix] ?? ""}:${local}`));
      }
      open(name, given, stack.at(-1)?.name);
      if (empty) {
        close(name);
        scope = outer;
      } else if (stack.push({ tag, name, outer }) > MAX_DEPTH) fail();
    }
  }
  if (stack.length) fail();
}

// ---- how the files of an archive belong together ----
const beside = (path, target) => decodeURIComponent(new URL(target, `http://a/${path}`).pathname.slice(1));
/** What a file refers to, by id: { type, target, outside }. An address outside the archive stays as it is written. */
async function references(archive, path) {
  const own = new Map(), folder = path.lastIndexOf("/") + 1, place = `${path.slice(0, folder)}_rels/${path.slice(folder)}.rels`;
  if (archive.has(place)) walk(await archive.read(place), {
    open(name, raw) {
      if (name !== ":Relationship") return;
      const { Id, Type, Target, TargetMode } = attributes(raw), outside = TargetMode === "External";
      own.set(Id, { type: Type.split("/").pop(), outside, target: outside ? Target : beside(path, Target) });
    },
  });
  return own;
}
const ofType = (links, type) => [...links.values()].filter((link) => link.type === type && !link.outside).map(({ target }) => target);

// ---- paragraphs, for Word and PowerPoint ----
// Numbers that Word counts itself. They follow from the layout, not from the text, so "#" takes their place.
const COUNTED = new Set(["PAGE", "NUMPAGES", "SECTIONPAGES", "PAGEREF"]);
const GAP = "\u2003";
// Between the cells of a table. A tab inside a cell is narrower, so nobody takes it for the start of another one.
const inCell = (text) => text.replaceAll(GAP, "\u2002");
/** The columns of the cells that hold something, unless these cells follow each other from the first one on */
const columnsOf = (columns) => (columns.some((column, i) => column !== i + 1) ? columns : undefined);
/** A new line is a blank, a wide space takes in the blanks beside it, and nothing blank stands at the ends. */
const tidy = (text) => text.replace(/[ \n\u2003]+/g, (blank, at) => (!at || at + blank.length === text.length ? "" : blank.includes(GAP) ? GAP : blank.includes("\n") ? " " : blank));

/**
 * One row for each paragraph and one for each row of a table: { text, columns, note, page, of }. Tracked
 * changes are read as if they had been accepted. page counts the breaks that Word noted when it last drew the
 * document. of names the comment or footnote a row belongs to, asides holds those that were read before.
 */
function paragraphs(xml, links = new Map(), asides = new Map()) {
  const rows = [], open = [], tables = [], fields = [], choices = [], hides = [];
  let hidden = 0, page = 1, paged = false, carried = null, kept = true, box = null, list = null, of;

  const here = () => (hidden ? null : open.at(-1));
  const add = (text) => {
    const own = here();
    if (own) own.text += text;
  };
  const refer = (address) => {
    if (!address || hidden) return;
    const own = { text: address, note: "link" };
    // The link of a whole shape belongs to no paragraph.
    if (open.length) open.at(-1).notes.push(own);
    else put([{ ...own, page, of }]);
  };
  const hide = (yes) => {
    hides.push(Boolean(yes));
    hidden += Boolean(yes);
  };
  const show = () => (hidden -= hides.pop());
  const put = (own) => {
    const row = tables.at(-1);
    if (row && !row.length) row.push([]);
    append(row ? row.at(-1) : rows, own);
  };
  /** Follows the code of a field, and says whether its result has to be left out. */
  const field = (code) => {
    const [, kind = "", rest = ""] = /^\s*(\S+)([^]*)$/.exec(code) || [], counted = COUNTED.has(kind.toUpperCase());
    if (kind.toUpperCase() === "HYPERLINK") refer(/^\s*(?:"([^"]*)"|([^\s\\"]\S*))/.exec(rest)?.slice(1).find(Boolean));
    if (counted) add("#");
    return counted;
  };

  const paragraph = () => {
    open.push(carried || { text: "", notes: [], page });
    carried = null;
  };
  const line = () => tables.push([]), cell = () => tables.at(-1)?.push([]), split = () => add("\n");
  const link = (raw) => {
    const { id, anchor } = attributes(raw), own = links.get(id);
    if (own?.outside) refer(own.target + (anchor ? `#${anchor}` : ""));
  };
  // Inside the properties of a paragraph it is only the end of that paragraph which was taken out.
  const taken = (raw, parent) => {
    if (parent === "w:rPr" && open.length) open.at(-1).joined = true;
    hide(parent !== "w:rPr");
  };
  const aside = (kind) => (raw) => (of = `${kind} ${attributes(raw).id}`);
  const mention = (kind) => (raw) => {
    const key = `${kind} ${attributes(raw).id}`, own = here();
    if (!own) return;
    append(own.notes, asides.get(key) || []);
    asides.delete(key);
  };
  const opens = {
    "w:p": paragraph, "a:p": paragraph, "w:tr": line, "a:tr": line, "w:tc": cell, "a:tc": cell,
    // a cell across several columns, and columns that a row leaves out at its start
    "w:gridSpan": (raw) => tables.at(-1)?.length && (tables.at(-1).at(-1).span = +attributes(raw).val || 1),
    "w:gridBefore": (raw) => tables.length && (tables.at(-1).skipped = +attributes(raw).val || 0),
    "w:t": (raw) => (kept = /\bspace\s*=\s*["']preserve/.test(raw)), "a:t": () => (kept = true), "m:t": () => (kept = true),
    "w:br": split, "w:cr": split, "a:br": split, "w:ptab": () => add(GAP), "w:noBreakHyphen": () => add("-"),
    // the same name stands for the places where tabs stop
    "w:tab": (raw, parent) => parent === "w:r" && add(GAP),
    "w:sym": (raw) => add(drawn(String.fromCodePoint(parseInt(attributes(raw).char, 16) || 0xfffd))),
    "w:lastRenderedPageBreak": () => {
      paged = true;
      page++;
      if (open.length && !open.at(-1).text) open.at(-1).page = page;
    },
    "w:del": taken, "w:moveFrom": taken,
    // the same content again, for programs that don't know its first form
    "mc:AlternateContent": () => choices.push(false), "mc:Choice": () => (choices[choices.length - 1] = true), "mc:Fallback": () => hide(choices.at(-1)),
    "w:hyperlink": link, "a:hlinkClick": link, "w:subDoc": link,
    // a whole document of another kind, such as a web page, in place of the text
    "w:altChunk": () => fail(),
    "w:fldSimple": (raw) => hide(field(attributes(raw).instr || "")), "a:fld": (raw) => hide(attributes(raw).type === "slidenum"),
    "w:fldChar": (raw) => {
      const { fldCharType: part } = attributes(raw), own = fields.at(-1);
      if (part === "begin") fields.push({ code: "", hides: false });
      else if (part === "separate" && own) hidden += own.hides = field(own.code);
      else if (part === "end" && own) hidden -= fields.pop().hides;
    },
    "w:checkBox": () => (box = {}), "w:checked": (raw) => box && (box.ticked = on(attributes(raw).val)),
    "w:ddList": () => (list = { entries: [], chosen: 0 }), "w:listEntry": (raw) => list?.entries.push(attributes(raw).val),
    "w:result": (raw) => list && (list.chosen = +attributes(raw).val),
    "w:default": (raw) => {
      if (box) box.ticked ??= on(attributes(raw).val);
      else if (list) list.chosen ||= +attributes(raw).val;
    },
    "w:comment": aside("comment"), "w:footnote": aside("footnote"), "w:endnote": aside("endnote"),
    "w:commentReference": mention("comment"), "w:footnoteReference": mention("footnote"), "w:endnoteReference": mention("endnote"),
  };

  const ended = () => {
    const own = open.pop(), text = tidy(own.text);
    if (own.joined) {
      own.joined = false;
      carried = own;
    } else put([...(text ? [{ text, page: own.page, of }] : []), ...own.notes.map((note) => ({ ...note, page: own.page, of }))]);
  };
  const lined = () => {
    const row = tables.pop(), cells = row.map((own) => [own.filter(({ note }) => !note), own.filter(({ note }) => note)]), filled = cells.flatMap(([texts]) => texts);
    // A cell with several paragraphs is a piece of a page, not an entry of a table.
    if (!filled.length || cells.some(([texts]) => texts.length > 1)) return put(cells.flat(2));
    let next = 1 + (row.skipped || 0);
    const columns = row.flatMap(({ span = 1 }, i) => {
      next += span;
      return cells[i][0].length ? [next - span] : [];
    });
    put([{ ...filled[0], text: filled.map(({ text }) => inCell(text)).join(GAP), columns: columnsOf(columns) }, ...cells.flatMap(([, notes]) => notes)]);
  };
  const closes = {
    "w:p": ended, "a:p": ended, "w:tr": lined, "a:tr": lined,
    "w:del": show, "w:moveFrom": show, "mc:Fallback": show, "w:fldSimple": show, "a:fld": show, "mc:AlternateContent": () => choices.pop(),
    "w:checkBox": () => {
      add(box.ticked ? "☒" : "☐");
      box = null;
    },
    "w:ddList": () => {
      add(list.entries[list.chosen] || "");
      list = null;
    },
  };

  walk(xml, {
    open: (name, raw, parent) => opens[name]?.(raw, parent),
    close: (name) => closes[name]?.(),
    words(text, parent) {
      if (parent === "w:instrText") {
        if (fields.length) fields.at(-1).code += text;
      } else if (parent === "w:t" || parent === "a:t" || parent === "m:t") add(drawn(kept ? text : text.trim()).replace(/\r\n?|\v/g, "\n").replace(/\t/g, GAP));
    },
  });
  if (carried) rows.push({ text: tidy(carried.text), page: carried.page, of });
  return { rows, paged };
}

async function wordRows(archive, path) {
  const links = await references(archive, path), asides = new Map();
  const part = async (type, note) => {
    const rows = [];
    for (const target of ofType(links, type)) append(rows, paragraphs(await archive.read(target), await references(archive, target)).rows.map((row) => ({ text: row.text, note: row.note || note, of: row.of })));
    return rows;
  };
  for (const { of, ...row } of [...(await part("comments", "comment")), ...(await part("footnotes", "footnote")), ...(await part("endnotes", "footnote"))]) {
    if (!asides.has(of)) asides.set(of, []);
    asides.get(of).push(row);
  }
  const { rows, paged } = paragraphs(await archive.read(path), links, asides);
  let line = 0, last;
  const body = rows.map(({ text, columns, note, page }) => {
    if (paged && page !== last) line = 0;
    last = page;
    if (!note) line++;
    return { text, columns, note, line: line || 1, unit: "paragraph", ...(paged && { page }) };
  });
  // Most documents have the same header three times: for the first page, for even and for odd ones.
  const edge = async (type) => [...new Map((await part(type, type)).map(({ text, note }) => [`${note} ${text}`, { text, note }])).values()];
  return [...(await edge("header")), ...body, ...[...asides.values()].flat(), ...(await part("diagramData")).map(({ text }) => ({ text })), ...(await edge("footer"))];
}

async function slideRows(archive, path) {
  const links = await references(archive, path), order = [], rows = [];
  walk(await archive.read(path), {
    open: (name, raw) => name === "p:sldId" && order.push(/:id\s*=\s*["']([^"']*)/.exec(raw)?.[1]),
  });
  for (const [i, id] of order.entries()) {
    const { target } = links.get(id) || fail(), own = await references(archive, target), at = { line: i + 1, unit: "slide" };
    const read = async (place, note) => append(rows, paragraphs(await archive.read(place), await references(archive, place)).rows.map((row) => ({ text: row.text, columns: row.columns, note: row.note || note, ...at })));
    await read(target);
    for (const place of ofType(own, "diagramData")) await read(place);
    for (const place of ofType(own, "notesSlide")) await read(place, "speaker");
  }
  return rows;
}

// ---- cells ----
// Excel knows these number formats by their number alone.
const BUILT_IN = { 1: "0", 2: "0.00", 3: "#,##0", 4: "#,##0.00", 5: "#,##0", 6: "#,##0", 7: "#,##0.00", 8: "#,##0.00", 9: "0%", 10: "0.00%", 22: "d h", 37: "#,##0", 38: "#,##0", 39: "#,##0.00", 40: "#,##0.00", 41: "#,##0", 42: "#,##0", 43: "#,##0.00", 44: "#,##0.00" };
for (const [from, to, code] of [[14, 17, "d"], [18, 21, "h"], [27, 31, "d"], [32, 33, "h"], [34, 36, "d"], [45, 47, "h"], [50, 58, "d"]]) for (let id = from; id <= to; id++) BUILT_IN[id] = code;

/** What a number format asks for: { day, time, elapsed } or { before, after, … } or null, if the number should stay as it is. */
function numberFormat(code = "General") {
  const own = { before: "", after: "", day: false, time: false, elapsed: false, percent: false };
  let digits = null, month = false;
  for (const [all, quoted, escaped, currency, whole, decimals = "", scale] of code.matchAll(/"([^"]*)"|\\([^])|\[\$([^\]-]*)[^\]]*(?:\]|$)|\[(?:h+|m+|s+)\]|\[[^\]]*(?:\]|$)|[_*][^]|AM\/PM|A\/P|General|E[+-]|([#0?](?:[#0?,]*[#0?])?)(?:\.([#0?]*))?(,*)|[^]/gi)) {
    if (all === ";") break;
    const text = quoted ?? escaped ?? currency ?? (all === "%" || /^[\s$€£¥₺()+-]$/.test(all) ? all : "");
    if (whole || /^general$/i.test(all)) {
      // A second group of digits, a fraction, or a number in thousands
      if (digits || scale) return null;
      digits = { minimumIntegerDigits: Math.min(21, whole?.match(/0/g)?.length || 1), minimumFractionDigits: Math.min(20, decimals.match(/0/g)?.length || 0), maximumFractionDigits: 20, useGrouping: Boolean(whole?.includes(",")) };
    } else if (text) own[digits ? "after" : "before"] += text;
    else if (/^e[+-]$/i.test(all) || all === "@" || (all === "/" && digits)) return null;
    else if (/^\[?[hs]+\]?$/i.test(all)) own.time = true;
    else if (/^[dyeg]$/i.test(all)) own.day = true;
    else if (/^\[?m+\]?$/i.test(all)) month = true;
    if (all === "%") own.percent = true;
    else if (/^\[(?:h+|m+|s+)\]$/i.test(all)) own.elapsed = true;
  }
  own.day ||= month && !own.time;
  return own.day || own.time || digits ? { ...own, digits } : null;
}
const DAY = 86400;
/** A cell counts the days since the end of 1899, or since 1904. */
function moment(serial, { time, elapsed, ...format }, book) {
  // "14:30" on a certain day is that day, too. "36:00" is a duration.
  const seconds = Math.round(serial * DAY), days = Math.floor(seconds / DAY), day = format.day || (days > 0 && !elapsed), rest = seconds - (day ? days * DAY : 0);
  const two = (n) => String(n).padStart(2, "0");
  // Excel believes that 1900 was a leap year.
  const date = new Date(book.since1904 ? Date.UTC(1904, 0, 1 + days) : Date.UTC(1899, 11, (days < 60 ? 31 : 30) + days));
  // Making a formatter takes far longer than using it, and a sheet can hold a hundred thousand dates.
  book.dates ??= new Intl.DateTimeFormat(book.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return [
    day && book.dates.format(date),
    (time || rest) && `${Math.floor(rest / 3600)}:${two(Math.floor(rest / 60) % 60)}${rest % 60 ? `:${two(rest % 60)}` : ""}`,
  ].filter(Boolean).join(" ");
}
// Excel counts no more digits than that. The rest is noise from its calculations.
const exact = (number) => Number(number.toPrecision(15));
/** Not every number is a date, even if a cell has the format of one. */
const isMoment = (number, format) => (format?.day || format?.time) && number >= 0 && number < 2958466;
/** The number as Excel shows it, but with every digit it has. */
function numeral(value, format, book) {
  const number = Number(value);
  if (!Number.isFinite(number)) return value;
  if (isMoment(number, format)) return moment(number, format, book);
  const { before, after, percent, digits } = format?.digits ? format : { before: "", after: "", digits: { maximumFractionDigits: 20, useGrouping: false } }, shown = exact(percent ? number * 100 : number);
  const key = JSON.stringify(digits);
  if (!book.numbers.has(key)) book.numbers.set(key, new Intl.NumberFormat(book.locale, digits));
  return `${shown < 0 ? `-${before.replace("+", "")}` : before}${book.numbers.get(key).format(Math.abs(shown))}${after}`;
}
/**
 * What counts in a cell with a number: its value and what it is a number of. "48,000.00 TL" and "48000 TL" are
 * the same, "$48,000.00" is not. 1 January 1904 is day 1462 of the usual calendar.
 */
function counted(value, format, { since1904 }) {
  const number = Number(value), unit = format?.digits ? `${format.before}${format.after}`.replace(/[^\p{L}\p{Sc}\p{No}]/gu, "") : "";
  if (!Number.isFinite(number)) return value;
  const later = since1904 && isMoment(number, format) && (format.day || (number >= 1 && !format.elapsed)) ? 1462 : 0;
  return `${exact(number + later)}${unit && `\0${unit}`}`;
}

/** Texts of an Excel file, each inside one element of the given name. How a word is pronounced is left out. */
function excelTexts(xml, inside, use) {
  let text = null, at, spoken = false;
  walk(xml, {
    open(name, raw) {
      if (name === inside) [text, at] = ["", raw];
      else if (name === "x:rPh") spoken = true;
    },
    words(own, parent) {
      if (text !== null && !spoken && (parent === "x:t" || parent === ":text")) text += own;
    },
    close(name) {
      if (name === "x:rPh") spoken = false;
      if (name !== inside) return;
      use(line(text), at);
      text = null;
    },
  });
}
const line = (text) => inCell(tidy(text.replace(/_x([\da-f]{4})_/gi, (_, code) => String.fromCharCode(parseInt(code, 16))).replace(/\r\n?/g, "\n").replace(/\t/g, GAP)));
/** What stands above and below every printed page: "&L&\"Arial,Bold\"Offer&RPage &P" is "Offer   Page #". */
const printed = (text) => tidy(line(text).replace(/&(?:&|"[^"]*"|K(?:[\da-f]{6}|\d\d[+-]\d{3})|\d+|[PN](?:[+-]\d+)?|[^])/gi, (code) => (code === "&&" ? "&" : /^&[LCR]$/i.test(code) ? GAP : /^&[PNDTZFA]/i.test(code) ? "#" : "")));

async function sheetRows(archive, path, title, book) {
  const links = await references(archive, path), rows = [], asides = new Map();
  const note = (cell, text, kind) => {
    const row = +/\d+/.exec(cell);
    if (!asides.has(row)) asides.set(row, []);
    asides.get(row).push({ text, note: kind, line: row, unit: "row", sheet: title });
  };
  // Excel writes a conversation twice, the second time for older versions of itself.
  const [talks, comments] = [ofType(links, "threadedComment"), ofType(links, "comments")];
  for (const target of talks.length ? talks : comments) excelTexts(await archive.read(target), talks.length ? ":threadedComment" : "x:comment", (text, raw) => text && note(attributes(raw).ref, text, "comment"));

  const edges = new Map(), boxes = [];
  let row = 0, cell = null, cells = [], spoken = false, pages;
  walk(await archive.read(path), {
    open(name, raw) {
      if (name === "x:row") {
        row = +(attributes(raw).r || row + 1);
        cells = [];
      } else if (name === "x:c") cell = { ...attributes(raw), value: "", formula: null };
      else if (name === "x:f" && cell) cell.formula = "";
      else if (name === "x:rPh") spoken = true;
      // The first page and the even ones only have headers of their own if this is switched on.
      else if (name === "x:headerFooter") {
        const { differentFirst: first = "0", differentOddEven: even = "0" } = attributes(raw);
        pages = { odd: "1", even, first };
      } else if (name === "x:hyperlink") {
        const { ref, id, location } = attributes(raw), link = links.get(id);
        if (link?.outside) note(ref, link.target + (location ? `#${location}` : ""), "link");
      }
    },
    words(text, parent) {
      if (cell && !spoken && (parent === "x:v" || parent === "x:t")) cell.value += text;
      else if (cell && parent === "x:f") cell.formula += text;
      else if (pages && on(pages[/^x:(odd|even|first)(?:Header|Footer)$/.exec(parent)?.[1]] ?? "0")) edges.set(parent, (edges.get(parent) || "") + text);
    },
    close(name) {
      if (name === "x:rPh") spoken = false;
      else if (name === "x:c") {
        const { r, t = "n", s, value, formula } = cell, number = t === "n" && value.trim(), format = book.formats[+(s || 0)];
        // A formula that nothing has calculated yet. If its result is an empty text, the cell is empty.
        const text = !value && formula !== null && t !== "str" ? `=${formula}`
          : t === "s" ? book.strings[+value] ?? fail()
          : t === "b" ? (on(value) ? "TRUE" : "FALSE")
          : number ? numeral(number, format, book) : line(value);
        const column = r ? [.../^[A-Z]*/.exec(r)[0]].reduce((n, letter) => 26 * n + letter.charCodeAt(0) - 64, 0) : (cells.at(-1)?.column || 0) + 1;
        if (text) cells.push({ text, key: number ? counted(number, format, book) : text, column });
        cell = null;
      } else if (name === "x:row" && cells.length) {
        rows.push({ text: cells.map(({ text }) => text).join(GAP), key: cells.map(({ key }) => key).join(GAP), columns: columnsOf(cells.map(({ column }) => column)), line: row, unit: "row", sheet: title });
      }
    },
  });
  const all = rows.flatMap((own) => {
    const notes = asides.get(own.line) || [];
    asides.delete(own.line);
    return [own, ...notes];
  });
  for (const target of ofType(links, "drawing")) {
    for (const place of [target, ...ofType(await references(archive, target), "diagramData")]) {
      append(boxes, paragraphs(await archive.read(place), await references(archive, place)).rows.map(({ text, note = "box" }) => ({ text, note, sheet: title })));
    }
  }
  const edge = (kind) => [...new Set([...edges].map(([name, text]) => (name.endsWith(kind) ? printed(text) : "")))].filter(Boolean).map((text) => ({ text, note: kind.toLowerCase(), sheet: title }));
  return [{ text: title, note: "sheet" }, ...edge("Header"), ...[...all, ...[...asides.values()].flat()].sort((a, b) => a.line - b.line), ...boxes, ...edge("Footer")];
}
async function cellRows(archive, path, locale) {
  const links = await references(archive, path), sheets = [], rows = [];
  const book = { locale: locale === "en" ? "en-GB" : locale, since1904: false, strings: [], formats: [], numbers: new Map() };
  walk(await archive.read(path), {
    open(name, raw) {
      if (name === "x:sheet") sheets.push(attributes(raw));
      else if (name === "x:workbookPr") book.since1904 = on(attributes(raw).date1904 || "0");
    },
  });
  for (const target of ofType(links, "sharedStrings")) excelTexts(await archive.read(target), "x:si", (text) => book.strings.push(text));
  for (const target of ofType(links, "styles")) {
    const codes = new Map();
    let used = false;
    walk(await archive.read(target), {
      open(name, raw) {
        const own = attributes(raw);
        if (name === "x:numFmt") codes.set(own.numFmtId, own.formatCode);
        else if (name === "x:cellXfs") used = true;
        else if (name === "x:xf" && used) book.formats.push(numberFormat(codes.get(own.numFmtId) ?? BUILT_IN[own.numFmtId]));
      },
      close(name) {
        if (name === "x:cellXfs") used = false;
      },
    });
  }
  for (const { name, id } of sheets) {
    const link = links.get(id) || fail();
    if (link.type === "worksheet") append(rows, await sheetRows(archive, link.target, name, book));
  }
  return rows;
}

// ---- which program a file belongs to ----
const KINDS = [["Word", /wordprocessingml|ms-word/i, wordRows], ["Excel", /spreadsheetml|ms-excel/i, cellRows], ["PowerPoint", /presentationml|ms-powerpoint/i, slideRows]];
/** Files from before 2007, and files with a password, hold their parts under these names. */
function older(bytes) {
  const text = new TextDecoder("utf-16le").decode(bytes);
  return [["Office", "EncryptedPackage"], ["Word", "WordDocument"], ["PowerPoint", "PowerPoint Document"], ["Excel", "Workbook"], ["Excel", "Book\0"]].find(([, name]) => text.includes(name))?.[0];
}

/**
 * { format, office_status, rows }, or null if it is no file of these programs. rows are only read for a
 * comparison, with collect: { text, key, columns, note, page, line, unit, sheet }. The cells of a table are joined
 * by a wide space. columns tells where they stand if there is an empty one before or between them.
 * office_status: ok, limit, locked, old (.doc, .xls, .ppt or .xlsb) or unreadable
 */
export async function readOffice(bytes, { collect = false, locale = "en" } = {}) {
  if (bytes[0] === 0xd0) {
    const format = older(bytes);
    return format ? { format, office_status: format === "Office" ? "locked" : "old" } : null;
  }
  let archive, main, kind;
  try {
    archive = openArchive(bytes, collect ? MAX_XML : MAX_NAMES);
    [main] = ofType(await references(archive, ""), "officeDocument");
    if (!main) return null;
    walk(await archive.read("[Content_Types].xml"), {
      open(name, raw) {
        const { PartName, Extension, ContentType } = attributes(raw), named = PartName?.toLowerCase() === `/${main.toLowerCase()}`;
        if (named || (!kind && Extension && main.toLowerCase().endsWith(`.${Extension.toLowerCase()}`))) kind = KINDS.find(([, type]) => type.test(ContentType)) || (named ? null : kind);
      },
    });
  } catch {
    return null;
  }
  if (!kind) return null;
  const [format, , read] = kind;
  if (!collect) return { format };
  // Excel can store its sheets in a form of its own instead of as XML.
  if (/\.bin$/i.test(main)) return { format, office_status: "old" };
  try {
    return { format, office_status: "ok", rows: await read(archive, main, locale) };
  } catch (error) {
    return { format, office_status: error.message === "limit" ? "limit" : "unreadable" };
  }
}

if (typeof DedicatedWorkerGlobalScope !== "undefined" && self instanceof DedicatedWorkerGlobalScope) {
  self.onmessage = async ({ data: { bytes, ...options } }) => self.postMessage({ result: await readOffice(bytes, options) });
}
