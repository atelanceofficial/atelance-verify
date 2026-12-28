const test = require("node:test");
const assert = require("node:assert/strict");
const { changedLines, compare, parse, visible } = require("../site/review-engine.js");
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

const { inspect, jsonSyntax, readText } = require("../site/review-engine.js");
const { createHash } = require("node:crypto");
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const check = (name, content, readers) => inspect(new File([content], name), sha256, undefined, readers);

test("text that can't be seen is written out, ordinary text and emoji are left alone", () => {
  const payload = [...Buffer.from("alert(1)")].map((b) => String.fromCodePoint(b < 16 ? 0xfe00 + b : 0xe0100 + b - 16)).join("");
  const shown = visible(`const label = "${payload}";`);
  assert.equal(/[\ufe00-\ufe0f\u{e0100}-\u{e01ef}]/u.test(shown), false);
  assert.equal(shown.startsWith('const label = "\\u{e0151}'), true);
  assert.notEqual(visible("a\u{E0041}"), visible("a\u{E0042}"));
  assert.equal(visible("a\u2028b\u3164\u2800\n\u202e"), "a\\u2028b\\u3164\\u2800\\u000a\\u202e");
  for (const text of ["i\u0307ğüşİı", "中文かな", "عربي שלום", "⚠️ ❤️ ok", "👍🏽", "1️⃣ #️⃣"]) assert.equal(visible(text), text);
  assert.equal(visible("⚠️\ufe0f"), "⚠️\\ufe0f");
});

test("count text lines across platforms with no artificial final row", async () => {
  for (const [text, lines] of [
    ["", 0],
    ["\n", 1],
    ["\r\n", 1],
    ["a", 1],
    ["\n\n", 2],
    ["\r\nb\rc\n", 3],
    ["\ufeffBir\r\nİki\n\nDört", 4],
  ]) {
    const info = await check("notes.txt", text);
    assert.equal(info.lines, lines);
    assert.equal(info.json, "not_json");
    assert.equal(info.sha256, sha256(text));
    assert.deepEqual(info.findings, text ? [] : ["empty"]);
  }
  const large = "abc\n".repeat(1024 * 1024 + 1);
  assert.equal((await check("huge.txt", large)).lines, 1024 * 1024 + 1);
  const conflict = await check("example", "one\n<<<<<<< HEAD\ntwo\n");
  assert.deepEqual(conflict.findings, ["conflict"]);
});

test("detect valid JSON by content, classify root values and support UTF BOMs", async () => {
  for (const [text, root] of [
    ['{"a":-12.5e+3}', "object"],
    ["[{}, [1,2]]", "array"],
    ['"üç"', "string"],
    ["0", "number"],
    ["true", "boolean"],
    ["null", "null"],
  ]) {
    const result = await check("data.txt", "\ufeff" + text);
    assert.equal(result.json_type, root);
    assert.equal(result.json, "valid");
  }
  for (const be of [false, true]) {
    const bytes = Buffer.from('\ufeff[\r\n"Çığ",\n4\n]\n', "utf16le");
    if (be) bytes.swap16();
    const info = await check("data.JSON", bytes);
    assert.equal(info.format, be ? "UTF-16BE" : "UTF-16LE");
    assert.equal(info.lines, 4);
    assert.equal(info.json_type, "array");
    assert.equal(info.text_checked, true);
  }
});

test("JSON diagnostics have safe hints, Unicode-aware columns and no submitted text", async () => {
  const invalid = await check("data.JsoN", '{\r\n"💾": "confidential",\r\n  }');
  assert.equal(invalid.lines, 3);
  assert.equal(invalid.json, "invalid");
  assert.deepEqual(invalid.findings, ["json"]);
  assert.deepEqual(invalid.json_error, { line: 3, column: 3, code: "trailing_comma" });
  assert(!JSON.stringify(invalid).includes("confidential"));
  assert.deepEqual(jsonSyntax('{"💾" 3}').json_error, { line: 1, column: 6, code: "colon" });
  for (const [text, code] of [
    ["{key: 1}", "object_key"],
    ["true 0", "trailing_content"],
    ['"\\x"', "string"],
    ["[1 2]", "separator"],
    ['{"a":}', "value"],
  ]) {
    assert.equal(jsonSyntax(text).json_error.code, code);
    assert.equal((await check("notes.md", text)).json, "not_json");
  }
  for (const input of ["", new Uint8Array([255, 1, 0])]) {
    assert.equal((await check("x.json", input)).json, "invalid");
  }
});

