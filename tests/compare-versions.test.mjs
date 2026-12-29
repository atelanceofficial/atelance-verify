import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { File } from "node:buffer";
import engine from "../site/review-engine.js";
import { writing } from "../site/amounts.mjs";
import { differences, pairLines } from "../site/align.mjs";
import { compareVersions, deltas, highlighted } from "../site/compare-versions.mjs";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const compareLines = (left, right) => differences(left, right, pairLines(left, right));
const file = (data, name = "draft.txt") => new File([data], name);
const pair = (a, b, options) => compareVersions(file(a), file(b, "final.txt"), { engine, hash, ...options });

test("different names are compared directly and excerpts are never part of summary", async () => {
  const { summary, edits } = await pair("neither\nprivate abc\nend", "neither\nprivate xyz\nend");
  assert.equal(summary.before.name, "draft.txt");
  assert.equal(summary.after.name, "final.txt");
  assert.equal(summary.method, "text");
  assert.equal(summary.identical, false);
  assert.equal(summary.before.sha256, hash("neither\nprivate abc\nend"));
  assert.deepEqual(summary.counts, { changed: 1, added: 0, removed: 0, moved: 0 });
  assert.equal(edits[0].before.line, 2);
  assert.equal(edits[0].after.text, "private xyz");
  assert(!JSON.stringify(summary).includes("private"));
});

test("unchanged bytes, empty files and binary fallback are distinct", async () => {
  const { summary, edits } = await pair("", "");
  assert.equal(summary.identical, true);
  assert.equal(summary.counts, null);
  assert.deepEqual(edits, []);
  const binary = await pair(Uint8Array.of(0, 1, 3), Uint8Array.of(0, 1, 4));
  assert.equal(binary.summary.reason, "binary");
  assert.equal(binary.summary.identical, false);
  assert.equal((await pair(Uint8Array.of(0, 1, 3), "Hello")).summary.reason, "oneBinary", "a file that isn't text is never called too large either");
  // Nobody can save an empty file in another format.
  for (const sides of [["", Uint8Array.of(0, 1, 3)], ["%PDF-a", ""]]) assert.equal((await pair(...sides)).summary.reason, "empty");
  assert.equal((await pair("%PDF-a", Uint8Array.of(0, 1, 3))).summary.reason, "oneBinary");
  assert.equal((await pair(new Uint8Array(1048580), new Uint8Array(1048590))).summary.reason, "binary");
  assert.equal((await pair("", "new")).edits[0].kind, "added");
  assert.equal((await pair("old", "")).edits[0].kind, "removed");
});

test("alignment across insertions, CRLF changes and encoding markers", async () => {
  const { edits } = await pair("start\nanchor\nremoved\nend", "start\nextra\nanchor\nend");
  assert.deepEqual(
    edits.map((e) => [e.kind, e.before?.line, e.after?.line]),
    [
      ["added", undefined, 2],
      ["removed", 3, undefined],
    ],
  );
  const eol = await pair("line\r\nlast\n", "line\nlast");
  assert.deepEqual([eol.edits, eol.summary.identical, eol.summary.method], [[], false, "text"]);
  assert.deepEqual([eol.summary.before.line_endings, eol.summary.after.line_endings], [["LF", "CRLF"], ["LF"]]);
  const saved = await pair("one\ntwo\nthree\n", "one\r\nTWO\r\nthree\r\n");
  assert.deepEqual(saved.edits.map((e) => [e.before.text, e.after.text]), [["two", "TWO"]], "new line endings do not hide what has really changed");
  assert.deepEqual([saved.summary.before.line_endings, saved.summary.after.line_endings], [["LF"], ["CRLF"]]);
  // Only when nothing else differs may the page say that it is the line endings alone.
  for (const [before, after, alone] of [
    ["one\ntwo\n", "one\r\ntwo\r\n", true],
    ["one\rtwo\r", "one\ntwo\n", true],
    [Buffer.from("\ufeffbir\niki\n", "utf16le"), Buffer.from("\ufeffbir\r\niki\r\n", "utf16le"), true],
    ["one\ntwo\n", "\ufeffone\r\ntwo\r\n", undefined],
    ["one\ntwo\n", Buffer.from("\ufeffone\r\ntwo\r\n", "utf16le"), undefined],
    ["one\ntwo\n", "one\r\ntwo", undefined],
    ["one\ntwo\n", "one\r\nTWO\r\n", undefined],
    ["one\ntwo\n", "\ufeffone\ntwo\n", undefined],
  ]) assert.equal((await pair(before, after)).summary.only_line_endings, alone, JSON.stringify([String(before), String(after)]));
  const utf16 = await pair(Buffer.from("\ufeffTürkçe", "utf16le"), "Türkçe");
  assert.equal(utf16.summary.before.format, "UTF-16LE");
  assert.equal(utf16.summary.identical, false);
  assert.deepEqual(utf16.summary.counts, { changed: 0, added: 0, removed: 0, moved: 0 });
});

test("object order and equivalent string escapes do not create changes", async () => {
  const { summary, edits } = await pair('{"b":"\\u0061","a":1}', '{ "a" : 1, "b":"a" }');
  assert.equal(summary.method, "json");
  assert.equal(summary.identical, false);
  assert.deepEqual(edits, []);
});

test("added, removed and replaced containers omit indentation but preserve meaningful spaces and numbers", async () => {
  const nested = '{\r\n\t"\\u0061" : [ "A  B", 9007199254740993, 4.20e-2, "\\n" ],\n"b": {}\n}';
  const compact = '{"a":["A  B",9007199254740993,4.20e-2,"\\n"],"b":{}}';
  const { edits } = await pair(
    '{"old":' + nested + ',"row":[]}',
    '{"row":' + nested + ',"new":' + nested + "}",
  );
  assert.deepEqual(
    edits.map(({ kind, path, before, after }) => [kind, path, before?.text, after?.text]),
    [
      ["removed", "$.old", compact, undefined],
      ["changed", "$.row", "[]", compact],
      ["added", "$.new", undefined, compact],
    ],
  );
});

