/*
 * Finds out which lines of two versions belong together. What both have in common stays in place, so that
 * one inserted line doesn't make the rest of a document look changed.
 */

// So many times may a line be compared with another one. Beyond that, landmarks divide a long text.
const MAX_CELLS = 25000000;
const MAX_PAIRS = 100000;
const MAX_DEPTH = 8;
const MAX_STEPS = 1500;
/** What a comparison may cost. Whoever compares several lists for one result hands the same limits to all of them. */
export const budget = (cells = MAX_CELLS) => ({ cells, pairs: MAX_PAIRS });

/** Equal texts get equal numbers, which are quicker to compare. A key stands for the text of a row that has one. */
export function numbers(same) {
  const known = new Map();
  return (row) => {
    const key = `${row.note || ""}\0${same(row.key ?? row.text)}`;
    if (!known.has(key)) known.set(key, known.size);
    return known.get(key);
  };
}

// What an equal pair of lines is worth, and a line that stands where another one stood. So one equal line counts
// for much, but not for more than many lines that keep their place.
const EQUAL = 8;
const INSTEAD = 1;

/** What occurs only once on each side, in the longest series that has the same order on both: [[i, j], …] */
function landmarks(a, b) {
  const once = new Map();
  a.forEach((key, i) => once.set(key, once.has(key) ? null : { i, j: -1 }));
  b.forEach((key, j) => {
    const own = once.get(key);
    if (own) own.j = own.j === -1 ? j : -2;
  });
  const ends = [], found = [];
  for (const own of once.values()) {
    if (!own || own.j < 0) continue;
    let low = 0, high = ends.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (ends[middle].j < own.j) low = middle + 1;
      else high = middle;
    }
    own.before = ends[low - 1];
    ends[low] = own;
  }
  for (let own = ends.at(-1); own; own = own.before) found.push([own.i, own.j]);
  found.reverse();
  // A few names in common by chance would tear apart a list in which everything else has changed.
  let kept = 0, i = 0, j = 0;
  for (const [k, l] of [...found, [a.length, b.length]]) {
    kept += Math.min(k - i, l - j);
    [i, j] = [k + 1, l + 1];
  }
  return EQUAL * found.length + INSTEAD * kept < Math.min(a.length, b.length) ? [] : found;
}

/** The second "}" of one list goes with the second "}" of the other: every copy gets a number of its own. */
function copies(own) {
  const times = new Map();
  return own.map((key) => {
    const n = times.get(key) || 0;
    times.set(key, n + 1);
    return key * 2 ** 20 + n;
  });
}

/**
 * The smallest number of differences for lists of any length, as long as they differ in no more than MAX_STEPS
 * lines (Myers, 1986): [[from, to, from, to], …] or null. It needs no line that occurs only once.
 */
function few(a, b, i, m, j, n) {
  const p = m - i, q = n - j, tries = [];
  if (Math.abs(p - q) > MAX_STEPS) return null;
  for (let d = 0, last; d <= MAX_STEPS; d++, last = tries.at(-1)) {
    // How far each diagonal k gets with d differences: own[k + d + 1]
    const own = new Int32Array(2 * d + 3);
    tries.push(own);
    for (let k = -d; k <= d; k += 2) {
      let x = !d ? 0 : k === -d || (k !== d && last[k + d - 1] < last[k + d + 1]) ? last[k + d + 1] : last[k + d - 1] + 1;
      while (x < p && x - k < q && a[i + x] === b[j + x - k]) x++;
      own[k + d + 1] = x;
      if (x < p || x - k < q) continue;
      // Both ends are reached. The way back goes through the same tries.
      const found = [];
      for (let at = k; d; d--) {
        const older = tries[d - 1], down = at === -d || (at !== d && older[at + d - 1] < older[at + d + 1]);
        at += down ? 1 : -1;
        const from = older[at + d], [next] = found, place = [i + from, i + from + !down, j + from - at, j + from - at + down];
        if (next && next[0] === place[1] && next[2] === place[3]) found[0] = [place[0], next[1], place[2], next[3]];
        else found.unshift(place);
      }
      return found;
    }
  }
  return null;
}

