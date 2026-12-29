import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import test from "node:test";
import { valuesFor } from "../site/checksum.mjs";
import { leftOut, listOf, order, plan, separateLists, takeFiles, takeTransfer } from "../site/intake.mjs";

const at = (...paths) => paths.map((path) => ({ path }));

test("every opening has one meaning", () => {
  const cases = [
    ["one file", { files: at("a.pdf") }, "single"],
    ["one file, a value is waiting", { files: at("a.pdf"), expect: "value" }, "single"],
    ["one file, a list is waiting", { files: at("a.iso"), expect: "list" }, "single-from-list"],
    ["a file and its list", { files: at("a.iso"), lists: 1 }, "single-from-list"],
    ["a file and two lists", { files: at("a.iso"), lists: 2 }, "single-from-list"],
    ["three files and a list", { files: at("a", "b", "c"), lists: 1 }, "check-list"],
    ["a folder with a list inside", { files: at("a", "b"), dirs: ["rel"], lists: 1 }, "check-list"],
    ["a folder of one file with a list", { files: at("a"), dirs: ["rel"], lists: 1 }, "check-list"],
    ["a file, its list, and a value somebody pasted", { files: at("a.iso"), lists: 1, expect: "value" }, "single"],
    ["a file and a new list for it", { files: at("a.iso"), lists: 1, expect: "list" }, "single-from-list"],
    ["several files and a list, a value is waiting", { files: at("a", "b"), lists: 1, expect: "value" }, "check-list"],
    ["a list alone", { files: [], lists: 1 }, "await-files"],
    ["a list alone, a value is waiting", { files: [], lists: 1, expect: "value" }, "single"],
    ["a folder with nothing but its list", { files: [], dirs: ["rel"], lists: 1 }, "check-list"],
    ["two versions", { files: at("t-v1.pdf", "t-v2.PDF") }, "compare-files"],
    ["a PDF and a picture", { files: at("a.pdf", "b.png") }, "list"],
    ["two files, a value is waiting", { files: at("a.zip", "b.zip"), expect: "value" }, "find-value"],
    ["three files", { files: at("a", "b", "c") }, "list"],
    ["one folder", { files: at("x", "y/z"), dirs: ["f"] }, "list"],
    ["two folders", { files: at("old/a", "new/a"), dirs: ["old", "new"] }, "compare-folders"],
    ["two folders, one of them cannot be read", { files: at("old/a", "new"), dirs: ["old", "new"] }, "compare-folders"],
    ["two folders and a file", { files: at("old/a", "new/a", "x"), dirs: ["old", "new"] }, "list"],
    ["an empty folder", { files: [], dirs: ["f"] }, "empty-folder"],
    ["dragged text", { files: [] }, "ignore"],
    ["while a list check runs", { files: at("a"), busy: true }, "busy"],
    ["onto a named place", { files: at("a", "b"), slot: "before", expect: "value" }, "fill-before"],
  ];
  for (const [name, input, wanted] of cases) assert.equal(plan({ dirs: [], ...input }), wanted, name);
});

