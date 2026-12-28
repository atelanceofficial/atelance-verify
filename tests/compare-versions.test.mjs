import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { File } from "node:buffer";
import engine from "../site/review-engine.js";
import { compareVersions, compareLines, delta, highlighted } from "../site/compare-versions.mjs";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const file = (data, name = "draft.txt") => new File([data], name);
const pair = (a, b, options) => compareVersions(file(a), file(b, "final.txt"), { engine, hash, ...options });

test("different names are compared directly and excerpts are never part of summary", async () => {
  const { summary, edits } = await pair("neither\nprivate abc\nend", "neither\nprivate xyz\nend");
  assert.equal(summary.before.name, "draft.txt");
  assert.equal(summary.after.name, "final.txt");
  assert.equal(summary.method, "text");
  assert.equal(summary.identical, false);
  assert.equal(summary.before.sha256, hash("neither\nprivate abc\nend"));
  assert.deepEqual(summary.counts, { changed: 1, added: 0, removed: 0 });
  assert.equal(edits[0].before.line, 2);
  assert.equal(edits[0].after.text, "private xyz");
  assert(!JSON.stringify(summary).includes("private"));
});

test("unchanged bytes, empty files and binary fallback are distinct", async () => {
  const { summary, edits } = await pair("", "");
  assert.equal(summary.identical, true);
  assert.equal(summary.counts, null);
  assert.deepEqual(edits, []);
  const binary = await pair(Uint8Array.of(0, 1, 3), "Hello");
  assert.equal(binary.summary.reason, "binary");
  assert.equal(binary.summary.identical, false);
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
  assert.deepEqual(
    eol.edits.map((e) => [e.before.ending, e.after.ending]),
    [
      ["CRLF", "LF"],
      ["LF", "EOF"],
    ],
  );
  const utf16 = await pair(Buffer.from("\ufeffTürkçe", "utf16le"), "Türkçe");
  assert.equal(utf16.summary.before.format, "UTF-16LE");
  assert.equal(utf16.summary.identical, false);
  assert.deepEqual(utf16.summary.counts, { changed: 0, added: 0, removed: 0 });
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
  const text = '{\r\n "secret": "' + "a".repeat(1024 * 1024) + '"\r\n}';
  const next = Buffer.from("\ufeff{\r\n" + " ".repeat(540000) + "}", "utf16le");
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
  assert.deepEqual(summary.counts, { changed: 3, added: 1, removed: 1 });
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
  assert.equal(dup.summary.reason, "raw");
  assert.equal(dup.edits.length, 1);
  const deep = (n) => "[".repeat(n) + "1" + "]".repeat(n);
  assert.equal((await pair(deep(65), deep(66))).summary.reason, "raw");
  assert.equal((await pair('{"missing":}', "{}")).summary.method, "text");
});

test("text size, line count, matrix and file limits bound work", async () => {
  for (const [first, second] of [
    ["x".repeat(1048577), "x"],
    ["a\n".repeat(5001), "a\n"],
    ["a\n".repeat(2000), "b\n".repeat(2000)],
  ]) {
    const report = await pair(first, second);
    assert.equal(report.summary.reason, "limit");
    assert.equal(report.summary.counts, null);
    assert.equal(report.edits.length, 0);
  }
  const start = "z\n".repeat(4999);
  assert.equal((await pair(start + "a", start + "b")).edits.length, 1);
  await assert.rejects(
    compareVersions({ name: "huge", size: 64 * 1024 * 1024 + 1 }, file("1"), { engine, hash }),
    /limit/,
  );
});

test("PDF comparisons retain page coordinates, skip empty pages and flag partial text", async () => {
  const pdf = (_, signal, collect, side) => {
    collect(["Opening"]);
    collect([]);
    collect([side ? "new quote" : "old quote", "end"]);
    return { pdf_status: "ok", pages: 3, pages_with_text: 2 };
  };
  const { summary, edits } = await pair("%PDF-1.4 old", "%PDF-1.4 new", { pdf });
  assert.equal(summary.method, "pdf");
  assert.equal(summary.reason, "partial");
  assert.equal(edits.length, 1);
  assert.deepEqual(edits[0].after, { text: "new quote", page: 3, line: 1 });
  assert(!JSON.stringify(summary).includes("quote"));
});

test("PDF scans, encrypted files, timeouts, mixed types and unavailable readers never imply matching text", async () => {
  for (const pdf_status of ["no_text", "locked", "unreadable", "unavailable", "limit"]) {
    const pdf = () => ({ pdf_status });
    const { summary, edits } = await pair("%PDF-a", "%PDF-b", { pdf });
    assert.equal(summary.method, "bytes");
    assert.equal(summary.counts, null);
    assert.equal(summary.identical, false);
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

test("word highlighting preserves unmodified text and whole formatted amounts", () => {
  const shown = highlighted("Proje bedeli: 48.000,00 TL", "Proje bedeli: 56.000,00 TL");
  assert.deepEqual(
    shown.map((row) => row.filter((p) => p.mark).map((p) => p.text)),
    [["48.000,00"], ["56.000,00"]],
  );
  assert.equal(highlighted("a".repeat(4100), "b"), null);
  assert.deepEqual(compareLines([], []), []);
});

test("an emoji in a changed line is shown as an emoji, a stray mark beside it is written out", () => {
  const text = (parts) => parts.map((part) => engine.visible(part.text)).join("");
  const shown = highlighted("Şeker ❤️ 1️⃣ çay", "Şeker ❤️\ufe0f 1️⃣ kahve\u3164");
  assert.equal(text(shown[0]), "Şeker ❤️ 1️⃣ çay");
  assert.equal(text(shown[1]), "Şeker ❤️\\ufe0f 1️⃣ kahve\\u3164");
});

test("matched amounts and supported dates show a signed difference in the user's locale", () => {
  const diff = (before, after, path) =>
    delta({ kind: "changed", before: { text: before }, after: { text: after }, path }, "tr");
  assert.equal(diff("Bedel: 48.000,00 TL", "Bedel: 56.000,00 TL"), "+8.000 TL");
  assert.equal(diff("1,234.56 EUR", "1,230.45 EUR"), "-4,11 EUR");
  assert.equal(diff("Teslim: 12 Mart 2027", "Teslim: 19 Mart 2027"), "+7 gün");
  assert.equal(diff("2028-03-01", "2028-02-28"), "-2 gün");
  assert.equal(diff("2028-03-01", "2028-02-28", "$.date"), null);
  assert.equal(diff("1.55", "3.65", "$.qty"), "+2,1");
  for (const [a, b] of [
    ["02/01/2027", "02/03/2027"],
    ["2027-02-29", "2027-03-01"],
    ["100 TL", "150 USD"],
    ["10.000 TL", "20.000 TL"],
    ["10,02 TL", "10.02 TL"],
    ["Net: 500 TL", "Brüt: 700 TL"],
    ["1 USD + 7 USD", "1 USD + 8 USD"],
    ["2026", "2027"],
    ["10.0", "10.1"],
  ])
    assert.equal(diff(a, b), null, a);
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
