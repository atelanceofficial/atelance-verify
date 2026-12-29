const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { analyze, compare, parse, signs, visible } = require("../site/review-engine.js");
const file = (value) => new Blob([value]);

test("file comparison detects equal-size edits and rejects ambiguous names", async () => {
  const before = new File(["one"], "test.txt");
  const after = new File(["two"], "test.txt");
  const digest = (f) => f.text();
  const result = await compare([before], [after], digest, "files");
  assert.deepEqual(result.changes, [{ path: "test.txt", status: " M" }]);
  await assert.rejects(compare([before, before], [after], digest, "files"));
});

test("a file with a new name or in another folder is known by its contents", async () => {
  let read = 0;
  const digest = (one) => (read++, one.file.text());
  const side = (files) => Object.entries(files).map(([path, text]) => ({ name: path, size: text.length, webkitRelativePath: `side/${path}`, file: file(text) }));
  const said = async (before, after) => {
    const { changes } = await compare(side(before), side(after), digest);
    return changes.map(({ path, from, status }) => [status, path, from].filter(Boolean).join("|"));
  };
  assert.deepEqual(await said({ "a.txt": "one", "old/b.txt": "two", "c.txt": "six" }, { "z.txt": "one", "new/b.txt": "two", "c.txt": "ten" }), [" M|c.txt", "R |new/b.txt|old/b.txt", "R |z.txt|a.txt"]);
  // The same name is worth more than the order, and nothing is used twice.
  assert.deepEqual(await said({ "a/1": "same", "a/2": "same", "a/3": "same" }, { "b/2": "same", "b/x": "same" }), [" D|a/3", "R |b/2|a/2", "R |b/x|a/1"]);
  assert.deepEqual(await said({ "a": "same" }, { "b": "same", "c": "same" }), ["R |b|a", "A |c"]);
  // A copy beside the old file is new, an empty file proves nothing, and other contents are another file.
  assert.deepEqual(await said({ "a": "same" }, { "a": "same", "b": "same" }), ["A |b"]);
  assert.deepEqual(await said({ "a": "" }, { "b": "" }), [" D|a", "A |b"]);
  read = 0;
  assert.deepEqual(await said({ "a": "one" }, { "b": "three" }), [" D|a", "A |b"]);
  assert.equal(read, 0, "files of different sizes need not be read");
  const large = (folder) => Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`${folder}/${i}.txt`, "x"]));
  const begun = performance.now(), all = await said(large("a"), large("b"));
  assert(all.length === 5000 && all.every((row) => /^R \|b\/(\d+\.txt)\|a\/\1$/.test(row)));
  assert(performance.now() - begun < 2000);
  // The suggestions leave out what is still the same, except for files that may hold secrets.
  const rows = [{ path: "tests/new.test.js", from: "tests/old.test.js", status: "R " }, { path: "public/.env", from: ".env", status: "R " }, { path: "b.js", from: "a.js", status: "R " }];
  assert.deepEqual(analyze(rows, "folder"), [{ id: "sensitive", paths: ["public/.env"] }]);
  for (const from of [undefined, "", "b.js", "a\0", 7]) assert.throws(() => analyze([{ path: "b.js", from, status: "R " }], "folder"));
});

