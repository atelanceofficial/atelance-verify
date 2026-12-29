import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { pairWithList } from "../site/checksum.mjs";
import { expectation, fromLists, judge } from "../site/expect.mjs";
import { isChecksumText, isReport, readReport, readText, reportRow, WORDS, written } from "../site/saved-report.mjs";

globalThis.VerifyEngine = createRequire(import.meta.url)("../site/review-engine.js");
const digest = (name, value = "a") => createHash(name).update(value).digest("hex");
const hex = digest("sha256", "wrong"), other = digest("sha256", "right"), md5 = digest("md5"), sha1 = digest("sha1"), sha512 = digest("sha512");
const CODES = ["en", "tr", "de", "fr", "es", "zh", "ar"], COPY = Object.fromEntries(CODES.map((code) => [code, JSON.parse(readFileSync(new URL(`../src/content/${code}.json`, import.meta.url), "utf8")).app]));

test("a saved report tells which values its files had", () => {
  const told = (text) => readReport(text)?.entries.map((entry) => [entry.name, entry.hex]) ?? null;
  // The file matched its MD5. From then on, its own SHA-256 tells whether it is still the same.
  const one = (name, colon = ": ") => `\uFEFFAtelance Verify\r\nFile report\r\nMade on 27 December 2026 at 10:29\r\n\r\nIt matches\r\nExpected checksum (MD5)${colon}${md5}\r\n\r\nFile${colon}${name}\r\nSize${colon}1 byte\r\nSHA-256${colon}${hex}\r\n\r\nA note.\r\n`;
  assert.deepEqual(told(one("offer: v2.pdf")), [["offer: v2.pdf", hex]]);
  assert.deepEqual(told(one("offre.pdf", "\u00A0:\u00A0")), [["offre.pdf", hex]], "French has a space before the colon");
  assert.deepEqual(told(one("报价.pdf", "：")), [["报价.pdf", hex]]);
  assert.deepEqual(told(one("\\u{200f}عرض.pdf")), [["\u200Fعرض.pdf", hex]], "characters that were written out are read back");
  assert.deepEqual(told(one("\u2068٢ عرض.pdf\u2069", ":\u00A0")), [["٢ عرض.pdf", hex]], "so are names that were kept apart from an Arabic label");
  assert.deepEqual(told(`Atelance Verify\n\nMatches:\t${hex}\ta/b: c.txt\n匹配：\t${other}\tb.txt\n${hex}\tc.txt\n`), [["a/b: c.txt", hex], ["b.txt", other], ["c.txt", hex]]);
  // A name can look like a row with a value of its own. It must not become one.
  const visible = (name) => name.replaceAll("\t", "\\u{9}"), row = (state, value, name) => `${reportRow(state, value, visible(name))}\n`;
  for (const blank of ["  ", "\t"]) for (const start of ["", " ", "\t", `x:${blank}`]) {
    const forged = `${start}${other}${blank}setup.exe`, list = (...rows) => `Atelance Verify\n\nChecked against ${visible(forged)}\n\n${rows.map((own) => row(...own)).join("")}\n“Matches:” is good.\n`;
    assert.deepEqual(told(list(["Missing:", null, forged], ["Matches:", hex, "setup.exe"])), [["setup.exe", hex]]);
    assert.deepEqual(told(list(["", undefined, forged], ["", hex, forged])), [[forged, hex]]);
    assert.deepEqual(told(one(visible(forged))), [[forged, hex]]);
    // A folder or a Git status has no values. Seventy such names must not turn its report into a list either.
    const folder = `Atelance Verify\nFolder differences\n\n${`Added: ${visible(forged)}\n`.repeat(70)}\nWorth a look\n${`- ${visible(forged)}\n`.repeat(70)}`;
    assert.deepEqual([told(folder), readReport(folder).saved, isChecksumText(folder)], [[], false, false]);
  }
  // a report on two versions tells both
  const versions = readReport(`Atelance Verify\n\nOlder: a.txt\nSize: 5 bytes\nLines: 1\nSHA-256: ${hex}\n\nNewer: b.txt\nSize: 6 bytes\nLines: 1\nSHA-256: ${other}\n`);
  assert.deepEqual([versions.versions, versions.entries.map((entry) => [entry.name, entry.hex])], [true, [["a.txt", hex], ["b.txt", other]]]);

  // Version 1 had other labels, and no colons in a report on two files.
  for (const [label, size, digest] of [["File name", "Size (bytes)", "SHA-256 fingerprint"], ["Dosya adı", "Boyut (bayt)", "Dosya parmak izi (SHA-256)"], ["Dateiname", "Größe (Bytes)", "SHA-256-Fingerabdruck"], ["Nom du fichier", "Taille (octets)", "Empreinte SHA-256"], ["Nombre", "Tamaño (bytes)", "Huella SHA-256"], ["文件名", "大小（字节）", "SHA-256 指纹"], ["اسم الملف", "الحجم (بايت)", "بصمة SHA-256"]]) {
    assert.deepEqual(told(`\uFEFFAtelance Verify\r\n…\r\n\r\n${label}: offer.pdf\r\n${size}: 17\r\n${digest}: ${hex}\r\n\r\n…\r\n`), [["offer.pdf", hex]], digest);
  }
  const former = (name) => readReport(`Atelance Verify\r\n2 changes\r\n\r\nBefore\r\n${name}\r\n5 B\r\n2 lines\r\nSHA-256 ${hex}\r\n\r\nAfter\r\nb.txt\r\n6 B\r\n2 lines\r\nSHA-256 ${other}\r\nChanged 2\r\n\r\n…\r\n`);
  for (const name of ["a.txt", `SHA-256 ${other}`]) assert.deepEqual([former(name).versions, former(name).entries.map((entry) => [entry.name, entry.hex])], [true, [[name, hex], ["b.txt", other]]]);

  const json = (data) => told(JSON.stringify(data));
  assert.deepEqual(json({ schema_version: "verify-single-2", verification: { algorithm: "MD5", expected: md5, match: true }, file: { name: "a.zip", sha256: hex } }), [["a.zip", hex]]);
  assert.deepEqual(json({ schema_version: "verify-list-1", files: [{ path: "x/a", sha256: hex }, { path: "x/b", sha256: null }] }), [["x/a", hex]], "a file that could not be read has no value");
  assert.deepEqual(json({ schema_version: "verify-pair-1", comparison: { before: { name: "a", sha256: hex }, after: { name: "b", sha256: other } } }), [["a", hex], ["b", other]]);
  assert.deepEqual(json({ schema_version: "verify-single-2", file: { name: "a.zip", sha256: "abc" } }), []);
  assert.deepEqual(json({ schema_version: "verify-single-2", file: null }), []);
  for (const schema_version of [1, "verify-folder-1"]) assert.deepEqual(json({ schema_version, changes: [{ path: `${hex}  setup.exe`, status: "A" }] }), []);
  for (const text of ["", "{", "{ no JSON }", `{"file":{"name":"a","sha256":"${hex}"}}`, `${hex}  a.zip`, `Notes on Atelance Verify\nSHA-256: ${hex}`]) assert.equal(told(text), null, text);

  for (const text of ["null", "[]", "7", JSON.stringify({ schema_version: "verify-list-1", files: [null, 7, "a", { status: "mismatch" }, { status: "mismatch", algorithm: {}, expected: [[hex]] }] })]) assert.deepEqual(told(text) ?? [], [], text);

  for (const name of ["a.pdf.verify.txt", "a.pdf.verify.json", "a.pdf.verify (1).txt", "a.pdf.verify(2).txt", "a.pdf.verify-3.json", "a.pdf.verify 4.txt", "verify-review.json", "verify-review (1).json"]) assert(isReport(name, 100), name);
  for (const name of ["verify.txt", "a.verify.pdf", "a.verify.old.txt", "my-verify-review.json", "a.pdf"]) assert(!isReport(name, 100), name);
  assert(!isReport("a.verify.txt", 0));
});

