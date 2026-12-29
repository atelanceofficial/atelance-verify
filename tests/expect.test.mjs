import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { pairWithList, readLink, readList } from "../site/checksum.mjs";
import { readReport } from "../site/saved-report.mjs";
import { algorithmsFor, decidedBy, expectation, fromLink, fromLists, judge, judgeRow, lineOf } from "../site/expect.mjs";

const digest = (name, value = "a") => createHash(name).update(value).digest("hex");
const sha = digest("sha256"), other = digest("sha256", "b"), md5 = digest("md5"), sha512 = digest("sha512");
const file = { name: "setup.exe", size: 100 };
const known = { "SHA-256": sha };
const look = (text, digests = known, subject = file) => judge(expectation(text), subject, digests);
const list = (name, text) => ({ name, text, file: { name }, ...readList(text, name) });

test("a value matches, differs, or is not a value at all", () => {
  assert.deepEqual(look(""), { state: "empty" });
  assert.deepEqual(look("hello"), { state: "invalid", why: {} });
  assert.deepEqual(look(sha.slice(1)), { state: "invalid", why: { digits: 63 } });
  assert.deepEqual(look(`SHA512/256 (a) = ${sha}`), { state: "invalid", why: { algorithm: "SHA512/256" } });
  assert.deepEqual(look(sha.toUpperCase()), { state: "match", algorithm: "SHA-256", expected: sha, weak: false, renamed: "", values: 1 });
  const typo = look(`${sha[0] === "0" ? "1" : "0"}${sha.slice(1)}`);
  assert.deepEqual([typo.state, typo.off, typo.near], ["mismatch", 1, true], "a typing mistake is recognised without trying other algorithms");
});

test("a file is called different only when no algorithm fits", () => {
  assert.deepEqual(look(other), { state: "pending", algorithms: ["BLAKE3", "SHA3-256"], tried: ["SHA-256"] });
  const all = { ...known, BLAKE3: other, "SHA3-256": "0".repeat(64) };
  assert.equal(look(other, all).algorithm, "BLAKE3");
  const wrong = look("f".repeat(64), all);
  assert.deepEqual([wrong.state, wrong.near, wrong.algorithm], ["mismatch", false, "SHA-256"]);
  assert.equal(look(other, known, { name: "a.iso", size: 5e9 }).state, "pending", "the size of a file makes no difference");
  assert.equal(look(`SHA-256: ${other}`).state, "mismatch", "a label settles it");
});

test("other algorithms are asked for once and weak ones are marked", () => {
  assert.deepEqual(look(md5), { state: "pending", algorithms: ["MD5"], tried: [] });
  const found = look(md5, { ...known, MD5: md5 });
  assert.deepEqual([found.state, found.weak], ["match", true]);
  assert.deepEqual(algorithmsFor(expectation(md5), "a"), ["SHA-256", "MD5"]);
  assert.deepEqual(algorithmsFor(expectation(""), "a"), ["SHA-256"]);
  assert.deepEqual(algorithmsFor(null, "a"), ["SHA-256"]);
});

test("the strongest algorithm decides", () => {
  const all = { ...known, MD5: md5, "SHA-512": sha512 };
  assert.equal(look(`MD5: ${md5}\nSHA-256: ${other}`, all).state, "mismatch", "an MD5 that fits never outvotes a SHA-256 that doesn't");
  assert.equal(look(`MD5: ${digest("md5", "b")}\nSHA-256: ${sha}`, all).state, "match");
  assert.equal(look(`MD5: ${md5}\nSHA-1: ${digest("sha1", "b")}`, { ...all, "SHA-1": digest("sha1") }).state, "mismatch");
  // several values of the same algorithm: one of them is enough
  assert.equal(look(`SHA-256: ${other}\nSHA-256 (64-bit): ${sha}`, all).state, "match");
});