/** Where two lists differ, from start to end: [[from, to, from, to], …] */
export function stretches(a, b, limits = budget()) {
  const found = [];
  // The matrix of the longest common subsequence finds the smallest number of differences. Its largest number is
  // eight times the shorter side, which has at most 5,000 lines.
  function matrix(start, m, first, n) {
    const width = n - first + 1, lengths = new Uint16Array((m - start + 1) * width);
    for (let i = m - 1; i >= start; i--) {
      for (let j = n - 1; j >= first; j--) {
        const k = (i - start) * width + j - first, both = lengths[k + width + 1];
        lengths[k] = a[i] === b[j] ? EQUAL + both : Math.max(INSTEAD + both, lengths[k + width], lengths[k + 1]);
      }
    }
    let i = start, j = first;
    while (i < m || j < n) {
      if (i < m && j < n && a[i] === b[j]) {
        i++;
        j++;
        continue;
      }
      const from = [i, j];
      while ((i < m || j < n) && !(i < m && j < n && a[i] === b[j])) {
        const k = (i - start) * width + j - first;
        if (i < m && j < n && lengths[k] === INSTEAD + lengths[k + width + 1]) {
          i++;
          j++;
        } else if (j === n || (i < m && lengths[k + width] >= lengths[k + 1])) i++;
        else j++;
      }
      found.push([from[0], i, from[1], j]);
    }
  }
  function search(i, m, j, n, depth) {
    while (i < m && j < n && a[i] === b[j]) {
      i++;
      j++;
    }
    while (m > i && n > j && a[m - 1] === b[n - 1]) {
      m--;
      n--;
    }
    if (i === m && j === n) return;
    const size = (m - i + 1) * (n - j + 1);
    if (size <= limits.cells) {
      limits.cells -= size;
      return matrix(i, m, j, n);
    }
    const sure = few(a, b, i, m, j, n);
    if (sure) return sure.forEach((one) => found.push(one));
    const parts = [a.slice(i, m), b.slice(j, n)];
    let own = depth < MAX_DEPTH ? landmarks(...parts) : [];
    if (!own.length && depth < MAX_DEPTH) own = landmarks(...parts.map(copies));
    if (!own.length) return void found.push([i, m, j, n]);
    let from = [i, j];
    for (const [k, l] of own) {
      search(from[0], i + k, from[1], j + l, depth + 1);
      from = [i + k + 1, j + l + 1];
    }
    search(from[0], m, from[1], n, depth + 1);
  }
  search(0, a.length, 0, b.length, 0);
  return found;
}

// How much two rows have in common, from 0 to 1, measured by what they are made of: { own: Map of how often, size }.
// A line is made of pairs of letters. Another kind of space or a character without width doesn't make it look new.
const traits = (row) => row.traits ?? letterPairs(row.text);
function letterPairs(text) {
  const own = new Map(),
    line = text.slice(0, 400).normalize("NFKC").replace(/[\p{Cf}\p{DI}]/gu, "").toLowerCase();
  for (let i = 1; i < line.length; i++) {
    const two = line.slice(i - 1, i + 1);
    own.set(two, (own.get(two) || 0) + 1);
  }
  return { own, size: Math.max(0, line.length - 1) };
}
function likeness(a, b) {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const [two, n] of a.own) shared += Math.min(n, b.own.get(two) || 0);
  return (2 * shared) / (a.size + b.size);
}
const LIKE = 0.5;
// A clause that stands in another place must resemble the old one more than that to be the same one.
const SAME = 0.8;

// What a row keeps when its price changes: the cells with a name in them, all but the numbers, or how it begins
const cells = (text) => text.split(["\u2003", "\t", ";", "|", ","].find((sign) => text.includes(sign)));
const NAMES = [
  (text) => cells(text).filter((cell) => /^\P{N}*\p{L}/u.test(cell)).join("\0"),
  (text) => text.replace(/\d[\d.,:/-]*/g, "#"),
  (text) => cells(text)[0].slice(0, 24),
];

const NONE = -1;

