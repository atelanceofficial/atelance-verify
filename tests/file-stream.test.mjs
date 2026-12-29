import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { File } from "node:buffer";
import engine from "../site/review-engine.js";
import { digestStream, inspectStream } from "../site/file-stream.mjs";
import { compareVersions } from "../site/compare-versions.mjs";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const chunk = 2 * 1024 * 1024;

test("arbitrary names, MIME hints and extensions do not restrict local inspection", async () => {
  const bytes = Uint8Array.of(0, 1, 2, 3, 4);
  for (const name of ["dosya", "ürün.ÖZEL", ".cache", "note.weird", "photo.pdf", "unknown.bin"]) {
    const file = new File([bytes], name, { type: "image/jpeg" });
    const info = await engine.inspect(file, hash);
    assert.equal(info.format, "unknown");
    assert.equal(info.sha256, hash(bytes));
    assert.equal(info.size, bytes.length);
    assert.equal(info.lines, null);
    assert.equal(info.name, name);
    assert.deepEqual(info.findings, name === "photo.pdf" ? ["signature"] : []);
  }
  const text = new File(["α\nβ"], "README");
  assert.equal((await engine.inspect(text, hash)).lines, 2);
  assert.equal((await engine.inspect(new File(["[true]"], "özel"), hash)).json, "valid");
});

test("recognize common media, archives and documents by content, without opening them", async () => {
  const samples = [
    ["RIFF\x20\0\0\0WEBP", "WebP"],
    ["RIFF\x20\0\0\0WAVE", "WAV"],
    ["RIFF\x20\0\0\0AVI ", "AVI"],
    ["\0\0\0\x18ftypheic", "HEIC"],
    ["\0\0\0\x18ftypavif", "AVIF"],
    ["\0\0\0\x18ftypqt  ", "MOV"],
    ["\0\0\0\x18ftypisom", "MP4"],
    ["\0\0\0\x18ftypM4A ", "M4A"],
    ["\x1a\x45\xdf\xa3\x42\x82\x84webm", "WebM"],
    ["II*\0", "TIFF"],
    ["fLaC\0", "FLAC"],
    ["OggS\0", "Ogg"],
    ["ID3\x03\0", "ID3"],
    ["\x37\x7a\xbc\xaf\x27\x1c", "7z"],
    ["\xfd7zXZ\0", "XZ"],
    ["Rar!\x1a\x07\0", "RAR"],
    ["\x50\x4b\x03\x04", "ZIP"],
    ["\0".repeat(257) + "ustar\0" + "00" + "\0".repeat(247), "TAR"],
    ["\0".repeat(257) + "ustar  \0" + "\0".repeat(247), "TAR"],
    ["\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1", "OLE"],
    ["SQLite format 3\0", "SQLite"],
    ["\0asm\x01\0\0\0", "WASM"],
  ];
  for (const [sample, format] of samples) {
    const data = Buffer.from(sample, "latin1");
    const info = await engine.inspect(new File([data], "unlabelled"), hash);
    assert.equal(info.format, format);
    assert.equal(info.sha256, hash(data));
    assert.equal(info.lines, null);
    assert.equal(info.text_checked, false);
  }
  for (const value of [
    "GIF file instructions",
    "MZ catalog",
    "RIFF",
    "ID3 tags",
    "fLaC notes",
    "a".repeat(257) + "ustar " + "a".repeat(256),
  ]) {
    assert.equal((await engine.inspect(new File([value], "text"), hash)).format, "UTF-8");
  }
});

test("identify PE headers spanning or following the prefix with at most one four-byte lookup", async () => {
  const data = Buffer.alloc(16384);
  data.write("MZ");
  data.writeUInt32LE(8192, 60);
  data.write("PE\0\0", 8192);
  const small = await engine.inspect(new File([data], "no-extension"), hash);
  assert.equal(small.format, "PE");
  assert.equal(small.sha256, hash(data));

  const size = engine.MAXFILE + 1;
  for (const [offset, marker, expected] of [
    [4094, "PE\0\0", "PE"],
    [8192, "PE\0\0", "PE"],
    [size - 4, "PE\0\0", "PE"],
    [8192, "abcd", "unknown"],
    [size - 3, "PE\0\0", "unknown"],
    [0xffffffff, "PE\0\0", "unknown"],
  ]) {
    const reads = [];
    data.writeUInt32LE(offset, 60);
    const input = {
      name: "sample",
      size,
      slice(start, end) {
        reads.push([start, end]);
        return new Blob([start === 0 ? data.subarray(0, end) : marker]);
      },
    };
    const info = await engine.inspect(input, hash, undefined, {
      large: async (_, tryText) => {
        assert.equal(tryText, expected === "unknown");
        return { sha256: "a".repeat(64) };
      },
    });
    assert.equal(info.format, expected);
    assert.deepEqual(
      reads,
      offset <= size - 4
        ? [
            [0, 4096],
            [offset, offset + 4],
          ]
        : [[0, 4096]],
    );
  }
});