test("the report on a file that didn't match tells what it should have been", () => {
  // Two MD5 values below each other look like one SHA-256 value, so the halves of a long value count as well.
  const halvesOf = (value) => value.match(/.{32}/g), whole = (entries) => entries.filter(({ joined, algorithms }) => !(joined && algorithms[0] === "MD5"));
  const told = (text) => whole(readReport(text).entries).map(({ name, hex: value, wanted = false }) => [name, value, wanted]), sha224 = digest("sha224");
  for (const code of CODES) {
    const app = COPY[code], { check, list } = app;
    const pair = (label, value) => app.pair.replace("{label}", label).replace("{value}", value), aside = (label, more) => (code === "zh" ? `${label}（${more}）` : `${label} (${more})`);
    const one = (name, ...values) => ["Atelance Verify", app.file.title, "", check.mismatch, ...values.map(([algorithm, value]) => pair(aside(check.label, algorithm), value)), "", pair(app.file.name, name), pair(app.file.size, "15"), pair(aside(check.actual, "SHA-256"), hex), "", app.file.notice, ""].join("\r\n");
    assert.deepEqual(told(one("a.zip", ["SHA-256", other])), [["a.zip", other, true]], code);
    assert.deepEqual(told(one("a.zip", ["MD5", md5])), [["a.zip", md5, true]], code);
    assert.deepEqual(told(one("a.zip", ["BLAKE2b", sha512], ["BLAKE2b", digest("sha512", "b")])).map(([, value]) => value), [sha512, digest("sha512", "b")], `${code}: any of several values would have been right`);
    // The name of a file can look like such a line.
    for (const name of [`x (SHA-256): ${"f".repeat(64)}`, `x（SHA-256）：${"f".repeat(64)}`]) {
      assert.deepEqual(told(one(name, ["SHA-256", other])), [[name, other, true]], code);
      assert.deepEqual(told(["Atelance Verify", "", pair(app.file.name, name), pair(app.file.size, "15"), pair("SHA-256", hex), ""].join("\n")), [[name, hex, false]], code);
      const state = (key) => pair(list.states[key], "").trimEnd(), rows = [
        reportRow(state("mismatch"), hex, "a.zip"), pair(aside(check.label, "SHA-256"), other), reportRow(state("mismatch"), hex, "b.zip"), pair(aside(check.label, "SHA-224"), sha224), pair(aside(check.label, "SHA-224"), digest("sha224", "b")),
        reportRow(state("match"), hex, "c.zip"), reportRow(state("missing"), null, name), reportRow(state("match"), hex, name),
      ];
      assert.deepEqual(told(["Atelance Verify", "", "…", "", ...rows, "", list.noticeChecked, ""].join("\n")), [["a.zip", other, true], ["b.zip", sha224, true], ["b.zip", digest("sha224", "b"), true], ["c.zip", hex, false], [name, hex, false]], code);
      // Which of these files has the value? The report asks the same question again.
      assert.deepEqual(told(["Atelance Verify", "", "…", pair(aside(check.label, "SHA-256"), other), "", reportRow(state("mismatch"), hex, name), reportRow(state("match"), other, "b.zip"), ""].join("\n")), [[undefined, other, true]], code);
    }
  }
  // A long value was pasted on two lines, and only one of its halves is said to be missing. Both ways to read it count again.
  const report = (name, own, ...values) => ["Atelance Verify", "", "Doesn’t match", ...values.map((value) => `Expected checksum (SHA-256): ${value}`), "", `File: ${name}`, "Size: 1 byte", `This file’s checksum (SHA-256): ${own}`, ""].join("\n"), halves = sha512.match(/.{64}/g);
  assert.deepEqual(readReport(report("a.zip", hex, ...halves)).entries.map(({ hex: value, joined = false }) => [value, joined]), [[halves[0], false], [halves[1], false], [sha512, true]]);
  const twice = `Atelance Verify\n\n${reportRow("Doesn’t match:", hex, "a.zip")}\nExpected checksum (SHA-256): ${halves[0]}\nExpected checksum (SHA-256): ${halves[1]}\n`;
  assert.deepEqual(told(twice).map(([, value]) => value), halves, "in a list, each line is a value of its own");
  // Somebody has put three reports into one text.
  const b = "b".repeat(64), c = "c".repeat(64), row = `Atelance Verify\n\n${reportRow("Matches:", hex, "a.zip")}\n`;
  assert.deepEqual(told([row, report("b.zip", hex, b), report("c.zip", hex, c)].join("\n")), [["a.zip", hex, false], ["b.zip", b, true], ["c.zip", c, true]]);
  // A value that can't be right helps nobody. The file's own one would be the wrong one.
  assert.deepEqual(told(report("a.zip", hex, md5)), []);
  assert.deepEqual(readReport(report("a.zip", hex, sha512).replace("SHA-256", "BLAKE2b")).entries[0].algorithms, ["BLAKE2b", "SHA-512", "SHA3-512"], "the algorithm it was compared by is tried first");
  // Nobody has said how this value was made. SHA-256 is only the likeliest algorithm.
  assert.deepEqual(readReport(JSON.stringify({ schema_version: "verify-single-2", verification: { algorithm: "SHA-256", expected: other, match: false }, file: { name: "a.zip", sha256: hex } })).entries, [
    { hex: other, algorithms: ["SHA-256", "BLAKE3", "SHA3-256"], name: "a.zip", wanted: true }, ...halvesOf(other).map((half) => ({ hex: half, algorithms: ["MD5"], name: "a.zip", joined: true, wanted: true })),
  ]);

  const json = (data) => told(JSON.stringify(data)), file = { name: "a.zip", sha256: hex };
  assert.deepEqual(json({ schema_version: "verify-single-2", verification: { algorithm: "MD5", expected: md5, expected_any: [digest("md5", "b"), md5], match: false }, file }), [["a.zip", digest("md5", "b"), true], ["a.zip", md5, true], ["a.zip", digest("md5", "b") + md5, true]]);
  assert.deepEqual(json({ schema_version: "verify-single-2", verification: { match: false, listed: false }, file }), [["a.zip", hex, false]], "nobody has said what this file should have been");
  for (const [algorithm, expected] of [["SHA-256", "?"], ["SHA-256", md5], ["CRC32", hex], ["constructor", hex], [undefined, hex]]) assert.deepEqual(json({ schema_version: "verify-single-2", verification: { algorithm, expected, match: false }, file }), [], `${algorithm} ${expected}`);
  const files = [{ path: "x/a", sha256: hex, status: "mismatch", algorithm: "SHA-1", expected: sha1, expected_any: [sha1, digest("sha1", "b")] }, { path: "x/b", sha256: hex, status: "not_listed" }, { path: "x/c", sha256: other, status: "match", algorithm: "SHA-256", expected: other }];
  assert.deepEqual(json({ schema_version: "verify-list-1", lists: [], files }), [["x/a", sha1, true], ["x/a", digest("sha1", "b"), true], ["x/c", other, false]], "“x/b” is a copy of a file that failed, and nobody has said that this is right");
  // A value was looked for among files. The report asks for it again, and no file is right because it was there.
  const b1 = digest("sha1", "b"), looked = { schema_version: "verify-list-1", values: [{ algorithm: "SHA-1", hex: sha1 }, { algorithm: "SHA-1", hex: b1 }, null, { algorithm: "SHA-1", hex }], files };
  const lines = ["Atelance Verify", "", "“x/c” matches", `Expected checksum (SHA-1): ${sha1}`, `Expected checksum (SHA-1): ${b1}`, "", reportRow("Matches:", other, "x/c"), reportRow("Doesn’t match:", hex, "x/a"), "", "The result is only as trustworthy as the source of the checksum.", ""].join("\n");
  for (const text of [JSON.stringify(looked), lines]) assert.deepEqual(told(text), [[undefined, sha1, true], [undefined, b1, true]]);
  assert.deepEqual(told([lines, row].join("\n")), [[undefined, sha1, true], [undefined, b1, true], ["a.zip", hex, false]], "the next report has its own rows");
  assert.deepEqual([json({ ...looked, values: [] }), json({ ...looked, values: "?" }).length], [[], 3]);
});

