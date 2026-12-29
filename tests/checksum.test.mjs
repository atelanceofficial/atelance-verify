import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { addFiles, distance, fileOf, filesNamed, isChecksumFile, isList, isSigned, namesOne, pairWithList, readChecksums, readLink, readList, valuesFor, writeChecksums, writeLink } from "../site/checksum.mjs";
import { isChecksumText, readReport } from "../site/saved-report.mjs";

const whyNot = (text) => readList(text).why;

const digest = (name, value = "a") => createHash(name).update(value).digest("hex");
const hex = "eea2745e2867a6772adc3e813211e6ce7b6ebd312d7e84a7c1b1aa2f8c75fd4b";
const other = "19e90a19be6de3714e919cfbfc192aa69efda2dafd13af16265d055f7e1b6e6b";
const md5 = digest("md5"), sha1 = digest("sha1"), sha384 = digest("sha384"), sha512 = digest("sha512");
const groups = (value, size) => value.match(new RegExp(`.{${size}}`, "g"));
const one = (text) => {
  const found = readChecksums(text);
  assert.equal(found.length, 1, text);
  return found[0];
};
/** [[digits, likeliest algorithm, name], …] */
const all = (text, listName) => readList(text, listName).entries.map((entry) => [entry.hex, entry.algorithms[0], entry.name || entry.caption || ""]);

test("reads a digest however it was published", () => {
  const spellings = [
    hex, hex.toUpperCase(), ` ${hex}\r\n`, `\uFEFF${hex}`, `sha256:${hex}`, `SHA-256: ${hex}`, `SHA256 = ${hex}`, `sha256 ${hex}`,
    groups(hex, 2).join(":"), groups(hex.toUpperCase(), 8).join(" "), groups(hex, 2).join(" "), groups(hex, 16).join("\n"),
    `sha256-${Buffer.from(hex, "hex").toString("base64")}`, Buffer.from(hex, "hex").toString("base64"),
    `SHA256 hash of setup.exe:\r\n${hex}\r\nCertUtil: -hashfile command completed successfully.`,
    `${hex}  setup.exe`, `${hex} *setup.exe`, `${hex}\tsetup.exe`, `SHA256 (setup.exe) = ${hex}`, `SHA2-256(setup.exe)= ${hex}`, `setup.exe: ${hex}`,
    `Algorithm       Hash                                                                   Path\r\n---------       ----                                                                   ----\r\nSHA256          ${hex.toUpperCase()}       C:\\Users\\me\\setup.exe`,
    `Algorithm : SHA256\r\nHash      : ${hex.toUpperCase()}\r\nPath      : C:\\Users\\me\\setup.exe`,
  ];
  for (const text of spellings) {
    const found = one(text);
    assert.equal(found.hex, hex, text);
    assert.equal(found.algorithms[0], "SHA-256", text);
    if (/setup\.exe/.test(text)) assert.equal(found.name, "setup.exe", text);
  }
});

test("a file on a list may be called like an algorithm", () => {
  const read = (text) => readList(text).entries.map(({ name, algorithms }) => [name ?? null, algorithms[0]]);
  assert.deepEqual(read(`${hex}  setup.exe\n${other}  sha256\n${hex}  md5\n`), [["setup.exe", "SHA-256"], ["sha256", "SHA-256"], ["md5", "SHA-256"]]);
  assert.deepEqual(read(`${hex} *sha512\n${other} *notes.txt\n`).map(([name]) => name), ["sha512", "notes.txt"]);
  assert.deepEqual(read(`${hex}  md5`), [["md5", "SHA-256"]], "64 digits are too many for an MD5");
  assert.deepEqual(read(`${hex}  sha256`), [[null, "SHA-256"]], "a value and its label");
  assert.equal(readList(`${hex}  SHA-512`).entries.length, 0, "a SHA-512 that was cut off");
});

test("derives the algorithm from the length and honours a label", () => {
  const cases = { 32: "MD5", 40: "SHA-1", 56: "SHA-224", 64: "SHA-256", 96: "SHA-384", 128: "SHA-512" };
  for (const [length, name] of Object.entries(cases)) assert.equal(one("a1".repeat(length / 2)).algorithms[0], name);
  assert.deepEqual(one(hex).algorithms, ["SHA-256", "BLAKE3", "SHA3-256"]);
  assert.deepEqual(one(`BLAKE3 (x) = ${hex}`).algorithms, ["BLAKE3"]);
  assert.deepEqual(one(`b3:${hex}`).algorithms, ["BLAKE3"]);
  assert.deepEqual(one(`blake2b:${hex}${other}`).algorithms, ["BLAKE2b"]);
  assert.deepEqual(one(`SHA3: ${hex}`).algorithms, ["SHA3-256"]);
  assert.deepEqual(all(`${hex} (SHA3-256), ${other} (BLAKE3)`), [[hex, "SHA3-256", ""], [other, "BLAKE3", ""]], "labels can follow their values");
  assert.deepEqual(all(`md5: ${hex}`), [[hex, "SHA-256", ""]], "a label that cannot be right is not believed");
  // the end of a version number is no label
  for (const text of [`Version 2.0b3 ${hex} (64-bit)`, `v2.0-b3 ${hex}`, `tool-b3821.zip ${hex}`, `Tiger 20240101.jpg ${hex}`]) assert.equal(one(text).algorithms[0], "SHA-256", text);
});

test("finds a digest inside prose, code and flattened text", () => {
  const sri = (name) => createHash(name).update("x").digest("base64");
  const cases = {
    [`The SHA-256 is ${hex}.`]: "SHA-256", [`"${hex}"`]: "SHA-256", [`| setup.exe | \`${hex}\` |`]: "SHA-256", [`InstallerSha256: ${hex.toUpperCase()}`]: "SHA-256",
    [`"sha256": "${hex}",`]: "SHA-256", [`node@sha256:${hex}`]: "SHA-256", [`--hash=sha256:${hex}`]: "SHA-256", [`0x${hex}`]: "SHA-256",
    [`SETUP_SHA256=${hex}`]: "SHA-256", [`https://example.org/setup.exe?checksum=${hex}`]: "SHA-256", [`CRC32: 1a2b3c4d  SHA-256: ${hex}`]: "SHA-256",
    [`SHA256 hash of setup.exe: ${hex} CertUtil: -hashfile command completed successfully.`]: "SHA-256",
    [`Algorithm Hash Path --------- ---- ---- SHA256 ${hex.toUpperCase()} C:\\setup.exe`]: "SHA-256",
    [`integrity="sha384-${sri("sha384")}"`]: "SHA-384", [`"integrity": "sha512-${sri("sha512")}",`]: "SHA-512", [`BLAKE3: ${hex}`]: "BLAKE3",
  };
  for (const [text, name] of Object.entries(cases)) assert.equal(one(text).algorithms[0], name, text);
  assert.equal(one(`setup.exe\t84.2 MB\t${hex}`).name, "setup.exe");
  assert.equal(one(`SHA-256: ${hex.slice(0, 20)}\u200b${hex.slice(20)}`).hex, hex, "invisible letters between the digits");
});

test("several values in one text are all read", () => {
  assert.deepEqual(all(`x64: ${hex}, arm64: ${other}`).map(([value]) => value), [hex, other]);
  assert.deepEqual(all(`| ${hex} | ${other} |`).map(([value]) => value), [hex, other]);
  assert.deepEqual(all(`SHA-256: ${hex}  RIPEMD-160: ${sha1}`), [[hex, "SHA-256", ""]], "a value this page cannot compute doesn't hide the other one");
  assert.deepEqual(all(`${md5}\n${sha384}`).map(([, name]) => name), ["MD5", "SHA-384"], "two values are not glued together");
  assert.deepEqual(all(`a.zip ${hex} b.zip ${other}`), [[hex, "SHA-256", "a.zip"], [other, "SHA-256", "b.zip"]]);
  assert.deepEqual(all(`${hex}  a.zip ${other}  b.zip`), [[hex, "SHA-256", "a.zip"], [other, "SHA-256", "b.zip"]], "a list that lost its line breaks");
  const pypi = `Hashes for x.whl\nAlgorithm\tHash digest\t\nSHA256\t${hex}\tCopy\nMD5\t${md5}\tCopy\nBLAKE2b-256\t${other}\tCopy`;
  assert.deepEqual(all(pypi).map(([value, name]) => [value, name]), [[hex, "SHA-256"], [md5, "MD5"]], "BLAKE2b-256 is not taken for SHA-256");
});

