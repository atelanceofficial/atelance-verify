/*
 * Where two files differ, for formats whose contents cannot be shown as text.
 *
 * Files of equal size are compared position by position. When the sizes differ, everything between
 * the common start and the common end counts as changed. Only offsets and counts leave this module,
 * never the bytes themselves.
 */
const SLICE = 1024 * 1024;

async function read(file, start, end) {
  const bytes = new Uint8Array(await file.slice(start, end).arrayBuffer());
  if (bytes.length !== end - start) throw Error("unreadable");
  return bytes;
}
function firstDifference(a, b) {
  const n = Math.min(a.length, b.length), words = n >>> 2;
  const x = new Uint32Array(a.buffer, 0, words), y = new Uint32Array(b.buffer, 0, words);
  let i = 0;
  while (i < words && x[i] === y[i]) i++;
  for (i *= 4; i < n; i++) if (a[i] !== b[i]) return i;
  return -1;
}

export async function mapBytes(before, after, { cells = 96, progress, signal } = {}) {
  const small = Math.min(before.size, after.size), large = Math.max(before.size, after.size);
  const equal = before.size === after.size, map = new Float64Array(cells);
  let start = -1, different = 0;
  for (let offset = 0; offset < small; offset += SLICE) {
    signal?.throwIfAborted();
    const end = Math.min(offset + SLICE, small);
    const [a, b] = await Promise.all([read(before, offset, end), read(after, offset, end)]);
    const at = firstDifference(a, b);
    if (at >= 0) {
      if (start < 0) start = offset + at;
      if (!equal) break;
      for (let i = at; i < a.length; i++) {
        if (a[i] === b[i]) continue;
        different++;
        map[Math.floor(((offset + i) / large) * cells)]++;
      }
    }
    progress?.(Math.floor((end / small) * (equal ? 100 : 50)));
  }
  if (start < 0) start = small;
  if (equal) {
    const width = large / cells;
    return { start, end: 0, different, cells: Array.from(map, (count) => (width ? Math.min(1, count / Math.max(1, width)) : 0)), aligned: true };
  }
  // Walk back from both ends to the last difference, without crossing the common start.
  let end = 0;
  const room = small - start;
  search: while (end < room) {
    signal?.throwIfAborted();
    const step = Math.min(SLICE, room - end);
    const [a, b] = await Promise.all([
      read(before, before.size - end - step, before.size - end),
      read(after, after.size - end - step, after.size - end),
    ]);
    for (let i = step - 1; i >= 0; i--) {
      if (a[i] !== b[i]) {
        end += step - 1 - i;
        break search;
      }
    }
    end += step;
    progress?.(50 + Math.floor((end / Math.max(1, room)) * 50));
  }
  const from = start / large, to = 1 - end / large;
  return {
    start,
    end,
    // what lies between the common parts, in each version
    removed: before.size - start - end,
    added: after.size - start - end,
    cells: Array.from({ length: cells }, (_, i) => {
      const left = i / cells, right = (i + 1) / cells;
      return Math.max(0, Math.min(right, Math.max(to, from + 1 / cells)) - Math.max(left, from)) * cells;
    }),
    aligned: false,
  };
}