test("large text retains encoding, line counts and JSON metadata without retaining excerpts", async () => {
  const text = '{\r\n "secret": "' + "a".repeat(8 * 1024 * 1024) + '"\r\n}';
  const next = Buffer.from("\ufeff{\r\n" + " ".repeat(4200000) + "}", "utf16le");
  const { summary, edits } = await pair(text, next);
  assert.equal(summary.reason, "limit");
  assert.deepEqual(edits, []);
  assert.equal(summary.before.format, "UTF-8");
  assert.equal(summary.before.lines, 3);
  assert.equal(summary.before.json, "valid");
  assert.equal(summary.before.json_type, "object");
  assert.equal(summary.after.format, "UTF-16LE");
  assert.equal(summary.after.lines, 2);
  assert.equal(summary.after.json, "valid");
  assert(!JSON.stringify(summary).includes("secret"));
});

test("JSON preserves very large numbers, array positions, path escaping and special keys", async () => {
  const a = '{"total":9007199254740992,"a.b":[1,"abc"],"__proto__":{"x":1},"no":false}';
  const b = '{"a.b":[2,"abc"],"total":9007199254740993,"__proto__":{"x":null},"yes":true}';
  const { summary, edits } = await pair(a, b);
  assert.equal(summary.method, "json");
  assert.deepEqual(summary.counts, { changed: 3, added: 1, removed: 1, moved: 0 });
  assert.deepEqual(
    edits.map((e) => e.path),
    ["$.total", '$["a.b"][0]', "$.__proto__.x", "$.no", "$.yes"],
  );
  assert.equal(edits[0].after.text, "9007199254740993");
  assert(!JSON.stringify(summary).includes("total"));
  assert.equal((await pair("1.00", "1e0")).edits[0].path, "$");
  assert.equal((await pair('{"a":1}', "[1]")).edits[0].path, "$");
});

test("duplicate keys and excessive structure use lines, malformed JSON stays readable", async () => {
  const dup = await pair('{"x":1,"\\u0078":2}', '{"x":2}');
  assert.equal(dup.summary.method, "text");
  assert.equal(dup.summary.reason, "repeated");
  assert.equal(dup.edits.length, 1);
  const deep = (n) => "[".repeat(n) + "1" + "]".repeat(n);
  assert.equal((await pair(deep(65), deep(66))).summary.reason, "raw");
  assert.equal((await pair('{"missing":}', "{}")).summary.method, "text");
});

test("text size, line count, matrix and file limits bound work", async () => {
  for (const [first, second] of [
    ["x".repeat(8388609), "x"],
    ["a\n".repeat(100001), "a\n"],
  ]) {
    const report = await pair(first, second);
    assert.equal(report.summary.reason, "limit");
    assert.equal(report.summary.counts, null);
    assert.equal(report.edits.length, 0);
  }
  const start = "z\n".repeat(4999);
  assert.equal((await pair(start + "a", start + "b")).edits.length, 1);
  // two versions at the limit without one common line
  const all = await pair("a\n".repeat(5000), "b\n".repeat(5000));
  assert.deepEqual([all.summary.reason, all.summary.counts], [null, { changed: 5000, added: 0, removed: 0, moved: 0 }]);
  await assert.rejects(
    compareVersions({ name: "huge", size: 64 * 1024 * 1024 + 1 }, file("1"), { engine, hash }),
    /limit/,
  );
});

test("PDF comparisons retain page coordinates, skip empty pages and flag partial text", async () => {
  const pdf = (_, signal, collect, side) => {
    for (const page of [["Opening"], [], [side ? "new quote" : "old quote", "end"]]) collect({ rows: page.map((text, i) => ({ text, line: i + 1 })), columns: null });
    return { pdf_status: "ok", pages: 3, pages_with_text: 2, pdf_partial: true };
  };
  const { summary, edits } = await pair("%PDF-1.4 old", "%PDF-1.4 new", { pdf });
  assert.equal(summary.method, "pdf");
  assert.equal(summary.reason, "partial");
  assert.equal(edits.length, 1);
  assert.deepEqual(edits[0].after, { text: "new quote", page: 3, line: 1 });
  assert(!JSON.stringify(summary).includes("quote"));
});

const lines = (texts, note) => texts.map((text, i) => ({ text, line: i + 1, ...(note && { note }) }));
const pdfs = (...sides) => (_, signal, collect, side) => {
  sides[side].forEach((page) => collect(Array.isArray(page) ? { rows: lines(page), columns: null } : page));
  return { pdf_status: "ok" };
};

test("PDFs are compared in the reading that fits their pages, and a gap is no difference", async () => {
  // Two columns. A clause that is added on the left moves every line below it away from its neighbour on the right.
  const left = ["one", "two", "three", "four"], right = ["five", "six", "seven", "eight"];
  const page = (a, b) => ({
    rows: Array.from({ length: Math.max(a.length, b.length) }, (_, i) => ({ text: [a[i], b[i]].filter(Boolean).join("\u2003"), line: i + 1 })),
    columns: [...lines(a), ...lines(b)],
  });
  const added = await pair("%PDF-a", "%PDF-b", { pdf: pdfs([page(left, right)], [page(["one", "one and a half", "two", "three", "four"], right)]) });
  assert.deepEqual(added.edits, [{ kind: "added", before: null, after: { text: "one and a half", line: 2, page: 1 } }]);
  // A table: here the rows are what fits, and only one cell has changed.
  const table = await pair("%PDF-a", "%PDF-b", { pdf: pdfs([page(left, ["5.00", "6.00", "7.00", "8.00"])], [page(left, ["5.00", "9.00", "7.00", "8.00"])]) });
  assert.deepEqual(table.edits.map(({ before, after }) => [before.text, after.text]), [["two\u20036.00", "two\u20039.00"]]);
  // Pages before the first one with columns stay in the reading
  const later = await pair("%PDF-a", "%PDF-b", { pdf: pdfs([["Title"], page(left, right)], [["Title page"], page(["one", "one and a half", "two", "three", "four"], right)]) });
  assert.deepEqual(later.edits.map(({ kind, after }) => [kind, after.page, after.line]), [["changed", 1, 1], ["added", 2, 2]]);
  const gaps = await pair("%PDF-a", "%PDF-b", { pdf: pdfs([["Total\u200348.00"]], [["Total 48.00"]]) });
  assert.deepEqual([gaps.edits, gaps.summary.method], [[], "pdf"]);
});