test("the page and the command-line tool know the same names", () => {
  const read = (name) => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
  const tool = read("atelance_verify/cli.py"), page = read("site/review-engine.js");
  for (const [theirs, ours] of [["MANIFESTS", "manifests"], ["LOCKS", "locks"], ["SOURCE_EXTS", "sources"]]) {
    const names = [...new RegExp(`^${theirs} = \\{(.+)\\}$`, "m").exec(tool)[1].matchAll(/'\.?([^']+)'/g)].map(([, name]) => name);
    assert(names.length > 10);
    assert.deepEqual(new RegExp(`const ${ours} = new Set\\("([^"]+)"`).exec(page)[1].split(" "), names, theirs);
  }
  // Tests, and files that may contain secrets: every list and every pattern of classify()
  const list = (text) => text.split(/[ ,'|]+/).filter(Boolean).map((name) => name.replace(/^\.(?=\w+$)/, "")), whole = (text) => text;
  for (const [what, read, theirs, ours] of [
    ["folders of tests", list, /parts\[:-1\]\) & \{([^}]+)\}/, /testFolders = new Set\("([^"]+)"/],
    ["names of tests", whole, /r'\((\^test_.+?)\)',n\)/, /\/(\^test_.+?)\/\.test\(name\)/],
    ["names of test classes", whole, /r'\((\^Test.+?)\)',PurePosixPath/, /\/(\^Test.+?)\/\.test\(written\)/],
    ["settings", list, /n in \{('dockerfile'[^}]+)\}/, /settings = new Set\("([^"]+)"/],
    ["keys", list, /n\.endswith\(\(([^)]+)\)\)/, /\/\\\.\(\?:([^)]+)\)\$\/\.test\(name\)/],
    ["folders to look at", list, /any\(part in \{([^}]+)\}/, /secureFolders = new Set\("([^"]+)"/],
    ["the start of a name", whole, /n\.startswith\('(\.\w+)'\)/, /name\.startsWith\("([^"]+)"\)/],
    ["a part of a path", whole, /'([^']+)' in path\.lower/, /toLowerCase\(\)\.includes\("([^"]+)"\)/],
  ]) {
    const [their, our] = [theirs.exec(tool), ours.exec(page)].map((found) => found && read(found[1]));
    assert(their?.length && our?.length, what);
    assert.deepEqual(our, their, what);
  }
  // Both files of a pair are known, so an ordinary update never looks like a lock file that changed by itself.
  const ids = (...paths) => analyze(paths.map((name) => ({ path: name, status: " M" }))).map(({ id }) => id);
  for (const pair of [["Pipfile", "Pipfile.lock"], ["pubspec.yaml", "pubspec.lock"], ["ios/Podfile", "ios/Podfile.lock"], ["mix.exs", "mix.lock"], ["deno.json", "deno.lock"], ["pyproject.toml", "pdm.lock"]]) {
    assert.deepEqual(ids(...pair), ["manifest"], pair[0]);
    assert.deepEqual(ids(pair[1]), ["lock_only"], pair[1]);
  }
  for (const name of ["server.mjs", "lib/index.cts", "src/page.astro", "lib/main.dart"]) assert.deepEqual(ids(name), ["no_test_change"], name);
});

test("status import preserves untrusted path text and rejects duplicate rows", () => {
  assert.deepEqual(parse(" M <b>.js\n"), [{ status: " M", path: "<b>.js" }]);
  assert.throws(() => parse(" M a\nM  a\n"));
  // "git rm --cached .env" leaves the file in the folder: deleted for Git, and untracked
  const both = parse("D  .env\n?? .env\n");
  assert.deepEqual(both, [{ path: ".env", status: "D " }, { path: ".env", status: "??" }]);
  assert.deepEqual(analyze(both).find(({ id }) => id === "sensitive").paths, [".env"], "a path is named once");
  // The command-line tool marks files that may be unchanged. They are no finding, but nobody can say that no test has changed.
  const doubt = (path, status) => ({ path, status, filtered: true }), found = (...rows) => analyze(rows).map(({ id }) => id);
  assert.deepEqual([found(doubt("tests/a.bin", " M")), found(doubt(".env", " M")), found(doubt("logo.psd", "AM"))], [[], [], []]);
  assert.deepEqual(found(doubt("tests/a.bin", "MM")), ["test_changed"], "what is staged is certain");
  assert.deepEqual(found(doubt("tests/a.bin", " M"), { path: "a.js", status: " M" }), []);
  assert.deepEqual(found(doubt("package.json", " M"), { path: "yarn.lock", status: " M" }), []);
  const rows = parse(JSON.stringify({ schema_version: 1, changes: [doubt("a", " M"), doubt("b", "??"), { path: "c", status: " M", filtered: "yes" }] }));
  assert.deepEqual(rows.map(({ filtered }) => filtered), [true, undefined, undefined]);
  assert.equal(parse("DA kept.txt\n")[0].status, "DA");
  assert.deepEqual(parse("\n M a\n\n"), [{ path: "a", status: " M" }], "empty lines around a pasted text");
});

