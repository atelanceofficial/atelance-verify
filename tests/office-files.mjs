/*
 * Small Word, Excel and PowerPoint files for the tests, made by hand. They hold just what a test is about,
 * so they can also be broken in just one place.
 */
import { crc32, deflateRawSync } from "node:zlib";

/** An archive of { path: text }. change(entry) may spoil an entry before it is written. */
export function zip(files, { change = () => {}, stored = false, zip64 = false } = {}) {
  const locals = [], central = [];
  let at = 0;
  for (const [path, text] of Array.isArray(files) ? files : Object.entries(files)) {
    const raw = Buffer.from(text), entry = { name: Buffer.from(path), flags: 0, method: stored ? 0 : 8, crc: crc32(raw), data: stored ? raw : deflateRawSync(raw), size: raw.length };
    change(entry, path);
    const head = (length, id) => {
      const own = Buffer.alloc(length), shift = length === 30 ? 0 : 2;
      own.writeUInt32LE(id, 0);
      own.writeUInt16LE(entry.flags, 6 + shift);
      own.writeUInt16LE(entry.method, 8 + shift);
      own.writeUInt32LE(entry.crc, 14 + shift);
      own.writeUInt32LE(entry.data.length, 18 + shift);
      own.writeUInt32LE(entry.size, 22 + shift);
      own.writeUInt16LE(entry.name.length, 26 + shift);
      return own;
    };
    const local = Buffer.concat([head(30, 0x04034b50), entry.name, entry.data]), listed = head(46, 0x02014b50);
    let extra = Buffer.alloc(0);
    if (zip64) {
      extra = Buffer.alloc(8 + 4 + 24);
      extra.writeUInt16LE(0x5455, 0); // another field comes first
      extra.writeUInt16LE(4, 2);
      extra.writeUInt16LE(1, 8);
      extra.writeUInt16LE(24, 10);
      [entry.size, entry.data.length, at].forEach((value, i) => extra.writeBigUInt64LE(BigInt(value), 12 + i * 8));
      for (const field of [20, 24, 42]) listed.writeUInt32LE(0xffffffff, field);
    } else listed.writeUInt32LE(at, 42);
    listed.writeUInt16LE(extra.length, 30);
    central.push(listed, entry.name, extra);
    locals.push(local);
    at += local.length;
  }
  const list = Buffer.concat(central), end = Buffer.alloc(22), entries = locals.length;
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries, 8);
  end.writeUInt16LE(entries, 10);
  end.writeUInt32LE(list.length, 12);
  end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...locals, list, end]));
}