/** What the page saves as a text about one file, and about a list. due: [algorithm, digits] of the value it was compared with */
const pair = (code, label, value) => COPY[code].pair.replace("{label}", label).replace("{value}", value), aside = (code, label, more) => (code === "zh" ? `${label}（${more}）` : `${label} (${more})`);
const head = (code, title) => ["\uFEFFAtelance Verify", ...title, COPY[code].report.created.replace("{date}", "28.12.2026 19:53"), ""], name = "Angebot für Müller.pdf";
function onFile(code, own, due, matched) {
  const { check, file, versions } = COPY[code], label = (words, algorithm) => aside(code, words, algorithm);
  return [
    ...head(code, [file.title]), matched ? check.match : check.mismatch, pair(code, label(check.label, due[0]), due[1]), "",
    pair(code, file.name, code === "ar" ? `\u2068${name}\u2069` : name), pair(code, file.size, "15"), pair(code, file.format, "PDF"), pair(code, matched ? "SHA-256" : label(check.actual, "SHA-256"), own), "", file.notice, "",
  ].join("\r\n");
}
function onList(code, own, due) {
  const { check, list } = COPY[code], state = (key) => pair(code, list.states[key], "").trimEnd();
  return [
    ...head(code, []), "…", "", reportRow(state("mismatch"), own, name), pair(code, aside(code, check.label, due[0]), due[1]), reportRow(state("match"), digest("sha256", "b"), "b.zip"), reportRow(state("missing"), null, "c.zip"), "", list.noticeChecked, "",
  ].join("\r\n");
}
const wrapped = (text, width) => text.split("\r\n").flatMap((line) => {
  const parts = [];
  for (let at; line.length > width && (at = line.lastIndexOf(" ", width)) > 0; line = line.slice(at + 1)) parts.push(line.slice(0, at));
  return [...parts, line];
}).join("\r\n");
const each = (text, start) => text.slice(1).replace(/^/gm, start);
/** What mail programs, editors and people make of a report */
const COPIES = {
  "as it was": (text) => text, "without its mark": (text) => text.slice(1), "with \\n": (text) => text.replaceAll("\r", ""), "with \\r\\r\\n": (text) => text.replaceAll("\r", "\r\r"),
  "without empty lines": (text) => text.replace(/(?:\r\n)+/g, "\r\n"), "with more empty lines": (text) => text.replaceAll("\r\n", "\r\n\r\n"),
  indented: (text) => each(text, "    "), quoted: (text) => each(text, "> "), "quoted twice": (text) => each(text, ">> "), "with marks": (text) => each(text, "\u200E"),
  "with blanks for tabs": (text) => text.replaceAll("\t", " "), "with bare apostrophes": (text) => text.replaceAll("’", "'"), "with accents of their own": (text) => text.normalize("NFD"),
  "below a sentence": (text) => `Here is the report:\n\n${text.slice(1)}`, "above a signature": (text) => `${text}\n-- \nAnna\n`, "in a block of code": (text) => `\`\`\`\n${text.slice(1)}\n\`\`\``,
  "with a bold title": (text) => text.slice(1).replace("Atelance Verify", "**Atelance Verify**"), "with a loud title": (text) => text.slice(1).replace("Atelance Verify", "ATELANCE VERIFY"), "without its title": (text) => text.slice(text.indexOf("\n") + 1),
  ...Object.fromEntries([30, 40, 50, 60, 70, 76].map((width) => [`wrapped at ${width}`, (text) => wrapped(text, width)])),
  ...Object.fromEntries([60, 72, 78].map((width) => [`with blanks for tabs, wrapped at ${width}, quoted`, (text) => each(wrapped(text.replaceAll("\t", " "), width).replaceAll("\r", ""), "> ")])),
};
const values = (content) => ({ MD5: digest("md5", content), "SHA-1": digest("sha1", content), "SHA-256": digest("sha256", content), "SHA-512": digest("sha512", content), "SHA3-256": digest("sha3-256", content), "SHA3-512": digest("sha3-512", content), BLAKE3: "?", BLAKE2b: "?" });
const verdict = (text, content, called = name) => judge(expectation(text), { name: called, size: 15 }, values(content)).state;

