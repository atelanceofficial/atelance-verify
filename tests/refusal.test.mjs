// "Expected A, got B": the message of a program that has refused a file must never vouch for this very file.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import test from "node:test";
import { pairWithList } from "../site/checksum.mjs";
import { expectation, judge } from "../site/expect.mjs";
import { separateLists } from "../site/intake.mjs";
import { readText } from "../site/saved-report.mjs";

globalThis.VerifyEngine = createRequire(import.meta.url)("../site/review-engine.js");
const NAMES = { "SHA-256": "sha256", MD5: "md5", "SHA-1": "sha1", "SHA-384": "sha384", "SHA-512": "sha512", "SHA3-256": "sha3-256", BLAKE2b: "blake2b512", "SHA3-512": "sha3-512" };
const digest = (algorithm, value, form = "hex") => createHash(NAMES[algorithm]).update(value).digest(form);
const [A, B] = ["right", "wrong"].map((data) => digest("SHA-256", data)), [A1, B1] = ["right", "wrong"].map((data) => digest("SHA-1", data)), [M, N] = ["right", "wrong"].map((data) => digest("MD5", data));
const OTHER = digest("SHA-256", "other"), [A5, B5] = ["right", "wrong"].map((data) => digest("SHA-512", data)), [A64, B64] = ["right", "wrong"].map((data) => digest("SHA-512", data, "base64"));
/** What the page says about a file with these contents */
function verdict(text, data, name = "tool-1.2.tar.gz") {
  const expected = expectation(text), known = { "SHA-256": digest("SHA-256", data) };
  for (;;) {
    const found = judge(expected, { name, size: data.length }, known);
    if (found.state !== "pending") return found.state;
    for (const algorithm of found.algorithms) known[algorithm] = NAMES[algorithm] ? digest(algorithm, data) : "0".repeat(64);
  }
}

// What the programs print, shortened
const MESSAGES = {
  Homebrew: `Error: SHA256 mismatch\nExpected: ${A}\n  Actual: ${B}\n    File: /Users/ada/Library/Caches/Homebrew/downloads/1f0c--tool-1.2.tar.gz\n`,
  pip: `ERROR: THESE PACKAGES DO NOT MATCH THE HASHES FROM THE REQUIREMENTS FILE.\n    tool==1.2 from https://files.example/tool-1.2.tar.gz:\n        Expected sha256 ${A}\n             Got        ${B}\n`,
  npm: `npm ERR! code EINTEGRITY\nnpm ERR! sha512-${A64} integrity checksum failed when using sha512: wanted sha512-${A64} but got sha512-${B64}. (1234 bytes)`,
  Docker: `failed to copy: httpReadSeeker: unexpected commit digest sha256:${B}, expected sha256:${A}: failed precondition`,
  Chocolatey: `ERROR: Checksum for 'C:\\Temp\\toolInstall.exe' did not meet '${A}' for checksum type 'sha256'.\nError - hashes do not match. Actual value was '${B}'.`,
  apt: `E: Failed to fetch http://archive.example/tool-1.2.tar.gz  Hash Sum mismatch\n   Hashes of expected file:\n    - SHA256:${A}\n    - SHA1:${A1} [weak]\n   Hashes of received file:\n    - SHA256:${B}\n    - SHA1:${B1} [weak]\n`,
  Nix: `hash mismatch in fixed-output derivation '/nix/store/abc-tool-1.2.tar.gz':\n  wanted: sha256:${A}\n  got:    sha256:${B}\n`,
  Yocto: `Checksum mismatch!\nFile: '/downloads/tool-1.2.tar.gz' has sha256 checksum '${B}' when '${A}' was expected\n`,
  Portage: `!!! Digest verification failed:\n!!! /var/cache/distfiles/tool-1.2.tar.gz\n!!! Reason: Failed on SHA512 verification\n!!! Got: ${B5}\n!!! Expected: ${A5}\n`,
  Ansible: `"msg": "The checksum for /tmp/tool-1.2.tar.gz did not match ${A}; it was ${B}."`,
  "a table": `| | SHA-256 |\n|---|---|\n| Expected | ${A} |\n| Actual | ${B} |`,
  JSON: `{"error":"checksum_mismatch","file":"tool-1.2.tar.gz","expected":"sha256:${A}","actual":"sha256:${B}"}`,
  "a game": `Expected MD5: ${M}\nYour MD5: ${N}`,
  nvm: `Computing checksum with sha256sum\nChecksums do not match: '${B}' found, '${A}' expected.\n`,
  Meson: `ERROR: Incorrect hash for source tool:\n ${A} expected\n ${B} actual.`,
  uv: `error: Failed to install: tool-1.2-py3-none-any.whl (tool==1.2)\n  Caused by: Hash mismatch for \`tool==1.2\`\n\nExpected:\n  sha256:${OTHER}\n  sha256:${A}\n\nComputed:\n  sha256:${B}\n`,
  Cypress: `Corrupted download\n\nExpected downloaded file to have checksum: ${A5}\nComputed checksum: ${B5}\n\nExpected downloaded file to have size: 123456\nComputed size: 12345\n`,
  SDKMAN: `Checksum validation failed. Expected: ${A}\nFound: ${B}`, "name above": `Hash mismatch for tool.zip\nexpected: ${A}\nactual: ${B}`,
  Turkish: `Hata: SHA-256 eşleşmiyor\nBeklenen: ${A}\nAlınan: ${B}`, "a Turkish sentence": `Beklenen ${A}, gelen ${B}`, "Turkish, in full": `Beklenen özet: ${A}\nAlınan özet: ${B}`, "Turkish, by hand": `${B} geldi, ${A} bekleniyordu`,
  German: `Die Prüfsumme stimmt nicht überein: erwartet ${A}, erhalten ${B}`,
  French: `Somme de contrôle incorrecte : ${B} au lieu de ${A}`,
  Spanish: `La suma no coincide: se esperaba ${A} pero se obtuvo ${B}`,
  Chinese: `哈希值不匹配：期望 ${A}，实际 ${B}`,
  Arabic: `القيمة المتوقعة: ${A}\nالقيمة الفعلية: ${B}`,
};
// What people write themselves
const NOTES = [
  `On the website: ${A}\nMine: ${B}`, `My file: ${B}\nPublisher: ${A}`, `The website says ${A}, but I get ${B}.`, `The file has the SHA-256 ${B} instead of ${A}.`, `Correction: the correct SHA-256 is ${A}, not ${B}.`, `Wrong: ${B}\nRight: ${A}`,
  `Site: ${A}\nBende: ${B}`, `Sitedeki değer: ${A}\nBenim dosyam: ${B}`, `Auf der Seite: ${A}\nMeine Datei: ${B}`, `Site : ${A}\nMon fichier : ${B}`, `En la página: ${A}\nMi archivo: ${B}`, `官网：${A}\n我的：${B}`, `الموقع: ${A}\nملفي: ${B}`,
];