test("a value that goes on in the next line is one value", () => {
  const label = [`SHA-256:\n${hex.slice(0, 32)}\n${hex.slice(32)}`, `SHA-256: ${hex.slice(0, 40)}\n${hex.slice(40)}`, `SHA-256: ${hex.slice(0, 47)}\n${hex.slice(47)}\n2027-01-01`, `${hex.slice(0, 40)}\n${hex.slice(40)}`];
  for (const text of label) assert.deepEqual(one(text).hex, hex, text);
  // without a label, both readings of the same digits are kept
  const halves = groups(hex, 32), readings = (text) => readChecksums(text).map((entry) => [entry.hex, Boolean(entry.joined)]);
  assert.deepEqual(readings(`${hex}\n${other}`), [[hex, false], [other, false], [hex + other, true]]);
  assert.deepEqual(readings(halves.map((half) => groups(half, 8).join(" ")).join("\n")), [[halves[0], false], [halves[1], false], [hex, true]]);
  assert.equal(one(`${md5}\n2027-01-01`).hex, md5, "a date below the value is a date");
});

test("a label says how long a value is, so its pieces are no values of their own", () => {
  const [a, b] = groups(hex, 32), [c, d] = groups(sha512, 64), told = (text) => readChecksums(text).map((entry) => [entry.hex, entry.name]);
  for (const text of [`SHA-256: ${a} ${b}`, `SHA-256\t${a}\t${b}`, `SHA-256: ${a}\n${b}.`, `(SHA-256: ${a}\n${b})`, `SHA-256: ${a}-\n${b}`, `SHA-256: ${a}\\\n${b}`, `"SHA-256: ${a}\n${b}"`]) assert.deepEqual(told(text), [[hex, undefined]], text);
  for (const text of [`SHA256 (setup.exe) = ${a} ${b}`, `SHA-256: ${a}\n${b}  setup.exe`, `SHA-256: ${a}\t${b}\tsetup.exe`]) assert.deepEqual(told(text), [[hex, "setup.exe"]], text);
  assert.deepEqual([told(`SHA-512: ${c} ${d}`), told(`SHA-512: ${c}\n${d}  setup.exe`)], [[[sha512, undefined]], [[sha512, "setup.exe"]]]);
  assert.deepEqual([told(`SHA-256: ${a} ${b.slice(1)}`), whyNot(`SHA-256: ${a} ${b.slice(1)}`)], [[], { digits: 32 }], "pieces that are too short together are no value");
  // Behind the name of a file, both readings belong to this file: one value on two lines, or the publisher's and somebody's own below it.
  assert.deepEqual(told(`setup.exe: ${a}\n${b}`), [[a, "setup.exe"], [b, undefined], [hex, "setup.exe"]]);
  assert.deepEqual(told(`setup.exe: ${hex}\n${hex}`), [[hex, "setup.exe"], [hex, undefined], [hex + hex, "setup.exe"]]);
  // The next file has a value of its own, even if the name of this one looks like a label.
  assert.deepEqual(readChecksums(`SHA512 tool.zip: ${hex}\nvmlinuz: ${other}`).map((entry) => [entry.hex, entry.caption]), [[other, "vmlinuz"]]);
});

test("other numbers beside a checksum are no checksums", () => {
  const commit = digest("sha1", "commit"), told = (text) => readChecksums(text).map((entry) => entry.hex);
  for (const text of [`MD5: ${md5}\nCommit: ${commit}`, `Built from ${commit}\nMD5: ${md5}`, `MD5: ${md5}\nKey fingerprint = ${groups(commit, 4).join(" ").toUpperCase()}`, `${commit}\nMD5\n${md5}`]) assert.deepEqual(told(text), [md5], text);
  assert.deepEqual(told(`SHA-1: ${sha1}\nCommit: ${commit}`), [sha1]);
  assert.deepEqual(told(commit), [commit], "alone, it can only be a SHA-1");
  assert.deepEqual(told(`MD5: ${md5}\n${sha1}  setup.exe`), [md5, sha1], "beside a file, it is one as well");
  // The page of a virus scanner
  assert.deepEqual(told(`Imphash\n${digest("md5", "x")}\nMD5\n${md5}\nVhash\n${digest("md5", "y")}\nAuthentihash\n${other}\nSHA-1\n${sha1}`), [md5, sha1]);
  assert.deepEqual(whyNot(`Authentihash: ${other}`), { algorithm: "Authentihash" });
});

test("says why a text holds no digest", () => {
  assert.deepEqual(readChecksums(`SHA512/256 (a.iso) = ${hex}`), [], "never mistaken for SHA-256");
  assert.deepEqual(whyNot(`SHA512/256 (a.iso) = ${hex}`), { algorithm: "SHA512/256" });
  assert.deepEqual(whyNot(`MD4: ${md5}`), { algorithm: "MD4" });
  assert.deepEqual(whyNot(`RIPEMD-160\n${sha1}`), { algorithm: "RIPEMD-160" });
  assert.deepEqual(whyNot(`BLAKE2b-256: ${hex}`), { algorithm: "BLAKE2b-256" });
  assert.deepEqual(whyNot(hex.slice(1)), { digits: 63 });
  assert.deepEqual(whyNot(`${hex.slice(0, 40)}…`), { digits: 40 }, "a shortened value is no SHA-1");
  assert.deepEqual(whyNot(`setup.exe ${hex.slice(0, 32)}...`), { digits: 32 });
  assert.deepEqual(whyNot(`SHA-256: ${hex.slice(0, 40)}`), { digits: 40 }, "the label says that digits are missing");
  for (const text of ["hello", "Call +49 30 1234567 or 2027-01-01 10:00", `https://github.com/x/y/commit/${sha1}`, "a bad face added a decade ago"]) assert.deepEqual([readChecksums(text), whyNot(text)], [[], {}], text);
});

/** The milliseconds this process has been computing. A busy computer changes a clock, but not this. */
const spent = () => Object.values(process.cpuUsage()).reduce((sum, micros) => sum + micros, 0) / 1000;

test("hostile text takes no longer than its length deserves", () => {
  const n = 32000, started = spent();
  const texts = [
    `a${" ".repeat(n)}!`, `${"a".repeat(n)}! ${hex} !`, `md5${" ".repeat(n)}x`, "SM3 (".repeat(n / 5), `${"a ".repeat(n / 2)}${hex} !`, `${hex}${" ".repeat(n)}!`, `${"&".repeat(4000)}sha256=1`, "=".repeat(n),
    "a.b".repeat(n / 3), "#sha256=".repeat(n / 8), `${"ab ".repeat(n / 3)}!`, `${"ab\n".repeat(n / 3)}!`, `${md5}\n`.repeat(n / 33), "sha-".repeat(n / 4), `${hex} `.repeat(n / 65), "\u200b".repeat(n), `a${"\u200b".repeat(n)}!`, `# ${"x.y ".repeat(n / 4)}`,
  ];
  for (const text of texts) {
    const begun = spent();
    readChecksums(text);
    isChecksumText(text);
    assert.ok(spent() - begun < 700, `${JSON.stringify(text.slice(0, 20))}: ${Math.round(spent() - begun)} ms`);
  }
  assert.ok(spent() - started < 4000, `${Math.round(spent() - started)} ms`);
});

test("rejects text that is not a digest", () => {
  for (const text of ["", "   ", "hello", hex.slice(1), hex + "0", "z".repeat(64), "deadbeef", "g" + hex.slice(1), "x".repeat(9 * 1024 * 1024)]) assert.deepEqual(readChecksums(text), [], text.slice(0, 70));
});

