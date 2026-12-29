import test from "node:test";
import assert from "node:assert/strict";
import { annotate, CELL, lineText, place, readRows, rowsOf } from "../site/pdf-layout.mjs";

/** An item as PDF.js gives it. Turned pages carry the angle in their matrix. */
const item = (str, x, y, { size = 10, width = str.length * size * 0.5, dir = "ltr", angle = 0 } = {}) => {
  const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  return { str, dir, width, height: size, transform: [size * cos, size * sin, -size * sin, size * cos, x, y] };
};
const rows = (...items) => rowsOf(items.map(place));
const texts = (...items) => rows(...items).map(({ pieces }) => lineText(pieces));
const spaced = (text) => text.replaceAll(CELL, " | ");

test("pieces on one baseline make one line, whatever order they are drawn in", () => {
  assert.deepEqual(texts(item("world", 40, 700), item("Second line", 10, 680), item("Hello", 10, 700.4), item("Top", 10, 720)), ["Top", "Hello world", "Second line"]);
  assert.deepEqual(texts(item("25 m", 10, 700), item("2", 30, 704, { size: 6 }), item("and H", 36, 700), item("2", 61, 698, { size: 6 }), item("O", 64, 700)), ["25 m2 and H2O"]);
  assert.deepEqual(texts(item("A heading", 10, 700, { size: 20 }), item("small print", 10, 691, { size: 8 })), ["A heading", "small print"]);
  assert.deepEqual(rows(), []);
});

test("a wide gap is a cell of its own, and two numbers never become one amount", () => {
  assert.deepEqual(texts(item("Design", 10, 700), item("5", 150, 700), item("450,00 €", 162, 700)).map(spaced), ["Design | 5 | 450,00 €"]);
  assert.deepEqual(texts(item("Total:", 10, 700), item("48 000,00 €", 45, 700)).map(spaced), ["Total: 48 000,00 €"]);
  assert.deepEqual(texts(item("Invoice", 10, 700), item("No.", 47.5, 700)).map(spaced), ["Invoice No."]);
});

test("lines run in their own direction, and names in the other direction stay readable", () => {
  // read from the right: التسليم: 12 مارس 2027.
  const date = [item(".", 97, 700, { width: 3 }), item("2027", 100, 700, { width: 20 }), item("مارس", 123, 700, { width: 20, dir: "rtl" }), item("12", 146, 700, { width: 10 }), item("التسليم:", 160, 700, { width: 35, dir: "rtl" })];
  assert.deepEqual(texts(...date), ["التسليم: 12 مارس 2027."]);
  const name = [item("المورد:", 100, 700, { width: 30, dir: "rtl" }), item("Atelance", 40, 700, { width: 35 }), item("Verify", 78, 700, { width: 19 })];
  assert.deepEqual(rows(...name).map(({ pieces }) => [lineText(pieces, true), lineText(pieces)]), [["المورد: Atelance Verify", "Atelance Verify المورد:"]], "the page decides for a line in two directions");
  const cells = [item("450.00", 40, 700, { width: 30 }), item("5", 120, 700, { width: 5 })];
  assert.deepEqual(rows(...cells).map(({ pieces }) => [lineText(pieces), lineText(pieces, true)].map(spaced)), [["450.00 | 5", "5 | 450.00"]]);
  const quoted = [item("Supplier:", 10, 700, { width: 40 }), item("العربية", 53, 700, { width: 20, dir: "rtl" }), item("الشركة", 76, 700, { width: 20, dir: "rtl" })];
  assert.deepEqual(texts(...quoted), ["Supplier: الشركة العربية"]);
  assert.deepEqual(texts(item("\ufeb3\ufecc\ufeae", 10, 700, { dir: "rtl" })), ["سعر"], "letters in the shape they have inside a word");
});