test("only the value a file should have had counts in an error message", () => {
  const ways = { "as printed": (text) => text, quoted: (text) => text.replace(/^/gm, "> "), "from Windows": (text) => text.replaceAll("\n", "\r\n"), "in capital letters": (text) => text.replace(/[0-9a-f]{32,}/g, (hex) => hex.toUpperCase()) };
  for (const [program, text] of Object.entries(MESSAGES)) for (const [way, change] of Object.entries(ways)) assert.deepEqual([verdict(change(text), "right"), verdict(change(text), "wrong")], ["match", "mismatch"], `${program}, ${way}`);
  for (const text of NOTES) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong")], ["match", "mismatch"], text);
});

// A value that nobody can tell the meaning of neither approves a file nor refuses it, whatever else the text says.
test("a file whose value could be either gets no verdict", () => {
  for (const text of [`Expected: ${A}\nFile: ${B}`, `ERROR: checksum mismatch for tool-1.2.tar.gz\n  sha256:   ${B}\n  expected: ${A}`, `Beklenen: ${A}\nDosya: ${B}`, `Beklenen değer: ${A}\nDosyanın değeri: ${B}`, `Dosyanın özeti ${B}, beklenen ${A} ile eşleşmiyor`, `Prüfsumme stimmt nicht überein\nDatei: ${B}\nServer: ${A}`]) {
    assert.deepEqual([verdict(text, "right"), verdict(text, "wrong"), verdict(text, "other")], ["match", "invalid", "mismatch"], text);
    assert.deepEqual(expectation(text).open, [B], text);
  }
});

test("a message that doesn't say which value is right gives none", () => {
  for (const text of [
    `SHA256 mismatch\n${A}\n${B}\n`, `Hash mismatch: ${A} != ${B}`, `sha256 sum does not match for tool-1.2.tgz: "sha256:${A}" != "sha256:${B}"`, `SHA256 mismatch\n  Actual: ${B}\n`,
    `Hash mismatch: ${B}`, `SHA256 mismatch for tool-1.2.tar.gz: ${B}`, `Bad checksum for tool-1.2.tar.gz: ${B}`, `Invalid SHA-256: ${B}`, `Hata: SHA-256 değeri eşleşmiyor: ${B}`, `Hash uyuşmazlığı: ${B}`, `Doğrulama başarısız: ${B}`, `${B} ile ${A} eşleşmiyor`, `${B} does not match ${A}`, `Bundler found mismatched checksums.\n  tool (1.2) sha256=${A}\n    from the lockfile\n  tool (1.2) sha256=${B}\n    from the API\n`,
  ]) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong"), expectation(text).why], ["invalid", "invalid", { refused: true }], text);
});

test("a message that was copied only in part never vouches for the wrong file", () => {
  for (const [program, text] of Object.entries(MESSAGES)) for (let at = 1; at < text.length; at++) for (const part of [text.slice(0, at), text.slice(at)]) {
    // Two cuts turn the meaning round: "unexpected A" becomes "expected A", and without its title a row with two values can be anything.
    if (part.startsWith("expected commit") || (program === "a table" && !/Expected|Actual/.test(part))) continue;
    if ([A, A5, A64, M].some((right) => part.includes(right))) assert.notEqual(verdict(part, "wrong"), "match", `${program}: ${part}`);
  }
  // A value that goes on in the next line is one value, wherever it was cut.
  for (const at of [8, 32, 40, 56, 60]) {
    const cut = (hex) => `${hex.slice(0, at)}\n${hex.slice(at)}`;
    for (const text of [`Checksums differ:\n${A} (expected)\n${cut(B)} (actual)\n`, `Error: SHA256 mismatch\nExpected: ${cut(A)}\nActual: ${cut(B)}\n`]) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong")], ["match", "mismatch"], text);
    const named = `error: checksum mismatch for tool-1.2.tar.gz\nwant: ${cut(A)}\nhave: ${cut(B)}\n`;
    assert.deepEqual([verdict(named, "right"), verdict(named, "wrong") === "match"], ["match", false], named);
  }
  // The names of two products are no such words.
  for (const text of [`Client: ${A}\nServer: ${B}\n`, `a.zip: ${A}\ngot: ${B}\n`, `${A}  a.zip\nCalculated with sha256sum: ${B}  b.zip\n`]) assert.deepEqual(readText(text).entries.map(({ hex }) => hex), [A, B], text);
});