test("a list is narrowed down to the file at hand", () => {
  const pick = (text, name) => {
    const { listed, entries } = valuesFor(readList(text), name);
    return listed ? entries.map((entry) => entry.hex) : null;
  };
  const list = `# release 2.4\n${other}  notes.txt\n${hex}  dist/setup.exe\n`;
  assert.deepEqual(pick(list, "setup.exe"), [hex]);
  assert.deepEqual(pick(list, "Setup (1).exe"), [hex], "downloaded twice");
  assert.equal(pick(list, "missing.zip"), null);
  assert.deepEqual(pick(`${hex}\n${other}`, "a"), [hex, other, hex + other]);
  assert.deepEqual(pick(`${hex}  setup.exe`, "download.bin"), [hex], "a single value is about the file at hand");
  // the strongest algorithm decides, never an MD5 beside a SHA-256
  assert.deepEqual(pick(`MD5: ${md5}\nSHA1: ${sha1}\nSHA256: ${hex}`, "a"), [hex]);
  assert.deepEqual(pick(`SHA-256: ${other}\nSHA-256 (64-bit): ${hex}`, "a"), [other, hex]);
  assert.deepEqual(pick(`${hex}  1.0/tool.zip\n${other}  2.0/tool.zip\n${sha512}  x.zip`, "tool.zip"), [hex, other], "the same name in two folders");
});

test("notices near misses", () => {
  assert.equal(distance(hex, hex), 0);
  assert.equal(distance(hex, "f" + hex.slice(1)), 1);
  assert.equal(distance(hex, hex.slice(0, 40)), 24);
});

test("writes lists that sha256sum accepts and reads them back", () => {
  const names = ["plain.txt", "with space.txt", "dir/deep.bin", "back\\slash", "new\nline", "türkçe ş.pdf", "می‌خواهم.txt", "👩‍💻 fotos.zip"];
  const text = writeChecksums(names.map((path, i) => ({ path, sha256: i % 2 ? hex : other })));
  assert.match(text, /^[0-9a-f]{64} {2}plain\.txt\n/);
  assert.match(text, /\n\\[0-9a-f]{64} {2}back\\\\slash\n/);
  assert.deepEqual(readChecksums(text).map((entry) => entry.name), names);
});

test("recognises checksum files by name and size", () => {
  // PowerShell: Get-FileHash * | Export-Csv, with commas or, in many countries, semicolons
  for (const text of [`#TYPE Microsoft.PowerShell.Commands.FileHashInfo\r\n"Algorithm","Hash","Path"\r\n"SHA256","${hex.toUpperCase()}","C:\\Meine Dateien\\a b.zip"\r\n`, `"Algorithm";"Hash";"Path"\r\n"SHA256";"${hex.toUpperCase()}";"C:\\Meine Dateien\\a b.zip"\r\n`]) {
    const list = readList(text, "liste.csv");
    assert.equal(isChecksumText(text), true);
    assert.deepEqual(list.entries.map((entry) => [entry.hex, entry.algorithms[0], entry.name.split(/[\\/]/).pop()]), [[hex, "SHA-256", "a b.zip"]]);
  }
  for (const name of ["SHA256SUMS", "sha256sum.txt", "setup.exe.sha256", "checksums.txt", "MD5SUMS", "app-2.4_checksums.txt", "release.sha512", "B2SUMS", "B3SUMS", "SHA3-256SUMS", "hashes.txt", "SHA256SUMS (1)", "tool.b3"]) assert.equal(isChecksumFile(name, 90), true, name);
  for (const name of ["setup.exe", "shadow.txt", "sha256.js", "notes.md", "SHA256SUMS.sig", "SHA256SUMS.txt.sigstore.json", "tool-b3821.zip"]) assert.equal(isChecksumFile(name, 90), false, name);
  assert.equal(isChecksumFile("SHA256SUMS", 0), false);
  assert.equal(isChecksumFile("SHA256SUMS", 9e9), false);
  const names = { "tool.zip.sha256": "tool.zip", "tool.zip.sha256sum.txt": "tool.zip", "tool.zip (1).sha256": "tool.zip", "a.iso.b3": "a.iso", SHA256SUMS: "", "checksums.txt": "", "tool.txt": "" };
  for (const [list, file] of Object.entries(names)) assert.equal(fileOf(list), file, list);
});

test("the name of a list tells its algorithm", () => {
  assert.deepEqual(readList(hex, "SHA256SUMS").entries[0].algorithms, ["SHA-256"]);
  assert.deepEqual(readList(hex, "SHA3-256SUMS").entries[0].algorithms, ["SHA3-256"]);
  assert.deepEqual(readList(hex, "release.blake3").entries[0].algorithms, ["BLAKE3"]);
  // "b3" can mean something else, so the others are still tried
  assert.deepEqual(readList(hex, "B3SUMS").entries[0].algorithms, ["BLAKE3", "SHA-256", "SHA3-256"]);
  assert.deepEqual(readList(hex + other, "release.b2sum").entries[0].algorithms, ["BLAKE2b", "SHA-512", "SHA3-512"]);
  assert.equal(readList(hex, "tool-b3821.zip.sha256").entries[0].algorithms[0], "SHA-256");
  assert.equal(readList(hex, "tool-2.0b3.zip.txt").entries[0].algorithms[0], "SHA-256");
  assert.deepEqual(readList(`BLAKE3 (a) = ${hex}`, "SHA256SUMS").entries[0].algorithms, ["BLAKE3"], "the line itself counts more");
  assert.equal(readList(hex, "SHA512SUMS").entries[0].algorithms[0], "SHA-256", "a name that cannot be right is not believed");
});

test("the name of a file is found in a sentence", () => {
  for (const [text, name] of [
    ["setup.exe", "setup.exe"], ["the file release/tool-1.2.tar.gz, please", "tool-1.2.tar.gz"], ["notes.txt.", "notes.txt"], ["(C:\\files\\main.c)", "main.c"], ["archive.7z!", "archive.7z"],
    ["version 2.0b3", undefined], ["from example.com", undefined], [".gitignore", undefined], ["a.txt_old", undefined], [`${"long-".repeat(100)}name.zip`, `${"long-".repeat(100)}name.zip`],
  ]) assert.equal(readList(`${text}: ${hex}`).entries[0].name, name, text);
});