// How much a line says. One character of Chinese, Japanese or Korean says as much as two or three letters.
const weight = (text) => text.length + 1.5 * (text.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) || []).length;
// A line of this weight speaks for itself. A shorter one, such as "}" or "Yes", can stand in many places without having moved.
const TELLING = 20;
// A clause is a long sentence, and no row of a table.
const isClause = (text) => weight(text) >= 60 && weight(text) / cells(text).length >= TELLING;

/**
 * A block that was only added or only removed often fits in several places: "a }" and "} a" are the same change in
 * front of a "}". It goes as far down as it can, where a paragraph ends with its empty line and a function with its bracket.
 */
function settled(a, b, gaps) {
  return gaps.map(([i, m, j, n], g) => {
    const next = gaps[g + 1] || [a.length + 1, 0, b.length + 1];
    while (i === m && b[j] === b[n] && n + 1 < next[2] && n < b.length) [i, m, j, n] = [i + 1, m + 1, j + 1, n + 1];
    while (j === n && a[i] === a[m] && m + 1 < next[0] && m < a.length) [i, m, j, n] = [i + 1, m + 1, j + 1, n + 1];
    return [i, m, j, n];
  });
}

/** What has moved: [Map of a row on the left to its new place on the right, Set of these places] */
function moves(rows, a, b, gaps) {
  const to = new Map(), taken = new Set(), move = (i, j) => {
    to.set(i, j);
    taken.add(j);
  };
  // The gap that a row stands in, or 0 if it stands still
  const places = [a, b].map((own, side) => {
    const at = new Int32Array(own.length);
    gaps.forEach((gap, g) => at.fill(g + 1, gap[2 * side], gap[2 * side + 1]));
    const loose = new Map(), times = new Map();
    own.forEach((key, k) => {
      times.set(key, (times.get(key) || 0) + 1);
      if (at[k]) (loose.get(key) || loose.set(key, []).get(key)).push(k);
    });
    return { at, loose, times };
  });
  const [old, fresh] = places, moving = old.at.reduce((n, gap) => n + (gap > 0), 0);
  // The same lines, and at least half of them in another place: a list that was sorted anew. If lines only stand
  // where others stood, it must be more of them, because two answers of a form may have changed places.
  const sorted = a.length === b.length &&
    (gaps.some(([i, m, j, n]) => m - i !== n - j) ? 2 * moving >= a.length : 3 * moving >= 2 * a.length && 2 * old.times.size > a.length) &&
    [...old.loose].every(([key, own]) => fresh.loose.get(key)?.length === own.length);
  // Whether a line has only left one place and only come to the other, so that nothing has taken its place
  const alone = (i, j) => {
    const [, , from, end] = gaps[old.at[i] - 1], [start, m] = gaps[fresh.at[j] - 1];
    return from === end && start === m;
  };
  for (const [key, own] of old.loose) {
    const next = fresh.loose.get(key), { text } = rows[own[0]];
    if (!next) continue;
    const once = old.times.get(key) === 1 && fresh.times.get(key) === 1 && /[\p{L}\p{N}]{2}/u.test(text);
    if (sorted || weight(text) >= TELLING || (once && (cells(text).length > 2 || alone(own[0], next[0])))) own.slice(0, next.length).forEach((i, k) => move(i, next[k]));
  }
  // A short line moves along with the long one next to it.
  for (const step of [1, -1]) {
    for (const [i, j] of [...to]) {
      for (let k = i + step, l = j + step; old.at[k] && fresh.at[l] && a[k] === b[l] && !to.has(k) && !taken.has(l); k += step, l += step) move(k, l);
    }
  }
  return [to, taken];
}

const letters = (text) => text.replace(/\P{L}+/gu, "");

/**
 * Rows that were changed and stand in another place: [[i, j], …]. Such a pair is two values with the same id, two
 * rows of a table with the same names in them, or a clause that has got another number or a few other words.
 * found: what differs from place to place, moved: what has moved without a change
 */