// What people write when they ask for help
const PEOPLE = [
  `I get ${B}, should be ${A}`, `they say ${A}\ni have ${B}`, `mine ${B} theirs ${A}`, `Expected ${A}\nbut mine is ${B}`, `The website lists\n${A}\nbut I'm getting\n${B}`, `Checksum according to vendor: ${A}\nChecksum after download: ${B}`, `What the site says:\n${A}\n\nWhat I get:\n${B}`, `It should be ${A} instead of ${B}`,
  `Sitede ${A} yazıyor ama benim dosyam ${B}`, `Site ${A} diyor, ben ${B} alıyorum`, `${A} olması gerekirken ${B} çıkıyor`, `${B} yerine ${A} olmalıydı`, `Beklediğim: ${A}\nBulduğum: ${B}`, `Hesapladığım değer: ${B}\nYayıncının verdiği değer: ${A}`,
  `Auf Ihrer Webseite steht ${A}, ich habe aber ${B}`, `Es sollte ${A} statt ${B} sein`, `Votre site indique ${A} mais je trouve ${B}`, `En la página pone ${A} pero yo obtengo ${B}`, `Debería ser ${A} en lugar de ${B}`, `官网写的是 ${A}，我算出来是 ${B}`, `في الموقع ${A} لكن أحصل على ${B}`,
];

test("what people write about a refused file is read as they mean it", () => {
  for (const text of PEOPLE) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong")], ["match", "mismatch"], text);
  // Nobody can tell what the other value is, so it gives no verdict.
  for (const text of [`sha256sum gives ${B} instead of the ${A} on the website`, `Why is it ${B} when the site says ${A}?`, `Bei mir kommt ${B} heraus, auf der Webseite steht ${A}`]) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong") === "match"], ["match", false], text);
});