test("a value finds its name above it, below it or beside it", () => {
  // The three files are typical: a plain name, one with blanks that ends with the name of another file, and one without an ending.
  const [a, b, c] = ["setup.exe", "My setup.exe", "tool-linux-amd64"], of = (name, algorithm = "sha256") => digest(algorithm, name);
  const each = (write, names = [a, b, c]) => names.map(write).join(""), base64 = (name) => Buffer.from(of(name, "sha512"), "hex").toString("base64"), folder = "C:\\Users\\Example\\Documents\\Release candidates\\x64\\builds of the Windows version\\";
  // PowerShell breaks a long path at the width of the window.
  const wrapped = (path) => `Path      : ${path}`.replace(/^.{80}/, "$&\r\n            ");
  const layouts = {
    "names above": each((n) => `${n}\nSHA-256: ${of(n)}\n\n`),
    "names above, with a size": each((n) => `${n} (14.5 MB)\n${of(n)}\n`),
    "names above, with their signatures": each((n) => `${n}\n${n}.asc\nSHA-256: ${of(n)}\n\n`),
    "names above, as headings": each((n) => `${n}:\n  SHA-256: ${of(n)}\n`),
    "names above, among titles": each((n) => `File: ${n}\nMD5-Prüfsumme:\n${of(n, "md5")}\nSHA-256-Prüfsumme:\n${of(n)}\n`),
    "names below": each((n) => `SHA-256: ${of(n)}\n${n}\n\n`),
    "names below, among titles": `Windows\nSHA-256: ${of(a)}\n${a}\nLinux\nSHA-256: ${of(b)}\n${b}\n`,
    "PowerShell, Format-List": each((n) => `\r\nAlgorithm : SHA256\r\nHash      : ${of(n).toUpperCase()}\r\n${wrapped(folder + n)}\r\n`),
    "certutil": each((n) => `SHA256 hash of ${n}:\r\n${of(n)}\r\nCertUtil: -hashfile command completed successfully.\r\n`),
    "certutil, German": each((n) => `SHA256-Hash von ${n}:\r\n${of(n)}\r\nCertUtil: -hashfile-Befehl wurde erfolgreich ausgeführt.\r\n`),
    "certutil, French": each((n) => `Hachage SHA256 de ${n} :\r\n${of(n)}\r\nCertUtil: -hashfile La commande s'est terminée correctement.\r\n`),
    "HashMyFiles": each((n) => `==================================================\r\nFilename          : ${n}\r\nMD5               : ${of(n, "md5")}\r\nCRC32             : 1a2b3c4d\r\nSHA-256           : ${of(n)}\r\nFull Path         : C:\\Files\\${n}\r\nModified Time     : 1.12.2026 10:11:12\r\nFile Size         : 14\r\n`),
    "7-Zip": `SHA256                                                                    Size  Name\r\n${"-".repeat(64)} -------------  ------------\r\n${each((n) => `${of(n)}            30  ${n}\r\n`)}`,
    "a table": `| File | Size | SHA-256 |\n| --- | --- | --- |\n${each((n) => `| \`${n}\` | 14 MB | \`${of(n)}\` |\n`)}`,
    "a table with links": `| File | SHA-256 |\n| --- | --- |\n${each((n) => `| [${n}](https://example.com/dl/${encodeURIComponent(n)}) | ${of(n)} |\n`)}`,
    "a table that begins with the value": `| SHA-256 | File |\n| --- | --- |\n${each((n) => `| ${of(n)} | ${n} |\n`)}`,
    "cells copied from a page": each((n) => `${n}\t14 MB\t${of(n)}\n`),
    "CSV": `Datei;Größe;SHA-256\r\n${each((n) => `${n};14 KB;${of(n)}\r\n`)}`,
    "addresses": each((n) => `${of(n)}  https://example.com/dl/${encodeURIComponent(n)}\n`),
    "winget": each((n) => `- Architecture: x64\n  InstallerUrl: https://example.com/dl/${encodeURIComponent(n)}\n  InstallerSha256: ${of(n).toUpperCase()}\n`, [a, b]),
    "electron-builder": `version: 1.2.0\nfiles:\n${each((n) => `  - url: ${n}\n    sha512: ${base64(n)}\n    size: 1234\n`)}path: ${a}\nsha512: ${base64(a)}\nreleaseDate: '2026-12-01T10:11:12.000Z'\n`,
    "JSON on one line": JSON.stringify([a, b, c].map((name) => ({ name, digest: `sha256:${of(name)}` }))),
    "a dash": each((n) => `${of(n)} - ${n}\n`),
    "Debian": `Checksums-Sha256:\n${each((n) => ` ${of(n)} 14680064 ${n}\n`, [a, c])}`,
    "md5 -r": each((n) => `${of(n, "md5")} ${n}\n`, ["01 Intro.mp3", "02 Outro.mp3", "2026 report.pdf"]),
  };
  for (const [layout, text] of Object.entries(layouts)) {
    const list = readList(text), known = new Map([a, b, c, "01 Intro.mp3", "02 Outro.mp3", "2026 report.pdf"].flatMap((name) => ["md5", "sha256", "sha512"].map((algorithm) => [of(name, algorithm), name])));
    // Lines that say something else, such as a title, are allowed in a file called like a list.
    assert.ok(list.entries.length > 1 && isList(list, { told: /titles|winget|electron/.test(layout) }), layout);
    for (const { hex: value, name, caption, joined } of list.entries) if (!joined) assert.equal(name || caption, known.get(value), layout);
  }
});

test("a name on a line of its own counts only if every value has one on the same side", () => {
  const names = (text) => all(text).map(([, , name]) => name);
  assert.deepEqual(names(`setup.exe\n${hex}\n\nThe source code for Linux\n${other}\n`), ["", ""], "the second value belongs to something else");
  assert.deepEqual(names(`notes.txt\n${hex}\nsetup.exe\n${other}\ntool.zip\n`), ["", ""], "nobody can tell which side is meant");
  assert.deepEqual(names(`tool.tar\n${hex}\ntool.tar.gz\n${other}\n`), ["tool.tar", "tool.tar.gz"], "an archive is no signature");
});

test("what stands on the line below a value isn't always the rest of it", () => {
  // 32 digits and the 8 of a date are as many as a SHA-1 has, 40 and 16 as many as a SHA-224.
  for (const [value, below] of [[md5, "20261228"], [md5, "20261228 10:15"], [md5, "12345678 bytes"], [md5, "12345678 (12 MB)"], [md5, "2026-12-28"], [md5, "deadbeef.zip"], [sha1, "1234567890123456 bytes"], [sha1, "2026122810153000-setup.exe"], [hex, "2026-12-28"]]) for (const start of ["", "MD5: ", "setup.exe: "]) {
    if (start === "MD5: " && value !== md5) continue;
    assert.ok(all(`${start}${value}\n${below}`).some(([digits]) => digits === value), `${start}${value.length} ${below}`);
  }
});

test("a link that lost some of its digits is a damaged link, not a shorter checksum", () => {
  const link = (value, more = "") => `https://verify.atelance.com/#sha256=${value}${more}`, about = "&size=5&name=setup.exe";
  for (const text of [link(hex.slice(0, 63)), link(hex.slice(0, 40)), link(hex.slice(0, 32), about), link(""), link(`${hex}a`), link(hex, `&sha256=${other}`), link(hex.slice(0, 40), `\nBest regards\n`)]) assert.deepEqual([readList(text).entries, whyNot(text)], [[], { link: true }], text);
  assert.deepEqual(all(`${link(hex.slice(0, 40), about)}\n${other}  b.zip`), [[other, "SHA-256", "b.zip"]], "the rest of the text still counts");
  for (const between of ["\n", " ", ",", "|", "; "]) assert.deepEqual(all(`${link(hex, about)}${between}${link(other, "&size=6&name=b.zip")}`), [[hex, "SHA-256", "setup.exe"], [other, "SHA-256", "b.zip"]], JSON.stringify(between));
});

test("the source of a program is no list, although it can hold values", () => {
  const go = `package sha256\n\nvar golden = []struct{ out, in string }{\n\t{"${digest("sha256", "")}", ""},\n\t{"${digest("sha256", "a")}", "a"},\n\t{"${digest("sha256", "abc")}", "abc"},\n}\n`;
  for (const name of ["sha256_test.go", "sha256.go", "hashes.rs", "md5.c", "checksum.py", "hash.ts"]) assert.equal(isChecksumFile(name, go.length), false, name);
  for (const name of ["checksums.md", "SHA256SUMS", "checksum.txt", "setup.exe.sha256"]) assert.equal(isChecksumFile(name, go.length), true, name);
});

test("a list is recognised by its content", () => {
  assert.equal(isChecksumText(`${hex}  a.zip\n${other}  b.zip\n`), true);
  assert.equal(isChecksumText(hex), true);
  assert.equal(isChecksumText(`SHA256 hash of a.zip:\r\n${hex}\r\nCertUtil: -hashfile command completed successfully.`), true);
  assert.equal(isChecksumText(`Algorithm       Hash      Path\r\n---------       ----      ----\r\nSHA256          ${hex.toUpperCase()}       C:\\a.zip`), true);
  assert.equal(isChecksumText(`Build notes\n${hex}  a.zip\nMore text`), false);
  // Its name can make up for an introduction, but never for a missing value.
  const read = (text, told) => isList(readList(text), { told }), notes = "One more line about this release.\n".repeat(40);
  for (const [text, plain, told] of [
    [`Tool 1.2 (released 2026-12-01)\nSHA256 checksums:\n\n${hex}  a.zip\n${other}  b.zip\n`, false, true], [`${notes}${hex}  a.zip\n`, false, true], [`The SHA-256 value of our program is\n${hex}\nCompare it before you open the file.`, false, true],
    [`${notes}${hex}\n`, false, false], [notes, false, false], [`${hex}  a.zip\n`, true, true],
  ]) assert.deepEqual([read(text, false), read(text, true)], [plain, told], text.slice(0, 60));
  assert.equal(isChecksumText("#include <stdio.h>\nint main() { return 0; }"), false);
  const signed = `-----BEGIN PGP SIGNED MESSAGE-----\nHash: SHA256\n\n${hex}  a.zip\n- -- not an entry\n${other}  b.zip\n-----BEGIN PGP SIGNATURE-----\n\niQIz\n-----END PGP SIGNATURE-----\n`;
  assert.equal(isSigned(signed), true);
  assert.deepEqual(readChecksums(signed).map((entry) => entry.name), ["a.zip", "b.zip"]);
});

