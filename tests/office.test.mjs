import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { File } from "node:buffer";
import engine from "../site/review-engine.js";
import { compareVersions } from "../site/compare-versions.mjs";
import { readOffice } from "../site/office.mjs";
import { BOOK, NAMES, SCHEMAS, TYPES, cells, container, excel, n, office, p, powerpoint, relations, shape, slide, table, word, zip } from "./office-files.mjs";

const read = (bytes, locale = "en") => readOffice(bytes, { collect: true, locale });
/** "text", or "note: text" */
const said = ({ rows }) => rows.map(({ text, note }) => (note ? `${note}: ${text}` : text).replaceAll("\u2003", " | "));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const compare = (a, b, names = ["a.docx", "b.docx"]) => compareVersions(new File([a], names[0]), new File([b], names[1]), { engine, hash, office: (bytes) => readOffice(bytes, { collect: true }) });
const BOOKS = ["a.xlsx", "b.xlsx"];
/** What a comparison says of its rows: [kind, before, after] */
const differences = ({ edits }) => edits.map(({ kind, before, after }) => [kind, ...[before, after].map((row) => row && row.text.replaceAll("\u2003", " | "))]);
/** A sheet as Excel writes it: { A1: 5, C1: "text" } */
const grid = (own, end = "") => {
  const rows = new Map();
  for (const [ref, value] of Object.entries(own)) {
    const row = +/\d+/.exec(ref)[0], cell = typeof value === "number" ? `<c r="${ref}"><v>${value}</v></c>` : value[0] === "<" ? value.replace("<c", `<c r="${ref}"`) : `<c r="${ref}" t="inlineStr"><is><t>${value}</t></is></c>`;
    rows.set(row, (rows.get(row) || "") + cell);
  }
  return `<sheetData>${[...rows].map(([row, text]) => `<row r="${row}">${text}</row>`).join("")}</sheetData>${end}`;
};

test("a file is recognised by what it holds, whatever its archive looks like", async () => {
  const contract = word(p("Hello")), kind = async (bytes) => (await readOffice(bytes))?.format;
  assert.deepEqual(await readOffice(contract), { format: "Word" }, "without a comparison, only the kind is of interest");
  assert.equal(await kind(office({ "xl/workbook.xml": "<a/>" })), "Excel");
  assert.equal(await kind(office({ "ppt/presentation.xml": "<a/>" })), "PowerPoint");
  assert.equal(await kind(office({ "word/document.xml": "<a/>" }, {}, "application/vnd.ms-word.document.macroEnabled.main+xml")), "Word");
  assert.equal(await kind(zip({ "a.txt": "a" })), undefined);
  assert.equal(await kind(zip({ mimetype: "application/vnd.oasis.opendocument.text", "content.xml": "<a/>" })), undefined);
  assert.equal(await kind(Uint8Array.of(80, 75, 3, 4, 0, 0)), undefined);
  for (const options of [{ stored: true }, { zip64: true }, { change: (entry) => void (entry.name = Buffer.from(entry.name.toString().toUpperCase())) }])
    assert.deepEqual(said(await read(word(p("Hello"), {}, [], options))), ["Hello"]);

  // files from before 2007, and files with a password, are containers of another kind
  for (const [name, format, office_status] of [["WordDocument", "Word", "old"], ["Workbook", "Excel", "old"], ["Book", "Excel", "old"], ["PowerPoint Document", "PowerPoint", "old"], ["EncryptedPackage", "Office", "locked"]])
    assert.deepEqual(await read(container(name)), { format, office_status });
  assert.equal(await read(container("Something")), null);
});

test("a Word document is read paragraph by paragraph, and a row of a table is one line", async () => {
  const { format, office_status, rows } = await read(word(`${p("Total: ", "<w:r><w:rPr><w:b/></w:rPr><w:t>48,000 €</w:t></w:r>")}${p("")}${table(["Design", "1", "48,000 €"], ["Print", "", "1,200 €"], ["", ["First line", "Second line"]])}${p("A &amp; B &lt;C&gt; &#x20AC; &#305;")}<w:p><w:r><w:t> kept only with a mark </w:t><w:tab/><w:t>tab</w:t><w:br/><w:t>line</w:t><w:noBreakHyphen/><w:t>end</w:t></w:r></w:p>`));
  assert.deepEqual([format, office_status], ["Word", "ok"]);
  assert.deepEqual(rows.map(({ text, line, unit }) => [text, line, unit]), [
    ["Total: 48,000 €", 1, "paragraph"],
    ["Design\u20031\u200348,000 €", 2, "paragraph"],
    ["Print\u20031,200 €", 3, "paragraph"],
    ["First line", 4, "paragraph"],
    ["Second line", 5, "paragraph"],
    ["A & B <C> € ı", 6, "paragraph"],
    ["kept only with a mark\u2003tab line-end", 7, "paragraph"],
  ]);
});