test("streamed UTF-8 handles split CRLF, multibyte letters and incomplete trailing data", async () => {
  for (const [ending, lines] of [
    ["\r\nlast\r", 2],
    ["ğ\nş", 2],
    ["\n\n", 2],
    ["\r\n", 1],
  ]) {
    const data = Buffer.concat([Buffer.alloc(chunk - 1, 65), Buffer.from(ending)]);
    const result = await inspectStream(new File([data], "sample"), true);
    assert.deepEqual(result, { encoding: "UTF-8", lines, sha256: hash(data) });
  }
  const invalid = Buffer.concat([Buffer.alloc(chunk, 65), Buffer.from([0xc3])]);
  assert.deepEqual(await inspectStream(new File([invalid], "data"), true), { sha256: hash(invalid) });
});

test("streamed UTF-16 carries a split surrogate pair and CRLF in either byte order", async () => {
  for (const be of [true, false]) {
    for (const end of ["🙂\nŞ", "\r\nx"]) {
      const bytes = Buffer.from("\ufeff" + "a".repeat(chunk / 2 - 2) + end, "utf16le");
      if (be) bytes.swap16();
      const data = await inspectStream(new File([bytes], "sample"), true);
      assert.equal(data.encoding, be ? "UTF-16BE" : "UTF-16LE");
      assert.equal(data.lines, 2);
      assert.equal(data.sha256, hash(bytes));
    }
  }
});

test("stop a streamed read, and do not report a partial digest for truncated input", async () => {
  const abort = new AbortController();
  let reads = 0;
  const file = {
    size: chunk * 3,
    slice(start, end) {
      reads++;
      return new Blob([new Uint8Array(end - start)]);
    },
  };
  await assert.rejects(
    inspectStream(file, false, () => abort.abort(), abort.signal),
    { name: "AbortError" },
  );
  assert.equal(reads, 1);
  await assert.rejects(inspectStream({ size: 14, slice: () => new Blob(["abc"]) }, false), /unreadable/);
});

test("files above 64 MiB never require a whole buffer, even with no signature", async () => {
  const size = engine.MAXFILE + 13;
  const data = Buffer.alloc(chunk);
  const input = {
    name: "binary",
    size,
    arrayBuffer: () => assert.fail("must not load the entire file"),
    slice(start, end) {
      assert(end - start <= chunk);
      return new Blob([data.subarray(0, end - start)]);
    },
  };
  const progress = [];
  const info = await engine.inspect(input, hash, undefined, { progress: (n) => progress.push(n) });
  const reference = createHash("sha256");
  for (let n = 0; n < size; n += chunk) reference.update(data.subarray(0, Math.min(chunk, size - n)));
  assert.equal(info.sha256, reference.digest("hex"));
  assert.equal(info.format, "unknown");
  assert.equal(info.streamed, true);
  assert.equal(info.lines, null);
  assert(progress.length > 1);
  assert.equal(progress.at(-1), 100);
  assert(progress.every((n, i) => !i || n > progress[i - 1]));
});