test("a text that is made to be slow holds nobody up", () => {
  const texts = ["_", "x_", "-", "a", "a.", "a.b_", "1.", "€", "\n-", "\n", "\"", "\"\",", "(1)", "#", "#&", "sha256", "a.zip ", `${hex} `, `${hex}\n`].flatMap((unit) => {
    const own = unit.repeat(2 ** 18 / unit.length);
    return [own, `x${own}x`, `SHA256 (${own}`];
  });
  for (const text of [...texts, "-----BEGIN PGP SIGNED MESSAGE-----\n".repeat(30000)]) {
    const before = process.cpuUsage().user;
    readList(text, "SHA256SUMS");
    readReport(`Atelance Verify\n${text}`);
    assert((process.cpuUsage().user - before) / 1000 < 1500, JSON.stringify(text.slice(0, 80)));
  }
});

test("in a list made by sha256sum, a name can hold a value, but never bring one in for another file", () => {
  for (const name of [`notes#sha256=${other}&name=setup.exe`, `setup.exe sha256 ${other}`, `${other}  setup.exe`, `SHA256 (setup.exe) = ${other}`, `setup.exe: ${other}`]) {
    for (const text of [`${hex}  setup.exe\n${md5}  ${name}\n`, `# made today\nMD5 (${name}) = ${md5}\nSHA256 (setup.exe) = ${hex}\n`]) {
      const { entries, share, why } = readList(text);
      assert.deepEqual(entries.map((entry) => [entry.name, entry.hex]).sort(), [["setup.exe", hex], [name, md5]].sort(), text);
      assert.deepEqual([share, why], [1, null]);
    }
  }
  // Some characters end a line for a program, but not for sha256sum. The list of one file is read as strictly as a longer one.
  for (const sign of ["\u2028", "\u2029", "\u0085", "\v", "\f", " "]) {
    for (const name of [`a${sign}${other}  setup.exe`, `a${sign}SHA256 (setup.exe) = ${other}${sign}b`]) {
      for (const text of [`${hex}  ${name}\n`, `${hex}  ${name}\n${md5}  b.zip\n`, `${hex} *${name}\r\n${md5} *b.zip\r\n`]) assert.deepEqual(readList(text).entries.map((entry) => [entry.hex, entry.name]), [[hex, name], [md5, "b.zip"]].slice(0, text.split("\n").length - 1), JSON.stringify(text));
    }
  }
  assert.deepEqual(readList(`${hex}  a.zip ${other}  setup.exe`).entries.map((entry) => entry.name), ["a.zip", "setup.exe"], "copied from a page, a line can be a whole list");
  // A file whose name is only a blank has a line that ends with its value. The value counts, and it belongs to no other name.
  for (const name of [" ", "\u200B", "\u00A0"]) assert.deepEqual(readList(`${hex}  ${name}\n${md5}  ${other}  setup.exe\n${other}  b.zip\n`).entries.map((entry) => [entry.hex, entry.name]), [[hex, undefined], [md5, `${other}  setup.exe`], [other, "b.zip"]], JSON.stringify(name));
  // Without any other name, "digits  digits" and "digits  SHA256" are read as people write them.
  assert.deepEqual(readList(`${hex}  SHA256\n${md5}  MD5\n`).entries.map(({ algorithms, name }) => [algorithms, name]), [[["SHA-256"], undefined], [["MD5"], undefined]]);
});

test("a damaged line of a list is reported, not dropped", () => {
  const list = readList(`${hex}  a.zip\n${other.slice(1)}  b.zip\n${other.replace("9", "O")}  c.zip\nSHA256 (d.zip) = ${hex.slice(3)}\n`);
  assert.deepEqual(list.entries.map(({ name }) => name), ["a.zip"]);
  assert.deepEqual(list.damaged, [{ name: "b.zip", digits: 63 }, { name: "c.zip", digits: 64 }, { name: "d.zip", digits: 61 }]);
  assert.equal(filesNamed(list).size, 4);
  const rows = pairWithList(list, ["a.zip", "b.zip"].map((path) => ({ path })));
  assert.deepEqual(rows.map((row) => [row.path, Boolean(row.expected), Boolean(row.damaged), Boolean(row.file)]), [["a.zip", true, false, true], ["b.zip", false, true, true], ["c.zip", false, true, false], ["d.zip", false, true, false]]);
});

test("a value that was shortened or never filled in is a damaged line as well", () => {
  for (const value of ["9f86d081…", "9f86d081884c...", "9f86d081884c", "???", "--------", "xxxxxxxx", "TBD", "n/a"]) for (const name of ["b.zip", "LICENSE"]) {
    const list = readList(`${hex}  a.zip\n${value} *${name}\n`);
    assert.deepEqual([list.entries.map((entry) => entry.name), list.damaged.map((line) => line.name), list.share], [["a.zip"], [name], 1], value);
    assert.deepEqual(pairWithList(list, [{ path: name }]).find((row) => row.file)?.damaged, true, value);
  }
  for (const value of ["", "9f86d081…", " 9f86d081..."]) assert.deepEqual(readList(`SHA256 (a.zip) = ${hex}\nSHA256 (b.zip) =${value}\n`).damaged.map(({ name }) => name), ["b.zip"], value);
  // A size, a word, a bullet and a commit are none, and without a real value nothing is a list.
  for (const line of ["104857600  b.zip", "added  b.zip", "Note  b.zip", "-   b.zip", "–  Starts faster", "x  b.zip", "9f86d08  Fix the parser"]) assert.deepEqual(readList(`${hex}  a.zip\n${line}\n`).damaged, [], line);
  for (const text of ["-  first\n-  second\n", "TBD  a.zip\n???  b.zip\n", "n/a  a.zip\n"]) assert.deepEqual([readList(text).damaged, isChecksumText(text)], [[], false], text);
});

test("gpg breaks long values, and every one of them is read whole", () => {
  const made = (name, algorithm) => createHash(algorithm).update(name).digest("hex"), upper = (text) => text.toUpperCase();
  // The lines are exactly those of gpg --print-md and --print-mds.
  const short = `a.zip: ${upper(made("a.zip", "sha512")).match(/.{8}/g).slice(0, 8).join(" ")}\n       ${upper(made("a.zip", "sha512")).match(/.{8}/g).slice(8).join(" ")}\n`;
  const wide = "apache-maven-3.9.6-bin.tar.gz", groups = upper(made(wide, "sha256")).match(/.{8}/g), indent = " ".repeat(wide.length + 2);
  const long = "a name that is so long that gpg gives it a line of its own.tar.gz", sixteen = upper(made(long, "sha512")).match(/.{8}/g), pairs = upper(made(long, "md5")).match(/../g);
  const texts = [
    [short, [["a.zip", made("a.zip", "sha512")]]],
    [`${wide}: ${groups.slice(0, 5).join(" ")}\n${indent}${groups.slice(5).join(" ")}\n`, [[wide, made(wide, "sha256")]]],
    [`${wide}: SHA256 = ${groups.slice(0, 4).join(" ")}\n${indent}         ${groups.slice(4).join(" ")}\n`, [[wide, made(wide, "sha256")]]],
    [`${long}: \n${sixteen.slice(0, 8).join(" ")}\n${sixteen.slice(8).join(" ")}\n`, [[long, made(long, "sha512")]]],
    [`${long}: \n   MD5 = ${pairs.slice(0, 8).join(" ")}  ${pairs.slice(8).join(" ")}\n${long}: \nSHA512 = ${sixteen.slice(0, 7).join(" ")}\n         ${sixteen.slice(7, 14).join(" ")}\n         ${sixteen.slice(14).join(" ")}\n`, [[long, made(long, "md5")], [long, made(long, "sha512")]]],
    // The name can look like something else.
    [`SHA512 (x) = y.zip: ${groups.slice(0, 6).join(" ")}\n                    ${groups.slice(6).join(" ")}\n`, [["SHA512 (x) = y.zip", made(wide, "sha256")]]],
    [`cafe.7z: ${pairs.slice(0, 8).join(" ")}  ${pairs.slice(8).join(" ")}\n`, [["cafe.7z", made(long, "md5")]]],
  ];
  for (const [text, wanted] of [...texts, [texts.map(([text]) => text).join(""), texts.flatMap(([, all]) => all)]]) for (const own of [text, text.replace(/\n/g, "\r\n")]) {
    const { entries, share } = readList(own);
    assert.deepEqual([entries.map((entry) => [entry.name, entry.hex]), share], [wanted, 1], text);
  }
  // Two values below each other stay two: gpg would have filled the first line.
  const two = `a.zip: ${groups.slice(0, 5).join(" ")}\n       ${groups.slice(5).join(" ")}\n`;
  assert(readList(two).entries.some((entry) => entry.hex === made(wide, "sha256")), "another width is still understood");
  assert.equal(readList(`Checksum: ${groups.join(" ")}`).entries[0].name, undefined, "a heading is no file");
  assert.equal(readList(`SHA3-256: ${groups.join(" ")}`).entries[0].algorithms[0], "SHA3-256");
});