test("the earlier version comes first", () => {
  const file = (name, lastModified = 0) => ({ name, lastModified });
  const names = (a, b) => order(a, b).map(({ name }) => name);
  assert.deepEqual(names(file("Teklif-v10.pdf"), file("Teklif-v9.pdf")), ["Teklif-v9.pdf", "Teklif-v10.pdf"]);
  assert.deepEqual(names(file("Sözleşme son.docx", 200), file("Sözleşme.docx", 100)), ["Sözleşme.docx", "Sözleşme son.docx"]);
  assert.deepEqual(names(file("rapor 2026-03.xlsx"), file("rapor 2025-12.xlsx")), ["rapor 2025-12.xlsx", "rapor 2026-03.xlsx"]);
  assert.deepEqual(names(file("a.txt", 1), file("b.txt", 1)), ["a.txt", "b.txt"], "without a clue the order of the drop stays");
  // The first name of each pair is the older one, whatever the files say about their dates.
  for (const [older, newer] of [
    ["Bordro 12-2026.xlsx", "Bordro 01-2027.xlsx"], ["Report Q4 2026.docx", "Report Q1 2027.docx"], ["Invoice 118-2026.pdf", "Invoice 003-2027.pdf"], ["Invoice 2026-118.pdf", "Invoice 2027-003.pdf"],
    ["2026-12-31 Offer.docx", "2027-01-02 Offer.docx"], ["Offer 31.12.2026.docx", "Offer 02.01.2027.docx"], ["Offer 28.02.2027.docx", "Offer 01.03.2027.docx"], ["Offer 05.03.2027.docx", "Offer 04.12.2027.docx"],
    ["Offer 12-31-2026.docx", "Offer 01-02-2027.docx"], ["Offer 02-28-2027.docx", "Offer 03-01-2027.docx"], ["Lease_2026_v3.docx", "Lease_2026_v4.docx"], ["Offer 01.03.2027 v9.docx", "Offer 01.03.2027 v10.docx"],
    ["setup-1.2.34.exe", "setup-1.3.2.exe"], ["app-10.9.12.zip", "app-10.10.2.zip"], ["report_2026-03-12_09-20.csv", "report_2026-03-12_10-15.csv"], ["v2 1.5.2027 - 3.5.2027.xlsx", "v2 1.5.2027 - 4.5.2027.xlsx"],
    // The date can be read in several ways, but every way gives the same order.
    ["Offer 31.12.26 v1.docx", "Offer 31.12.26 v2.docx"], ["Invoice 10-11-12-1.pdf", "Invoice 10-11-12-2.pdf"], ["Contract 05-12-2026 v1.docx", "Contract 05-12-2026 v2.docx"],
    ["Invoice 23.1.27.pdf", "Invoice 23.6.27.pdf"], ["Invoice 20.1.27.pdf", "Invoice 23.6.27.pdf"], ["Offer 03-04-2027.docx", "Offer 03-05-2027.docx"], ["app-3.2.10.zip", "app-3.2.11.zip"],
  ]) {
    assert.deepEqual(names(file(newer, 1), file(older, 2)), [older, newer], newer);
    assert.deepEqual(names(file(older, 2), file(newer, 1)), [older, newer], older);
  }
  // Nobody can tell these from their names, so the dates of the files decide.
  for (const [older, newer] of [["Offer 31.12.26.docx", "Offer 02.01.27.docx"], ["Invoice 23.1.27.pdf", "Invoice 20.6.27.pdf"], ["Offer 03-04-2027.docx", "Offer 02-05-2027.docx"], ["Offer 04/03.docx", "Offer final.docx"]])
    assert.deepEqual(names(file(newer, 2), file(older, 1)), [older, newer], newer);
});

const LOCKED = {};
// A small stand-in for the entries of a dropped folder. Like Chromium it hands out 100 at a time.
const entry = (name, content) => (typeof content === "string" || content === null
  ? { name, isDirectory: false, file: (done, fail) => (content === null ? fail(Error("gone")) : done(new File([content], name))) }
  : {
      name, isDirectory: true,
      createReader() {
        const rest = Object.entries(content).map(([key, value]) => entry(key, value));
        return { readEntries: (done, fail) => (content === LOCKED ? fail(Error("locked")) : done(rest.splice(0, 100))) };
      },
    });
const transfer = (...roots) => ({ items: roots.map((root) => ({ kind: "file", webkitGetAsEntry: () => root, getAsFile: () => null })), files: [] });

test("folders are read to the last entry, and clutter is skipped", async () => {
  const many = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`f${i}`, "x"]));
  const found = await takeTransfer(transfer(entry("release", { ...many, sub: { "a.txt": "1", ".DS_Store": "x", broken: null }, ".git": { HEAD: "x" }, node_modules: { a: "x" } })))();
  assert.equal(found.files.length, 252);
  assert.deepEqual(found.skipped.sort(), [".DS_Store", ".git", "node_modules"]);
  assert.deepEqual(found.dirs, ["release"]);
  assert.ok(found.files.some(({ path }) => path === "sub/a.txt"), "paths start inside a single folder");
  assert.equal(found.files.find(({ path }) => path === "sub/broken").file, null);
  const two = await takeTransfer(transfer(entry("old", { a: "1" }), entry("new", { a: "2" })))();
  assert.deepEqual([two.dirs, two.files.map(({ path }) => path)], [["old", "new"], ["new/a", "old/a"]]);
});

test("a picture from the clipboard is read although it lies in no folder", async () => {
  // Safari gives such a file an entry, but the entry can't open it.
  const picture = new File(["x"], "image.png"), { files } = await takeTransfer({ items: [{ kind: "file", webkitGetAsEntry: () => entry("image.png", null), getAsFile: () => picture }] })();
  assert.deepEqual(files, [{ path: "image.png", file: picture }]);
});