test("the words of a report are those of the page", () => {
  for (const [i, code] of CODES.entries()) {
    const { check, file, list, report } = COPY[code], { match, mismatch, ...others } = list.states;
    assert.deepEqual([check.label, check.actual, match, mismatch, file.size].map((word, n) => [WORDS.expected, WORDS.actual, WORDS.match, WORDS.mismatch, WORDS.size][n].indexOf(word)), [i, i, i, i, i], code);
    for (const word of Object.values(others)) assert(WORDS.other.includes(word), `${code}: ${word}`);
    assert(report.created.startsWith(WORDS.created[i]), code);
    assert(file.notice.startsWith(WORDS.note[i]), code);
  }
});

test("a copy of a report never vouches for the file that didn't match", () => {
  for (const code of CODES) {
    for (const due of [["SHA-256", other], ["MD5", digest("md5", "right")], ["SHA-512", digest("sha512", "right")]]) {
      for (const [kind, text] of [["file", onFile(code, hex, due, false)], ["list", onList(code, hex, due)]]) {
        for (const [how, change] of Object.entries(COPIES)) assert.deepEqual([verdict(change(text), "right"), verdict(change(text), "wrong")], ["match", "mismatch"], `${code}, ${kind}, ${due[0]}, ${how}`);
        // Too much is lost here. Nobody can say what the report has said.
        const lost = text.replace(/[^\0-\x7F]/g, "?"), flat = text.slice(1).replace(/\s+/g, " ");
        for (const copy of [flat, ...(/zh|ar/.test(code) ? [lost] : [])]) assert.deepEqual([verdict(copy, "right"), verdict(copy, "wrong"), expectation(copy).why], ["invalid", "invalid", { report: true }], `${code}, ${kind}`);
        if (!/zh|ar/.test(code)) assert.deepEqual([verdict(lost, "right", name.replace(/[^\0-\x7F]/g, "?")), verdict(lost, "wrong", name.replace(/[^\0-\x7F]/g, "?"))], ["match", "mismatch"], `${code}, ${kind}, lost letters`);
      }
      // A file that matched is still right, and any other one is wrong.
      for (const [how, change] of Object.entries(COPIES)) assert.deepEqual([verdict(change(onFile(code, other, due, true)), "right"), verdict(change(onFile(code, other, due, true)), "wrong")], ["match", "mismatch"], `${code}, matched, ${how}`);
    }
  }
});