function relatives(left, right, found, moved, limits) {
  const near = new Map(found.map(([, i, j]) => [i, j])), used = [new Set(), new Set()], far = [];
  const join = (i, j) => {
    used[0].add(i);
    used[1].add(j);
    if (near.get(i) !== j) far.push([i, j]);
  };
  const lost = [left, right].map((rows, side) => found.map((own) => own[1 + side]).filter((k) => k !== NONE)), [old, fresh] = lost.map((own) => new Set(own));
  const nameOf = ({ id, text }) => (id !== undefined ? id : cells(text).length > 2 ? NAMES[0](text) : isClause(text) ? letters(text) : null);
  const [there, here] = [left, right].map((rows, side) => {
    const own = new Map();
    for (const k of lost[side]) {
      const name = nameOf(rows[k]), key = `${rows[k].note || ""}\0${name}`;
      if (name) own.set(key, own.has(key) ? NONE : k); // a name that several rows have says nothing
    }
    return own;
  });
  for (const [key, i] of there) if (i !== NONE && (here.get(key) ?? NONE) !== NONE) join(i, here.get(key));
  // The heading of a clause that has moved gets another number.
  for (const [i, j] of moved) {
    for (const step of [-1, 1]) {
      for (let k = i + step, l = j + step; old.has(k) && fresh.has(l) && !used[0].has(k) && !used[1].has(l); k += step, l += step) {
        const [one, two] = [left[k], right[l]], own = letters(one.text);
        if (nameOf(one) !== null || one.note !== two.note || !own || own !== letters(two.text)) break;
        join(k, l);
      }
    }
  }

  const [ones, twos] = [left, right].map((rows, side) => lost[side].filter((k) => !used[side].has(k) && rows[k].id === undefined && isClause(rows[k].text))
    .map((k) => ({ k, note: rows[k].note, own: traits(rows[k]) })));
  if (ones.length * twos.length > limits.pairs) return far;
  limits.pairs -= ones.length * twos.length;
  const alike = [];
  for (const one of ones) {
    for (const two of twos) {
      const own = one.note === two.note ? likeness(one.own, two.own) : 0;
      if (own >= SAME) alike.push([own + (near.get(one.k) === two.k ? 0.1 : 0), one.k, two.k]); // rather the one that stands there
    }
  }
  for (const [, i, j] of alike.sort(([x], [y]) => y - x)) if (!used[0].has(i) && !used[1].has(j)) join(i, j);
  return far;
}

/**
 * Where two lists of rows { text, key, id, traits, note, … } differ: [i, j, twin, i, j, twin, …], for each difference
 * a row of the left list and a row of the right one, or NONE where a side has nothing. The twin of a row that was
 * added or removed is a row with the same text that the other side has; two rows that are the same and have only
 * moved are each other's twin. same(text) turns texts that count as equal into the same text.
 */
export function pairLines(left, right, same = (text) => text, limits = budget()) {
  const number = numbers(same), a = left.map(number), b = right.map(number), gaps = settled(a, b, stretches(a, b, limits));
  const [moved, gone] = moves(left, a, b, gaps), first = { ...limits };
  let found = inPlace(left, right, a, b, gaps, moved, gone, first);
  const far = relatives(left, right, found, moved, first);
  if (far.length) {
    // Without them, the others may belong together in another way.
    const away = [0, 1].map((side) => new Set([...(side ? gone : moved.keys()), ...far.map((own) => own[side])]));
    found = [...inPlace(left, right, a, b, gaps, ...away, limits), ...far.map(([i, j]) => [i, i, j])];
  } else Object.assign(limits, first);
  // What has left its place is listed where it was.
  for (const [i, j] of moved) found.push([i, i, j]);
  found.sort(([x], [y]) => x - y);
  const [there, here] = [a, b].map((own) => new Map(own.map((key, k) => [key, k]).reverse()));
  return found.flatMap(([, i, j]) => [i, j, i === NONE ? there.get(b[j]) ?? NONE : j === NONE ? here.get(a[i]) ?? NONE : a[i] === b[j] ? j : NONE]);
}