test("several bare values: one of them is enough", () => {
  assert.deepEqual([look(`${other}\n${sha}`).state, look(`${other}\n${sha}`).values], ["match", 2], "two lines are two values, although together they could be one SHA-512");
  const count = (text) => [expectation(text).kind, expectation(text).values, expectation(text).algorithm];
  assert.deepEqual(count(`${other}\n${sha}`), ["value", 2, "SHA-256"]);
  assert.deepEqual(count(`${sha}\n${sha}`), ["value", 1, "SHA-256"], "the same value twice is one value");
  assert.deepEqual(count(`MD5: ${md5}\nSHA-256: ${sha}`), ["value", 1, "SHA-256"], "two algorithms for one file are one value");
  assert.deepEqual(count(`${sha.slice(0, 32)}\n${sha.slice(32)}`), ["value", 1, "SHA-256"], "one value on two lines");
  // A report has to name all of them, because the right file can have any of these values.
  const wrong = ["1", "2", "3"].map((digit) => digit.repeat(64)), labelled = (values) => look(values.map((value) => `SHA-256: ${value}`).join("\n"));
  assert.deepEqual([labelled(wrong).any, wrong.includes(labelled(wrong).expected)], [wrong, true]);
  assert.equal("any" in labelled(wrong.slice(1, 2)), false);
  const all = { ...known, MD5: md5, "SHA-512": sha512, BLAKE2b: sha512, "SHA3-512": sha512, BLAKE3: "1".repeat(64), "SHA3-256": "2".repeat(64) };
  const broken = look(`${other.slice(0, 32)}\n${other.slice(32)}`, all), two = ["4".repeat(64), "3".repeat(64)];
  assert.deepEqual([broken.state, broken.expected, "any" in broken], ["mismatch", other, false], "one value on two lines is still one value");
  assert.deepEqual(look(two.join("\n"), all).any, two, "the report repeats them in their order. Together they could be one long value");
  assert.equal(look(`${sha.slice(0, 32)}\n${sha.slice(32)}`).state, "match");
});

test("a single value is known by its digits, so half of its seal can be shown", () => {
  assert.equal(expectation(`  ${sha.toUpperCase()}\n`).hex, sha);
  assert.equal(expectation(`SHA2-256(setup.exe)= ${sha}`).hex, sha);
  assert.equal(expectation(`${sha}\n${other}`).hex, "", "two values have no seal in common");
  assert.equal(expectation("hello").hex, "");
});

test("a list judges a file by its name, then by its contents", () => {
  const text = `${other}  notes.txt\n${sha}  setup.exe\n`;
  assert.deepEqual([expectation(text).kind, expectation(text).files], ["list", 2]);
  assert.equal(look(text).state, "match");
  assert.equal(look(text, known, { name: "renamed.exe", size: 1 }).renamed, "setup.exe");
  const strangers = { ...known, BLAKE3: "1".repeat(64), "SHA3-256": "2".repeat(64) };
  assert.deepEqual(look(`${other}  notes.txt\n${other.replace(/^./, "0")}  x.txt\n`, strangers), { state: "unlisted", count: 2 });
  // The MD5 of another line fits, but that line also has a SHA-256, which doesn't.
  const mixed = `${md5}  a.zip\nSHA256 (a.zip) = ${other}\nSHA256 (b.zip) = ${digest("sha256", "c")}`;
  assert.equal(look(mixed, { ...strangers, MD5: md5 }).state, "unlisted");
  assert.deepEqual(look(`${other}  notes.txt\n${sha.slice(1)}  setup.exe\n`), { state: "damaged" }, "a damaged line says so at once");
  const nameless = look(`${other}  notes.txt\n${sha}\n${digest("sha256", "c")}  c.txt\n`);
  assert.deepEqual([nameless.state, nameless.renamed], ["match", ""], "a value without a name can belong to any file");
});

test("a link brings the size along", () => {
  const read = (hash) => fromLink(readLink(hash), hash), link = read(`#sha256=${other}&size=900&name=setup.exe`);
  assert.deepEqual([link.text, link.source, link.kind, link.algorithm], [other, "link", "value", "SHA-256"]);
  const verdict = judge(link, file, known);
  assert.deepEqual([verdict.state, verdict.size], ["mismatch", 900]);
  assert.equal(judge(read(`#sha256=${other}&size=100`), file, known).size, null, "equal sizes are not worth a word");
  assert.equal(judge(read(`#sha256=${sha}&name=another.exe`), file, known).state, "match", "the name in a link decides nothing");
  assert.equal(judge(expectation(`https://verify.example/#sha256=${other}&size=900&name=setup.exe`), file, known).size, 900, "a pasted link says the same");
});