test("what the page or a printed report shows counts when it is copied", () => {
  const below = (value) => value.match(/.{8}/g).join("\n");
  for (const code of CODES) {
    const { check, file, list } = COPY[code], label = (words, algorithm) => aside(code, words, algorithm.replace("SHA-", "SHA-\u2060")), created = COPY[code].report.created.replace("{date}", "28.12.2026 19:53");
    for (const [algorithm, right, wrong] of [["SHA-256", other, hex], ["MD5", digest("md5", "right"), digest("md5", "wrong")]]) {
      const own = algorithm === "MD5" ? ["SHA-\u2060256", "Copy", below(hex)] : [];
      const screen = [check.mismatch, name, "15", "", label(check.label, algorithm), "Copy", below(right), label(check.actual, algorithm), "Copy", below(wrong), ...own, check.label, "", file.lines, "1", file.notice].join("\n");
      const paper = ["Atelance Verify", created, screen.replaceAll("Copy\n", ""), ...hex.toUpperCase()].join("\n");
      for (const text of [screen, paper]) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong")], ["match", "mismatch"], `${code}, ${algorithm}`);
    }
    // On the paper about a list, nothing but the layout says which value belongs to which file.
    const row = (path, state, ...values) => [`${path}15`, ...values, list.states[state], ""];
    const several = ["Atelance Verify", created, "", ...row(name, "mismatch", pair(code, label(check.actual, "SHA-256"), hex), pair(code, label(check.label, "SHA-256"), other)), ...row("b.zip", "match", digest("sha256", "b"))].join("\n");
    for (const content of ["right", "wrong", "b"]) assert.equal(verdict(several, content), "invalid", `${code}, a list on paper`);
  }
});