test("pairs a list with files by path, then by name", () => {
  const pair = (text, paths, options) => pairWithList(readList(text), paths.map((path) => ({ path })), options);
  const short = (rows) => rows.map((row) => [row.path, row.file?.path ?? null, row.expected?.length ?? 0]);
  assert.deepEqual(short(pair(`${hex}  ./a.txt\n${other}  b.txt\n${hex}  gone.txt\n`, ["a.txt", "sub/b.txt", "extra.txt"])), [
    ["./a.txt", "a.txt", 1], ["b.txt", "sub/b.txt", 1], ["gone.txt", null, 1], ["extra.txt", "extra.txt", 0],
  ]);
  // One download and a list for two versions: its contents say which one it is.
  assert.deepEqual(short(pair(`${hex}  one/x.txt\n${other}  two/x.txt\n`, ["x.txt"])), [["x.txt", "x.txt", 2]]);
  assert.deepEqual(short(pair(`${hex}  one/x.txt\n${other}  two/x.txt\n`, ["x.txt"], { folder: true })), [["one/x.txt", null, 1], ["two/x.txt", null, 1], ["x.txt", "x.txt", 0]], "in a folder every line is a place of its own");
  assert.deepEqual(short(pair(`${hex}  a.txt\n${hex}${other}  a.txt\n`, ["a.txt"])), [["a.txt", "a.txt", 2]], "two algorithms for one file are one row");
  // Somebody who reads "setup.exe: Matches" would open that file, and not "Setup (1).exe".
  assert.deepEqual(pair(`${hex}  setup.exe`, ["Setup (1).exe"]).map(({ path, renamed }) => [path, renamed]), [["Setup (1).exe", "setup.exe"]]);
  assert.deepEqual(short(pair(`${hex}  dir\\tool.zip`, ["dir/tool.zip"])), [["dir\\tool.zip", "dir/tool.zip", 1]]);
  // only one side begins with the name of the folder, and the names alone would not be enough
  const both = `${hex}  release/x.txt\n${other}  release/sub/x.txt\n`, inner = both.replaceAll("release/", "");
  assert.deepEqual(short(pair(both, ["x.txt", "sub/x.txt"], { folder: true })), [["release/x.txt", "x.txt", 1], ["release/sub/x.txt", "sub/x.txt", 1]]);
  assert.deepEqual(short(pair(inner, ["release/x.txt", "release/sub/x.txt"], { folder: true })), [["x.txt", "release/x.txt", 1], ["sub/x.txt", "release/sub/x.txt", 1]]);
  // In a folder, a line with a subfolder means no other place. What has moved is found by its contents.
  const places = (text, ...paths) => pair(text, paths, { folder: true }).map((row) => [row.path, Boolean(row.file), row.expected?.length ?? 0, row.renamed ?? ""]);
  assert.deepEqual(places(`${hex}  app/LICENSE\n${other}  app/lib.js`, "app/lib.js", "vendor/LICENSE"), [["app/LICENSE", false, 1, ""], ["app/lib.js", true, 1, ""], ["vendor/LICENSE", true, 0, ""]]);
  assert.deepEqual(places(`${hex}  config/server.conf`, "backup/server.conf"), [["config/server.conf", false, 1, ""], ["backup/server.conf", true, 0, ""]]);
  // A line without a folder can mean a file further down, and the row says where that is.
  assert.deepEqual(places(`${hex}  tool.iso\n${other}  b.txt`, "linux/tool.iso", "b.txt"), [["linux/tool.iso", true, 1, "tool.iso"], ["b.txt", true, 1, ""]]);
  assert.deepEqual(places(`${hex}  tool.iso`, "linux/tool.iso", "mac/tool.iso"), [["tool.iso", false, 1, ""], ["linux/tool.iso", true, 0, ""], ["mac/tool.iso", true, 0, ""]], "two of that name: nobody guesses");
  assert.deepEqual(places(`${hex}  Docs/ReadMe.TXT\n${other}  b.txt`, "docs/readme.txt", "b.txt"), [["docs/readme.txt", true, 1, "Docs/ReadMe.TXT"], ["b.txt", true, 1, ""]], "Windows and macOS don't tell the case apart");
  assert.deepEqual(places(`${hex}  a/\uFFFDbung.txt\n${other}  b/x.txt`, "a/übung.txt", "b/x.txt"), [["a/übung.txt", true, 1, ""], ["b/x.txt", true, 1, ""]]);
  assert.deepEqual(places(`${hex}  a/\uFFFDbung.txt\n${other}  b/x.txt`, "c/übung.txt", "b/x.txt")[0], ["a/\uFFFDbung.txt", false, 1, ""]);
  const chosen = pair(`${hex}  config/server.conf\n${other}  docs/a.txt`, ["server.conf"], { folder: true, loose: true }).filter((row) => row.file);
  assert.deepEqual(chosen.map(({ path, expected }) => [path, expected[0].name]), [["server.conf", "config/server.conf"]], "a single file that somebody chooses for such a list");
  // names a page or an old Windows encoding has damaged
  assert.deepEqual(short(pair(`${hex}  a\u200bb.txt`, ["ab.txt"])), [["ab.txt", "ab.txt", 1]]);
  assert.deepEqual(short(pair(`${hex}  \uFFFDbung.txt\n${other}  b.txt`, ["übung.txt", "b.txt"])), [["übung.txt", "übung.txt", 1], ["b.txt", "b.txt", 1]]);
});

// Rows as [name, how many values decide, name on the list]
const paired = (text, paths, options) => pairWithList(readList(text), paths.map((path) => ({ path })), options).filter(({ file }) => file).map(({ path, expected, damaged, renamed }) => [path, damaged ? "damaged" : expected?.length ?? 0, renamed ?? ""]);

test("a line decides about every file that has its name", () => {
  const one = `${hex}  setup.exe\n${other}  notes.txt\n`;
  assert.deepEqual(paired(one, ["setup.exe", "setup (1).exe", "setup (2).exe"]), [["setup.exe", 1, ""], ["setup (1).exe", 1, "setup.exe"], ["setup (2).exe", 1, "setup.exe"]]);
  // The list has two files called tool.zip. Two downloads of them are called tool.zip and tool (1).zip.
  const two = pairWithList(readList(`${hex}  linux/tool.zip\n${other}  mac/tool.zip\n`), ["tool.zip", "tool (1).zip"].map((path) => ({ path })));
  assert.deepEqual(two.map(({ path, several, expected }) => [path, several, expected.map(({ name }) => name)]), ["tool.zip", "tool (1).zip"].map((path) => [path, true, ["linux/tool.zip", "mac/tool.zip"]]));
  assert.equal(new Set(two.map(({ line }) => line)).size, 1);
  // One of the lines is at the top. That doesn't mean that the file is that one.
  assert.deepEqual(paired(`${hex}  tool.zip\n${other}  mac/tool.zip\n`, ["tool.zip", "a.txt"]), [["tool.zip", 2, ""], ["a.txt", 0, ""]]);
  assert.deepEqual(paired(`${hex}  release/tool.zip\n${other}  b.txt\n`, ["tool.zip"]), [["release/tool.zip", 1, ""]], "the list tells where the file belongs");
});