test("comments, links and attachments are compared among themselves", async () => {
  const side = (...rows) => [{ rows, columns: null }];
  const { edits } = await pair("%PDF-a", "%PDF-b", { pdf: pdfs(
    side({ text: "Total 5", line: 1 }, { text: "Penalty 1 %", line: 2 }, { text: "https://a.example", line: 2, note: "link" }),
    side({ text: "Total 5", line: 1 }, { text: "check this", line: 1, note: "comment" }, { text: "Penalty 1 %", line: 2 }, { text: "https://b.example", line: 2, note: "link" }),
  ) });
  assert.deepEqual(edits.map(({ kind, before, after }) => [kind, before?.text, after?.text, (after || before).note]), [
    ["added", undefined, "check this", "comment"],
    ["changed", "https://a.example", "https://b.example", "link"],
  ]);
  const files = await pair("%PDF-a", "%PDF-b", { pdf: pdfs(side({ text: "Quote", line: 1 }), [{ rows: lines(["Quote"]), columns: null }, { rows: [{ text: "invoice.xml", note: "attachment" }], columns: null }]) });
  assert.deepEqual(files.edits, [{ kind: "added", before: null, after: { text: "invoice.xml", note: "attachment" } }]);
});

test("a line that is inserted above a changed amount is an addition, not a change", async () => {
  const said = async (a, b) => (await pair(a, b)).edits.map(({ kind, before, after }) => [kind, before?.text, after?.text]);
  assert.deepEqual(await said("Total: 48,000.00 EUR", "Payment within 30 days\nTotal: 58,000.00 EUR"), [
    ["added", undefined, "Payment within 30 days"],
    ["changed", "Total: 48,000.00 EUR", "Total: 58,000.00 EUR"],
  ]);
  assert.deepEqual(await said("Delivery: 12 March 2027\nShipping included\nTotal: 5 EUR", "Delivery: 19 March 2027\nTotal: 6 EUR"), [
    ["changed", "Delivery: 12 March 2027", "Delivery: 19 March 2027"],
    ["removed", "Shipping included", undefined],
    ["changed", "Total: 5 EUR", "Total: 6 EUR"],
  ]);
  assert.deepEqual(await said("alpha", "0123\n4567"), [["changed", "alpha", "0123"], ["added", undefined, "4567"]], "lines without anything in common stay in their order");
});

test("a line with another kind of space in it is still the same line", () => {
  const rows = (...texts) => texts.map((text, i) => ({ text, line: i + 1 })), kinds = (left, right) => compareLines(rows(...left), rows(...right)).map(({ kind, before, after }) => [kind, before?.text, after?.text]);
  for (const other of ["x\u00a0y", "x\u202fy", "x \u200by", "\uff58 y"]) {
    assert.deepEqual(kinds(["a", "old line", "x y", "z"], ["a", other, "z"]), [["removed", "old line", undefined], ["changed", "x y", other]]);
  }
});

test("in a long list, a row is recognised by its name even if every price has changed", () => {
  const goods = ["Screw", "Nut", "Washer", "Cable", "Pipe"], list = (n, price) => Array.from({ length: n }, (_, i) => `${goods[i % 5]} ${Math.floor(i / 5)} mm\u2003${1 + (i % 9)}\u2003${price(i)}.00 EUR`);
  const rows = (texts) => texts.map((text, i) => ({ text, line: i + 1 })), count = (edits, kind) => edits.filter((edit) => edit.kind === kind).length;
  for (const n of [400, 20000]) {
    const before = list(n, (i) => 10 + (i % 90)), after = list(n, (i) => 200 + (i % 90));
    after.splice(3, 0, "Hinge\u20031\u20035.00 EUR");
    after.splice(n / 2, 2);
    const edits = compareLines(rows(before), rows(after));
    assert.deepEqual(["changed", "added", "removed"].map((kind) => count(edits, kind)), [n - 2, 1, 2], n);
    assert(edits.every((edit) => edit.kind !== "changed" || edit.before.text.split("\u2003")[0] === edit.after.text.split("\u2003")[0]));
  }
  // Two versions without a landmark are still accounted for, line by line.
  const [a, b] = ["a", "b"].map((letter) => rows(Array(20000).fill(letter)));
  assert.equal(count(compareLines(a, b), "changed"), 20000);
  const numbers = (step) => rows(Array.from({ length: 6000 }, (_, i) => String((i * step) % 13)));
  const [x, y] = [numbers(7), numbers(5)], edits = compareLines(x, y), gone = new Set(edits.map(({ before }) => before)), fresh = new Set(edits.map(({ after }) => after));
  assert.deepEqual(x.filter((row) => !gone.has(row)).map(({ text }) => text), y.filter((row) => !fresh.has(row)).map(({ text }) => text));
});

const secrecy = "Each party keeps the other party’s business information secret.", delay = "If delivery is late, the contractor pays 0.5 % of the fee per day.";
const courts = "The courts of Istanbul have jurisdiction.", payment = "Payment is due within thirty days of receiving the invoice.", notice = "Either party may end this contract with one month’s notice.";
/** The differences between two lists of lines: [kind, line before, line after, line of the twin] */
const places = (left, right) => compareLines(lines(left), lines(right)).map(({ kind, before, after, twin }) => [kind, before?.line, after?.line, ...(twin ? [twin.line] : [])]);