test("text that was copied out of a printed report never vouches for the wrong file", () => {
  const rows = (value) => value.match(/.{8}/g).join(" ").replace(/((?:\S+ ){3}\S+) /g, "$1\n"), words = (text) => text.split(" ").reverse().join(" "), letters = (text) => [...text].reverse().join("");
  for (const code of CODES) {
    const { check, file, list } = COPY[code], created = COPY[code].report.created.replace("{date}", "28.12.2026 19:53");
    for (const [algorithm, right, wrong] of [["SHA-256", other, hex], ["MD5", digest("md5", "right"), digest("md5", "wrong")], ["SHA-512", digest("sha512", "right"), digest("sha512", "wrong")]]) {
      const own = algorithm === "SHA-256" ? [] : ["SHA-\u2060\n256", rows(hex)];
      const paper = (label) => ["1 / 1", "Atelance Verify", `Atelance Verify ${created}`, check.mismatch, label(check.label), rows(right), label(check.actual), rows(wrong), ...own, `${file.lines} 1`, file.notice, hex.toUpperCase().split("").join(" ")].join("\n");
      // Some programs begin a new line behind the invisible sign in "SHA-256", and lose the empty lines.
      const plainly = paper((label) => aside(code, label, algorithm.replace("SHA-", "SHA-\u2060\n")));
      for (const text of [plainly, plainly.replaceAll("\n", "\r\n"), plainly.replace(/^/gm, "> "), plainly.slice(plainly.indexOf(check.label))]) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong")], ["match", "mismatch"], `${code}, ${algorithm}`);
      if (code !== "ar") continue;
      // Others turn round the words of an Arabic line, their letters or the parts of "SHA-256".
      const marked = (text) => text.split(" ").map((word) => `\u202B${word}\u202C`).join(" "), parts = algorithm.replace(/^(SHA)(-\d+)$/, "$2$1").replace(/^MD5$/, "5MD");
      for (const label of [(text) => `)${algorithm}( ${words(text)}`, (text) => `)${algorithm}( ${marked(words(text))}`, (text) => `)${algorithm}( ${letters(text)}`, (text) => `${text}) ${parts})`]) {
        const text = paper(label), some = text.slice(text.indexOf(rows(right)));
        for (const copy of [text, text.replace(/\s+/g, " "), some]) assert.deepEqual([verdict(copy, "right"), verdict(copy, "wrong"), expectation(copy).why], ["invalid", "invalid", { report: true }], `${label("…")}, ${algorithm}`);
      }
    }
    // On the paper about a list, only the places of the lines say which value belongs to which file.
    for (const label of code === "ar" ? [(text, value) => `${value} :)SHA-256( ${words(text)}`, (text, value) => `${value} :)SHA-\u2060\n256( ${letters(text)}`, (text, value) => `${text} (${value} :)SHA-\u2060256`] : [(text, value) => pair(code, aside(code, text, "SHA-\u2060\n256"), value)]) {
      const several = ["Atelance Verify", `Atelance Verify ${created}`, "b.zip", "5", label(check.actual, hex), label(check.label, other), list.states.mismatch, "a.zip", "1", digest("sha256", "b"), list.states.match].join("\n");
      for (const content of ["right", "wrong"]) assert.equal(verdict(several, content, "b.zip"), "invalid", `${code}, a list`);
    }
  }
});

test("a saved JSON report is read after a mail program has changed it, and a damaged one says nothing", () => {
  const data = { schema_version: "verify-single-2", verification: { algorithm: "SHA-256", expected: other, match: false }, file: { name, size: 15, sha256: hex } }, text = `${JSON.stringify(data, null, 2)}\n`;
  const changes = [
    (own) => own, (own) => own.replace(/^/gm, "> "), (own) => `Here it is:\n\n${own}\nAnna {Sales}`, (own) => `\`\`\`json\n${own}\`\`\``, (own) => own.replaceAll('"', "”"), (own) => own.replace(/^ +/gm, (blanks) => "\u00A0".repeat(blanks.length)),
    (own) => own.replace(/\s+/g, " "), (own) => own.replaceAll('": "', '":\n"'), (own) => own.replace("für ", "für\n> ").replace(/^(?!>)/gm, "> "),
  ];
  for (const change of changes) assert.deepEqual([verdict(change(text), "right"), verdict(change(text), "wrong")], ["match", "mismatch"], change(text));
  for (const cut of [text.slice(2), text.slice(0, -4), text.replace('"match": false', '"match": fal'), text.replace(',\n    "expected"', '\n    "expected"')]) assert.deepEqual([verdict(cut, "right"), verdict(cut, "wrong"), expectation(cut).why], ["invalid", "invalid", { report: true }], cut);
  const two = `${text}\n${JSON.stringify({ ...data, verification: undefined, file: { name: "b.zip", sha256: digest("sha256", "b") } }, null, 2)}`;
  assert.deepEqual([verdict(two, "right"), verdict(two, "wrong"), verdict(two, "b", "b.zip")], ["match", "mismatch", "match"]);
});