test("tracked changes count as accepted", async () => {
  const run = (text) => `<w:r><w:t>${text}</w:t></w:r>`, gone = (text) => `<w:r><w:delText>${text}</w:delText></w:r>`;
  assert.deepEqual(said(await read(word([
    p(`<w:r><w:t xml:space="preserve">Fee: </w:t></w:r><w:del w:id="1">${gone("48")}</w:del><w:ins w:id="2">${run("56")}</w:ins>`),
    p(`<w:moveFrom w:id="3">${run("moved")}</w:moveFrom>`),
    p(`<w:moveTo w:id="4">${run("moved")}</w:moveTo>`),
    `<w:p><w:pPr><w:rPr><w:del w:id="5"/></w:rPr></w:pPr>${run("one paragraph")}</w:p>`,
    p(" that were two"),
    `<w:p><w:pPr><w:rPr><w:del w:id="6"/></w:rPr></w:pPr>${run("The end")}</w:p>`,
  ].join("")))), ["Fee: 56", "moved", "one paragraph that were two", "The end"]);
});

test("links, notes, comments, headers and footers stand next to the text they belong to", async () => {
  const links = [["r1", "hyperlink", "https://a.example/?x=1&amp;y=2", true], ["r2", "header", "header1.xml"], ["r3", "header", "header2.xml"], ["r4", "footer", "footer1.xml"], ["r5", "comments", "comments.xml"], ["r6", "footnotes", "footnotes.xml"], ["r7", "endnotes", "/word/endnotes.xml"], ["r8", "hyperlink", "#inside"]];
  const more = {
    "word/header1.xml": `<w:hdr ${NAMES}>${p("Draft 1")}</w:hdr>`,
    "word/header2.xml": `<w:hdr ${NAMES}>${p("Draft 1")}</w:hdr>`,
    "word/footer1.xml": `<w:ftr ${NAMES}>${p("Page ", '<w:fldSimple w:instr=" PAGE "><w:r><w:t>7</w:t></w:r></w:fldSimple>', " of ", "<w:r><w:fldChar w:fldCharType=\"begin\"/></w:r><w:r><w:instrText> NUMPAGES </w:instrText></w:r><w:r><w:fldChar w:fldCharType=\"separate\"/></w:r><w:r><w:t>12</w:t></w:r><w:r><w:fldChar w:fldCharType=\"end\"/></w:r>", " - private")}</w:ftr>`,
    "word/comments.xml": `<w:comments ${NAMES}><w:comment w:id="0" w:author="A">${p("Too much?")}</w:comment><w:comment w:id="1" w:author="B">${p("Nobody points here")}</w:comment></w:comments>`,
    "word/footnotes.xml": [`<w:footnotes ${NAMES}><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:id="1">${p("<w:r><w:footnoteRef/></w:r>", "See ", '<w:hyperlink r:id="r1"><w:r><w:t>this</w:t></w:r></w:hyperlink>')}</w:footnote></w:footnotes>`, [["r1", "hyperlink", "https://b.example", true]]],
    "word/endnotes.xml": `<w:endnotes ${NAMES}><w:endnote w:id="1">${p("Last note")}</w:endnote></w:endnotes>`,
  };
  const field = (code, result) => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> ${code.slice(0, 9)}</w:instrText></w:r><w:r><w:instrText>${code.slice(9)} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>${result}</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
  const file = await read(word([
    p("Fee", "<w:r><w:commentReference w:id=\"0\"/></w:r>", "<w:r><w:footnoteReference w:id=\"1\"/></w:r>"),
    p('<w:hyperlink r:id="r1"><w:r><w:t>Pay here</w:t></w:r></w:hyperlink>'),
    p('<w:hyperlink w:anchor="x" r:id="r8"><w:r><w:t>Inside</w:t></w:r></w:hyperlink>'),
    p(field('HYPERLINK "https://c.example" \\o "tip"', "Or here")),
    p("End", "<w:r><w:endnoteReference w:id=\"1\"/></w:r>"),
  ].join(""), more, links));
  assert.deepEqual(said(file), [
    "header: Draft 1", "Fee", "comment: Too much?", "footnote: See this", "link: https://b.example", "Pay here", "link: https://a.example/?x=1&y=2", "Inside", "Or here", "link: https://c.example", "End", "footnote: Last note", "comment: Nobody points here", "footer: Page # of # - private",
  ]);
  assert.deepEqual(file.rows.slice(1, 5).map(({ line }) => line), [1, 1, 1, 1]);
});