test("a very large text in an old encoding gets the same answer as a small one", async () => {
  // Almost all of it is ASCII. The first other letter comes in the last slice, and it decides.
  const lines = Buffer.from("Tutar;1\n".repeat(chunk / 8)), slices = engine.MAXFILE / chunk, streamed = (file, legacy) => inspectStream(file, true, undefined, undefined, undefined, legacy);
  const inspect = (part, end, legacy) => engine.inspect({
    name: "liste.csv", size: engine.MAXFILE + end.length,
    arrayBuffer: () => assert.fail("must not load the entire file"),
    slice: (from, to) => new Blob([from < engine.MAXFILE ? part.subarray(0, to - from) : end]),
  }, hash, undefined, { large: (file) => streamed(file, legacy) });
  await Promise.all(Object.entries({
    "Windows-1254": "deee6765720dfd6c6b0a676fee6c", "Windows-1252": "4dfc6e6368656e0a80203130", "Windows-1256": "e3d1cdc8c70ac7e1e3cde3cf", GB18030: "d5e2cac70abec9cec4bcfe",
  }).map(async ([legacy, hex]) => {
    const end = Buffer.from(hex, "hex"), small = engine.readText(Buffer.concat([lines, end]), false, undefined, legacy), large = await inspect(lines, end, legacy);
    assert.deepEqual([large.format, large.lines, large.text_checked], [legacy, small.lines + (slices - 1) * (chunk / 8), true]);
    assert.equal(small.format, legacy);
  }));
  // Bytes that could be letters are not yet a text.
  assert.equal((await inspect(Buffer.alloc(chunk, 0xe7), Buffer.of(0xe7), "Windows-1254")).format, "unknown");
  for (const [end, legacy, encoding] of [["ş", "Windows-1254", "UTF-8"], [[0xfe], "", undefined], [[1, 0xfe], "Windows-1254", undefined], [[0x81, 0xfe], "Windows-1252", undefined], [[0xd5], "GB18030", undefined]])
    assert.equal((await streamed(new File([lines, Buffer.from(end)], "x"), legacy)).encoding, encoding, `${end} ${legacy}`);
});

test("streamed text and PDFs keep useful metadata without claiming full validation", async () => {
  const file = (prefix, name) => ({
    name,
    size: engine.MAXFILE + 1,
    slice(start, end) {
      assert.equal(start, 0);
      assert(end <= 4096);
      return new Blob([prefix.padEnd(end)]);
    },
  });
  const large = async (file, tryText) =>
    tryText ? { sha256: "1".repeat(64), encoding: "UTF-8", lines: 6 } : { sha256: "2".repeat(64) };
  const text = file("{}", "data.json");
  const pdf = file("%PDF-1.4", "report.pdf");
  const result = await compareVersions(text, pdf, { engine, hash, large, pdf: () => assert.fail("too large") });
  assert.equal(result.summary.before.json, "size_limit");
  assert.equal(result.summary.before.lines, 6);
  assert.equal(result.summary.after.pdf_status, "limit");
  assert.equal(result.summary.method, "bytes");
  assert.equal(result.summary.reason, "mixed");
  assert.equal(result.summary.counts, null);
  assert.deepEqual(result.edits, []);
  const again = async (file, tryText) => ({ ...(await large(file, tryText)), sha256: hash(file.name) });
  for (const [a, b, reason] of [[text, file("[]", "next.json"), "limit"], [pdf, file("%PDF-1.7", "next.pdf"), "unread"]])
    assert.equal((await compareVersions(a, b, { engine, hash, large: again, pdf: () => assert.fail("too large") })).summary.reason, reason);
});

test("batch selection retains its aggregate limit, independently of single-file parsing", async () => {
  const files = [{ name: "video", size: 80 * 1024 ** 2 }];
  const changed = await engine.compare(files, [{ name: "video", size: 12 }], () => assert.fail(), "files");
  assert.equal(changed.changes.length, 1);
  const tooBig = [{ name: "video", size: 300 * 1024 ** 2 }];
  await assert.rejects(
    engine.compare(tooBig, tooBig, () => assert.fail(), "files"),
    /limit/,
  );
});

test("every published algorithm agrees with OpenSSL across slice boundaries", async () => {
  const bytes = Uint8Array.from({ length: chunk + 12345 }, (_, i) => (i * 7 + (i >> 9)) & 255);
  const known = {
    MD5: "md5", "SHA-1": "sha1", "SHA-224": "sha224", "SHA-256": "sha256", "SHA-384": "sha384", "SHA-512": "sha512",
    "SHA3-256": "sha3-256", "SHA3-512": "sha3-512", BLAKE2b: "blake2b512",
  };
  const seen = [];
  const found = await digestStream(new File([bytes], "a.bin"), [...Object.keys(known), "BLAKE3"], (percent) => seen.push(percent));
  for (const [name, id] of Object.entries(known)) assert.equal(found[name], createHash(id).update(bytes).digest("hex"), name);
  assert.equal(found.BLAKE3.length, 64);
  assert.equal(seen.at(-1), 100);
  const empty = await digestStream(new File([], "empty"), ["BLAKE3", "SHA-256"]);
  assert.equal(empty.BLAKE3, "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262");
  assert.equal(empty["SHA-256"], hash(new Uint8Array()));
});