test("what only stands in another place has moved, and what was deleted is said to be gone", () => {
  assert.deepEqual(places([payment, secrecy, courts, notice], [payment, courts, notice, secrecy]), [["moved", 2, 4]]);
  // The headings are the same, the clause below the second one has gone and another one has taken its place.
  assert.deepEqual(places(["1", secrecy, "2", courts, "3", delay, "4", notice], ["1", "2", courts, "3", secrecy, "4", notice]), [["moved", 2, 5], ["removed", 6, undefined]]);
  assert.deepEqual(places(["Clause 1", secrecy, "Clause 2", delay], ["Clause 1", delay, "Clause 2", secrecy]), [["moved", 2, 4], ["moved", 4, 2]]);
  // A heading moves along with its clause and gets another number on the way.
  assert.deepEqual(places(["1. Fee", payment, "2. Secrecy", secrecy, "3. Courts", courts, "4. End", notice], ["1. Fee", payment, "2. Courts", courts, "3. Secrecy", secrecy, "4. End", notice]),
    [["changed", 3, 5], ["moved", 4, 6], ["changed", 5, 3]]);
  // A clause that was changed a little is found again, too.
  assert.deepEqual(places([`1. ${payment}`, `2. ${secrecy}`, `3. ${courts}`, `4. ${notice}`], [`1. ${payment}`, `2. ${courts}`, `3. ${notice}`, `4. ${secrecy}`]), [["changed", 2, 4], ["changed", 3, 2], ["changed", 4, 3]]);
  assert.deepEqual(places([payment, secrecy, courts, notice], [payment, courts, notice, secrecy.replace("secret", "confidential")]), [["changed", 2, 4]]);
  assert.deepEqual(places(["一", "双方应对获悉的商业信息保密。", "二", "付款应在三十天内完成。"], ["一", "二", "付款应在三十天内完成。", "双方应对获悉的商业信息保密。"]), [["moved", 2, 4]]);
});

test("a short line has moved only if nothing else has taken its place", () => {
  assert.deepEqual(places(["Question 1", "Yes", "Question 2", "No"], ["Question 1", "No", "Question 2", "Yes"]), [["changed", 2, 2], ["changed", 4, 4]], "two answers, not two places");
  assert.deepEqual(places(["Ann", "Bob", "Cem", "Dora"], ["Bob", "Cem", "Ann", "Dora"]), [["moved", 1, 3]]);
  assert.deepEqual(places(["10", "20", "1250", "900", "x", "70"], ["10", "20", "1300", "950", "x", "1250"]), [["changed", 3, 3], ["changed", 4, 4], ["changed", 6, 6]]);
  // A bracket and an empty line go with the block they belong to.
  const block = (name) => [`function ${name}() {`, `  return ${name.length};`, "}", ""];
  assert.deepEqual(places([...block("first"), ...block("second"), ...block("third")], [...block("second"), ...block("third"), ...block("first")]), [["moved", 1, 9], ["moved", 2, 10], ["moved", 3, 11], ["moved", 4, 12]]);
  assert.deepEqual(places([...block("first"), ...block("third")], [...block("first"), ...block("second"), ...block("third")]).map(([kind, , line]) => [kind, line]), [["added", 5], ["added", 6], ["added", 7], ["added", 8]]);
});

test("a list that was sorted anew has the same rows, and each of them is found again", () => {
  const names = ["Zeynep", "Ann", "Mehmet", "Cem", "Elif", "Deniz", "Bob", "Okan", "Lale"];
  for (const order of [[...names].sort(), [...names].reverse()]) assert(places(names, order).every(([kind]) => kind === "moved"));
  const list = Array.from({ length: 6000 }, (_, i) => `${i}\u2003Article ${i}\u2003${(i * 37) % 900}.00`), order = [...list].sort((a, b) => a.split("").reverse().join("") < b.split("").reverse().join("") ? -1 : 1);
  assert(places(list, order).every(([kind]) => kind === "moved"));
  // With another price, too, a row is known by its name.
  const dearer = order.map((row, i) => (i % 3 ? row : `${row}5`)), edits = compareLines(lines(list), lines(dearer)), changed = edits.filter(({ kind }) => kind === "changed");
  assert.deepEqual([...new Set(edits.map(({ kind }) => kind))].sort(), ["changed", "moved"]);
  assert.equal(changed.length, 2000);
  assert(changed.every(({ before, after }) => after.text === `${before.text}5`));
});

test("no difference has the same text on both sides, and every new order is told", async () => {
  // Three rows of a table and some short lines between them: equal rows were found again, but called changed.
  const [nut, bolt] = ["Nut\u20035\u20031.20", "Bolt\u20032\u20032.50"];
  for (const { kind, before, after } of compareLines(lines(["Clause 6", nut, "line 11", "Yes", nut, bolt]), lines(["Yes", "Clause 6", "line 11", nut, nut]))) assert(kind === "moved" || before?.text !== after?.text, `${kind}: ${before?.text}`);
  let seed = 5;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n, words = ["A 1", "B 1", "C 3 4", "D", "}", "", "Total 9", nut, bolt, "Clause 6"];
  for (let round = 0; round < 3000; round++) {
    const left = Array.from({ length: 2 + random(7) }, () => words[random(words.length)]), right = left.filter(() => random(9));
    for (let i = random(3); i > 0; i--) right.splice(random(right.length + 1), 0, ...right.splice(random(right.length), 1));
    if (!random(3)) right.splice(random(right.length + 1), 0, words[random(words.length)]);
    for (const { kind, before, after } of compareLines(lines(left), lines(right))) assert(kind === "moved" || before?.text !== after?.text, `${JSON.stringify([left, right])} ${kind}`);
  }
  // The order of the items in a list counts, so no new order may be called the same data.
  const orders = (list) => (list.length < 2 ? [list] : list.flatMap((one, i) => orders(list.toSpliced(i, 1)).map((rest) => [one, ...rest])));
  for (const item of [(name) => ({ name }), (name, id) => ({ id, name, run: `make ${name}` })]) {
    const steps = ["lint", "test", "build", "deploy", "notify"].map(item);
    for (const order of orders(steps).slice(1)) {
      const { edits, summary } = await pair(JSON.stringify({ steps }), JSON.stringify({ steps: order }));
      assert(edits.length > 0 && edits.every(({ kind }) => kind === "moved"), JSON.stringify([order, summary.counts]));
    }
  }
});

test("a line that was added or removed names the same line elsewhere, if there is one", () => {
  assert.deepEqual(places([secrecy, payment, courts, secrecy], [secrecy, payment, courts]), [["removed", 4, undefined, 1]]);
  assert.deepEqual(places([payment, courts], [payment, courts, notice, payment]), [["added", undefined, 3], ["added", undefined, 4, 1]]);
});