/** Pairs up what differs from place to place, without the rows that have left it: [[place, i, j], …] */
function inPlace(left, right, a, b, gaps, moved, gone, limits) {
  // The rows that stay, by their places in both lists
  const old = [], fresh = [], found = [];
  let last;

  const add = (i, j) => found.push([i === NONE ? last + 0.5 : (last = i), i, j]);
  const pair = (x, y) => {
    if (a[old[x]] !== b[fresh[y]]) add(old[x], fresh[y]);
    else last = old[x];
  };
  // Lines that resemble nothing pair up in their order.
  function inOrder(i, m, j, n) {
    while (i < m || j < n) {
      // A comment never turns into a line of text, nor a line into a link.
      if (i < m && j < n && left[old[i]].note === right[fresh[j]].note) pair(i++, j++);
      else if (j === n || (i < m && (!left[old[i]].note || right[fresh[j]].note))) add(old[i++], NONE);
      else add(NONE, fresh[j++]);
    }
  }
  const rowsOf = (i, m, j, n) => [old.slice(i, m).map((k) => left[k]), fresh.slice(j, n).map((k) => right[k])];
  // In a stretch that differs, a line belongs to the one it resembles most: a new clause above a changed
  // amount is an addition, not a change of the amount.
  function byLikeness(start, m, begin, n) {
    const p = m - start, q = n - begin, width = q + 1, like = new Float64Array(p * q), best = new Float64Array((p + 1) * width);
    const rows = rowsOf(start, m, begin, n), [one, two] = rows.map((own) => own.map(traits));
    for (let i = p - 1; i >= 0; i--) {
      for (let j = q - 1; j >= 0; j--) {
        const own = rows[0][i].note === rows[1][j].note ? likeness(one[i], two[j]) : 0, k = i * width + j;
        like[i * q + j] = own;
        best[k] = Math.max(best[k + width], best[k + 1], own < LIKE ? 0 : own + best[k + width + 1]);
      }
    }
    let i = 0, j = 0, from = [0, 0];
    while (i < p && j < q) {
      const own = like[i * q + j], k = i * width + j;
      if (own >= LIKE && best[k] === own + best[k + width + 1]) {
        inOrder(start + from[0], start + i, begin + from[1], begin + j);
        pair(start + i++, begin + j++);
        from = [i, j];
      } else if (best[k + width] >= best[k + 1]) i++;
      else j++;
    }
    inOrder(start + from[0], m, begin + from[1], n);
  }
  function pairUp(i, m, j, n, depth = 0) {
    const size = (m - i) * (n - j);
    if (size < 2) return inOrder(i, m, j, n);
    if (size <= limits.pairs) {
      limits.pairs -= size;
      return byLikeness(i, m, j, n);
    }
    // In a price list with thousands of new prices, the names of the goods show what belongs together.
    for (const name of depth < MAX_DEPTH ? NAMES : []) {
      const own = landmarks(...rowsOf(i, m, j, n).map((rows) => rows.map(({ id, text, note = "" }) => `${note}\0${id ?? name(text)}`)));
      if (!own.length) continue;
      let from = [i, j];
      for (const [k, l] of own) {
        pairUp(from[0], i + k, from[1], j + l, depth + 1);
        pair(i + k, j + l);
        from = [i + k + 1, j + l + 1];
      }
      return pairUp(from[0], m, from[1], n, depth + 1);
    }
    inOrder(i, m, j, n);
  }
  for (const [i, m, j, n] of gaps) {
    const from = [old.length, fresh.length];
    last = i - 1;
    for (let k = i; k < m; k++) if (!moved.has(k)) old.push(k);
    for (let l = j; l < n; l++) if (!gone.has(l)) fresh.push(l);
    pairUp(from[0], old.length, from[1], fresh.length);
  }
  return found;
}

/** The same differences as [{ kind, before, after }, …]. twin: the row that says the same elsewhere, in the other version */
export function differences(left, right, pairs) {
  return Array.from({ length: pairs.length / 3 }, (_, at) => {
    const [i, j, k] = pairs.slice(3 * at, 3 * at + 3), before = left[i] ?? null, after = right[j] ?? null;
    if (before && after) return { kind: k === NONE ? "changed" : "moved", before, after };
    return { kind: before ? "removed" : "added", before, after, ...(k !== NONE && { twin: (before ? right : left)[k] }) };
  });
}