test("the output of Git is read however it was copied from the terminal", () => {
  const rows = [{ path: "notes.md", status: "??" }, { path: "src/cart.js", status: " M" }], lines = " M src/cart.js\n?? notes.md\n";
  const command = "git -c core.quotePath=false status --porcelain=v1 --no-renames --untracked-files=all";
  // Nobody sees the space before the first letter.
  for (const text of [lines, lines.trim(), lines.replace(/\n/g, "\r\n")]) assert.deepEqual(parse(text), rows);
  assert.deepEqual(parse("M  staged.js"), [{ path: "staged.js", status: "M " }]);
  assert.deepEqual(parse('D "old notes.md"'), [{ path: "old notes.md", status: " D" }]);
  // with the command, and with the prompt that came after it
  for (const prompt of ["$ ", "ayse@mac shop % ", "PS C:\\Users\\Ayse\\shop> ", "\u279c  shop git:(main) \u2717 "]) {
    assert.deepEqual(parse(`${prompt}${command}\n${lines}`), rows);
    assert.deepEqual(parse(`${prompt}${command}\n${lines}${prompt}`), rows);
    assert.deepEqual(parse(`${prompt}${command}\n M old.js\n${prompt}${command}\n${lines}${prompt}`), rows, "the last answer counts");
    assert.deepEqual(parse(`${prompt}${command}\n${prompt}`), [], "Git had nothing to say");
  }
  assert.deepEqual(parse(`${command}\n${lines}`), rows);
  for (const text of [command, `$ ${command}`, `${lines}$ `, "M", "A new file", "Merge branch", "x src/cart.js", "R  old.js -> new.js"]) assert.throws(() => parse(text), undefined, text);
  // A file may be called like the command.
  assert.deepEqual(parse("?? git status --porcelain.txt\n M a\n").map(({ path }) => path), ["a", "git status --porcelain.txt"]);
});

test("a text that is made to be slow holds nobody up", () => {
  for (const unit of ["\n", "\r\n", "git status ", "git ", "status ", "--porcelain ", "--porcelain git status ", " M a\n", "?? \"", "\\303"]) {
    for (const text of [unit, `x${unit}`].map((own) => own.repeat(2 ** 18 / own.length)).flatMap((own) => [own, `x${own}x`])) {
      const before = process.cpuUsage().user;
      try {
        parse(text);
      } catch (error) {
        assert(["invalid", "limit"].includes(error.message), error.message);
      }
      assert((process.cpuUsage().user - before) / 1000 < 1500, JSON.stringify(text.slice(0, 40)));
    }
  }
});

test("quoted names from Git are decoded as Git writes them", () => {
  const names = (text) => parse(text).map(({ path }) => path);
  assert.deepEqual(names(' M "my file.txt"\n'), ["my file.txt"]);
  assert.deepEqual(names('?? "say \\"hi\\".txt"\n'), ['say "hi".txt']);
  assert.deepEqual(names('?? "S\\303\\266zle\\305\\237me\\t1.pdf"\n'), ["Sözleşme\t1.pdf"]);
  assert.deepEqual(names('?? "back\\\\slash"\n'), ["back\\slash"]);
  assert.deepEqual(names('?? "whole name"\0'), ['"whole name"'], "with -z Git quotes nothing");
  assert.deepEqual(names('?? it is "fine\n'), ['it is "fine']);
});

test("paths are sorted like in the command-line tool", () => {
  const order = ["\uff21.txt", "\u{1f600}.txt", "b", "a/c", "a"];
  assert.deepEqual(parse(order.map((path) => `?? ${path}\n`).join("")).map(({ path }) => path), ["a", "a/c", "b", "\uff21.txt", "\u{1f600}.txt"]);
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
  assert.equal(visible("a\u2028b\u3164\u2800\n\u202e"), "a\\u{2028}b\\u{3164}\\u{2800}\\u{a}\\u{202e}");
  for (const text of ["i\u0307ğüşİı", "中文かな", "عربي שלום", "⚠️ ❤️ ok", "👍🏽", "1️⃣ #️⃣"]) assert.equal(visible(text), text);
  assert.equal(visible("⚠️\ufe0f"), "⚠️\\u{fe0f}");
  // The command-line tool is tested with the same examples.
  const { examples } = JSON.parse(fs.readFileSync(path.join(__dirname, "hidden-characters.json"), "utf8"));
  for (const [what, text, seen] of examples) assert.equal(visible(text), seen, what);
  // Whatever Unicode calls a control, a private or an ignorable character is never left as it is.
  const unseen = /[\p{Cc}\p{Cs}\p{Co}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800\ufffe\uffff]/u, missed = [];
  for (let c = 0; c <= 0x10ffff; c++) if (unseen.test(String.fromCodePoint(c)) && visible(String.fromCodePoint(c)).length < 5) missed.push(c.toString(16));
  assert.deepEqual(missed, []);
});