test("one new item in a JSON list is one difference, and items are known by their id", async () => {
  const said = async (before, after) => (await pair(JSON.stringify(before), JSON.stringify(after))).edits.map(({ kind, path, to, twin, before, after }) => [kind, path, before?.text, after?.text, ...(to ? [to] : twin ? [twin.path] : [])]);
  const [table, chair, lamp] = [{ name: "Table", price: 500 }, { name: "Chair", price: 120 }, { name: "Lamp", price: 90 }];
  assert.deepEqual(await said({ items: [table, chair, lamp] }, { items: [{ name: "Shelf", price: 900 }, table, chair, lamp] }), [["added", "$.items[0]", undefined, '{"name":"Shelf","price":900}']]);
  assert.deepEqual(await said(["a", "b", "c"], ["b", "c"]), [["removed", "$[0]", '"a"', undefined]]);
  assert.deepEqual(await said([1, 2, 3], [1, 5, 3]), [["changed", "$[1]", "2", "5"]]);
  assert.deepEqual(await said([table, chair, lamp], [chair, lamp, { ...table, price: 550 }]), [["changed", "$[0].price", "500", "550", "$[2].price"]]);
  assert.deepEqual(await said([table, chair, lamp], [{ ...table, name: "Desk" }, chair, lamp]), [["changed", "$[0].name", '"Table"', '"Desk"']], "a new name is a change of the same item");
  assert.deepEqual(await said([table, chair, lamp], [chair, lamp, { price: 500, name: "Table" }]), [["moved", "$[0]", '{"name":"Table","price":500}', '{"name":"Table","price":500}', "$[2]"]]);
  // An item with another id is another item, however much the two have in common.
  const own = [{ id: 7, ...table }, { id: 8, ...chair }, { id: 9, ...lamp }];
  assert.deepEqual((await said(own, [own[0], { ...own[1], id: 12 }, own[2]])).map(([kind, path]) => [kind, path]), [["removed", "$[1]"], ["added", "$[1]"]]);
  assert.deepEqual(await said(own, [own[2], { ...own[0], price: 510 }, own[1]]), [["changed", "$[0].price", "500", "510", "$[1].price"], ["moved", "$[2]", JSON.stringify(own[2]), JSON.stringify(own[2]), "$[0]"]]);
  assert.deepEqual(await said(["x", "y", "x"], ["x", "y"]), [["removed", "$[2]", '"x"', undefined, "$[0]"]]);
  // Everything has changed: item by item, whatever two of them may have in common by chance
  const numbers = Array.from({ length: 700 }, (_, i) => [i, (i * 7919) % 1000]), all = await said(numbers, numbers.map(([a, b]) => [a + 5000, b + 5000]));
  assert.equal(all.length, 1400);
  assert(all.every(([kind, path, , , to]) => kind === "changed" && !to));
});

test("text in an old code page is read by the language of the page, other data is not", async () => {
  const turkish = Uint8Array.of(0x53, 0xf6, 0x7a, 0x6c, 0x65, 0xfe, 0x6d, 0x65, 0x20, 0x31); // Sözleşme 1
  const { summary, edits } = await pair(turkish, "Sözleşme 2", { legacy: engine.codePage("tr") });
  assert.deepEqual([summary.before.format, summary.after.format, summary.method, edits[0].before.text], ["Windows-1254", "UTF-8", "text", "Sözleşme 1"]);
  assert.equal((await pair(turkish, "Sözleşme 2")).summary.reason, "oneBinary");
  assert.equal(engine.codePage("de"), "Windows-1252");
  const arabic = Uint8Array.of(0xda, 0xde, 0xcf, 0x20, 0x32); // عقد 2
  assert.equal(engine.decodeText(arabic, undefined, engine.codePage("ar")).text, "عقد 2");
  assert.equal(engine.decodeText(Uint8Array.of(0xba, 0xcf, 0xcd, 0xac), undefined, engine.codePage("zh")).text, "合同");
  // Any byte is a letter in a code page. Data with many of them is no text.
  assert.equal(engine.decodeText(Uint8Array.from({ length: 200 }, (_, i) => 32 + ((i * 89) % 224)), undefined, "Windows-1252"), null);
  assert.equal(engine.readText(Uint8Array.of(0x22, 0xfe, 0x22), true, undefined, "Windows-1254").format, "unknown", "JSON is always UTF-8");
  assert.equal((await pair("a\fb", "a\fc")).summary.method, "text", "a form feed is text");
});

test("PDF scans, encrypted files, timeouts, mixed types and unavailable readers never imply matching text", async () => {
  for (const pdf_status of ["no_text", "locked", "unreadable", "unavailable", "limit"]) {
    const pdf = () => ({ pdf_status });
    const { summary, edits } = await pair("%PDF-a", "%PDF-b", { pdf });
    assert.equal(summary.method, "bytes");
    assert.equal(summary.counts, null);
    assert.equal(summary.identical, false);
    assert.deepEqual([summary.reason, summary.before.pdf_status, summary.after.pdf_status], ["unread", pdf_status, pdf_status]);
    assert.deepEqual(edits, []);
  }
  assert.equal((await pair("%PDF-a", "abc")).summary.reason, "mixed");
  const pdf = (_, signal, collect) => {
    collect(null);
    return { pdf_status: "ok" };
  };
  assert.equal((await pair("%PDF-a", "%PDF-b", { pdf })).summary.reason, "limit");
});

test("abort prevents a second read and results from a stopped PDF worker", async () => {
  const controller = new AbortController();
  let calls = 0;
  const pdf = () => {
    calls++;
    controller.abort();
    throw Error("reader stopped");
  };
  await assert.rejects(pair("%PDF-a", "%PDF-b", { pdf, signal: controller.signal }), { name: "AbortError" });
  assert.equal(calls, 1);
});