test("a folder with one small list for every file is sorted in a moment", async () => {
  const names = Array.from({ length: 3000 }, (_, i) => `IMG_${i}.CR2`), hex = (i) => i.toString(16).padStart(64, "0");
  const files = names.flatMap((name, i) => [{ path: name, file: new File(["x"], name) }, { path: `${name}.sha256`, file: new File([`${hex(i)}  ${name}\n`], `${name}.sha256`) }]);
  const started = process.cpuUsage().user, { files: rest, lists } = await separateLists({ files, dirs: ["photos"] });
  assert.deepEqual([rest.length, lists.length], [3000, 3000]);
  assert.ok((process.cpuUsage().user - started) / 1000 < 2500);
});

test("a folder that cannot be opened is a row, not an empty folder", async () => {
  const one = await takeTransfer(transfer(entry("release", { "a.txt": "1", data: LOCKED })))();
  assert.deepEqual(one.files.map(({ path, file }) => [path, Boolean(file)]), [["a.txt", true], ["data", false]]);
  const all = await takeTransfer(transfer(entry("old", LOCKED), entry("new", { data: LOCKED })))();
  assert.deepEqual(all.files, [{ path: "new/data", file: null }, { path: "old", file: null }]);
});

test("the page knows which files it leaves out", () => {
  for (const [path, name] of [[".git/config", ".git"], ["a/node_modules/b.js", "node_modules"], ["sub\\Thumbs.db", "Thumbs.db"], [".DS_Store", ".DS_Store"], ["module/.git", ".git"]]) assert.equal(leftOut(path), name, path);
  for (const path of ["a.txt", "git/config", "my.git/x", ".gitignore"]) assert.equal(leftOut(path), "", path);
});

test("a folder picker gives the same shape", () => {
  const picked = (path) => Object.defineProperty(new File(["x"], path.split("/").pop()), "webkitRelativePath", { value: path });
  const found = takeFiles([picked("rel/a.txt"), picked("rel/sub/b.txt"), picked("rel/node_modules/c.js"), picked("rel/node_modules/d.js"), picked("rel/Thumbs.db")]);
  assert.deepEqual(found.files.map(({ path }) => path), ["a.txt", "sub/b.txt"]);
  assert.deepEqual([found.dirs, found.skipped], [["rel"], ["node_modules", "Thumbs.db"]]);
  assert.deepEqual(takeFiles([new File(["x"], "a.txt")]).dirs, []);
  assert.equal(takeFiles([new File(["x"], "desktop.ini")]).files.length, 1, "a file that somebody has chosen by itself is read");
  assert.deepEqual(takeFiles(["b10.txt", "c.txt", "b2.txt", "B1.txt"].map((name) => new File(["x"], name))).files.map(({ path }) => path), ["B1.txt", "b2.txt", "b10.txt", "c.txt"], "as a file manager shows them");
});

const digest = (text, name = "sha256") => createHash(name).update(text).digest("hex");
const hex = digest("a"), other = digest("b");
const pick = (path, text) => ({ path, file: new File([text], path.split("/").pop()) });
const separate = (files, dirs = []) => separateLists({ files: files.map(([path, text]) => pick(path, text)), dirs });
const names = async (...input) => (await separate(...input)).lists.map(({ name }) => name);

test("lists are taken out by content, not by name", async () => {
  assert.deepEqual(await names([["a.zip", "a"], ["SHA256SUMS", `${hex}  a.zip\n`]]), ["SHA256SUMS"]);
  assert.deepEqual(await names([["a.zip", "a"], ["release.txt", `${hex}  a.zip\n`]]), ["release.txt"]);
  assert.deepEqual(await names([["checksums.txt", "Nothing of that kind in here."]]), []);
  assert.deepEqual(await names([["a.zip", "a"], ["sub/SHA256SUMS", `${hex}  a.zip\n`]], ["f"]), [], "a list in a subfolder is a file like any other");
  assert.deepEqual(await names([["old/SHA256SUMS", `${hex}  a\n`], ["new/SHA256SUMS", `${hex}  a\n`]], ["old", "new"]), []);
  // a list with an unusual name inside a folder
  assert.deepEqual(await names([["a.zip", "a"], ["b.zip", "b"], ["values.txt", `${hex}  a.zip\n${other}  b.zip\n`]], ["f"]), ["values.txt"]);
  // Some values among notes are no list, but a file called checksums.txt may hold nothing but digits.
  assert.deepEqual(await names([["a.zip", "a"], ["notes.txt", `${hex}\n${other}`]]), []);
  assert.deepEqual(await names([["a.zip", "a"], ["checksums.txt", `${hex}\n${other}`]]), ["checksums.txt"]);
});