test("turned pages and vertical writing are read in their own direction", () => {
  for (const angle of [0, 90, 180, 270]) {
    const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    // the point (along, up) of a page that is turned by the angle
    const at = (str, along, up) => item(str, 300 + along * cos - up * sin, 300 + along * sin + up * cos, { angle });
    assert.deepEqual(texts(at("48,000.00 EUR", 120, 20), at("Second", 0, 0), at("Design", 0, 20)).map(spaced), ["Design | 48,000.00 EUR", "Second"], `${angle} degrees`);
  }
  // PDF.js gives the length of a vertical line as its height. Its columns run from right to left.
  const column = (str, x, y) => ({ str, dir: "ttb", width: 12, height: str.length * 12, transform: [12, 0, 0, 12, x, y] });
  assert.deepEqual(texts(column("二行目", 470, 700), column("一行目", 500, 700), column("続き", 500, 664)), ["一行目続き", "二行目"]);
});

test("form fields join the line of their label", () => {
  const field = (own) => ({ subtype: "Widget", fieldType: "Tx", defaultAppearanceData: { fontSize: 10 }, ...own });
  const page = rows(item("Total amount:", 10, 700), item("Agreed", 40, 680), item("Notes", 10, 650));
  const read = readRows(annotate(page, [
    field({ rect: [80, 692, 200, 712], fieldValue: "48,000 EUR", textContent: ["48,000 EUR"] }),
    field({ rect: [20, 676, 34, 690], checkBox: true, fieldValue: "Yes", exportValue: "Yes" }),
    field({ rect: [80, 600, 300, 660], fieldValue: "first\rsecond", textContent: ["first", "second"] }),
    field({ rect: [80, 560, 200, 580], fieldValue: ["de"], options: [{ exportValue: "de", displayValue: "Germany" }] }),
    field({ rect: [80, 530, 200, 550], pushButton: true, textContent: ["Send"] }),
    field({ rect: [80, 500, 94, 514], radioButton: true, fieldValue: "a", buttonValue: "b" }),
  ])).rows.map(({ text }) => spaced(text));
  assert.deepEqual(read, ["Total amount: 48,000 EUR", "☑ Agreed", "Notes | first", "second", "Germany", "○"]);
  // Where nothing is printed, fields of one height share a line, whatever order the file has them in. A tall one joins them.
  const own = [field({ rect: [10, 100, 60, 114], fieldValue: "one" }), field({ rect: [80, 101, 130, 115], fieldValue: "two" }), field({ rect: [150, 60, 300, 130], fieldValue: "tall" }), field({ rect: [10, 40, 60, 54], fieldValue: "below" })];
  for (const order of [own, [...own].reverse()]) assert.deepEqual(readRows(annotate([], order)).rows.map(({ text }) => spaced(text)), ["one | two | tall", "below"]);
});

test("a page that is made to be slow holds nobody up", () => {
  const list = (length, make) => Array.from({ length }, (_, i) => make(i)), lines = list(40000, (i) => item("Item", 10, i * 7));
  for (const [name, read] of Object.entries({
    "wide lines that begin in 16,000 places": () => readRows(rows(...list(80000, (i) => item("A line that is wide enough", (i % 16000) * 3, i * 12, { width: 200 })))),
    "fields without a printed line": () => readRows(annotate([], list(50000, (i) => ({ subtype: "Widget", rect: [100, i * 5, 200, i * 5 + 4], fieldValue: `v${i}` })))),
    "fields and comments beside lines": () => readRows(annotate(rows(...lines), [
      ...list(20000, (i) => ({ subtype: "Widget", rect: [100, i * 9, 200, i * 9 + 4], fieldValue: "v" })), ...list(20000, (i) => ({ subtype: "Text", rect: [100, i * 9, 200, i * 9 + 4], contentsObj: { str: "n" } })),
    ])),
    "one field with many options": () => annotate([], [{ subtype: "Widget", rect: [0, 0, 9, 9], fieldValue: list(20000, String), options: list(20000, (i) => ({ exportValue: String(i), displayValue: `Option ${i}` })) }]),
  })) {
    const before = process.cpuUsage().user;
    read();
    assert.ok((process.cpuUsage().user - before) / 1000 < 2500, name);
  }
});

