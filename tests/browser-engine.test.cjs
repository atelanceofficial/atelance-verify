const test = require("node:test");
const assert = require("node:assert/strict");
const { changedLines, compare, parse } = require("../site/review-engine.js");
const file = (value) => new Blob([value]);

test("line changes retain line numbers, Unicode, BOM and terminators", async () => {
  assert.deepEqual(await changedLines(file("a\r\nb\nc"), file("a\r\nç\nc")), [
    { sign: "-", line: 2, text: "b\n" },
    { sign: "+", line: 2, text: "ç\n" },
  ]);
  assert.deepEqual(await changedLines(file("\ufeffa\r\n"), file("a\n")), [
    { sign: "-", line: 1, text: "\ufeffa\r\n" },
    { sign: "+", line: 1, text: "a\n" },
  ]);
  assert.deepEqual(await changedLines(file(""), file("x")), [{ sign: "+", line: 1, text: "x" }]);
  assert.deepEqual(await changedLines(file("x"), file("")), [{ sign: "-", line: 1, text: "x" }]);
  assert.deepEqual(await changedLines(file("x\nx\ny\n"), file("x\ny\n")), [
    { sign: "-", line: 2, text: "x\n" },
  ]);
  assert.deepEqual(await changedLines(file("a\n"), file("a\n")), []);
});

test("line preview rejects binary data, invalid UTF-8 and large files before diffing", async () => {
  for (const value of ["\0", new Uint8Array([255]), "a".repeat(262145), "\n".repeat(1001)]) {
    await assert.rejects(changedLines(file(value), file("")));
  }
  assert.equal((await changedLines(file("\n".repeat(1000)), file(""))).length, 1000);
});

test("file comparison detects equal-size edits and rejects ambiguous names", async () => {
  const before = new File(["one"], "test.txt");
  const after = new File(["two"], "test.txt");
  const digest = (f) => f.text();
  const result = await compare([before], [after], digest, "files");
  assert.deepEqual(result.changes, [{ path: "test.txt", status: " M" }]);
  await assert.rejects(compare([before, before], [after], digest, "files"));
});

test("status import preserves untrusted path text and rejects duplicate rows", () => {
  assert.deepEqual(parse(" M <b>.js\n"), [{ status: " M", path: "<b>.js" }]);
  assert.throws(() => parse(" M a\n?? a\n"));
});