test("lists that came as files count as one", () => {
  const both = fromLists([list("a.zip.sha256", `${sha}  a.zip`), list("MD5SUMS", `${md5}  b.zip\n${md5.slice(1)}  c.zip`)]);
  assert.deepEqual([both.kind, both.files, both.source, both.listName, both.damaged.length], ["list", 3, "list", "a.zip.sha256, MD5SUMS", 1]);
  assert.equal(judge(both, { name: "a.zip", size: 1 }, known).state, "match");
  assert.deepEqual(fromLists([list("B3SUMS", sha)]).entries[0].algorithms, ["BLAKE3", "SHA-256", "SHA3-256"], "each list keeps what its name says");
  const broken = fromLists([list("a.zip.sha256", `${sha.slice(1)}  a.zip`)]);
  assert.deepEqual([broken.kind, broken.why, judge(broken, { name: "a.zip", size: 1 }, known).state], ["invalid", { digits: 63 }, "damaged"]);
});

test("a list whose values are all incomplete says nothing about a file it doesn't name", () => {
  const two = fromLists([list("SHA256SUMS", `${sha.slice(1)}  a.zip\n${other.slice(1)}  b.zip`)]), one = fromLists([list("a.zip.sha256", `${sha.slice(1)}  a.zip`)]);
  assert.deepEqual(["a.zip", "README.md"].map((name) => judge(two, { name, size: 1 }, known).state), ["damaged", "unlisted"]);
  assert.equal(judge(one, { name: "download.zip", size: 1 }, known).state, "damaged", "the only value there is must be meant for the file at hand");
});

test("only the lists that decide are named", () => {
  const strong = list("SHA256SUMS", `${sha}  a.zip\n${other}  b.zip`), weak = list("MD5SUMS", `${md5}  a.zip\n${md5}  b.zip`), both = fromLists([weak, strong]);
  const rows = (names) => names.map((name) => both.entries.filter((entry) => entry.name === name));
  assert.equal(both.listName, "MD5SUMS, SHA256SUMS");
  assert.equal(decidedBy(both, rows(["a.zip", "b.zip"])), "SHA256SUMS");
  const mixed = fromLists([list("MD5SUMS", `${md5}  a.zip\n${md5}  c.zip`), strong]);
  assert.equal(decidedBy(mixed, ["a.zip", "c.zip"].map((name) => mixed.entries.filter((entry) => entry.name === name))), "SHA256SUMS, MD5SUMS", "each of them decides about one file");
  assert.equal(decidedBy(fromLists([list("MD5SUMS", `${md5.slice(1)}  a.zip`), strong]), [strong.entries]), "MD5SUMS", "a damaged line has to be found");
  assert.equal(decidedBy(both, []), "MD5SUMS, SHA256SUMS");
  assert.equal(decidedBy(expectation(`${sha}  a.zip\n${other}  b.zip`), rows([])), "", "a pasted list has no name");
});

test("a file the list doesn't name is looked up in a moment", () => {
  const n = 12000, text = Array.from({ length: n }, (_, i) => `MD5 (f${i}) = ${md5}\nSHA256 (f${i}) = ${i.toString(16).padStart(64, "a")}\n`).join("");
  const crafted = fromLists([list("SUMS", text)]), started = process.cpuUsage().user;
  assert.equal(judge(crafted, file, { ...known, MD5: md5, BLAKE3: other, "SHA3-256": other }).state, "unlisted", "each name also has a SHA-256, and that one doesn't fit");
  assert.ok((process.cpuUsage().user - started) / 1000 < 1500);
});