test("a report whose letters were lost or read in a wrong encoding never vouches for the wrong file", () => {
  const latin = new TextDecoder("windows-1252"), damaged = {
    "read as Windows-1252": (text) => latin.decode(new TextEncoder().encode(text)), "read as Windows-1252 twice": (text) => latin.decode(new TextEncoder().encode(latin.decode(new TextEncoder().encode(text)))),
    "with ? for other letters": (text) => text.replace(/[^\0-\x7F]/g, "?"), "with \uFFFD for other letters": (text) => text.replace(/[^\0-\x7F]/g, "\uFFFD"), "without other letters": (text) => text.replace(/[^\0-\x7F]/g, ""), "with codes for other letters": (text) => text.replace(/[^\0-\x7F]/g, (letter) => `&#${letter.codePointAt(0)};`),
  };
  for (const code of CODES) for (const due of [["SHA-256", other], ["MD5", digest("md5", "right")], ["SHA-512", digest("sha512", "right")]]) for (const [kind, text] of [["file", onFile(code, hex, due, false)], ["list", onList(code, hex, due)]]) for (const [how, change] of Object.entries(damaged)) {
    // The title itself is all that says where this text comes from.
    const copy = change(text.slice(1));
    assert.notEqual(verdict(copy, "wrong", change(name)), "match", `${code}, ${kind}, ${due[0]}, ${how}`);
    assert.notEqual(verdict(copy, "right", change(name)), "mismatch", `${code}, ${kind}, ${due[0]}, ${how}: the right file is not blamed`);
  }
  // Codes tell everything, so nothing is lost.
  for (const code of CODES) assert.deepEqual(["right", "wrong"].map((content) => verdict(damaged["with codes for other letters"](onFile(code, hex, ["SHA-256", other], false).slice(1)), content)), ["match", "mismatch"], code);
});

test("a report that lost some of its lines or beginnings of lines never vouches for the wrong file", () => {
  for (const code of CODES) for (const [kind, text] of [["file", onFile(code, hex, ["SHA-256", other], false)], ["list", onList(code, hex, ["SHA-256", other])]]) {
    const lines = text.slice(1).split("\r\n");
    // One line is missing. Without the words "Doesn't match" or the value the file should have had, the report may say nothing, but never "matches".
    for (let i = 0; i < lines.length; i++) assert.notEqual(verdict(lines.toSpliced(i, 1).join("\n"), "wrong"), "match", `${code}, ${kind}, without line ${i + 1}`);
    for (let i = 0; i < lines.length; i++) for (const count of [1, 3, 8]) assert.notEqual(verdict(lines.with(i, lines[i].slice(count)).join("\n"), "wrong"), "match", `${code}, ${kind}, ${count} letters off line ${i + 1}`);
  }
});

test("a JSON report that lost its first or last lines never vouches for the wrong file", () => {
  const one = { schema_version: "verify-single-2", tool: "Atelance Verify", verification: { algorithm: "SHA-256", expected: other, match: false, source: "text" }, file: { name, size: 15, sha256: hex } };
  const list = { schema_version: "verify-list-1", files: [{ path: name, size: 15, sha256: hex, status: "mismatch", algorithm: "SHA-256", expected: other }, { path: "b.zip", size: 1, sha256: digest("sha256", "b"), status: "match", algorithm: "SHA-256", expected: digest("sha256", "b") }] };
  for (const [kind, data] of [["file", one], ["list", list]]) {
    const lines = JSON.stringify(data, null, 2).split("\n");
    // As long as the value it should have had or the word for a failed check is there, nobody is misled.
    for (let from = 0; from < lines.length; from++) for (let to = from + 1; to <= lines.length; to++) {
      const part = lines.slice(from, to).join("\n");
      if (part.includes(hex) && (part.includes(other) || /"match": false|"mismatch"/.test(part))) assert.notEqual(verdict(part, "wrong"), "match", `${kind}, lines ${from + 1} to ${to}`);
    }
  }
});

