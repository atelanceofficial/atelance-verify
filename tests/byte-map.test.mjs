import assert from "node:assert/strict";
import test from "node:test";
import { mapBytes } from "../site/byte-map.mjs";

const data = (n) => Uint8Array.from({ length: n }, (_, i) => (i * 31 + (i >> 8)) & 255);
const file = (bytes) => new Blob([bytes]);

test("counts differing bytes in files of equal size", async () => {
  const a = data(2_500_000), b = a.slice();
  b[7] ^= 1;
  b[1_200_001] ^= 255;
  b[2_499_999] ^= 3;
  const map = await mapBytes(file(a), file(b), { cells: 100 });
  assert.equal(map.aligned, true);
  assert.equal(map.start, 7);
  assert.equal(map.different, 3);
  assert.deepEqual(map.cells.flatMap((v, i) => (v ? [i] : [])), [0, 48, 99]);
});

test("finds an insertion and a removal between the common ends", async () => {
  const a = data(1_500_000), b = new Uint8Array(1_500_010);
  b.set(a.subarray(0, 700_000));
  b.set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 700_000);
  b.set(a.subarray(700_000), 700_010);
  const grown = await mapBytes(file(a), file(b));
  assert.equal(grown.aligned, false);
  assert.ok(grown.start >= 700_000 && grown.start < 700_010, String(grown.start));
  assert.equal(grown.start + grown.end, 1_500_000);
  assert.equal(grown.added, 10);
  assert.equal(grown.removed, 0);
  const shrunk = await mapBytes(file(b), file(a));
  assert.equal(shrunk.removed, 10);
  assert.equal(shrunk.added, 0);
});

test("handles empty, identical and wholly different input", async () => {
  const none = await mapBytes(file(new Uint8Array()), file(new Uint8Array()));
  assert.equal(none.different, 0);
  const same = await mapBytes(file(data(5000)), file(data(5000)));
  assert.equal(same.different, 0);
  assert.ok(same.cells.every((v) => v === 0));
  const fromEmpty = await mapBytes(file(new Uint8Array()), file(data(64)));
  assert.deepEqual([fromEmpty.start, fromEmpty.end, fromEmpty.removed, fromEmpty.added], [0, 0, 0, 64]);
  const other = await mapBytes(file(new Uint8Array(4096).fill(1)), file(new Uint8Array(4096).fill(2)));
  assert.equal(other.different, 4096);
  assert.ok(other.cells.every((v) => v > 0.9));
});

test("stops when cancelled", async () => {
  const stop = new AbortController();
  stop.abort();
  await assert.rejects(mapBytes(file(data(10)), file(data(10)), { signal: stop.signal }), { name: "AbortError" });
});