test("a changed copy of a report is recognised by its name, so that the page can say what is wrong", async () => {
  const report = `Atelance Verify\nCreated: 28 December 2026 at 10:29\n\nDoesn’t match\nExpected checksum (SHA-256): ${hex}\nThis file’s checksum (SHA-256): ${other}\n\nFile: a.zip\nSize: 1 byte\n`, spoilt = report.replace(hex, `${hex.slice(0, 40)} …`);
  const found = async (...files) => { const { lists, files: rest } = await separate(files); return [lists.map(({ name, saved, why }) => [name, saved, why]), rest.map(({ path }) => path)]; };
  assert.deepEqual(await found(["a.zip", "a"], ["a.zip.verify.txt", report]), [[["a.zip.verify.txt", true, null]], ["a.zip"]]);
  assert.deepEqual(await found(["a.zip", "a"], ["a.zip.verify.txt", spoilt]), [[["a.zip.verify.txt", false, { report: true }]], ["a.zip"]]);
  // Whatever can be used comes first. Then the changed copy is a file like any other.
  assert.deepEqual(await found(["a.zip.verify.txt", spoilt], ["SHA256SUMS", `${hex}  a.zip\n`]), [[["SHA256SUMS", undefined, null]], ["a.zip.verify.txt"]]);
  assert.deepEqual(await found(["notes.txt", spoilt]), [[], ["notes.txt"]], "a text with another name");
  assert.deepEqual((await separate([["a.zip.verify.txt", spoilt]], ["f"])).lists, []);
});

test("what Windows prints is read as a list, in UTF-16 too", async () => {
  const table = `\r\nAlgorithm       Hash                                                                   Path\r\n---------       ----                                                                   ----\r\nSHA256          ${hex.toUpperCase()}       C:\\dl\\a.zip\r\nSHA256          ${other.toUpperCase()}       C:\\dl\\b.zip\r\n\r\n`;
  const wide = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(table, "utf16le")]);
  for (const text of [table, wide]) {
    const { lists } = await separate([["a.zip", "a"], ["b.zip", "b"], ["hashes.txt", text]]);
    assert.deepEqual(lists[0]?.entries.map((entry) => [entry.name, entry.hex]), [["a.zip", hex], ["b.zip", other]]);
  }
  assert.deepEqual((await listOf(pick("x", wide).file)).entries.length, 2);
});

test("a sidecar belongs to the file it is named after", async () => {
  const named = async (files) => (await separate(files)).lists.map(({ entries }) => entries.map(({ name }) => name));
  assert.deepEqual(await named([["a.zip", "a"], ["b.zip", "b"], ["a.zip.sha256", hex], ["b.zip.sha256", other]]), [["a.zip"], ["b.zip"]]);
  assert.deepEqual(await named([["a (1).zip", "a"], ["b.zip", "b"], ["a.zip.sha256sum.txt", hex]]), [["a.zip"]]);
  // the name inside is the one it had when it was built
  assert.deepEqual(await named([["tool-1.2.zip", "a"], ["b.zip", "b"], ["tool-1.2.zip.sha256", `${hex}  build/out.zip`]]), [["tool-1.2.zip"]]);
  assert.deepEqual(await named([["tool.zip", "a"], ["out.zip", "b"], ["tool.zip.sha256", `${hex}  out.zip`]]), [["out.zip"]], "a file that is there keeps its line");
  // nothing tells which file it belongs to
  assert.deepEqual(await named([["a.zip", "a"], ["b.zip", "b"], ["checksum.txt", hex]]), [[undefined]]);
});

test("a list among files on lists", async () => {
  // "sha256sum * > SHA256SUMS" also writes a line for the list itself, made while it was still empty.
  const own = await separate([["a.zip", "a"], ["b.zip", "b"], ["SHA256SUMS", `${digest("")}  ./SHA256SUMS\n${hex}  ./a.zip\n${other}  ./b.zip\n`]]);
  assert.deepEqual([own.files.length, own.lists[0].entries.map(({ name }) => name)], [2, ["./a.zip", "./b.zip"]]);
  // BagIt: one list has the files, the other one has the list.
  const bag = await separate([["data.txt", "a"], ["manifest-sha256.txt", `${hex}  data.txt\n`], ["tagmanifest-sha256.txt", `${other}  manifest-sha256.txt\n`]], ["bag"]);
  assert.deepEqual(bag.files.map(({ path }) => path), ["data.txt", "manifest-sha256.txt"]);
  assert.deepEqual(bag.lists.map(({ name }) => name), ["manifest-sha256.txt", "tagmanifest-sha256.txt"]);
  // The value of a list, without any name or with one: it belongs to the list beside it.
  for (const value of [other, `${other}  SHA256SUMS\n`]) {
    const { files, lists } = await separate([["a.zip", "a"], ["b.zip", "b"], ["SHA256SUMS", `${hex}  a.zip\n${other}  b.zip\n`], ["SHA256SUMS.sha256", value]]);
    assert.deepEqual([files.map(({ path }) => path), lists.map(({ entries }) => entries.map(({ name }) => name))], [["a.zip", "b.zip", "SHA256SUMS"], [["a.zip", "b.zip"], ["SHA256SUMS"]]]);
  }
});