test("JSON syntax agrees with JSON.parse for valid and perturbed inputs within the depth limit", () => {
  const corpus = [
    '{"a": [1, -0.2e+3, true, null, {}, []], "b":"x"}',
    '[false, [[]], {"t":1}]',
    String.raw`"\u0061\n\t\/\\\""`,
    "1E-9",
    "true",
    "null",
  ];
  for (const input of corpus) {
    assert.equal(jsonSyntax(input).json, "valid");
    for (let i = 0; i <= input.length; i++) {
      for (const token of ['"', " ", ":", "{", "}", ",", "[", "]", "\n", "0", "x", "\u00a0", ""]) {
        const variant = input.slice(0, i) + token + input.slice(i + 1);
        let expected = "valid";
        try {
          JSON.parse(variant);
        } catch {
          expected = "invalid";
        }
        assert.equal(jsonSyntax(variant).json, expected, JSON.stringify(variant));
      }
    }
  }
  const nested = (n) => "[".repeat(n) + "]".repeat(n);
  assert.equal(jsonSyntax(nested(4096)).json, "valid");
  assert.equal(jsonSyntax(nested(4097)).json, "depth_limit");
});

test("non-text files never acquire a spurious zero line count or a valid JSON type", async () => {
  const images = [
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    Buffer.from([255, 216, 255]),
    Buffer.from("GIF89a"),
  ];
  for (const bytes of [...images, Buffer.from([0, 1]), Buffer.from([129, 137])]) {
    const info = await check("binary", bytes);
    assert.equal(info.lines, null);
    assert.equal(info.json, "not_json");
    assert.equal(info.text_checked, false);
  }
  const mismatch = await check("image.pdf", images[0]);
  assert.deepEqual(mismatch.findings, ["signature"]);
  assert.equal(readText(Buffer.from("1"), false).json_type, "number");
});

test("PDF reader can transfer the input while preserving the digest and original size", async () => {
  const source = "%PDF-1.7\n";
  const reports = { pages: 2, page_lines: [1, 2], lines: 3, pdf_status: "ok" };
  const info = await check("document.dat", source, {
    pdf(bytes) {
      structuredClone(bytes, { transfer: [bytes.buffer] });
      return reports;
    },
  });
  assert.equal(info.sha256, sha256(source));
  assert.equal(info.size, source.length);
  assert.equal(info.lines, 3);
  assert.equal(info.format, "PDF");
  assert.equal(info.json, "not_json");
  assert.deepEqual(info.page_lines, [1, 2]);
  const missing = await check("document.pdf", source, {
    pdf() {
      throw Error("no worker");
    },
  });
  assert.equal(missing.pdf_status, "unavailable");
  assert.equal(missing.lines, null);
  assert.equal(missing.sha256, info.sha256);
});

test("cancelled reads do not start a digest or revive a PDF report", async () => {
  const controller = new AbortController();
  const options = {
    signal: controller.signal,
    pdf() {
      controller.abort();
      throw controller.signal.reason;
    },
  };
  await assert.rejects(check("test.pdf", "%PDF-1.7", options), { name: "AbortError" });
  let calls = 0;
  await assert.rejects(
    inspect(new File(["{}"], "data.json"), () => calls++, undefined, options),
    { name: "AbortError" },
  );
  assert.equal(calls, 0);
});

test("PDF headers tolerate a leading BOM and whitespace while split ZIP signatures stay protected", async () => {
  const wrapped = await check("sample.pdf", "\ufeff \n%PDF-1.4", {
    pdf: async () => ({ pdf_status: "no_text" }),
  });
  assert.equal(wrapped.format, "PDF");
  assert.deepEqual(wrapped.findings, []);
  assert.equal((await check("manual.txt", "Header example %PDF-1.7")).format, "UTF-8");
  for (const suffix of [
    [3, 4],
    [5, 6],
    [7, 8],
  ]) {
    const zip = await check("sample.zip", new Uint8Array([80, 75, ...suffix]));
    assert.equal(zip.format, "ZIP");
    assert.deepEqual(zip.findings, []);
    assert.equal(zip.lines, null);
  }
});