test("a text that is cut shows nothing that isn't there", () => {
  assert.deepEqual(signs("👩\u200d💻e\u0301می\u200cخ1️⃣"), ["👩\u200d💻", "e\u0301", "م", "ی\u200c", "خ", "1️⃣"]);
  const pool = [..."ab1#é.\u0301\u0307⚠❤👩💻🏽🏴🇹🇷", "\u200b", "\u200c", "\u200d", "\u202e", "\ufe0e", "\ufe0f", "\u20e3", "\u{e0067}", "\u{e0062}", "\u{e0101}", "ی", "\u064b", "क", "\u094d", "ក", "\u17d2", "葛", "\u3164"];
  // the same texts every time
  let seed = 1;
  const any = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 20000; round++) {
    const text = Array.from({ length: 1 + any(9) }, () => pool[any(pool.length)]).join(""), pieces = signs(text), at = any(pieces.length + 1);
    assert.equal(pieces.join(""), text);
    assert.equal(visible(pieces.slice(0, at).join("")) + visible(pieces.slice(at).join("")), visible(text), JSON.stringify(text));
  }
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
  for (const text of ["Install\n=======\n\nRun setup.\n", "=======\n", "one\n>>>>>>>two\n"]) assert.deepEqual((await check("notes.md", text)).findings, [], text);
  assert.deepEqual((await check("notes.md", "one\n=======\ntwo\n>>>>>>> main\n")).findings, ["conflict"]);
  const conflict = await check("example", "one\n<<<<<<< HEAD\ntwo\n");
  assert.deepEqual(conflict.findings, ["conflict"]);
});

test("a private key may be a secret, a Keynote presentation with the same ending isn't", async () => {
  const zip = new Uint8Array([80, 75, 3, 4, ...Array(40).fill(0)]);
  for (const [name, content, found] of [["Sunum.key", zip, []], ["server.key", "-----BEGIN PRIVATE KEY-----\n", ["sensitive"]], ["server.key", new Uint8Array([48, 130, 4, 164, 2, 1, 0]), ["sensitive"]], [".env.local", "A=1\n", ["sensitive"]], ["keys.txt", "a\n", []]])
    assert.deepEqual((await check(name, content)).findings, found, name);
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
  assert.deepEqual(invalid.json_error, { line: 2, column: 20, code: "trailing_comma" });
  assert(!JSON.stringify(invalid).includes("confidential"));
  // It is the comma that has to go, so its own place is named, however far away the bracket is.
  assert.deepEqual(jsonSyntax("[1,\n\n  2 ,\n\n]").json_error, { line: 3, column: 5, code: "trailing_comma" });
  assert.deepEqual(jsonSyntax("[1,,2]").json_error, { line: 1, column: 4, code: "extra_comma" });
  // A date without quotation marks begins like a number. The mistake is the whole of it.
  assert.deepEqual(jsonSyntax('{"day": 2027-03-12}').json_error, { line: 1, column: 9, code: "value" });
  assert.deepEqual(jsonSyntax("2027-03-12").json_error, { line: 1, column: 1, code: "value" });
  assert.deepEqual(jsonSyntax('{"💾" 3}').json_error, { line: 1, column: 6, code: "colon" });
  for (const [text, code] of [
    ["{key: 1}", "object_key"],
    ["true 0", "trailing_content"],
    ['"\\x"', "string"],
    ["[1 2]", "separator"],
    ['{"a":}', "value"],
    // what people write most often, although JSON doesn't know it
    ['{"a": 1, // note\n"b": 2}', "comment"],
    ['{"a": 1 /* note */}', "comment"],
    ['# note\n{"a": 1}', "comment"],
    ['{"a": #fff}', "value"],
    ["{“a”: 1}", "quotes"],
    ["{'a': 1}", "quotes"],
    ['{"a": „b“}', "quotes"],
    ['{\u00a0"a": 1}', "invisible"],
    ['{"a": \u200b1}', "invisible"],
    ['{"a": 1,, "b": 2}', "extra_comma"],
    ['{"a": [1, 2', "cut"],
    ['{"a": "b', "cut"],
    ['{"a": 1,', "cut"],
    ["[,1]", "extra_comma"],
    ["[007]", "value"],
    ["[5%]", "value"],
    ["[1;2]", "separator"],
    ['{"a": tru', "cut"],
    ["[12.", "cut"],
    ["[-\n", "cut"],
    ["\n  \n", "value"],
  ]) {
    assert.equal(jsonSyntax(text).json_error.code, code);
    assert.equal((await check("notes.md", text)).json, "not_json");
  }
  for (const [input, findings] of [["", ["empty"]], [new Uint8Array([255, 1, 0]), ["json"]]]) {
    const found = await check("x.json", input);
    assert.deepEqual([found.json, found.findings], ["invalid", findings]);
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