test("a list that numbers its files means no other number", () => {
  const list = `${hex}  photo (1).jpg\n${other}  photo (2).jpg\n`;
  assert.deepEqual(paired(list, ["photo (1).jpg", "photo.jpg", "photo (3).jpg", "Photo (2).JPG"]), [["photo (1).jpg", 1, ""], ["Photo (2).JPG", 1, ""], ["photo.jpg", 0, ""], ["photo (3).jpg", 0, ""]]);
  assert.deepEqual(paired(`${list}${hex}  photo.jpg\n`, ["photo (3).jpg"]), [["photo (3).jpg", 0, ""]]);
  assert.deepEqual(paired(list, ["photo (1).jpg", "photo.jpg"], { folder: true }), [["photo (1).jpg", 1, ""], ["photo.jpg", 0, ""]], "the same in a folder, where the other line is still open");
  // A single number is only the second download of somebody who made the list.
  assert.deepEqual(paired(`${hex}  setup (1).exe\n${other}  notes.txt\n`, ["setup.exe"]), [["setup.exe", 1, "setup (1).exe"]]);
});

test("lost letters of a name are only guessed if no other file can be meant", () => {
  const list = `${hex}  \uFFFDbung.txt\n${other}  b.txt\n`;
  assert.deepEqual(paired(list, ["übung.txt", "b.txt"]), [["übung.txt", 1, ""], ["b.txt", 1, ""]]);
  assert.deepEqual(paired(list, ["übung.txt", "äbung.txt"]), [["übung.txt", 0, ""], ["äbung.txt", 0, ""]]);
  assert.deepEqual(paired(list, ["übung (1).txt"]), [["übung (1).txt", 1, ""]], "a second download is no other file");
  // Nothing is lost here, so these are two names.
  assert.deepEqual(paired(`${hex}  çalışma.txt\n${other}  b.txt\n`, ["gülüşme.txt", "üalüüma.txt"]), [["gülüşme.txt", 0, ""], ["üalüüma.txt", 0, ""]]);
});

test("a word beside a value is the name of a file that is called like that", () => {
  const list = { entries: [{ hex, algorithms: ["SHA-256"], caption: "vmlinuz" }, { hex: other, algorithms: ["SHA-256"], caption: "download" }] };
  const rows = pairWithList(list, ["vmlinuz", "readme.txt"].map((path) => ({ path })));
  assert.deepEqual(rows.map(({ path, expected, file }) => [path, expected?.length ?? 0, Boolean(file)]), [["vmlinuz", 1, true], ["readme.txt", 0, true]], "nobody has to look for a file called download");
});

test("a word in front of a name is read over only if the text doesn't show where the name begins", () => {
  const page = readList(`Download setup.exe: ${hex}\nDownload notes.txt: ${other}\n`), list = readList(`${hex}  My setup.exe\n${other}  notes.txt\n`);
  for (const [lines, name, listed] of [[page, "setup.exe", true], [page, "Download setup.exe", true], [page, "up.exe", false], [list, "setup.exe", false], [list, "My setup.exe", true], [list, "My notes.txt", false]]) {
    assert.deepEqual([valuesFor(lines, name).listed, namesOne(lines, [name]), namesOne(lines, [name, "x.txt"])], [listed, listed, listed], name);
    // alone and with another file
    assert.deepEqual([[name], [name, "x.txt"]].map((names) => pairWithList(lines, names.map((path) => ({ path }))).some(({ file, expected }) => file?.path === name && expected)), [listed, listed], name);
  }
});

test("a damaged line still means its file", () => {
  const list = readList(`${hex}  a (2).txt\n${other.slice(1)}  a.txt\n${other}  b.txt\n`), { listed, damaged } = valuesFor(list, "a.txt");
  assert.deepEqual([listed, damaged], [false, true], "the value of another file must not decide");
  assert.deepEqual([valuesFor(list, "a (2).txt").listed, valuesFor(list, "a (3).txt").damaged], [true, false]);
});

test("a file gets the same lines alone and among others", () => {
  const names = ["a.txt", "A.txt", "a (1).txt", "a (2).txt", "b.txt", "b (1).txt", " c.txt", "c.txt", "x/a.txt", "y/a.txt", "x/b.txt", "p.jpg", "p (1).jpg", "p (2).jpg"];
  // mulberry32 with a fixed start: the same cases in every run
  let state = 7;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const some = (list, most) => Array.from({ length: 1 + Math.floor(random() * most) }, () => list[Math.floor(random() * list.length)]);
  for (let i = 0; i < 3000; i++) {
    const list = { entries: some(names, 6).map((name, n) => ({ hex: digest("sha256", String(n)), algorithms: ["SHA-256"], name })), damaged: random() < 0.2 ? [{ name: some(names, 1)[0], digits: 63 }] : [] };
    const files = [...new Set(some(names, 6))].filter((name) => !name.includes("/")).map((path) => ({ path })), said = JSON.stringify([list.entries.map(({ name }) => name), list.damaged, files]);
    const answer = (rows, file) => (({ path, line, several, expected, damaged, renamed }) => ({ path, line, several, expected, damaged, renamed }))(rows.find((row) => row.file === file)), rows = pairWithList(list, files);
    for (const file of files) {
      assert.deepEqual(answer(rows, file), answer(pairWithList(list, [file]), file), said);
      const { listed, damaged } = valuesFor(list, file.path), { expected, damaged: digits } = answer(rows, file);
      if (filesNamed(list).size > 1) assert.deepEqual([Boolean(expected), Boolean(digits)], [listed, damaged], `${file.path} ${said}`);
    }
    // Every line has a file, or it is missing.
    for (const { name } of list.entries) assert(rows.some((row) => row.line.split("\0").includes(name.trim())), `${name} ${said}`);
  }
});

// The rows of these files as the page knows them after a check. states: by id, or by path
const checkedRows = (list, files, states, options) => pairWithList(list, files, options).filter(({ file }) => file).map((row) => ({ ...row, state: states[row.file.id] || states[row.file.path] }));
const told = (files) => files.map(({ path, id, added, wrong, place }) => [path, id, added ? "new" : wrong ? "wrong" : "", ...(place === undefined ? [] : [place])]);
const as = (id) => (path) => ({ path, id });

test("a new file takes the place of the one it replaces, and no other file is lost", () => {
  const list = readList(`${hex}  a.zip\n${other}  b.zip\n${hex}  c.zip\n`), old = ["a.zip", "b.zip", "c.zip", "x.txt"].map(as(1));
  const rows = checkedRows(list, old, { "a.zip": "mismatch", "b.zip": "match", "c.zip": "mismatch", "x.txt": "not_listed" });
  assert.deepEqual(told(addFiles(list, rows, [as(2)("b.zip")])), [["a.zip", 1, "wrong"], ["b.zip", 2, "new"], ["c.zip", 1, "wrong"], ["x.txt", 1, "wrong"]], "the same name");
  assert.deepEqual(told(addFiles(list, rows, [as(2)("a (1).zip")])), [["a (1).zip", 2, "new"], ["b.zip", 1, ""], ["c.zip", 1, "wrong"], ["x.txt", 1, "wrong"]], "another download for a line whose file was wrong");
  assert.deepEqual(told(addFiles(list, rows, [as(2)("b (1).zip"), as(2)("y.txt")])), [["a.zip", 1, "wrong"], ["b.zip", 1, ""], ["c.zip", 1, "wrong"], ["x.txt", 1, "wrong"], ["b (1).zip", 2, "new"], ["y.txt", 2, "new"]], "a right file stays");
  // The new download for a row can have any name.
  assert.deepEqual(told(addFiles(list, rows, [{ ...as(2)("download.zip"), place: "a.zip" }], { instead: rows[0] })), [["download.zip", 2, "new", "a.zip"], ["b.zip", 1, ""], ["c.zip", 1, "wrong"], ["x.txt", 1, "wrong"]]);
  const [row] = pairWithList(list, [{ ...as(2)("download.zip"), place: "a.zip" }]);
  assert.deepEqual([row.path, row.renamed, row.line], ["download.zip", "a.zip", "a.zip"]);
  // Two files have the same name. The new one is for the one that was wrong.
  const twins = checkedRows(list, [as(1)("b.zip"), as(2)("b.zip")], { 1: "match", 2: "mismatch" });
  assert.deepEqual(told(addFiles(list, twins, [as(3)("b.zip")])), [["b.zip", 1, ""], ["b.zip", 3, "new"]]);
  // Nobody knows yet whether a file that is still waiting is wrong.
  const stopped = checkedRows(list, ["a.zip"].map(as(1)), { "a.zip": "waiting" });
  assert.deepEqual(told(addFiles(list, stopped, [as(2)("a (1).zip")])), [["a.zip", 1, ""], ["a (1).zip", 2, "new"]]);
});