export const SCHEMAS = "http://schemas.openxmlformats.org", RELATIONS = `${SCHEMAS}/officeDocument/2006/relationships`;
export const NAMES = `xmlns:r="${RELATIONS}" xmlns:w="${SCHEMAS}/wordprocessingml/2006/main" xmlns:a="${SCHEMAS}/drawingml/2006/main" xmlns:p="${SCHEMAS}/presentationml/2006/main" xmlns:mc="${SCHEMAS}/markup-compatibility/2006" xmlns:m="${SCHEMAS}/officeDocument/2006/math"`;
export const TYPES = {
  "word/document.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
  "xl/workbook.xml": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",
  "ppt/presentation.xml": "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml",
};
/** links: [[id, type, target, outside]] */
export const relations = (links) => `<?xml version="1.0"?><Relationships xmlns="${SCHEMAS}/package/2006/relationships">${links.map(([id, type, target, outside]) => `<Relationship Id="${id}" Type="${RELATIONS}/${type}" Target="${target}"${outside ? ' TargetMode="External"' : ""}/>`).join("")}</Relationships>`;
/** parts: { path: text or [text, links] }; the first one is the main part */
export function office(parts, options, type) {
  const main = Object.keys(parts)[0], files = {
    "[Content_Types].xml": `<Types xmlns="${SCHEMAS}/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/${main}" ContentType="${type || TYPES[main]}"/></Types>`,
    "_rels/.rels": relations([["rId1", "officeDocument", main]]),
  };
  for (const [path, part] of Object.entries(parts)) {
    const [text, links] = [part].flat(1).length > 1 ? part : [part];
    files[path] = text;
    if (links) files[path.replace(/[^/]*$/, "_rels/$&.rels")] = relations(links);
  }
  return zip(files, options);
}
// ---- Word ----
export const word = (body, more = {}, links, options) => office({ "word/document.xml": [`<w:document ${NAMES}><w:body>${body}</w:body></w:document>`, links || []], ...more }, options);
export const p = (...runs) => `<w:p>${runs.map((run) => (run[0] === "<" ? run : `<w:r><w:t xml:space="preserve">${run}</w:t></w:r>`)).join("")}</w:p>`;
export const table = (...rows) => `<w:tbl>${rows.map((row) => `<w:tr>${row.map((cell) => `<w:tc>${[cell].flat().map((text) => p(text)).join("")}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`;

// ---- Excel ----
/** The names of a sheet, its comments and everything else in a workbook */
export const BOOK = `xmlns="${SCHEMAS}/spreadsheetml/2006/main" xmlns:r="${RELATIONS}"`;
export function excel(sheets, { strings = [], formats = [], more = {}, workbook = "" } = {}) {
  const names = Object.keys(sheets), parts = {
    "xl/workbook.xml": [`<workbook ${BOOK}>${workbook}<sheets>${names.map((name, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="s${i}"/>`).join("")}</sheets></workbook>`, [...names.map((name, i) => [`s${i}`, "worksheet", `worksheets/sheet${i + 1}.xml`]), ["x1", "sharedStrings", "sharedStrings.xml"], ["x2", "styles", "styles.xml"]]],
    "xl/sharedStrings.xml": `<sst ${BOOK}>${strings.map((text) => `<si>${text[0] === "<" ? text : `<t>${text}</t>`}</si>`).join("")}</sst>`,
    "xl/styles.xml": `<styleSheet ${BOOK}><numFmts>${formats.map((code, i) => (typeof code === "string" ? `<numFmt numFmtId="${200 + i}" formatCode="${code.replaceAll('"', "&quot;")}"/>` : "")).join("")}</numFmts><cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs><xf numFmtId="0"/>${formats.map((code, i) => `<xf numFmtId="${typeof code === "string" ? 200 + i : code}"/>`).join("")}</cellXfs></styleSheet>`,
  };
  names.forEach((name, i) => (parts[`xl/worksheets/sheet${i + 1}.xml`] = [sheets[name]].flat().length > 1 ? [`<worksheet ${BOOK}>${sheets[name][0]}</worksheet>`, sheets[name][1]] : `<worksheet ${BOOK}>${sheets[name]}</worksheet>`));
  return office({ ...parts, ...more });
}
export const cells = (...rows) => `<sheetData>${rows.map((row, i) => `<row r="${i + 1}">${row.join("")}</row>`).join("")}</sheetData>`;
export const n = (value, style = 0) => `<c s="${style}"><v>${value}</v></c>`;

// ---- PowerPoint ----
/** A slide, or the notes of one, from its shapes */
export const slide = (...shapes) => `<p:sld ${NAMES}><p:cSld><p:spTree>${shapes.join("")}</p:spTree></p:cSld></p:sld>`;
export const shape = (...texts) => `<p:sp><p:txBody>${texts.map((text) => `<a:p>${text[0] === "<" ? text : `<a:r><a:t>${text}</a:t></a:r>`}</a:p>`).join("")}</p:txBody></p:sp>`;
/** slides: the parts in the order of their file names. order: the order in which they are shown */
export const powerpoint = (slides, { order = slides.map((_, i) => i), more = {} } = {}) => office({
  "ppt/presentation.xml": [`<p:presentation ${NAMES}><p:sldIdLst>${order.map((i) => `<p:sldId id="${256 + i}" r:id="r${i}"/>`).join("")}</p:sldIdLst></p:presentation>`, slides.map((_, i) => [`r${i}`, "slide", `slides/slide${i + 1}.xml`])],
  ...Object.fromEntries(slides.map((own, i) => [`ppt/slides/slide${i + 1}.xml`, own])),
  ...more,
});

/** A file from before 2007, or one with a password: a container that names what is inside */
export const container = (name) => new Uint8Array(Buffer.concat([Buffer.from("d0cf11e0a1b11ae1", "hex"), Buffer.alloc(504), Buffer.from(`${name}\0`, "utf16le")]));