test("form fields, symbols, formulas and text boxes are text, too", async () => {
  const box = (kind, more) => `<w:r><w:fldChar w:fldCharType="begin"><w:ffData>${kind === "tick" ? `<w:checkBox><w:default w:val="0"/>${more}</w:checkBox>` : `<w:ddList>${more}<w:listEntry w:val="cash"/><w:listEntry w:val="card"/></w:ddList>`}</w:ffData></w:fldChar></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
  const text = (words) => `<w:txbxContent>${p(words)}</w:txbxContent>`;
  assert.deepEqual(said(await read(word([
    p(box("tick", '<w:checked/>'), " yes ", box("tick", ""), " no"),
    p("By ", box("list", '<w:result w:val="1"/>')),
    p('<w:r><w:sym w:font="Wingdings" w:char="F0FE"/></w:r>', " agreed"),
    // A bullet typed in a symbol font has a code that no other font knows. Several in a row could be anything, so they stay.
    p("\uf0b7 First \uf0fc"), p("\uf0b7\uf0a7 Second"),
    p("<m:oMath><m:r><m:t>a²=b</m:t></m:r></m:oMath>"),
    p(`<w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing>${text("In a box")}</w:drawing></mc:Choice><mc:Fallback><w:pict>${text("In a box")}</w:pict></mc:Fallback></mc:AlternateContent></w:r>`, "Around it"),
    p("<w:sdt><w:sdtContent><w:r><w:t>Filled in</w:t></w:r></w:sdtContent></w:sdt>"),
  ].join("")))), ["☒ yes ☐ no", "By card", "☒ agreed", "• First ✓", "\uf0b7\uf0a7 Second", "a²=b", "In a box", "Around it", "Filled in"]);
});

test("pages are counted where Word has noted its breaks", async () => {
  const broken = '<w:r><w:lastRenderedPageBreak/></w:r>';
  const { rows } = await read(word([p("one"), p("two"), p(broken, "three"), p("four ", broken, "goes on"), p("five")].join("")));
  assert.deepEqual(rows.map(({ text, page, line }) => [text, page, line]), [["one", 1, 1], ["two", 1, 2], ["three", 2, 1], ["four goes on", 2, 2], ["five", 3, 1]]);
});

test("the names in a file may be shortened in any way", async () => {
  const strict = `<?xml version="1.0"?><!-- x --><d:document xmlns:d='http://purl.oclc.org/ooxml/wordprocessingml/main'><d:body><d:p><d:r><d:t><![CDATA[a < b]]></d:t></d:r></d:p></d:body></d:document>`;
  assert.deepEqual(said(await read(office({ "word/document.xml": strict }))), ["a < b"]);
  const plain = `<document xmlns="${SCHEMAS}/wordprocessingml/2006/main"><body><p><r><t>no prefix</t></r></p><other xmlns="x"><p><r><t>not Word</t></r></p></other></body></document>`;
  assert.deepEqual(said(await read(office({ "word/document.xml": plain }))), ["no prefix"]);
  const wide = Buffer.concat([Buffer.from("\ufeff", "utf16le"), Buffer.from(`<w:document ${NAMES}><w:body>${p("İki bayt")}</w:body></w:document>`, "utf16le")]);
  assert.deepEqual(said(await read(office({ "word/document.xml": wide }))), ["İki bayt"]);
});

test("an Excel workbook is read row by row, with the values that its cells show", async () => {
  const { format, rows } = await read(excel({
    Prices: [`${cells(['<c t="s"><v>0</v></c>', '<c t="s"><v>1</v></c>'], ['<c t="inlineStr"><is><t>Inline</t></is></c>', "<c/>", '<c t="b"><v>1</v></c>', '<c t="e"><v>#REF!</v></c>', '<c t="str"><f>A1</f><v>text</v></c>'], ["<c><f>SUM(A1:A2)</f></c>", n(5)])}<hyperlinks><hyperlink ref="A2" r:id="h1"/><hyperlink ref="A3" location="Notes!A1"/></hyperlinks>`, [["h1", "hyperlink", "https://a.example", true], ["c1", "comments", "../comments1.xml"]]],
    "Notes &amp; more": cells([n(1)]),
  }, {
    strings: ["Design", "<r><t>two </t></r><r><t>runs</t></r><rPh><t>spoken</t></rPh>"],
    more: { "xl/comments1.xml": `<comments ${BOOK}><commentList><comment ref="B1" authorId="0"><text><r><t>Old price</t></r></text></comment><comment ref="C9" authorId="0"><text><t>Far away</t></text></comment></commentList></comments>` },
  }));
  assert.equal(format, "Excel");
  assert.deepEqual(rows.map(({ text, note, line, sheet }) => [note || "", sheet || "", line || 0, text.replaceAll("\u2003", " | ")]), [
    ["sheet", "", 0, "Prices"],
    ["", "Prices", 1, "Design | two runs"],
    ["comment", "Prices", 1, "Old price"],
    ["", "Prices", 2, "Inline | TRUE | #REF! | text"],
    ["link", "Prices", 2, "https://a.example"],
    ["", "Prices", 3, "=SUM(A1:A2) | 5"],
    ["comment", "Prices", 9, "Far away"],
    ["sheet", "", 0, "Notes & more"],
    ["", "Notes & more", 1, "1"],
  ]);
});

test("numbers and dates look as they do in Excel, but no digit is lost", async () => {
  const shown = async (code, value, locale = "en", options) => (await read(excel({ S: cells([n(value, 1)]) }, { formats: [code], ...options }), locale)).rows[1].text;
  for (const [code, value, text] of [
    ["General", 0.1 + 0.2, "0.3"], [2, 5, "5.00"], [4, 48000, "48,000.00"], ["#,##0", 1234.567, "1,234.567"], [10, 0.185, "18.50%"], ["0%", 0.185, "18.5%"],
    ['#,##0.00 "TL"', 48000, "48,000.00 TL"], ['"$"#,##0.00', -5, "-$5.00"], ["#,##0.00\\ [$₺-41F]", 1.5, "1.50 ₺"], ['_-* #,##0.00\\ "₺"_-;\\-* #,##0.00\\ "₺"_-', 2, "2.00 ₺"], ['0" pcs"', 5, "5 pcs"], ["00000", 7, "00007"],
    ["#,##0,", 1234567, "1234567"], ["0.00E+00", 1234.5, "1234.5"], ["# ?/?", 1.5, "1.5"], ['"yes";"no"', 1, "1"],
    [14, 46458, "12 March 2027"], ["mm/dd/yyyy", 46458, "12 March 2027"], ["[$-41F]d mmmm yyyy;@", 46458, "12 March 2027"], ['yyyy"年"m"月"', 46458, "12 March 2027"], [22, 46458.604166666664, "12 March 2027 14:30"], ["h:mm AM/PM", 46458.604166666664, "12 March 2027 14:30"], ["h:mm", 0.5, "12:00"], ["[h]:mm", 1.5, "36:00"], ["mm:ss", 0.01, "0:14:24"], [14, -1, "-1"], [14, 1, "1 January 1900"], [14, 60, "28 February 1900"], [14, 61, "1 March 1900"],
  ]) assert.equal(await shown(code, value), text, `${code} ${value}`);
  assert.equal(await shown('#,##0.00 "TL"', 48000, "tr"), "48.000,00 TL");
  assert.equal(await shown(14, 46458, "tr"), "12 Mart 2027");
  assert.equal(await shown(14, 0, "en", { workbook: '<workbookPr date1904="1"/>' }), "1 January 1904");
  // Another format makes no difference, another value does.
  const key = async (code, value) => (await read(excel({ S: cells([n(value, 1)]) }, { formats: [code] }))).rows[1].key;
  assert.equal(await key("0%", 0.5), await key("0.00", "5E-1"));
});

test("a PowerPoint presentation is read in the order of its slides, with the speaker’s notes", async () => {
  const { format, rows } = await read(powerpoint([
    [slide(shape("Second"), "<a:tbl><a:tr><a:tc><a:p><a:r><a:t>Fee</a:t></a:r></a:p></a:tc><a:tc><a:p><a:r><a:t>48</a:t></a:r></a:p></a:tc></a:tr></a:tbl>", shape('<a:fld type="slidenum"><a:t>2</a:t></a:fld>', '<a:r><a:rPr><a:hlinkClick r:id="h"/></a:rPr><a:t>Site</a:t></a:r>')), [["n", "notesSlide", "../notesSlides/notes1.xml"], ["h", "hyperlink", "https://a.example", true]]],
    slide(shape("First")),
  ], { order: [1, 0], more: { "ppt/notesSlides/notes1.xml": slide(shape("Say hello")) } }));
  assert.equal(format, "PowerPoint");
  assert.deepEqual(rows.map(({ text, note, line, unit }) => [unit, line, note || "", text.replaceAll("\u2003", " | ")]), [["slide", 1, "", "First"], ["slide", 2, "", "Second"], ["slide", 2, "", "Fee | 48"], ["slide", 2, "", "Site"], ["slide", 2, "link", "https://a.example"], ["slide", 2, "speaker", "Say hello"]]);
});

test("a file that can’t be read as a whole isn’t read at all", async () => {
  const body = p("Hello"), only = (change) => ({ change: (entry, path) => path === "word/document.xml" && change(entry) });
  const status = async (bytes) => (await read(bytes)).office_status;
  assert.equal(await status(word(body, {}, [], only((entry) => (entry.crc ^= 1)))), "unreadable", "a checksum that is wrong");
  assert.equal(await status(word(body, {}, [], only((entry) => (entry.flags |= 1)))), "unreadable", "a password");
  assert.equal(await status(word(body, {}, [], only((entry) => (entry.method = 9)))), "unreadable", "another compression");
  assert.equal(await status(word(body, {}, [], only((entry) => (entry.data = entry.data.subarray(0, 40))))), "unreadable", "a file that is cut off");
  for (const broken of [`${body}</w:tbl>`, `${body}<w:p>`, `${body}&unknown;`, `${body}&constructor;`, p("Fish & chips"), `${body}<w:p a=1/>`, `${body}<w:altChunk r:id="r9"/>`, `<w:hyperlink`]) assert.equal(await status(word(broken)), "unreadable", broken);
  assert.equal(await status(office({ "word/document.xml": `<!DOCTYPE a [<!ENTITY b "c">]><w:document ${NAMES}/>` })), "unreadable");
  assert.equal(await status(excel({ S: cells(['<c t="s"><v>7</v></c>']) })), "unreadable", "a text that is missing");
  assert.equal(await status(word(body, { "word/big.xml": "" }, [["r1", "header", "missing.xml"]])), "unreadable");
  assert.equal(await status(word(p(" ".repeat(65 * 1024 * 1024)))), "limit", "a small file that unpacks to a huge one");
  // Two files of the same name: nobody knows which of them Word would show.
  const parts = Object.entries({ "[Content_Types].xml": `<Types><Override PartName="/word/document.xml" ContentType="${TYPES["word/document.xml"]}"/></Types>`, "_rels/.rels": relations([["r", "officeDocument", "word/document.xml"]]), "word/document.xml": `<w:document ${NAMES}>${body}</w:document>` });
  assert.deepEqual(said(await read(zip(parts))), ["Hello"]);
  assert.equal(await read(zip([...parts, ["Word/Document.xml", `<w:document ${NAMES}>${p("Bye")}</w:document>`]])), null);
});

test("a file that is made to be slow holds nobody up", async () => {
  const size = 2 ** 18, long = (unit) => unit.repeat(size / unit.length);
  const types = (own) => zip({ "[Content_Types].xml": `<Types><Override PartName="/word/document.xml" ContentType="${TYPES["word/document.xml"]}"/>${own}</Types>`, "_rels/.rels": relations([["r", "officeDocument", "word/document.xml"]]), "word/document.xml": `<w:document ${NAMES}>${p("a")}</w:document>` });
  const nested = (n, own = () => "") => Array.from({ length: n }, (_, i) => `<a${own(i)}>`).join("") + "</a>".repeat(n);
  const sheet = (own, formats) => excel({ S: `<sheetData><row r="1">${own}</row></sheetData>` }, { formats });
  const files = {
    ampersands: types(long("&")), "a long name": types(`<Override ${long("a")}:b:c="1"/>`), "a name with colons": types(`<Override ${long("a:")}b="1"/>`), "deep elements": types(nested(20000)), "names inside names": types(nested(900, (i) => ` xmlns:b${i}="c"`) + `<b xmlns:c="d"/>`.repeat(5000)),
    "names in one element": types(`<a${Array.from({ length: 9000 }, (_, i) => ` xmlns:b${i}="c"`).join("")}>${'<b xmlns:c="d"/>'.repeat(9000)}</a>`),
    blanks: word(p(`a${long(" ")}a`)), "wide spaces": word(p(`a${long("\u2003 ")}a`)), "a number format": sheet(n(5, 1), [long("[")]), "another number format": sheet(n(5, 1), [long("[$")]),
    "a path": word(p("a"), {}, [["r", "footnotes", `${long("a")}/b`]]),
  };
  for (const [name, bytes] of Object.entries(files)) {
    const before = process.cpuUsage().user;
    await readOffice(bytes);
    await read(bytes);
    assert((process.cpuUsage().user - before) / 1000 < 1500, name);
  }
  // The names of the parts are read on the page itself, and never take more than a moment.
  assert.equal(await readOffice(types(" ".repeat(5 * 1024 * 1024))), null);
  assert.equal((await read(types(" ".repeat(5 * 1024 * 1024)))).office_status, "ok");
});

test("a sheet with more rows than a function can take at once is read as well", async () => {
  const long = (last) => excel({ S: `<sheetData>${Array.from({ length: 130000 }, (_, i) => `<row r="${i + 1}"><c><v>${i < 129999 ? i : last}</v></c></row>`).join("")}</sheetData>` });
  assert.equal((await read(long(1))).rows.length, 130001);
  assert.deepEqual((await compare(long(1), long(2), BOOKS)).summary.reason, "limit");
});

test("a value that stands in another column is a difference", async () => {
  const columns = ({ rows }) => rows.filter(({ note }) => !note).map(({ text, columns }) => [text.replaceAll("\u2003", " | "), columns]);
  assert.deepEqual(columns(await read(excel({ S: grid({ A1: "Fee", B1: 5, A2: "Fee", C2: 5, AB3: 7 }) }))), [["Fee | 5", undefined], ["Fee | 5", [1, 3]], ["7", [28]]]);
  const cell = (text, own = "") => `<w:tc><w:tcPr>${own}</w:tcPr>${p(text)}</w:tc>`, row = (...own) => `<w:tr>${own.join("")}</w:tr>`;
  assert.deepEqual(columns(await read(word(`<w:tbl>${[
    row(cell("Fee"), cell(""), cell("5")),
    row(cell("Total", '<w:gridSpan w:val="2"/>'), cell("5")),
    row('<w:trPr><w:gridBefore w:val="1"/></w:trPr>', cell("a"), cell("b")),
    row(cell("a</w:t><w:tab/><w:t>b"), cell("c")),
  ].join("")}</w:tbl>`))), [["Fee | 5", [1, 3]], ["Total | 5", [1, 3]], ["a | b", [2, 3]], ["a\u2002b | c", undefined]]);

  // from "debit" to "credit"
  const sheet = (own, more = {}) => excel({ Ledger: grid({ A1: "Text", B1: "Debit", C1: "Credit", A2: "Rent", ...own }), ...more });
  assert.deepEqual(differences(await compare(sheet({ B2: 500 }), sheet({ C2: 500 }), BOOKS)), [["changed", "Rent | 500 | –", "Rent | – | 500"]]);
  assert.deepEqual(differences(await compare(word(table(["Yes", "No"], ["x", ""])), word(table(["Yes", "No"], ["", "x"])))), [["changed", "x | –", "– | x"]]);
  // A column that was inserted only shifts the others. A renamed sheet is still the same one.
  const list = (names, extra = 0) => grid(Object.fromEntries(["Name", "Anna", "Berk", "Chloé", "Dilan"].flatMap((name, i) => [[`A${i + 1}`, name], ...(extra ? [[`B${i + 1}`, `new ${i}`]] : []), [`${extra ? "C" : "B"}${i + 1}`, names[i]]])));
  const cities = ["City", "Bonn", "İzmir", "Lyon", "Ankara"], other = ["City", "Bonn", "İzmir", "Nice", "Ankara"];
  assert.deepEqual(differences(await compare(excel({ S: list(cities) }), excel({ S: list(other, 1) }), BOOKS)).map(([, before]) => before), ["Name | – | City", "Anna | – | Bonn", "Berk | – | İzmir", "Chloé | – | Lyon", "Dilan | – | Ankara"]);
  assert.deepEqual(differences(await compare(excel({ Old: list(cities, 1) }), excel({ New: list(other, 1) }), BOOKS)), [["changed", "Old", "New"], ["changed", "Chloé | new 3 | Lyon", "Chloé | new 3 | Nice"]]);
  // Two columns that have changed places are two others, whatever they hold.
  const [there, back] = [[1, 2], [2, 1]].map((order) => sheet(Object.fromEntries([3, 4, 5, 6, 7].flatMap((line) => [[`A${line}`, `Line ${line}`], ...order.map((n, i) => [`${"BC"[i]}${line}`, n * 100 + line])]))));
  assert.equal((await compare(there, back, BOOKS)).summary.counts.changed, 5);
});

test("the currency of a cell counts, and so does the calendar of the workbook", async () => {
  const sheet = (value, code, options) => excel({ S: cells([n(value, 1)]) }, { formats: [code], ...options }), old = { workbook: '<workbookPr date1904="1"/>' };
  assert.deepEqual(differences(await compare(sheet(500, '"$"#,##0.00'), sheet(500, '#,##0.00 "€"'), BOOKS)), [["changed", "$500.00", "500.00 €"]]);
  assert.deepEqual(differences(await compare(sheet(500, '"$"#,##0.00'), sheet(500, '"$"0'), BOOKS)), []);
  assert.deepEqual(differences(await compare(sheet(46458, 14), sheet(46458 - 1462, 14, old), BOOKS)), [], "the same day in both calendars");
  assert.deepEqual(differences(await compare(sheet(46458, 14), sheet(46458, 14, old), BOOKS)), [["changed", "12 March 2027", "13 March 2031"]]);
  assert.deepEqual(differences(await compare(sheet(46458, "0"), sheet(46458, "0", old), BOOKS)), [], "a number is no date");
  assert.equal((await read(sheet(-0.05, "+0.0%")))?.rows[1].text, "-5.0%");
  // A formula with an empty result leaves the cell empty.
  assert.deepEqual(said(await read(excel({ S: grid({ A1: "Fee", B1: '<c t="str"><f>IF(A2="","",1)</f><v></v></c>', C1: "<c><f>A2*2</f></c>" }) }))).slice(1), ["Fee | =A2*2"]);
});

test("text boxes, diagrams and the margins of a printed sheet are read, too", async () => {
  const drawing = (...texts) => `<xdr:wsDr ${NAMES} xmlns:xdr="${SCHEMAS}/drawingml/2006/spreadsheetDrawing">${texts.map((text) => `<xdr:sp><xdr:txBody><a:p><a:r><a:t>${text}</a:t></a:r></a:p></xdr:txBody></xdr:sp>`).join("")}</xdr:wsDr>`;
  const sheet = (edges, own = "Valid until 12 March") => excel({ S: [`${grid({ A1: "Fee" })}${edges}<drawing r:id="d1"/>`, [["d1", "drawing", "../drawings/drawing1.xml"]]] }, {
    more: { "xl/drawings/drawing1.xml": [drawing(own), [["g1", "diagramData", "../diagrams/data1.xml"]]], "xl/diagrams/data1.xml": `<dgm:dataModel ${NAMES} xmlns:dgm="${SCHEMAS}/drawingml/2006/diagram"><dgm:pt><dgm:t><a:p><a:r><a:t>Step 1</a:t></a:r></a:p></dgm:t></dgm:pt></dgm:dataModel>` },
  });
  const edges = (own, more = "") => `<headerFooter${own}><oddHeader>&amp;L&amp;"Arial,Bold"&amp;14Offer &amp;K01+000A &amp;&amp; B&amp;RPage &amp;P of &amp;N</oddHeader><oddFooter>&amp;CSecret</oddFooter>${more}</headerFooter>`;
  assert.deepEqual(said(await read(sheet(edges("")))), ["sheet: S", "header: Offer A & B | Page # of #", "Fee", "box: Valid until 12 March", "box: Step 1", "footer: Secret"]);
  // The first page and the even ones only count if they have margins of their own.
  const first = "<firstHeader>&amp;LFirst</firstHeader><evenFooter>&amp;LEven</evenFooter>";
  assert.deepEqual(said(await read(sheet(edges("", first)))).filter((text) => /First|Even/.test(text)), []);
  assert.deepEqual(said(await read(sheet(edges(' differentFirst="1" differentOddEven="1"', first)))).filter((text) => /First|Even/.test(text)), ["header: First", "footer: Even"]);
  const { edits } = await compare(sheet(edges("")), sheet(edges(""), "Valid until 19 March"), BOOKS);
  assert.deepEqual(edits.map(({ kind, after }) => [kind, after.note, after.sheet, after.text]), [["changed", "box", "S", "Valid until 19 March"]]);
});

test("the place inside a linked page counts, and the link of a whole shape is found", async () => {
  const link = (anchor) => word(`<w:p><w:hyperlink r:id="r1"${anchor}><w:r><w:t>Terms</w:t></w:r></w:hyperlink></w:p>`, {}, [["r1", "hyperlink", "https://a.example/terms", true]]);
  assert.deepEqual(differences(await compare(link(' w:anchor="old"'), link(' w:anchor="new"'))), [["changed", "https://a.example/terms#old", "https://a.example/terms#new"]]);
  assert.deepEqual(said(await read(excel({ S: [`${grid({ A1: "Terms" })}<hyperlinks><hyperlink ref="A1" r:id="h1" location="p4"/></hyperlinks>`, [["h1", "hyperlink", "https://a.example/terms", true]]] }))).slice(1), ["Terms", "link: https://a.example/terms#p4"]);
  const whole = `<p:sp><p:nvSpPr><p:cNvPr id="4" name="Button"><a:hlinkClick r:id="h"/></p:cNvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>Pay</a:t></a:r></a:p></p:txBody></p:sp>`;
  assert.deepEqual(said(await read(powerpoint([[slide(whole), [["h", "hyperlink", "https://pay.example", true]]]]))), ["link: https://pay.example", "Pay"]);
});

test("two files of the same program are compared, and the export says nothing of their text", async () => {
  const { summary, edits } = await compare(word(p("Secret fee: 48") + p("Same")), word(p("Secret fee: 56") + p("Same")));
  assert.deepEqual([summary.method, summary.reason, summary.counts, summary.before.format], ["word", null, { changed: 1, added: 0, removed: 0, moved: 0 }, "Word"]);
  assert.deepEqual([edits[0].before.text, edits[0].after.line, edits[0].after.unit], ["Secret fee: 48", 1, "paragraph"]);
  assert(!/Secret/.test(JSON.stringify(summary)));
  const sheet = (value, code) => excel({ S: cells([n(value, 1)]) }, { formats: [code] });
  assert.deepEqual((await compare(sheet(5, "0.00"), sheet(5, "0%"), BOOKS)).summary.counts, { changed: 0, added: 0, removed: 0, moved: 0 }, "the same value in another format");
  assert.equal((await compare(sheet(5, "0.00"), sheet(6, "0.00"), BOOKS)).summary.method, "excel");

  const reason = async (...sides) => (await compare(...sides)).summary.reason;
  assert.equal(await reason(word(p("a")), sheet(5, "0")), "mixed");
  assert.equal(await reason(word(p("a")), Buffer.from("text"), ["a.docx", "b.txt"]), "mixed");
  // The report names the file that can't be read, so it has to know which one it is, and why.
  const unread = async (...sides) => {
    const { reason, before, after } = (await compare(...sides)).summary;
    return [reason, before.office_status, after.office_status];
  };
  assert.deepEqual(await unread(word(p("a")), Buffer.from("PK\x03\x04 broken")), ["unread", "ok", "unreadable"]);
  assert.deepEqual(await unread(Buffer.from("d0cf11e0a1b11ae10000", "hex"), word(p("a")), ["a.doc", "b.docx"]), ["unread", "unreadable", "ok"]);
  assert.deepEqual(await unread(container("WordDocument"), container("EncryptedPackage"), ["a.doc", "b.docx"]), ["unread", "old", "locked"]);
  assert.deepEqual(await unread(word(""), word("<w:p/>")), ["unread", "no_text", "no_text"], "two documents without any text");
  assert.deepEqual(await unread(word(""), word(p("a"))), [null, "ok", "ok"], "all of the text is new");
  // Excel's own binary format is an archive, too, but its sheets are no XML.
  const binary = zip({
    "[Content_Types].xml": '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="bin" ContentType="application/vnd.ms-excel.sheet.binary.macroEnabled.main"/></Types>',
    "_rels/.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.bin"/></Relationships>',
    "xl/workbook.bin": "\x83\x01\x00",
  });
  assert.deepEqual(await unread(sheet(5, "0"), binary, ["a.xlsx", "b.xlsb"]), ["unread", "ok", "old"]);
  assert.equal(await reason(zip({ a: "1" }), zip({ a: "2" }), ["a.zip", "b.zip"]), "binary");
  // A file can be too large in two ways: as a file, packed or unpacked, or because of all its text.
  const huge = word(p(" ".repeat(65 * 1024 * 1024))), wordy = word(p("a".repeat(8 * 1024 * 1024)));
  assert.deepEqual(await unread(word(p("a")), huge), ["unread", "ok", "limit"]);
  assert.deepEqual(await unread(huge, word(p("a")), ["a.docx", "b.docx"]), ["unread", "limit", "ok"]);
  assert.deepEqual(await unread(word(p("a")), wordy), ["limit", "ok", "ok"], "8 MiB of text");
});

test("a file with a password is stored in another way, and that is no mistake", async () => {
  const inspect = (bytes, name) => engine.inspect(new File([bytes], name), () => "", undefined, { office: (data) => readOffice(data) });
  const locked = container("EncryptedPackage");
  const facts = async (...own) => { const { format, findings } = await inspect(...own); return [format, findings.includes("signature")]; };
  assert.deepEqual(await facts(word(p("a")), "a.docx"), ["Word", false]);
  assert.deepEqual(await facts(word(p("a")), "a.xlsx"), ["Word", true]);
  assert.deepEqual(await facts(word(p("a")), "a.pdf"), ["Word", true]);
  assert.deepEqual(await facts(locked, "a.docx"), ["Office", false]);
  assert.deepEqual(await facts(zip({ a: "1" }), "a.zip"), ["ZIP", false]);
});