test("words such as \u201Cmatches\u201D in the text of a publisher are no result of ours", () => {
  for (const text of [
    `Check that the SHA-256 matches: ${other}`, `Verify that the checksum matches:\n${other}`, `Le résultat doit être identique : ${other}`, `请确认SHA256匹配：${other}`, `SHA-256 değeri eşleşiyor mu: ${other}`, `Prüfen Sie, ob der Wert übereinstimmt: ${other}`,
    `If you see “Doesn’t match”, download it again. The value is ${other}`, `# setup 1.2\n\nThe download is correct if the SHA-256 matches:\n\n\`\`\`\n${other}  ${name}\n\`\`\`\n`, `Signature: missing\n${other}`,
  ]) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong")], ["match", "mismatch"], text);
  // Files can be called like the states of a list. Autoconf has one named "missing".
  const list = ["configure", "missing", "matches", "unreadable"].map((own) => `${digest("sha512", own)}  ${own}\n`).join("");
  assert.equal(readReport(list), null);
  assert.deepEqual(expectation(list).entries.map((entry) => entry.name), ["configure", "missing", "matches", "unreadable"]);
});

test("names in a report are read back as they were, and none of them becomes a value", () => {
  const evil = digest("sha256", "evil");
  for (const own of ["\\u{2e}", "a\\u{200f}b\u200F", "\\\\u{41}", "\\u{5c}u{2e}", "tab\there", `x (SHA-256): ${evil}`, `Expected checksum (SHA-256): ${evil}`, `SHA-256: ${evil}`, "Size: 5 bytes", "Atelance Verify", "Created: 28 December 2026 at 19:53"]) {
    const row = ["Atelance Verify", "Created: 28 December 2026 at 19:53", "", "1 file doesn’t match", "", reportRow("Doesn’t match:", hex, written(own)), `Expected checksum (SHA-256): ${other}`, reportRow("Missing:", null, written(own)), ""];
    const file = ["Atelance Verify", "File report", "Created: 28 December 2026 at 19:53", "", "It doesn’t match", `Expected checksum (SHA-256): ${other}`, "", `File: ${written(own)}`, "Size: 15 bytes", `This file’s checksum (SHA-256): ${hex}`, ""];
    for (const lines of [row, file]) {
      for (const change of [(text) => text, (text) => text.replace(/^/gm, "> "), (text) => text.slice(text.indexOf("\n") + 1), (text) => text.replaceAll("\n\n", "\n")]) {
        const { entries } = readReport(change(lines.join("\n")));
        assert.deepEqual([[...new Set(entries.map((entry) => entry.name))], entries.filter(({ joined }) => !joined).map((entry) => entry.hex)], [[own], [other]], own);
      }
    }
    // Reports on folders and on Git name files and have no values, however they were quoted.
    for (const start of ["", "> ", "    "]) {
      const folder = ["Atelance Verify", "Folder differences", "Created: 28 December 2026 at 19:53", "", `Added: ${written(own)}`, "", "Worth a look", `- ${written(own)}`, ""].map((line) => start + line).join("\n");
      assert.deepEqual(readReport(folder).entries, [], folder);
    }
  }
});

test("a report that says a file was wrong outweighs one that has only looked at it", () => {
  const plain = ["Atelance Verify", "File report", "Created: 28 December 2026 at 19:53", "", `File: ${name}`, "Size: 15 bytes", `SHA-256: ${hex}`, ""].join("\n"), failed = onFile("en", hex, ["SHA-256", other], false);
  assert.deepEqual([verdict(plain, "wrong"), verdict(failed, "wrong")], ["match", "mismatch"]);
  for (const text of [`${plain}\n${failed}`, `${failed}\n${plain}`]) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong")], ["match", "mismatch"]);
  const list = (text) => ({ name: "a.verify.txt", text, file: {}, ...readReport(text) }), both = fromLists([list(plain), list(failed)]);
  assert.equal(judge(both, { name, size: 15 }, values("wrong")).state, "mismatch");
});

test("a text that only mentions the page or uses its words is no report", () => {
  for (const text of [
    `Checked with Atelance Verify: SHA-256 ${hex}`, `Atelance Verify 2.0\n\n${hex}  verify.zip\n`, `Expected checksum (SHA-256): ${hex}`, `File: setup.exe\nSize: 15 MB\nSHA-256: ${hex}`,
    `setup.exe\nCreated: 2026-12-28 10:00\nSize: 5 MB\nSHA-256: ${hex}`, `Matches: ${hex.slice(0, 8)}`, `{ "file": { "name": "a.zip", "sha256": "${hex}" } }`,
  ]) assert.equal(readReport(text), null, text);
});

test("control characters in a text do no harm", () => {
  for (const text of [`${hex}\n\0  tool.zip`, `${hex}  to\0ol.zip\n`, `KO\u0001 tool.zip\u0002: ${hex}\0`, `\0${hex}\0\0`]) for (const folder of [true, false]) {
    const rows = pairWithList(readText(text, "SHA256SUMS"), [{ path: "tool.zip" }, { path: "a.txt" }], { folder });
    assert.deepEqual(rows.filter(({ file }) => file).map(({ file }) => file.path).sort(), ["a.txt", "tool.zip"], JSON.stringify(text));
  }
});