test("a saved report counts with the value its file had", () => {
  const report = (name) => `Atelance Verify\n\nMatches\nExpected checksum (SHA-512): ${sha512}\n\nFile: ${name}\nSize: 100 bytes\nSHA-256: ${sha}\n`;
  const pasted = expectation(report("setup.exe"));
  assert.deepEqual([pasted.saved, pasted.source, pasted.kind, pasted.hex, pasted.algorithm], [true, "typed", "value", sha, "SHA-256"]);
  assert.equal(judge(pasted, file, known).state, "match");
  assert.equal(judge(pasted, file, { "SHA-256": other }).state, "mismatch");
  assert.equal(judge(pasted, { name: "renamed.exe", size: 100 }, known).renamed, "", "a file with a new name has still not changed");
  const files = [report("setup.exe"), report("other.exe")].map((text, i) => ({ name: `${i}.verify.txt`, text, file: {}, ...readReport(text) }));
  assert.deepEqual([fromLists(files).saved, fromLists(files).files, fromLists([...files, list("SHA256SUMS", `${sha}  a`)]).saved], [true, 2, false]);
  assert.equal(expectation(sha).saved, false);
  assert.equal(fromLists([1, 2, 3, 4, 5].map((n) => list(`${n}.sha256`, sha))).listName, "1.sha256, 2.sha256 (+3)");
});

test("a row of a list is judged by its strongest value", () => {
  const entries = readList(`MD5 (a) = ${md5}\nSHA512 (a) = ${sha512}\n`).entries, wrong = { ...known, MD5: md5, "SHA-512": digest("sha512", "b") };
  assert.deepEqual(judgeRow(entries, known), { state: "pending", algorithms: ["SHA-512"] });
  assert.deepEqual(judgeRow(entries, { ...known, "SHA-512": sha512 }), { state: "match", algorithm: "SHA-512", expected: sha512, name: "a" });
  assert.deepEqual(judgeRow(entries, wrong), { state: "mismatch", algorithm: "SHA-512", expected: sha512 });
  // Two files with one name: The value tells which of them it is, unless both have the same.
  const two = (second) => judgeRow(readList(`${sha}  linux/tool.zip\n${second}  mac/tool.zip\n`).entries, known).name;
  assert.deepEqual([two(other), two(sha)], ["linux/tool.zip", ""]);
  const neither = judgeRow(readList(`SHA256 (linux/tool.zip) = ${"1".repeat(64)}\nSHA256 (mac/tool.zip) = ${"2".repeat(64)}\n`).entries, known);
  assert.deepEqual([neither.state, neither.any], ["mismatch", ["1".repeat(64), "2".repeat(64)]]);
});

test("the first match tells which algorithm a list uses", () => {
  const entry = (hex) => readList(`${hex}  a`).entries, settled = {};
  assert.deepEqual(judgeRow(entry(other), known, settled), { state: "pending", algorithms: ["BLAKE3", "SHA3-256"] });
  assert.equal(judgeRow(entry(other), { ...known, BLAKE3: other }, settled).algorithm, "BLAKE3");
  // From now on BLAKE3 comes first. The others are still tried before a file is called different.
  const wrong = "f".repeat(64);
  assert.deepEqual(judgeRow(entry(wrong), known, settled), { state: "pending", algorithms: ["BLAKE3"] });
  assert.deepEqual(judgeRow(entry(wrong), { ...known, BLAKE3: other }, settled), { state: "pending", algorithms: ["SHA3-256"] });
  assert.deepEqual(judgeRow(entry(wrong), { ...known, BLAKE3: other, "SHA3-256": other }, settled), { state: "mismatch", algorithm: "BLAKE3", expected: wrong });
  // A name on the list that leaves no doubt saves the other passes.
  assert.equal(judgeRow(readList(`${wrong}  a`, "SHA256SUMS").entries, known, settled).state, "mismatch");
});