test("an emoji in a changed line is shown as an emoji, a stray mark beside it is written out", () => {
  const text = (parts) => parts.map((part) => engine.visible(part.text)).join("");
  const shown = highlighted("Şeker ❤️ 1️⃣ çay", "Şeker ❤️\ufe0f 1️⃣ kahve\u3164");
  assert.equal(text(shown[0]), "Şeker ❤️ 1️⃣ çay");
  assert.equal(text(shown[1]), "Şeker ❤️\\u{fe0f} 1️⃣ kahve\\u{3164}");
  // Emoji of several parts, flags, digits on a key and the joiners of Persian words stay whole, whatever changes beside them.
  for (const [a, b] of [["👩\u200d💻👍", "👩\u200d🔬👍"], ["🇹🇷🇩🇪", "🇹🇷🇫🇷"], ["1️⃣2", "1️⃣3"], ["(می\u200cخواهم)", "(می\u200cخواهد)"], ["80\u200cها", "90\u200cها"], ["(قرارداد)\u200cها", "(قرارداد)\u200cهای"], ["word\u200a—\u200aword", "word\u200a–\u200aword"], ["“\u200aa\u200a”", "“\u200ab\u200a”"], ["🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}a", "🏴b"], ["👍🏽", "👍🏿"]])
    assert.deepEqual(highlighted(a, b).map(text), [a, b]);
  // Whatever is marked, the parts of a line show exactly what the whole line would show.
  const pool = [..."ab1 2.,()]#é\u0301”—⚠❤👩💻🏽🏴🇹🇷", "\u200a", "\u200b", "\u200c", "\u200d", "\u202e", "\ufe0f", "\u20e3", "\u{e0067}", "\u{e0101}", "ی", "خ", "\u064b", "क", "\u094d", "ក", "葛", "\u3164"];
  let seed = 7;
  const any = (n) => (seed = (seed * 48271) % 2147483647) % n, line = () => Array.from({ length: 1 + any(12) }, () => pool[any(pool.length)]);
  for (let round = 0; round < 20000; round++) {
    const before = line(), after = [...before];
    after.splice(any(after.length), any(3), ...line().slice(0, any(4)));
    const sides = [before.join(""), after.join("")], parts = highlighted(...sides);
    if (parts) assert.deepEqual(parts.map(text), sides.map(engine.visible), JSON.stringify(sides));
  }
});

test("word highlighting preserves unmodified text and whole formatted amounts", () => {
  const shown = highlighted("Proje bedeli: 48.000,00 TL", "Proje bedeli: 56.000,00 TL");
  assert.deepEqual(
    shown.map((row) => row.filter((p) => p.mark).map((p) => p.text)),
    [["48.000,00"], ["56.000,00"]],
  );
  // French and Spanish amounts have spaces inside
  for (const [before, after] of [["48 000,00", "56 000,00"], ["8\u202f000", "12\u202f000"], ["1\u00a0048\u00a0000", "1\u00a0056\u00a0000"]]) {
    const marks = highlighted(`Montant HT : ${before} €`, `Montant HT : ${after} €`).map((row) => row.filter((p) => p.mark).map((p) => p.text));
    assert.deepEqual(marks, [[before], [after]]);
  }
  assert.deepEqual(highlighted("Lot 12 45", "Lot 12 46").map((row) => row.filter((p) => p.mark).map((p) => p.text)), [["45"], ["46"]]);
  const paragraph = "word ".repeat(6000);
  assert.deepEqual(highlighted(`${paragraph}thirty days`, `${paragraph}sixty days`).map((row) => row.filter((p) => p.mark).map((p) => p.text)), [["thirty"], ["sixty"]]);
  // An invoice as XML is often one line of many pages. The part that is the same costs next to nothing.
  const invoice = (price, tax) => `<Tax>${tax}</Tax>${"<Line><Name>Vida M8</Name><Price>49.50</Price></Line>".repeat(60000)}<Price>${price}</Price>${"<Note>x</Note>".repeat(60000)}`;
  const marked = (rows) => rows.map((row) => row.filter((p) => p.mark).map((p) => p.text));
  assert.deepEqual(marked(highlighted(invoice("49.50", 20), invoice("94.50", 20))), [["49.50"], ["94.50"]]);
  assert.deepEqual(marked(highlighted("<a>24.500</a>", "<a>24.900</a>")), [["24.500"], ["24.900"]], "no number is cut in two");
  assert.deepEqual(marked(highlighted("(\u{20000}a)", "(\u{20001}a)")), [["\u{20000}a"], ["\u{20001}a"]], "and no letter");
  assert.equal(highlighted("a".repeat(2097153), "b"), null);
  // Everything that is shown at once shares one allowance.
  const room = { letters: 20 };
  assert.deepEqual([highlighted("123456", "654321", undefined, room), highlighted("123456", "654321", undefined, room), highlighted("1", "2", undefined, room)].map(Boolean), [true, false, true]);
  assert.deepEqual(highlighted("from 30 November on", "from 15 December on").map((row) => row.filter((p) => p.mark).map((p) => p.text)), [["30 November"], ["15 December"]]);
  // the same to the eye: a Cyrillic a, a loose accent, a joiner, a space that doesn't break, a blank as thin as a hair, two other hyphens, a low quotation mark
  for (const [a, b] of [["A-100", "A\u2010100"], ["A-100", "A\u2011100"], ["1,50", "1\u201a50"], ["pay", "p\u0430y"], ["Zürich", "Zu\u0308rich"], ["admin", "ad\u200dmin"], ["48 €", "48\u00a0€"], ["a—b", "a\u200a—\u200ab"], ["80ها", "80\u200cها"]])
    assert.deepEqual(highlighted(a, b).map((row) => row.filter((p) => p.mark).map((p) => p.mark)), [["twin"], ["twin"]], a);
  assert.deepEqual(compareLines([], []), []);
});