test("a saved report says what its files were, unless a real list is there", async () => {
  const seen = async (...input) => {
    const { files, lists } = await separate(...input);
    return [files.map(({ path }) => path).join(), lists.map(({ name }) => name).join()];
  };
  const one = JSON.stringify({ schema_version: "verify-single-2", file: { name: "a.zip", sha256: hex } }), several = `Atelance Verify\r\n\r\n${hex}\ta.zip\r\n${other}\tb.zip\r\n`;
  assert.deepEqual(await seen([["a.zip", "a"], ["a.zip.verify (1).json", one]]), ["a.zip", "a.zip.verify (1).json"]);
  assert.deepEqual(await seen([["a.zip", "a"], ["b.zip", "b"], ["SHA256SUMS.verify.txt", several]]), ["a.zip,b.zip", "SHA256SUMS.verify.txt"]);
  assert.deepEqual(await seen([["a.zip", "a"], ["mine.txt", several]]), ["a.zip", "mine.txt"], "a report that got another name");
  // The report on one file says nothing about a folder. The one on its files does.
  assert.deepEqual(await seen([["a.zip", "a"], ["a.zip.verify.json", one]], ["f"]), ["a.zip,a.zip.verify.json", ""]);
  assert.deepEqual(await seen([["a.zip", "a"], ["b.zip", "b"], ["f.verify.txt", several]], ["f"]), ["a.zip,b.zip", "f.verify.txt"]);
  // What a list says is not overruled by a report, which may have been made after the file had changed.
  assert.deepEqual(await seen([["a.zip", "a"], ["a.zip.sha256", other], ["a.zip.verify.json", one]]), ["a.zip,a.zip.verify.json", "a.zip.sha256"]);
  // A report on two versions knows both of them, but nothing about a folder.
  const two = JSON.stringify({ schema_version: "verify-pair-1", comparison: { before: { name: "a.zip", sha256: hex }, after: { name: "b.zip", sha256: other } } });
  assert.deepEqual(await seen([["b.zip", "b"], ["b.zip.verify.json", two]]), ["b.zip", "b.zip.verify.json"]);
  assert.deepEqual(await seen([["b.zip", "b"], ["c.zip", "c"], ["b.zip.verify.json", two]], ["f"]), ["b.zip,c.zip,b.zip.verify.json", ""]);
  // A folder or a Git status has no values, whatever the names in it look like.
  const folder = `Atelance Verify\nFolder differences\n\n${`Added: ${hex}  a.zip\n`.repeat(70)}`;
  assert.deepEqual(await seen([["a.zip", "a"], ["report.txt", folder]]), ["a.zip,report.txt", ""]);
});

test("a list in an old encoding keeps its names", async () => {
  globalThis.VerifyEngine = createRequire(import.meta.url)("../site/review-engine.js");
  const value = (name) => createHash("sha256").update(name).digest("hex"), read = async (names, legacy) => {
    const file = new File([Buffer.from(names.map((name) => `${value(name)}  ${name}\r\n`).join(""), "latin1")], "SHA256SUMS.txt");
    return listOf(file, legacy);
  };
  const names = ["Müller.pdf", "Möller.pdf", "notes.txt"], list = await read(names, "windows-1252"), found = (from, name) => valuesFor(from, name).entries.map(({ hex }) => names.findIndex((one) => value(one) === hex));
  assert.deepEqual(list.entries.map(({ name }) => name), names);
  assert.deepEqual(names.map((name) => found(list, name)), [[0], [1], [2]], "each of the two gets its own value");
  assert.deepEqual(found(await read(names), "Müller.pdf"), [0, 1], "without the encoding both are possible");
  // The console of Windows writes another old encoding. "ß" is "á" there, and the file must be found all the same.
  assert.deepEqual([(await read(["Stra\xE1e.pdf"], "windows-1252"))].map((guessed) => [guessed.entries[0].name, valuesFor({ ...guessed, entries: [...guessed.entries, { ...guessed.entries[0], name: "x.txt", lost: undefined }] }, "Straße.pdf").listed]), [["Straáe.pdf", true]]);
});