test("a line that ends right before or behind a value changes nothing", () => {
  const HEX = /[0-9a-f]{32,128}/g, before = (text) => text.replace(HEX, (hex, at) => (at && text[at - 1] !== "\n" ? `\n${hex}` : hex)), behind = (text) => text.replace(/([0-9a-f]{32,128}["'”»)\],.;:]{0,3})[ \t]+(?=\S)/g, "$1\n");
  for (const text of [...Object.values(MESSAGES), ...NOTES, ...PEOPLE]) for (const change of [before, behind, (all) => behind(before(all))]) {
    assert.notEqual(verdict(change(text), "wrong"), "match", change(text));
    assert.notEqual(verdict(change(text), "right"), "mismatch", change(text));
  }
  // "B, expected⏎A" can mean both.
  const either = `The hash is\n${B}, expected\n${A}`;
  assert.deepEqual([verdict(either, "right"), verdict(either, "wrong")], ["invalid", "invalid"]);
  for (const text of [`The hash is\n${B}. Expected\n${A}`, `${B}\n<- mine\n${A}\n<- website`, `Die Datei hat die Prüfsumme\n${B} statt\n${A}`]) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong") === "match"], ["match", false], text);
});

test("words behind the values say what they are", () => {
  for (const text of [`${B} - mine\n${A} - website`, `${A} = website\n${B} = mine`, `${B}  mine\n${A}  website`, `${B} - what I get\n${A} - expected`, `${B} - benim dosyam\n${A} - sitedeki`, `${B} - meine Datei\n${A} - Webseite`, `${B} 我的\n${A} 官网`, `${A} expected ${B} actual`, `${B} actual ${A} expected`, `${B} mine ${A} website`, `${A}\nexpected\n${B}\nactual`]) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong")], ["match", "mismatch"], text);
  // An arrow in the next line points to the value above it.
  for (const text of [`${A}\n${B}\n<- mine`, `expected\n${A}\n${B}\n^ mine`]) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong")], ["match", "mismatch"], text);
  // In a list, the same words are names of files.
  for (const text of [`${A}  server\n${B}  client\n`, `${A}  expected\n${B}  actual\n${OTHER}  received\n`]) assert.deepEqual(readText(text).entries.map(({ hex }) => hex), [A, B, OTHER].filter((hex) => text.includes(hex)), text);
});

test("a failed check beside two values of one file never vouches for the refused one", () => {
  // The words beside these values are the programs' own. Nobody else has to know what "bundle" or "NEW" means.
  const texts = [
    `ERROR : tool-1.2.tar.gz: md5 differ\nmd5 = ${M} (source)\nmd5 = ${N} (dest)`, `Error: Update archive SHA-256 differs: archive ${B}, appcast ${A}`, `File could not be downloaded: MD5 ${N} is not ${M}`, `Chunk hash invalid. Manifest: ${A1} Chunk: ${B1}`,
    `Package tool checksum: ${B}. Index says ${A}. Mismatch.`, `sha256 of download: ${B}\nsha256 in repo: ${A}\nThey are different. Aborting.`, `Digest from server ${A}\nDigest from file ${B}\nIntegrity check failed`, `digest of the asset: sha256:${A}\ndigest of the download: sha256:${B}\nX verification failed`,
    `error: checksum of the file is ${B}, bundle says ${A}`, `=======> ERROR: Md5sum mismatch found:\nMISSING   ${M}  tool-1.2.tar.gz\nNEW       ${N}  tool-1.2.tar.gz`, `Hashes don't match.\nOffending files:\n< ${B}  tool-1.2.tar.gz\n> ${A}  tool-1.2.tar.gz`, `Info: tool.sh\n  MD5: ${N}\n  File is not valid. Remote MD5: ${M}`,
  ], ways = [(text) => text, (text) => text.replace(/^/gm, "2026-12-29T00:47:28.1234567Z "), (text) => text.replace(/\n+/g, " "), (text) => `Hi,\n\nthis is what I get:\n\n${text}\n\nWhat should I do?`];
  for (const text of texts) for (const way of ways) {
    assert.notEqual(verdict(way(text), "wrong"), "match", way(text));
    assert.notEqual(verdict(way(text), "right"), "mismatch", way(text));
  }
});

test("a program that shortens the expected value never vouches for the file it has refused", () => {
  for (const text of [`RuntimeError: invalid hash value (expected "${A.slice(0, 8)}", got "${B}")`, `Checksum mismatch: expected ${A.slice(0, 12)}…, got ${B}`, `checksum mismatch: expected "", got "${B}"`, `What does this mean?\nHash for tool (1.2) from archive tool-1.2.tar.gz not found in known hashes (was: sha256:${B})`]) assert.notEqual(verdict(text, "wrong"), "match", text);
});

test("a pasted terminal and the log of a server are read like the message itself", () => {
  const session = `$ cat SHA256SUMS\n${A}  tool-1.2.tar.gz\n$ sha256sum tool-1.2.tar.gz\n${B}  tool-1.2.tar.gz\n$ sha256sum -c SHA256SUMS\ntool-1.2.tar.gz: FAILED\n`;
  assert.deepEqual([verdict(session, "right"), verdict(session, "wrong")], ["invalid", "invalid"]);
  // The other files on the list are what they should be. The word for the failure comes in the language of the terminal.
  for (const word of ["FAILED", "FEHLSCHLAG", "ÉCHEC", "BAŞARISIZ", "失败"]) {
    const several = `$ cat SHA256SUMS\n${A}  tool-1.2.tar.gz\n${OTHER}  notes.txt\n$ sha256sum *\n${OTHER}  notes.txt\n${B}  tool-1.2.tar.gz\n$ sha256sum -c SHA256SUMS\nnotes.txt: OK\ntool-1.2.tar.gz: ${word}\n`;
    assert.deepEqual([verdict(several, "right"), verdict(several, "wrong"), verdict(several, "other", "notes.txt")], ["invalid", "invalid", "match"], word);
    assert.deepEqual([verdict(`${A}  tool\n${B}  tool\ntool: ${word}`, "right", "tool"), verdict(`${A}  tool\n${B}  tool\ntool: ${word}`, "wrong", "tool")], ["invalid", "invalid"], word);
  }
  const red = "\u001b[31m", off = "\u001b[0m", at = "2026-12-29T00:47:28.1234567Z ";
  for (const text of [`${red}error${off}: checksum mismatch\n  ${red}Expected:${off} ${A}\n  ${red}Actual:${off} ${B}`, `[31mChecksum mismatch[0m\n[31mExpected: ${A}[0m\n[31mActual: ${B}[0m`, `${at}Error: SHA256 mismatch\n${at}Expected: ${A}\n${at}  Actual: ${B}`, `${at}${B}  mine\n${at}${A}  website`]) assert.deepEqual([verdict(text, "right"), verdict(text, "wrong")], ["match", "mismatch"], text);
  const three = `${at}Checksum mismatch\n${at}first: ${A}\n${at}second: ${B}\n${at}third: ${OTHER}`;
  assert.deepEqual([verdict(three, "right"), verdict(three, "wrong")], ["invalid", "invalid"]);
});

test("a remark above or between the lines of a list takes no value away", () => {
  const above = ["The old checksums were wrong, please download the files again.", "These are the correct values, the ones from Monday were incorrect.", "# eski değerler hatalıydı, düzeltildi", "# the first list was wrong", "# corrected, the old checksum was wrong", "Die alten Prüfsummen waren falsch."];
  for (const remark of above) for (const space of ["\n", "\n\n"]) for (const lines of [`${A}  a.zip\n${B}  b.zip\n`, `SHA-256: ${A}\n`, `${A}\n`]) assert.deepEqual(readText(`${remark}${space}${lines}`).entries.map(({ hex }) => hex), [A, B].filter((hex) => lines.includes(hex)), `${remark}${space}${lines}`);
  for (const remark of ["# not the same as in version 1.1", "# 2026-12-02: the checksum of b.zip was wrong, fixed", "# checksum mismatch reported by users, fixed"]) for (const lines of [[`${A}  a.zip`, `${B}  b.zip`], [`Windows: ${A}`, `macOS: ${B}`], [`SHA256 (a.zip) = ${A}`, `SHA256 (b.zip) = ${B}`]]) assert.deepEqual(readText(lines.join(`\n${remark}\n`)).entries.map(({ hex }) => hex), [A, B], `${remark} ${lines[0].slice(0, 8)}`);
  // An error message with other words isn't a list.
  assert.equal(verdict(`Local build: ${B}\nHash mismatch!\nBuild server: ${A}`, "wrong") === "match", false);
});

test("the same words in other texts leave every value where it is", () => {
  for (const text of [
    `To verify your download, compare the calculated checksum with the expected one below.\nSHA-256: ${A}\n`,
    `Expected output:\n  ${A}  setup.exe\nIf you get something else, your download was damaged.\n`,
    `If the checksum doesn’t match, download the file again.\n\n${A}  a.zip\n${B}  b.zip\n`, `A mismatch means that the download is damaged.\n\nWindows: ${A}\nmacOS: ${B}\n`, `Instead of MD5 we now publish SHA-256 checksums:\n${A}  a.zip\n${B}  b.zip\n`,
    `İndirdiğin dosyanın değeri aşağıdakiyle eşleşmiyorsa dosyayı açma:\nWindows: ${A}\nMac: ${B}\n`,
    ...["Files that do not match these values are damaged", "Please delete files that do not match", "A wrong value means that the download is damaged", "Değerler eşleşmiyorsa dosyaları yeniden indirin", "Eşleşmeyen dosyaları kullanmayın", "Stimmt ein Wert nicht, bitte melden", "Fichiers à supprimer si l’empreinte ne correspond pas"].map((line) => `# ${line}\n${A}  a.zip\n${B}  b.zip\n`),
    `Die berechnete Prüfsumme muss mit der erwarteten übereinstimmen:\n${A}  setup.exe\n${B}  setup.dmg\n`,
    `Hesaplanan değer, beklenen değerle aynı olmalı:\n${A}  setup.exe\n${B}  setup.dmg\n`,
    `${A}  expected.txt\n${B}  actual.txt\n${OTHER}  other.txt\n`, `SHA256 (expected) = ${A}\nSHA256 (actual) = ${B}\nSHA256 (got) = ${OTHER}\n`, `${A}  tests/expected/out.json\n${B}  tests/actual/out.json\n`,
    `| File | Expected SHA-256 |\n|---|---|\n| a.zip | ${A} |\n| b.zip | ${B} |\n`, `Hi, I got the file today. The expected checksum is ${A}. Thanks!`,
    `Computed by GitHub Actions: ${A} (setup.exe)\nProvided by the vendor: ${B} (vendor.zip)\n`,
    `Version 1.1: ${A}\nVersion 1.2: ${B}\n\nHash mismatch errors are caused by proxies.\n`, `setup.exe\nSHA-256: ${A}\n\nsetup.dmg\nSHA-256: ${B}\n\nFixed: invalid checksum for setup.dmg\n`,
    `Mirrors with wrong files: none.\n\nEnglish: ${A}\nGerman: ${B}\n`, `The two checksums differ, because only the installer is signed.\nInstaller: ${A}\nPortable: ${B}\n`,
  ]) assert.deepEqual(readText(text).entries.map(({ hex }) => hex), [A, B, OTHER].filter((hex) => text.includes(hex)), text);
});

// How lists and logs name a file and its value. word: what some of them say about it
const LINES = {
  "sha256sum": (name, hex) => `${hex}  ${name}`, "sha256sum -b": (name, hex) => `${hex} *${name}`, "a tab": (name, hex) => `${hex}\t${name}`, "shasum --tag": (name, hex) => `SHA256 (${name}) = ${hex}`, openssl: (name, hex) => `SHA2-256(${name})= ${hex}`,
  "a colon": (name, hex) => `${name}: ${hex}`, JSON: (name, hex) => `"${name}": "${hex}",`, "a table": (name, hex) => `| ${name} | ${hex} |`,
};
test("what stands in the name of a file says nothing about a check", () => {
  const plain = ["LICENSE", "a.zip", "docs/read me.md"], ones = ["tests/hash-mismatch.txt", "expected.txt", "failed.log", "docs/expected-and-actual.md", "src/error.c", "hatalı-özet.txt", "falsche-prüfsumme.pdf", "校验失败.txt", "mismatch/a.txt"], blanks = ["Bad Apple.mp3", "Failed checks 2026.pdf", "yanlış fatura.pdf", "a file with a wrong name.txt"];
  const check = (names, form, write) => {
    const text = names.map((name) => write(name, digest("SHA-256", name))).join("\n");
    for (const name of names) assert.deepEqual([verdict(text, name, name.split("/").pop()), verdict(text, "changed", name.split("/").pop())], ["match", "mismatch"], `${form}: ${name}, among ${names}`);
  };
  for (const [form, write] of Object.entries(LINES)) {
    for (const name of [...ones, ...blanks]) check([...plain, name], form, write);
    check([...plain, ...ones], form, write);
  }
  // sha256sum and others write nothing but names there. So two files are enough.
  for (const form of ["sha256sum", "sha256sum -b", "shasum --tag", "openssl"]) for (const name of [...ones, "Bad Apple.mp3", "Notes on a hash mismatch.pdf"]) check(["a.zip", name], form, LINES[form]), check([name], form, LINES[form]);
  // A name without an ending, and one beside others with blanks
  const text = ["LICENSE", "README", "bin/mismatch"].map((name) => `${digest("SHA-256", name)} ${name}`).join("\n");
  assert.equal(verdict(text, "bin/mismatch", "renamed"), "match");
  check(["my tool.zip", "mismatch.txt", "a.txt", "b.txt"], "the name first", (name, hex) => `${name} ${hex}`);
  // A folder can have blanks in its name as well.
  for (const write of [(name, hex) => `${name}\t${hex}`, (name, hex) => `| ${name} | ${hex} |`]) check(["Music/Bad Company/01 Seagull.mp3", "Music/Bad Company/02.mp3", "Music/Not valid/3.mp3"], "a table", write);
  // But "2/3" and "checksum/hash" are no folders.
  for (const mark of ["2/3 BAD", "checksum/hash mismatch"]) assert.notEqual(verdict(`OK build/a.zip\t${A}\n${mark} build/tool.zip\t${B}\nOK build/notes.txt\t${OTHER}`, "wrong", "tool.zip"), "match", mark);
  // "expected.sha256" is no file in a list, but says what the value is.
  assert.deepEqual(["right", "wrong"].map((data) => verdict(`expected.sha256: ${A}\nactual.sha256: ${B}`, data)), ["match", "mismatch"]);
});

test("a line of a log which says that its file has failed vouches for nothing", () => {
  const logs = {
    "in front": (name, hex, word) => `${word && `${word} `}${name} ${hex}`, "in brackets": (name, hex, word) => `${word && `[${word}] `}${name}: ${hex}`, "behind the name": (name, hex, word) => `${name}: ${word && `${word} `}${hex}`, "behind the value": (name, hex, word) => `${name} ${hex}${word && ` ${word}`}`, "at the end": (name, hex, word) => `${hex}  ${name}${word && `: ${word}`}`,
    "before the name": (name, hex, word) => `${hex}  ${word && `${word} `}${name}`, "before the value": (name, hex, word) => `${word && `${word}: `}${hex}  ${name}`, "FreeBSD": (name, hex, word) => `SHA256 (${name}) = ${hex}${word && ` [ ${word} ]`}`, "a table": (name, hex, word) => `| ${name} | ${hex} | ${word || "✓"} |`, "a CSV file": (name, hex, word) => `${word || "OK"},${name},${hex}`,
  };
  const words = ["MISMATCH", "Failed", "BAD", "KO", "NG", "not ok", "✗", "❌", "corrupt", "does not match", "falsch", "stimmt nicht", "erreur", "ne correspond pas", "no coincide", "HATALI", "eşleşmiyor", "bozuk", "错误", "不匹配", "غير متطابق"];
  for (const [form, write] of Object.entries(logs)) for (const word of words) for (const names of [["lib.zip"], ["tool.zip", "lib.zip"], ["tool.zip", "build/lib.zip", "LICENSE.txt"], ["tool", "lib", "LICENSE"], ["my tool.zip", "my lib.zip", "my notes.txt"]]) {
    const text = names.map((name) => write(name, digest("SHA-256", name), /lib/.test(name) ? word : "")).join("\n"), failed = names.find((name) => /lib/.test(name));
    assert.notEqual(verdict(text, failed, failed.split("/").pop()), "match", `${form}: ${text}`);
    // In a list that has three files with an ending, every line is about its own one.
    if (names.length > 2 && /\./.test(names[0]) && !/ /.test(names[0]) && !/before the value/.test(form)) for (const name of ["tool.zip", "LICENSE.txt"]) assert.equal(verdict(text, name, name), "match", `${form}, ${name}: ${text}`);
  }
  // Nobody can tell whether "MISMATCH lib.zip" is a name. So it counts for a file that is called like this, and for no other.
  const text = `${A}  tool.zip\n${B}  MISMATCH lib.zip\n${OTHER}  notes.txt`;
  assert.deepEqual([["right", "tool.zip"], ["wrong", "lib.zip"], ["changed", "lib.zip"], ["wrong", "renamed.zip"], ["wrong", "MISMATCH lib.zip"], ["changed", "MISMATCH lib.zip"]].map(([data, name]) => verdict(text, data, name)), ["match", "invalid", "invalid", "invalid", "match", "mismatch"]);
  assert.equal(verdict(`MISMATCH lib.zip ${B}`, "changed", "other.zip"), "invalid", "the only line says nothing about other files");
  // The same file with two values, or twice in the list
  const many = Array.from({ length: 150 }, (_, i) => [`${digest("SHA-256", `${i}`)}  ${i}.txt`, `${digest("SHA-256", `${i}!`)}  hash mismatch with ${i}.txt`]).flat().join("\n");
  for (const twice of [`${A}  tool.zip KO\n${B}  tool.zip`, `${A}  tool.zip\n${B}  hash mismatch tool.zip`, `${A}  failed build/tool.zip\n${B}  tool.zip`, `${A}  tool.zip (KO)\n${B}  tool.zip`, `tool.zip ${A}\nmismatch tool.zip ${B}\nnotes.txt ${OTHER}`, `${A}  tool.zip\n${B}  KO see tool.zip again\n${OTHER}  notes.txt`, many.replace(digest("SHA-256", "0"), A).replace(digest("SHA-256", "0!"), B).replaceAll(" 0.txt", " tool.zip")]) assert.deepEqual(["right", "wrong"].map((data) => verdict(twice, data, "tool.zip")), ["invalid", "invalid"], twice);
  assert.deepEqual(["right", "wrong"].map((data) => verdict(`${A}  my tool.zip\n${B}  hash mismatch with my tool.zip\n${OTHER}  notes.txt`, data, "my tool.zip")), ["invalid", "invalid"]);
});

test("a text about several refused files is read like one about a single file", () => {
  const texts = {
    "one below the other": (name, right, wrong) => `Hash mismatch for ${name}\nexpected: ${right}\nactual: ${wrong}`, "only the right value": (name, right) => `FAILED ${name}\n  expected ${right}`,
    Chocolatey: (name, right, wrong) => `Error - hashes do not match. Actual value was '${wrong.toUpperCase()}'.\nERROR: Checksum for 'C:\\Temp\\${name}' did not meet '${right}' for checksum type 'sha256'.`,
    EasyBuild: (name, right) => `ERROR: Checksum verification for /tmp/${name} using ${right} failed.`, npm: (name, right, wrong) => `npm ERR! sha256-${right} integrity checksum failed when using sha256: wanted sha256-${right} but got sha256-${wrong}. (17443 bytes)`,
    "a German page": (name, right) => `Die von Ihnen berechnete Prüfsumme sollte ${right} lauten.${name === "tool.zip" ? " Weicht sie ab, wurde die Datei verändert." : ""}`,
  };
  for (const [form, write] of Object.entries(texts)) for (const between of ["\n", "\n\n"]) {
    const text = ["tool.zip", "lib.zip"].map((name) => write(name, digest("SHA-256", name), digest("SHA-256", `${name}!`))).join(between);
    for (const name of ["tool.zip", "lib.zip"]) assert.deepEqual([name, `${name}!`].map((data) => verdict(text, data, name)), ["match", "mismatch"], `${form}: ${text}`);
  }
  for (const text of [`Hash mismatch for tool.zip\nexpected: ${A}`, `The checksum for /tmp/tool.zip did not match ${A}.`, `ERROR: Checksum for 'C:\\Temp\\tool.zip' did not meet '${A}'.`, `tool.zip does not match the checksum ${A}`]) assert.deepEqual(["right", "changed"].map((data) => verdict(text, data, "tool.zip")), ["match", "mismatch"], text);
});

test("a sentence about a refused file says which value is right", () => {
  const sentences = [
    `The download is wrong, it should be ${A}`, `The download is invalid (expected ${A})`, `The checksum of tool.zip is wrong. Expected: the checksum ${A}`, `The file does not match the published checksum ${A}.`, `The file failed, the correct one is ${A}`, `The check of tool.zip failed. The right value is ${A}`,
    `The checksum of tool.zip differs from ${A}.`, `The file is different from the checksum ${A}`, `sha256(tool.zip) != ${A}`, `tool.zip doesn't match ${A}`, `Verification failed for tool.zip (${A} expected)`, `${A} is the right checksum, but my tool.zip differs.`, `The website says ${A}, my file is different.`,
    `Dosya eşleşmiyor, beklenen ${A}`, `Dosya hatalı, doğrusu ${A}`, `tool.zip bozuk. Doğru değer: SHA-256 ${A}`, `Dosya bozuk, ${A} olmalıydı.`, `Özet uyuşmuyor: ${A} bekleniyordu`, `Dosya ${A} ile eşleşmiyor.`, `İndirdiğim dosya ${A} değerinden farklı.`,
    `Die Datei ist falsch, richtig ist ${A}`, `Die Datei stimmt nicht überein mit ${A}`, `Die Datei ist beschädigt, ${A} wäre richtig.`, `Le fichier ne correspond pas à ${A}.`, `Le fichier est corrompu, ${A} attendu.`, `Selon le site ${A}, mon fichier est différent.`,
    `El archivo no coincide con ${A}.`, `Según la página es ${A}, mi archivo es distinto.`, `文件与 ${A} 不一致。`, `官网上是 ${A}，我的文件不同。`, `文件损坏，应为 ${A}。`, `بصمة tool.zip لا تطابق ${A}`,
  ];
  for (const text of sentences) assert.deepEqual(["right", "changed"].map((data) => verdict(text, data, "tool.zip")), ["match", "mismatch"], text);
  // These say nothing about the value.
  for (const text of [`tool.zip: does not match ${B}`, `does not match: ${B}  tool.zip`, `KO, server, ${B}`, `tool.zip, KO, from the website, ${B}`, `MISMATCH ${B}  tool.zip`, `| tool.zip | official | ${B} | MISMATCH |`, `MISMATCH tool.zip ${B} (official)`]) assert.notEqual(verdict(text, "wrong", "tool.zip"), "match", text);
  // The left one or the right one: This "right" isn't the opposite of wrong.
  for (const text of [`assertion \`left == right\` failed: checksum mismatch\n  left: "${A}"\n right: "${B}"`, `Checksum mismatch for tool.zip\nleft  ${A}\nright ${B}`, `Hash mismatch (left ${B}, right ${A})`]) for (const data of ["right", "wrong"]) assert.notEqual(verdict(text, data, "tool.zip"), "match", text);
});

test("what else stands in the line of such a log, and around it, changes nothing", async () => {
  const files = ["tool.zip", "lib.zip", "LICENSE"], logs = {
    "a table": (...cells) => `| ${cells.join(" | ")} |`, tabs: (...cells) => cells.join("\t"), "a colon": (name, hex, word, remark) => `${word}: ${name}  ${hex}${remark && `  ${remark}`}`, "wide blanks": (...cells) => cells.join("  "), "a CSV file": (...cells) => cells.join(","), "a dash": (name, hex, word, remark) => `${hex}  ${name}  ${word}${remark && ` - ${remark}`}`, "the word first": (name, hex, word, remark) => `${word}\t${name}\t${hex}\t${remark}`,
  };
  const remarks = ["", "downloaded again yesterday", "from the website", "official", "server 2", "should be fixed", "indirilen dosya", "heruntergeladen"], around = ["", "1 of 3 files should be downloaded again.", "Expected 3 files, found 3.", "Beklenen: 3 dosya", "Expected result: all files OK"];
  for (const [form, write] of Object.entries(logs)) for (const word of ["MISMATCH", "KO", "ERROR", "not ok", "HATALI"]) for (const names of [files, ["tool", "lib", "LICENSE"]]) for (const remark of remarks) for (const line of remark ? [""] : around) {
    const log = names.map((name, i) => write(name, digest("SHA-256", name), i === 1 ? word : "OK", remark)).join("\n");
    for (const text of line ? [`${line}\n\n${log}`, `${log}\n${line}`] : [log]) assert.notEqual(verdict(text, names[1], names[1]), "match", `${form}: ${text}`);
  }
  // Between the name and the value, one word more
  const beside = [(name, hex, word, more) => `${name}  ${more} ${hex} ${word}`, (name, hex, word, more) => `${word} ${more}  ${hex}  ${name}`, (name, hex, word, more) => `${word}; ${more}; ${name}; ${hex}`, (name, hex, word, more) => `${more}  ${hex} (${word} ${name}`];
  for (const write of beside) for (const more of ["local", "mirror", "got", "computed", "mirror got"]) for (const word of ["MISMATCH", "KO", "hash mismatch"]) for (const last of ["LICENSE", "a.txt"]) for (const only of [false, true]) {
    const text = ["tool.zip", "lib.zip", last].map((name, i) => write(name, digest("SHA-256", name), i === 1 ? word : "OK", only && i !== 1 ? "" : more)).join("\n");
    assert.notEqual(verdict(text, "lib.zip", "lib.zip"), "match", text);
    assert.equal(verdict(text, "tool.zip", "tool.zip"), "match", text);
  }
  const noted = `OK: tool.zip  ${A}\nERROR: lib.zip  ${B}  downloaded again yesterday\nOK: notes.txt  ${OTHER}`;
  assert.deepEqual([["right", "tool.zip"], ["wrong", "lib.zip"], ["other", "notes.txt"]].map(([data, name]) => verdict(noted, data, name)), ["match", "invalid", "match"]);
  // Without an ending, "tool (expected tomorrow)" isn't about the value either.
  for (const write of [(name, hex, word) => `[${word}] ${name}: ${hex} - expected tomorrow`, (name, hex, word) => `${word} ${name} ${hex} (should be fixed)`, (name, hex, word) => `${word} ${name} ${hex}${word === "OK" ? "" : " (official)"}`]) {
    const text = ["tool", "lib", "LICENSE"].map((name, i) => write(name, digest("SHA-256", name), i === 1 ? "MISMATCH" : "OK")).join("\n");
    assert.notEqual(verdict(text, "lib", "lib"), "match", text);
  }
  const columns = `OK eu mirror ${A} tool.zip\nKO eu mirror ${B} lib.zip\nOK eu mirror ${OTHER} notes.txt`;
  assert.deepEqual([["right", "tool.zip"], ["wrong", "lib.zip"], ["other", "notes.txt"]].map(([data, name]) => verdict(columns, data, name)), ["match", "invalid", "match"]);
  const bare = ["tool", "lib", "LICENSE"].map((name, i) => `${digest("SHA-256", name)}: mirror\t${name}\t${i === 1 ? "BAD" : "ok"}`).join("\n");
  assert.notEqual(verdict(bare, "lib", "lib"), "match", bare);
  const versions = `${B} (KO old lib.zip)\n${A} (OK new lib.zip)\n${OTHER} (OK notes.txt)`;
  assert.deepEqual([verdict(versions, "wrong", "old lib.zip"), verdict(versions, "right", "new lib.zip"), verdict(versions, "other", "notes.txt")], ["invalid", "match", "match"]);
  // However many files have failed, the others keep their verdict.
  const long = Array.from({ length: 900 }, (_, i) => `${digest("SHA-256", `${i}`)}  ${i}.txt  ${i % 2 ? "OK" : "MISMATCH"}`).join("\n");
  assert.deepEqual([1, 2, 898, 899].map((i) => verdict(long, `${i}`, `${i}.txt`)), ["match", "invalid", "invalid", "match"]);
  // Here the text itself says that A is the right value.
  for (const text of [`Expected checksums:\ntool.zip: ${A} KO`, `Expected:\n\ntool.zip ${A} MISMATCH`, `| File | Expected | Status |\n|---|---|---|\n| tool.zip | ${A} | MISMATCH |`, `MISMATCH tool.zip expected: ${A}`, `tool.zip: ${A} (expected), KO`, `KO official SHA-256 of tool.zip: ${A}`, `tool.zip | expected | ${A} | KO`])
    assert.deepEqual(["right", "wrong"].map((data) => verdict(text, data, "tool.zip")), ["match", "mismatch"], text);
  for (const text of [`KO official tool.zip ${B}`, `Actual checksums:\n${B}  tool.zip KO`, `Expected checksums:\n${A}  tool.zip\n\nThis computer:\n${B}  tool.zip KO`]) assert.notEqual(verdict(text, "wrong", "tool.zip"), "match", text);
  assert.notEqual(verdict(`KO official ${B} tool`, "wrong", "tool"), "match");
  // In a folder, and in a small checksum file, "MISMATCH" is no part of a path either.
  const list = readText(`${A}  tool.zip\n${B}  MISMATCH build/lib.zip\n${OTHER}  notes.txt`, "SHA256SUMS"), paths = ["tool.zip", "build/lib.zip", "notes.txt"];
  assert.deepEqual(pairWithList(list, paths.map((path) => ({ path })), { folder: true, loose: true }).filter(({ file }) => file).map(({ file, expected }) => [file.path, Boolean(expected)]), [["tool.zip", true], ["notes.txt", true], ["build/lib.zip", false]]);
  const { lists: [small] } = await separateLists({ files: [["lib.zip", "wrong"], ["lib.zip.sha256", `${B}  MISMATCH lib.zip\n`]].map(([path, content]) => ({ path, file: new File([content], path) })), dirs: [] });
  assert.deepEqual(small.entries.map(({ name }) => name), ["MISMATCH lib.zip"]);
});

test("a long message is read in a moment", () => {
  for (const unit of ["\n", "expected ", "got: ", `hash mismatch\n${A}\n`, `expected ${A} got ${B}\n`, "| expected | actual |\n", "mismatch ", "does not ", "!= ", "预期", "\t|", "(expected) "]) {
    const text = `hash mismatch: ${A}\n${unit.repeat(2 ** 18 / unit.length)}`, before = process.cpuUsage().user;
    readText(text);
    assert((process.cpuUsage().user - before) / 1000 < 1500, JSON.stringify(unit));
  }
  // One value again and again
  const again = `expected: ${A}\n${B}\n${`got: ${B}\n`.repeat(60000)}`, started = process.cpuUsage().user;
  readText(again);
  assert((process.cpuUsage().user - started) / 1000 < 4000, "the same value sixty thousand times");
  // Ten thousand files that were all refused
  const row = (i) => `| ${i}.zip | ${digest("SHA-256", `right ${i}`)} | ${digest("SHA-256", `wrong ${i}`)} |\n`, table = `| File | Expected | Actual |\n|---|---|---|\n${Array.from({ length: 10000 }, (_, i) => row(i)).join("")}`, before = process.cpuUsage().user;
  assert.deepEqual(readText(table).entries.map(({ hex }) => hex), Array.from({ length: 10000 }, (_, i) => digest("SHA-256", `right ${i}`)));
  assert((process.cpuUsage().user - before) / 1000 < 2500, "a long table");
});