test("amounts and dates show how far they have moved, in the signs of the documents", () => {
  const diff = (before, after, { documents, locale = "tr", path, ...row } = {}) =>
    deltas({ kind: "changed", before: { text: before, ...row }, after: { text: after, ...row }, path }, locale, documents && writing([before, after, ...documents]));
  assert.deepEqual(diff("Bedel: 48.000,00 TL", "Bedel: 56.000,00 TL"), ["+8.000 TL"]);
  assert.deepEqual(diff("1,234.56 EUR", "1,230.45 EUR"), ["−4.11 EUR"]);
  // a currency may stand on either side, and labels end differently in other languages
  assert.deepEqual(diff("Project fee: $48,000.00", "Project fee: $56,000.00"), ["+$8,000"]);
  assert.deepEqual(diff("Prix : 48 000,00 €", "Prix : 47 500,50 €"), ["−499,50 €"]);
  assert.deepEqual(diff("费用：¥48,000.00", "费用：¥56,000.00"), ["+¥8,000"]);
  assert.deepEqual(diff("Total: USD 48,000.00", "Total: USD 47,000.00"), ["−USD 1,000"]);
  assert.deepEqual(diff("CHF 48’000.00", "CHF 56’000.50"), ["+CHF 8’000.50"]);
  assert.deepEqual(diff("48.000 Türk Lirası", "56.000 Türk Lirası"), ["+8.000 Türk Lirası"]);
  assert.deepEqual(diff("-500 TL", "-700 TL"), ["−200 TL"]);
  assert.deepEqual(diff("500 TL", "1750 TL"), ["+1.250 TL"], "without any signs, the language of the page decides how it is written");

  for (const [before, after] of [
    ["Teslim: 12 Mart 2027", "Teslim: 19 Mart 2027"],
    ["Lieferung: 12. März 2027", "Lieferung: 19. März 2027"],
    ["Livraison : 12 mars 2027", "Livraison : 19 mars 2027"],
    ["Livraison : 1er mars 2027", "Livraison : 8 mars 2027"],
    ["Entrega: 12 de marzo de 2027", "Entrega: 19 de marzo de 2027"],
    ["Delivery: 12 March 2027", "Delivery: 19 March 2027"],
    ["Delivery: March 12, 2027", "Delivery: March 19, 2027"],
    ["التسليم: 12 مارس 2027", "التسليم: 19 مارس 2027"],
    ["交付：2027年3月12日", "交付：2027年3月19日"],
    ["2027-03-12", "2027-03-19"],
    ["12.03.2027", "19.03.2027"],
    ["12/03/2027", "19/03/2027"],
  ])
    assert.deepEqual(diff(before, after), ["+7 gün"], before);
  assert.deepEqual(diff("Ağustos: 31 AĞUSTOS 2027", "Ağustos: 1 Eylül 2027"), ["+1 gün"]);
  assert.deepEqual(diff("2028-03-01", "2028-02-28"), ["−2 gün"]);

  // inside a sentence, and several in one line
  const fee = (amount, day, rest = "") => `The fee is ${amount} TL${rest} and is due on ${day} March 2027.`;
  assert.deepEqual(diff(fee("48,000.00", 12), fee("56,000.00", 19), { locale: "en" }), ["+8,000 TL", "+7 days"]);
  assert.deepEqual(diff(fee("48,000.00", 12), fee("56,000.00", 12, " and not negotiable"), { locale: "en" }), ["+8,000 TL"]);
  assert.deepEqual(diff("Bedel 48.000 TL’dir.", "Bedel 56.000 TL’dir."), ["+8.000 TL"]);
  assert.deepEqual(diff("1 USD + 7 USD", "1 USD + 8 USD"), ["+1 USD"]);
  assert.deepEqual(diff("x ".repeat(25000) + "1 TL", "x ".repeat(25000) + "2 TL"), [], "a line that is too long");
  assert.deepEqual(diff(Array(13).fill("1 TL").join("; "), Array(13).fill("2 TL").join("; ")), [], "too many to be of help");

  // "48.000" and "02/01/2027" can be read in two ways, unless something else in the documents decides
  assert.deepEqual(diff("48.000 TL", "48.500 TL"), []);
  assert.deepEqual(diff("48.000 TL", "48.500 TL", { documents: ["1.200,00 TL"] }), ["+500 TL"]);
  assert.deepEqual(diff("48.000 TL", "48.500 TL", { documents: ["1.200,00 TL", "1,200.00 TL"] }), [], "both ways in one document");
  assert.deepEqual(diff("1,429 €", "1,499 €", { documents: ["48.000,00 €"] }), ["+0,070 €"]);
  assert.deepEqual(diff("3 450,00 €", "4 450,00 €"), [], "3450 euros, or 3 for 450 euros each");
  assert.deepEqual(diff("3 450,00 €", "4 450,00 €", { documents: ["48 000,00 €"] }), ["+1\u00a0000 €"]);
  assert.deepEqual(diff("02/01/2027", "02/03/2027"), []);
  assert.deepEqual(diff("02/01/2027", "02/03/2027", { documents: ["03/25/2027"] }), ["+2 gün"]);
  assert.deepEqual(diff("02/01/2027", "02/03/2027", { documents: ["25/03/2027"] }), ["+59 gün"]);

  // the minus before the currency, a word like "million" after the number, and a letter before the sign
  assert.deepEqual(diff("Balance: -$500.00", "Balance: -$200.00"), ["+$300"]);
  assert.deepEqual(diff("Balance: -$500.00", "Balance: $200.00"), ["+$700"]);
  assert.deepEqual(diff("Deposit: €300-€500", "Deposit: €300-€700"), ["+€200"], "from 300 to 500 euros");
  assert.deepEqual(diff("Preço: R$ 500", "Preço: R$ 700"), ["+R$200"]);
  assert.deepEqual(diff("Budget: $5 million", "Budget: $7 million"), ["+$2 million"]);
  assert.deepEqual(diff("Budget: $1.5M", "Budget: $1.7M", { locale: "en" }), ["+$0.2M"]);
  assert.deepEqual(diff("Bütçe: 5 bin TL", "Bütçe: 8 bin TL"), ["+3 bin TL"]);
  assert.deepEqual(diff("Budget: 5 Mio. €", "Budget: 4 Mio. €"), ["−1 Mio. €"]);
  assert.deepEqual(diff("Budget : 5 millions d’euros", "Budget : 8 millions d’euros"), ["+3 millions d’euros"]);
  assert.deepEqual(diff("合同金额：500万元", "合同金额：600万元"), ["+100万元"]);
  assert.deepEqual(diff("合同金额500元整", "合同金额600元整"), ["+100元"]);
  // "48.000 €" beside "1.08 €" may be written by somebody else, unless one amount shows how
  assert.deepEqual(diff("48.000 €", "48.500 €", { documents: ["1.08 USD"] }), []);
  assert.deepEqual(diff("1.429 €", "1.499 €", { documents: ["1.08 €", "48,000.00 €"] }), ["+0.070 €"]);
  // one more instalment in front of the others
  assert.deepEqual(diff("Instalments: $500, $600", "Instalments: $400, $500, $600"), []);
  assert.deepEqual(diff("Instalments: 500 TL in May, 600 TL in June", "Instalments: 700 TL in May, 600 TL in June"), ["+200 TL"]);

  // in a row of a table, each cell belongs to the same cell of the other version
  assert.deepEqual(diff("Tasarım\u20031\u200348.000,00 TL", "Tasarım\u20031\u200358.000,00 TL", { page: 1 }), ["+10.000 TL"]);
  assert.deepEqual(diff("Tasarım\u20031\u200348.000,00 TL", "Tasarım\u20032\u200396.000,00 TL", { page: 1 }), ["+48.000 TL"]);
  assert.deepEqual(diff("48.000,00 TL\u20031.000,00 TL", "1.000,00 TL", { page: 1 }), [], "a cell is missing, and nobody knows which");
  // a cell of Excel knows its number
  const cell = (before, after) => deltas({ kind: "changed", before: { text: before[0], key: before[1], unit: "row" }, after: { text: after[0], key: after[1], unit: "row" } }, "tr");
  assert.deepEqual(cell(["7\u200348.000,00 TL\u200312 Mart 2027\u200310%", "7\u200348000\u200346458\u20030.1"], ["9\u200356.000,00 TL\u200319 Mart 2027\u200315%", "9\u200356000\u200346465\u20030.15"]), ["+2", "+8.000 TL", "+7 gün"]);
  assert.deepEqual(cell(["0,1", "0.1"], ["0,3", "0.3"]), ["+0,2"]);
  assert.deepEqual(cell(["-₺500,00", "-500"], ["₺700,00", "700"]), ["+₺1.200"]);
  assert.deepEqual(cell(["00007", "7"], ["00008", "8"]), [], "a code, not a number");
  assert.deepEqual(cell(["1.234.567,12 €", "1234567.12\0€"], ["1.234.567,15 €", "1234567.15\0€"]), ["+0,03 €"], "without the noise of a calculation");
  assert.deepEqual(cell(["$500,00", "500\0$"], ["500,00 €", "500\0€"]), [], "two currencies");
  // numbers of a JSON file are exact, too, but not the texts in it
  assert.deepEqual(diff("1.55", "3.65", { path: "$.qty" }), ["+2.1"]);
  assert.deepEqual(diff("1200000", "1500000", { path: "$.total" }), ["+300000"]);
  assert.deepEqual(diff("2028-03-01", "2028-02-28", { path: "$.date" }), []);

  for (const [a, b] of [
    ["2027-02-29", "2027-03-01"],
    ["100 TL", "150 USD"],
    ["10,02 TL", "10.02 TL"],
    ["Net: 500 TL", "Brüt: 700 TL"],
    ["Deposit of 500 TL", "Penalty of 700 TL"],
    ["$1.00", "1.00 USD"],
    ["12 Foo 2027", "13 Foo 2027"],
    ["2026", "2027"],
    ["10.0", "10.1"],
    ["1.2.3 TL", "1.2.4 TL"],
    ["1234567890123456 TL", "1234567890123457 TL"],
    ["A48 TL", "A49 TL"],
    // nobody can tell what these are worth
    ["Result: ($1,234.00)", "Result: ($2,234.00)"],
    ["Bakiye: 500 TL-", "Bakiye: 700 TL-"],
    ["Bakiye: - 500 TL", "Bakiye: - 700 TL"],
    ["$5 million", "$7 billion"],
    ["1 Million €", "2 Millionen €"],
    ["2 Millionen €", "3 Millionen €"],
    ["5 مليون ريال", "7 مليون ريال"],
    // no amounts at all
    ["awk '{print $1}'", "awk '{print $3}'"],
    ["Euro 5", "Euro 6"],
  ])
    assert.deepEqual(diff(a, b), [], a);
});