test("values that are looked for get the same answers in any order of the files", () => {
  const sha3 = "3".repeat(64), files = [{ ...known, "SHA-256": "1".repeat(64) }, known, { "SHA-256": "4".repeat(64), "SHA3-256": sha3 }].map((one) => ({ "SHA-512": "5".repeat(128), BLAKE2b: "6".repeat(128), "SHA3-512": "7".repeat(128), BLAKE3: "8".repeat(64), "SHA3-256": "9".repeat(64), ...one }));
  for (const first of [`${sha}\n${sha3}`, `${sha3}\n${sha}`]) for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
    const { entries } = readList(first), settled = { each: true }, state = order.map((i) => judgeRow(entries, files[i], settled).state);
    assert.deepEqual(order.map((i) => state[order.indexOf(i)]), order.map((i) => ["mismatch", "match", "match"][i]));
    // In the end, each value belongs to the algorithm that made it.
    const { algorithm, expected, any } = judgeRow(entries, files[0], settled, true);
    assert.deepEqual([algorithm, expected, any], ["SHA-256", sha, first.split("\n")]);
  }
  // Two lines that turn out to be one value don't count as two any more.
  const { entries } = readList(`${sha512.slice(0, 64)}\n${sha512.slice(64)}`), settled = { each: true };
  assert.equal(judgeRow(entries, { ...known, "SHA-512": sha512 }, settled).algorithm, "SHA-512");
  const { algorithm, expected, any } = judgeRow(entries, files[0], settled, true);
  assert.deepEqual([algorithm, expected, any], ["SHA-512", sha512, undefined]);
});

test("a row opens with what the list says about it", () => {
  const whole = fromLists([list("SHA256SUMS", `${sha}  a.zip\n${other}  b.zip\n${sha.slice(1)}  c.zip`)]), subject = (name) => ({ name, size: 1 });
  const row = lineOf(whole, { expected: [whole.entries[1]] });
  assert.deepEqual([row.kind, row.source, row.listName, row.values], ["value", "list", "SHA256SUMS", 1]);
  assert.equal(judge(row, subject("b.zip"), known).state, "mismatch");
  assert.equal(judge(lineOf(whole, { damaged: 63 }), subject("c.zip"), known).state, "damaged");
  assert.equal(judge(lineOf(whole, {}), subject("x.txt"), { "SHA-256": digest("sha256", "x") }).state, "unlisted");
  assert.equal(judge(lineOf(whole, { expected: [whole.entries[0]], renamed: "a.zip", state: "match", file: subject("copy.zip") }), subject("copy.zip"), known).renamed, "a.zip");
});

test("an opened row never says the opposite of the row", () => {
  const states = (text, files) => {
    const whole = fromLists([list("SHA256SUMS", text)]), all = files.map(([path, digest]) => ({ path, digest, file: { name: path.split("/").pop(), size: 1 } }));
    return pairWithList(whole, all, { folder: true }).filter(({ file }) => file).map(({ file: { file, digest }, ...row }) => {
      const digests = { "SHA-256": digest, BLAKE3: "0".repeat(64), "SHA3-256": "0".repeat(64) }, state = row.damaged ? "damaged" : row.expected ? judgeRow(row.expected, digests).state : "unlisted";
      return [row.path, state, judge(lineOf(whole, { ...row, state, file }), file, digests).state];
    });
  };
  // Two names that only differ in capitals: the list has the one here, and the other one in another folder.
  const twice = `${sha}  README.txt\n${other}  docs/readme.txt\n`;
  assert.deepEqual(states(twice, [["readme.txt", sha], ["docs/readme.txt", other]]), [["readme.txt", "match", "match"], ["docs/readme.txt", "match", "match"]]);
  assert.deepEqual(states(twice, [["readme.txt", other], ["docs/readme.txt", other]]), [["readme.txt", "mismatch", "mismatch"], ["docs/readme.txt", "match", "match"]]);
  // A list with a single name is about that file and not about the one beside it, even if its only value is damaged.
  const third = digest("sha256", "c");
  assert.deepEqual(states(`${sha}  tool.iso\n`, [["tool.iso", sha], ["notes.txt", third]]), [["tool.iso", "match", "match"], ["notes.txt", "unlisted", "unlisted"]]);
  assert.deepEqual(states(`${sha.slice(1)}  tool.iso\n`, [["tool.iso", sha], ["notes.txt", third]]), [["tool.iso", "damaged", "damaged"], ["notes.txt", "unlisted", "unlisted"]]);
  // If another download is chosen for the row, its name counts again.
  const opened = lineOf(fromLists([list("tool.iso.sha256", `${sha}  tool.iso\n`)]), { expected: null, file: { name: "notes.txt" } });
  assert.deepEqual(["notes.txt", "tool.iso"].map((name) => judge(opened, { name, size: 1 }, { ...known, "SHA-256": other }).state), ["unlisted", "mismatch"]);
});