test("the right file of one folder stays while another place with its name is open", () => {
  const list = readList(`${hex}  2024/photo.jpg\n${other}  2025/photo.jpg\n`), [first, second] = [{ path: "photo.jpg" }, { path: "photo.jpg" }];
  const rows = (...states) => ["2024", "2025"].map((year, i) => ({ path: `${year}/photo.jpg`, line: `${year}/photo.jpg`, state: states[i], file: states[i] === "missing" ? null : i ? { path: "2025/photo.jpg", old: true } : first }));
  const left = (states) => addFiles(list, rows(...states), [second], { folder: true }).map(({ path, old = false, added }) => [path, old, added]);
  // The first one was added a moment ago and is right for 2024. The new one can only be meant for 2025.
  assert.deepEqual(left(["match", "missing"]), [["photo.jpg", false, false], ["photo.jpg", false, true]]);
  assert.equal(left(["match", "mismatch"]).filter(([path]) => path === "photo.jpg").length, 2);
  // If nothing is open, the same name means a newer copy.
  assert.deepEqual(left(["match", "match"]), [["photo.jpg", false, true], ["2025/photo.jpg", true, false]]);
});

test("a file that is added to a folder replaces only what was wrong there", () => {
  const list = readList(`${hex}  docs/a.txt\n${other}  docs/b.txt\n`), folder = { folder: true }, old = ["docs/a.txt", "docs/b.txt"].map(as(1));
  const rows = checkedRows(list, old, { "docs/a.txt": "match", "docs/b.txt": "mismatch" }, folder);
  assert.deepEqual(told(addFiles(list, rows, [as(2)("b.txt")], folder)), [["docs/a.txt", 1, ""], ["b.txt", 2, "new", "docs/b.txt"]]);
  // The right file is there, so the single one is for no place on the list.
  assert.deepEqual(told(addFiles(list, rows, [as(2)("a.txt")], folder)), [["docs/a.txt", 1, ""], ["docs/b.txt", 1, "wrong"], ["a.txt", 2, "new", ""]]);
  assert.deepEqual(told(addFiles(list, rows, old.map(({ path }) => as(2)(path)), folder)), [["docs/a.txt", 2, "new"], ["docs/b.txt", 2, "new"]], "a whole folder brings every place anew");
  // The folder has another name now, but its places are the same.
  const tops = readList(`${hex}  a.txt\n${other}  b.txt\n`), first = checkedRows(tops, ["pack/a.txt", "pack/b.txt"].map(as(1)), { 1: "match" }, folder);
  assert.deepEqual(told(addFiles(tops, first, ["pack (1)/a.txt", "pack (1)/b.txt"].map(as(2)), folder)), [["pack (1)/a.txt", 2, "new"], ["pack (1)/b.txt", 2, "new"]]);
  // A copy in another folder doesn't fill the place on the list.
  const moved = checkedRows(tops, ["sub/a.txt", "b.txt"].map(as(1)), { 1: "match" }, folder);
  assert.deepEqual(told(addFiles(tops, moved, [as(2)("a.txt")], folder)), [["sub/a.txt", 1, ""], ["b.txt", 1, ""], ["a.txt", 2, "new", "a.txt"]]);
  // A file that was chosen for a place can have any name.
  const [row] = pairWithList(list, [{ ...as(2)("download.txt"), place: "docs/b.txt" }], folder).filter(({ file }) => file);
  assert.deepEqual([row.path, row.renamed, row.line], ["download.txt", "docs/b.txt", "docs/b.txt"]);
});

test("ten thousand names are paired in a moment", () => {
  const entries = Array.from({ length: 10000 }, (_, i) => ({ hex, algorithms: ["SHA-256"], name: `release/pkg-${i % 97}/file-${i}.bin` })), list = { entries };
  const quick = (what, work) => {
    const started = spent(), result = work();
    assert.ok(spent() - started < 1500, `${what}: ${Math.round(spent() - started)} ms`);
    return result;
  };
  const rows = quick("pairing", () => pairWithList(list, entries.map(({ name }) => ({ path: name.slice(8) }))));
  assert.equal(rows.filter((row) => row.file && row.expected).length, 10000);
  assert.equal(quick("adding", () => addFiles(list, rows.map((row) => ({ ...row, state: "mismatch" })), entries.map((_, i) => ({ path: `file-${i} (1).bin` })))).length, 10000);
  // All of them have the same name except for the number.
  const counted = { entries: entries.map((entry, i) => ({ ...entry, name: `photo (${i}).jpg` })) };
  assert.equal(quick("numbers", () => pairWithList(counted, entries.map((_, i) => ({ path: `photo (${i + 10000}).jpg` })))).filter(({ file, expected }) => file && !expected).length, 10000);
  assert.equal(quick("looking", () => namesOne(counted, entries.map((_, i) => `photo (${i + 10000}).jpg`))), false);
});

test("verification links survive a round trip and carry nothing else", () => {
  const link = writeLink("https://verify.example/tr/?example=pdf#old", { sha256: hex, size: 7021, name: "teklif & şartname+v2 (1).pdf", path: "/home/ada" });
  assert.equal(link.startsWith(`https://verify.example/tr/#sha256=${hex}&size=7021&name=teklif`), true);
  assert.doesNotMatch(link, /home|example=/);
  assert.deepEqual(readLink(new URL(link).hash), { sha256: hex, size: 7021, name: "teklif & şartname+v2 (1).pdf" });
  assert.deepEqual(readLink(`#sha256=${hex}`), { sha256: hex, size: null, name: "" });
  assert.deepEqual(readLink(`#SHA256=${hex.toUpperCase()}&SIZE=5`), { sha256: hex, size: 5, name: "" });
  for (const size of ["-1", "1e9", "99999999999999999999", "0x10", ""]) assert.equal(readLink(`#sha256=${hex}&size=${size}`).size, null, size);
  assert.equal(readLink("#review"), null);
  assert.equal(readLink(""), null);
  for (const text of ["#sha256=123", `#sha256=${hex}0`, `#sha256=${hex}&sha256=${other}`]) assert.deepEqual(readLink(text), { invalid: true }, text);
  assert.equal(readLink(`#sha256=${hex}&name=${encodeURIComponent("invoice\u202Efdp.exe\n\u200B")}`).name, "invoicefdp.exe");
  for (const length of [900, 9000]) assert.equal(readLink(`#sha256=${hex}&name=${"a".repeat(length)}`).name.length, 120);
  assert.doesNotThrow(() => writeLink("https://v.example/", { sha256: hex, size: 1, name: "x\uD800.exe" }));
});

test("links inside other text are read as well", () => {
  const link = writeLink("https://verify.example/", { sha256: hex, size: 7021, name: "teklif.pdf" });
  for (const text of [link, `Kontrol et: ${link}`, `Fixes #12. ${link}`, `My C# tool: ${link}.`, `(${link})`]) assert.deepEqual([one(text).hex, one(text).name, one(text).size], [hex, "teklif.pdf", 7021], text);
  assert.deepEqual(all(`<a href="https://files.example/x/z.whl#sha256=${hex}" data-requires-python="&gt;=3.8">z.whl</a>`), [[hex, "SHA-256", "z.whl"]]);
  // A link means the same wherever it is read.
  for (const end of [`sha256=${hex}`, `name=sha256=${other}&sha256=${hex}`, `sha256=${hex}&name=a%26sha256%3D${other}`, `sha256=${hex}&name=a.zip#sha256=${other}`, `SHA256=${hex.toUpperCase()}&SIZE=5&NAME=a%20b.zip`, `sha256=${hex}&size=1e9`]) {
    const { sha256, size, name } = readLink(`#${end}`), entries = readChecksums(`Look: https://verify.example/#${end}`);
    assert.deepEqual(entries.map((entry) => [entry.hex, entry.size ?? null, entry.name ?? ""]), [[sha256, size, name]], end);
  }
  const twice = `https://verify.example/#sha256=${other}&sha256=${hex}`;
  assert.deepEqual([readLink(new URL(twice).hash), readChecksums(twice), whyNot(twice)], [{ invalid: true }, [], { link: true }], "nobody knows which of the two is meant");
});