test("looking for amounts and dates takes no longer in a text that is made to be slow", () => {
  for (const unit of ["123 456 ", "1.1.", "a", "a ", "1", "1          ", "1 a ", "$", "$1.", "may ", "+-", "1 TL ", "12.03.2027 ", "1'1", "年1月", "kr", "1 de "]) {
    const before = process.cpuUsage().user;
    writing([unit.repeat(2 ** 18 / unit.length)]);
    assert((process.cpuUsage().user - before) / 1000 < 2000, unit);
  }
});

test("in a long text of repeated lines, no more lines count as different than have to", () => {
  // nothing occurs only once, and the lists are far too long for a table of all pairs
  const lines = Array.from({ length: 40000 }, (_, i) => ["paid", "open", "late"][(i * i + (i >> 3)) % 3]), changed = lines.with(9000, "sent").toSpliced(20000, 2).toSpliced(30000, 0, "late", "paid");
  const rows = [lines, changed].map((own) => own.map((text, i) => ({ text, line: i + 1 }))), found = compareLines(...rows);
  assert(found.length <= 5, `${found.length} differences`);
  assert(found.some(({ before, after }) => before?.line === 9001 && after?.text === "sent"));
});

test("alignment consumes every nonmatching row exactly once, including repeated lines", () => {
  function rows(seed) {
    const result = [];
    while (seed > 1) {
      result.push({ text: String(seed % 2), line: result.length + 1 });
      seed = Math.floor(seed / 2);
    }
    return result;
  }
  for (let i = 1; i < 64; i++)
    for (let j = 1; j < 64; j++) {
      const a = rows(i),
        b = rows(j),
        changes = compareLines(a, b);
      const old = new Set(changes.map((e) => e.before).filter(Boolean));
      const fresh = new Set(changes.map((e) => e.after).filter(Boolean));
      assert.equal(old.size, changes.filter((e) => e.before).length);
      assert.equal(fresh.size, changes.filter((e) => e.after).length);
      assert.deepEqual(
        a.filter((row) => !old.has(row)).map((r) => r.text),
        b.filter((row) => !fresh.has(row)).map((r) => r.text),
      );
    }
});