test("comments, crossed-out words and link addresses are notes beside their line", () => {
  const page = rows(item("Pay here", 10, 700), item("Penalty: 1 %", 10, 680));
  const { rows: read } = readRows(annotate(page, [
    { subtype: "Link", url: "https://example.com/pay", rect: [10, 696, 60, 710] },
    { subtype: "Link", url: "https://example.com/pay", rect: [10, 676, 60, 690] },
    { subtype: "Link", dest: "chapter", rect: [10, 676, 60, 690] },
    { subtype: "StrikeOut", overlaidText: "1 %", contentsObj: { str: "make it 9 %" }, rect: [50, 678, 70, 690] },
    { subtype: "Popup", contentsObj: { str: "make it 9 %" }, rect: [300, 600, 400, 700] },
    { subtype: "Text", contentsObj: { str: "Accepted" }, state: "Accepted", rect: [10, 600, 30, 620] },
    { subtype: "FreeText", contentsObj: { str: "Draft" }, rect: [200, 640, 300, 660] },
    { subtype: "Highlight", contentsObj: { str: "" }, rect: [10, 676, 60, 690] },
  ]));
  assert.deepEqual(read, [
    { text: "Pay here", line: 1 },
    { text: "https://example.com/pay", line: 1, note: "link" },
    { text: "Penalty: 1 %", line: 2 },
    { text: "1 %", line: 2, note: "struck" },
    { text: "make it 9 %", line: 2, note: "comment" },
    { text: "Draft", line: 3 },
  ]);
  assert.deepEqual(readRows(annotate([], [{ subtype: "Text", contentsObj: { str: "on a scan" }, rect: [10, 10, 20, 20] }])).rows, [{ text: "on a scan", line: 1, note: "comment" }]);
});

test("columns of text are read one after the other, tables are not", () => {
  const left = (n) => item(`The left clause number ${n} stays as it is.`, 50, 700 - 12 * n, { width: 180 });
  const right = (n) => item(`The right clause number ${n} stays as it is.`, 260, 700 - 12 * n, { width: 185 });
  const eight = Array.from({ length: 8 }, (_, i) => i);
  const page = [item("A heading that runs across the whole page", 50, 720, { width: 400 }), ...eight.flatMap((n) => [left(n), right(n)])];
  const { rows: across, columns } = readRows(rows(...page));
  assert.equal(across.length, 9);
  assert.deepEqual(columns.map(({ text, line }) => `${line} ${text.slice(0, 14)}`), ["1 A heading that", ...eight.map((n) => `${n + 2} The left claus`), ...eight.map((n) => `${n + 2} The right clau`)]);
  assert(columns.every(({ text }) => !text.includes(CELL)));

  // the same page in Arabic begins on the right
  const mirrored = eight.flatMap((n) => [item("البند الأيمن من العقد يبقى كما هو", 260, 700 - 12 * n, { width: 185, dir: "rtl" }), item("البند الأيسر من العقد يبقى كما هو", 45 + n, 700 - 12 * n, { width: 185 - n, dir: "rtl" })]);
  assert.deepEqual([0, 8].map((i) => readRows(rows(...mirrored)).columns[i].text.split(" ")[1]), ["الأيمن", "الأيسر"]);

  // three columns
  const three = eight.flatMap((n) => [50, 220, 390].map((x) => item("words of a narrow column", x, 700 - 12 * n, { width: 140 })));
  assert.equal(readRows(rows(...three)).columns.length, 24);
  const table = eight.flatMap((n) => [item("A long description of the work", 50, 700 - 12 * n, { width: 150 }), item(`${n}`, 260, 700 - 12 * n), item("48,000.00 EUR", 330, 700 - 12 * n)]);
  assert.equal(readRows(rows(...table)).columns, null);
  assert.equal(readRows([]).columns, null);
});
