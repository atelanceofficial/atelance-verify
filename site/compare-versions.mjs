import { budget, differences, numbers, pairLines, stretches } from "./align.mjs?v=4f78e06a";
import { distance, inDays, inNumbers, pieces, writing } from "./amounts.mjs?v=4ddd5260";

// The returned "summary" is the only part that may be exported. Text and
// JSON paths stay separate, for the on-screen comparison only.
const MAX_TEXT = 8 * 1024 * 1024;
const MAX_ROWS = 100000;
const MAX_NODES = 200000;
// Beyond that, a list of numbers explains nothing.
const MAX_DELTAS = 12;

// The ends of the lines are kept apart from their text. A program that saves
// a file with other line endings makes one difference, not one in every line.
const ENDINGS = { "\n": "LF", "\r\n": "CRLF", "\r": "CR" };
function linesOf(text) {
  const rows = [],
    ends = new Set();
  for (const [all, line, end] of text.matchAll(/([^\r\n]*)(\r\n|\r|\n|$)/g)) {
    if (!all) break;
    if (rows.length === MAX_ROWS) return null;
    rows.push({ text: line, line: rows.length + 1 });
    if (end) ends.add(end);
  }
  return { rows, endings: Object.keys(ENDINGS).filter((end) => ends.has(end)).map((end) => ENDINGS[end]) };
}

// Both inputs have already passed the syntax checker. Read JSON strings as
// strings and keep numeric tokens exact, including integers beyond 2^53.
// Duplicate keys and excessive nesting fall back to a plain text comparison.
function tree(text) {
  const tokens = /"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/gu;
  let token = tokens.exec(text),
    nodes = 0;
  function take() {
    const value = token[0];
    token = tokens.exec(text);
    return value;
  }
  function read(depth) {
    if (++nodes > MAX_NODES || depth > 64) throw new RangeError("tree");
    const value = take();
    if (value !== "{" && value !== "[") {
      return { type: "value", text: value[0] === '"' ? JSON.stringify(JSON.parse(value)) : value };
    }
    const array = value === "[";
    const children = new Map();
    while (token[0] !== (array ? "]" : "}")) {
      const key = array ? children.size : JSON.parse(take());
      if (children.has(key)) throw new RangeError("repeated");
      if (!array) take(); // colon
      children.set(key, read(depth + 1));
      if (token[0] === ",") take();
    }
    take();
    return { type: array ? "array" : "object", children };
  }
  return read(0);
}

// Only render complete subtrees when added, removed or replaced. Keep
// whitespace inside strings, exact number tokens and the original key order.
function fieldValue(node) {
  if (!node) return null;
  const tokens = [];
  function append(item) {
    if (item.type === "value") return tokens.push(item.text);
    const object = item.type === "object";
    tokens.push(object ? "{" : "[");
    let first = true;
    for (const [key, child] of item.children) {
      if (!first) tokens.push(",");
      first = false;
      if (object) tokens.push(JSON.stringify(key), ":");
      append(child);
    }
    tokens.push(object ? "}" : "]");
  }
  append(node);
  return tokens.join("");
}

/** Equal values get equal marks, whatever the order of their fields. */
function marked(root, known) {
  const mark = (node) => {
    let own = node.text;
    if (node.type !== "value") {
      const parts = [...node.children].map(([key, child]) => (node.type === "array" ? mark(child) : `${JSON.stringify(key)}:${mark(child)}`));
      own = node.type === "array" ? `[${parts}]` : `{${parts.sort()}}`;
    }
    if (!known.has(own)) known.set(own, String(known.size));
    return (node.mark = known.get(own));
  };
  mark(root);
  return root;
}

/** What an object or a list is made of, to see how much two of them have in common: its values with the names of their fields */
function valuesIn(root) {
  const own = new Map();
  let size = 0;
  const visit = ({ type, children, mark }, path) => {
    if (type !== "value" && children.size) return children.forEach((child, key) => visit(child, type === "array" ? path : `${path}\0${key}`));
    size++;
    own.set(`${path}\0${mark}`, (own.get(`${path}\0${mark}`) || 0) + 1);
  };
  visit(root, "");
  return { own, size };
}

// The fields that tell which item of a list is which, as long as every item has its own. A new name or title
// can be a change of the same item, another id can't.
const IDS = ["id", "_id", "uuid", "guid", "key", "sku", "code", "slug", "email", "path", "url"];
const TITLES = ["name", "title", "label"];
/** The field by which the items of both lists can be told apart, if there is one */
function idOf(lists) {
  const marks = (nodes, name) => new Set(nodes.map(({ type, children }) => (type === "object" && children.get(name)?.type === "value" ? children.get(name).mark : null)));
  return [...IDS, ...TITLES].find((name) => lists.every((nodes) => {
    const own = marks(nodes, name);
    return own.size === nodes.length && !own.has(null);
  }));
}

/** A path in the notation of JSONPath: "$.items[3].price" */
const step = (name) => (typeof name === "string" && /^[A-Za-z_$][\w$]*$/.test(name) ? "." + name : "[" + JSON.stringify(name) + "]");

/**
 * The differences between two JSON files: [path, value before, value after, other path, path, …]. A value is null
 * where a file has no such field. The other path is where the value stands in the newer file, if it isn't the same
 * place, or for an item that was added or removed, where the other file has the same one. Two values that are the
 * same have only moved.
 */
function compareFields(before, after) {
  const found = [], known = new Map(), limits = budget();
  let left = MAX_TEXT * 2, read = MAX_TEXT * 8;
  function visit(a, b, path, to) {
    left -= path.length + to.length;
    if (left < 0) throw new RangeError("fields");
    if (a.mark === b.mark) return;
    if (a.type !== b.type || a.type === "value") return void found.push(path, fieldValue(a), fieldValue(b), path === to ? null : to);
    if (a.type === "array") return items(a, b, path, to);
    for (const name of new Set([...a.children.keys(), ...b.children.keys()])) {
      const [old, fresh] = [a, b].map(({ children }) => children.get(name));
      if (old && fresh) visit(old, fresh, path + step(name), to + step(name));
      else found.push((old ? path : to) + step(name), fieldValue(old), fieldValue(fresh), null);
    }
  }
  // One new item doesn't make all the items after it look changed.
  function items(a, b, path, to) {
    const lists = [a, b].map(({ children }) => [...children.values()]), name = idOf(lists);
    const [old, fresh] = lists.map((nodes) => nodes.map((node) => {
      const id = name ? node.children.get(name).mark : null;
      let text, traits;
      return {
        key: node.mark, id, note: IDS.includes(name) ? id : "",
        get text() {
          if (text === undefined && (read -= (text = fieldValue(node)).length) < 0) throw new RangeError("fields");
          return text;
        },
        get traits() {
          return node.type === "value" ? undefined : (traits ??= valuesIn(node));
        },
      };
    }));
    const pairs = pairLines(old, fresh, undefined, limits);
    for (let at = 0; at < pairs.length; at += 3) {
      const [i, j, twin] = pairs.slice(at, at + 3);
      if (j < 0) found.push(path + step(i), old[i].text, null, twin < 0 ? null : to + step(twin));
      else if (i < 0) found.push(to + step(j), null, fresh[j].text, twin < 0 ? null : path + step(twin));
      else if (twin < 0) visit(lists[0][i], lists[1][j], path + step(i), to + step(j));
      else found.push(path + step(i), old[i].text, old[i].text, to + step(j));
    }
  }
  visit(marked(tree(before), known), marked(tree(after), known), "$", "$");
  return found;
}

const OFFICE = /\.(?:doc|dot|xls|xlt|ppt|pps|pot)[xm]?$/i;

async function readVersion(file, side, { engine, hash, pdf, office, readText, large, legacy, onProgress, signal }) {
  let text = null,
    rows = [],
    columns = null,
    page = 0,
    limited = false,
    status = null;
  const facts = await engine.inspect(file, hash, undefined, {
    signal,
    large,
    progress: (percent) => onProgress?.(percent, side),
    async text(bytes, isJson) {
      limited = bytes.length > MAX_TEXT;
      const facts = readText ? await readText(bytes, isJson, signal) : engine.readText(bytes, isJson, undefined, legacy);
      if (!limited && facts.lines != null) text = engine.decodeText(bytes, undefined, isJson ? undefined : legacy).text;
      return facts;
    },
    pdf(bytes, signal) {
      return pdf(
        bytes,
        signal,
        // One page after the other, and at the end the files inside the PDF
        (own) => {
          if (limited) return;
          if (!own || rows.length + own.rows.length > MAX_ROWS) {
            rows = [];
            columns = null;
            limited = true;
            return;
          }
          page++;
          const placed = (lines) => lines.map((row) => ({ ...row, ...(row.line && { page }) }));
          if (own.columns && !columns) columns = [...rows];
          for (const row of placed(own.rows)) rows.push(row);
          if (columns) for (const row of placed(own.columns || own.rows)) columns.push(row);
        },
        side,
      );
    },
    // Word, Excel and PowerPoint
    office: office && (async (bytes, signal) => {
      const { format, office_status, rows: own = [] } = (await office(bytes, signal)) || {};
      if (!format) return {};
      status = office_status;
      if (own.length > MAX_ROWS || own.reduce((size, { text }) => size + text.length + 1, 0) > MAX_TEXT) limited = true;
      else rows = own;
      return { format };
    }),
  });
  signal?.throwIfAborted();
  // An archive or an old container with the name of such a file, but it could not be read
  if (!status && OFFICE.test(facts.name) && /^(?:ZIP|OLE)$/.test(facts.format)) status = facts.streamed ? "limit" : "unreadable";
  const { name, size, sha256, format, pages, pages_with_text, pdf_status, lines, json, json_type } = facts;
  const info = { name, size, sha256, format, ...(status && { office_status: status }) };
  if (lines != null) info.lines = lines;
  if (lines != null && format !== "PDF") Object.assign(info, { json, json_type });
  if (format === "PDF") Object.assign(info, { pages, pages_with_text, pdf_status });
  if (facts.streamed) info.streamed = true;
  return { info, text, rows, columns, office: status, partial: facts.pdf_partial, limited: limited || Boolean(facts.streamed && lines != null) };
}

// A gap between two pieces of a PDF is no text. Whether it is wide or narrow
// makes no difference.
const GAP = "\u2003";
const narrow = (text) => text.replaceAll(GAP, " ");

// ---- the cells of a table ----
/** An amount in another column is another entry, so every cell keeps its place: [{ text, key, column }, …] */
const cellsOf = ({ text, key = text, columns }) => {
  const keys = key.split(GAP);
  return text.split(GAP).map((own, i) => ({ text: own, key: keys[i], column: columns?.[i] ?? i + 1 }));
};
const isRow = (row) => !row.note && (row.unit === "row" || Boolean(row.columns));
/** The number of a cell's column, or of the place that this column shares with one of the other version */
const placeOf = ({ sheet }, { column }, places, side) => places?.[side].get(sheet)?.get(column) ?? column;
/** All cells of a row with their places */
const keyOf = (row, places, side) => cellsOf(row).map((cell) => `${placeOf(row, cell, places, side)}\0${cell.key}`).join(GAP);

// So many rows are enough to see which column is which, and so many cells have to find their equals again before
// anybody can say that a column was inserted or removed. With more columns than that, it is a drawing and no table.
const MAX_SEEN = 200, PER_COLUMN = 3, MAX_COLUMNS = 256;
/** What each sheet holds: Map of sheet => { columns: Map of column => Map of how often, lines: Map of whole line => its columns } */
function sheetsOf(rows) {
  const sheets = new Map(), seen = new Map();
  for (const row of rows) {
    if (row.unit !== "row" || row.note) continue;
    const { columns, lines } = sheets.get(row.sheet) || sheets.set(row.sheet, { columns: new Map(), lines: new Map() }).get(row.sheet), n = seen.get(row.sheet) || 0, cells = cellsOf(row);
    seen.set(row.sheet, n + 1);
    for (const { key, column } of cells) {
      const held = columns.get(column) || columns.set(column, new Map()).get(column);
      if (n < MAX_SEEN) held.set(key, (held.get(key) || 0) + 1);
    }
    if (n < MAX_SEEN && cells.filter(({ text }) => /\p{L}/u.test(text)).length > 1) lines.set(keyOf(row), cells.map(({ column }) => column));
  }
  return sheets;
}
/**
 * Where a column was inserted or removed, the ones after it have other numbers. This finds a common place for
 * those that belong together: [Map of column => place, the same for the newer sheet], or null if none has moved.
 */
function sameColumns(left, right) {
  const [m, n] = [left, right].map(({ columns }) => Math.max(...columns.keys()));
  if (m > MAX_COLUMNS || n > MAX_COLUMNS) return null;
  const grid = () => Array.from({ length: m + 2 }, () => new Int32Array(n + 2)), like = grid(), best = grid(), places = [new Map(), new Map()];
  for (const [x, old] of left.columns) for (const [y, fresh] of right.columns) for (const [key, times] of old) like[x][y] += Math.min(times, fresh.get(key) || 0);
  for (let x = m; x; x--) for (let y = n; y; y--) best[x][y] = Math.max(like[x][y] + best[x + 1][y + 1], best[x + 1][y] - PER_COLUMN, best[x][y + 1] - PER_COLUMN);
  for (let x = 1, y = 1, place = 1; x <= m || y <= n; place++) {
    const both = x <= m && y <= n && best[x][y] === like[x][y] + best[x + 1][y + 1], old = both || y > n || (x <= m && best[x][y] === best[x + 1][y] - PER_COLUMN);
    if (old) places[0].set(x++, place);
    if (both || !old) places[1].set(y++, place);
  }
  const moved = (column) => places[0].has(column) && places[1].has(column) && places[0].get(column) !== places[1].get(column);
  if (![...places[0].keys()].some(moved)) return null;
  // The headings are still where they were. So these are entries that have changed columns.
  return [...left.lines].some(([line, columns]) => right.lines.has(line) && columns.some(moved)) ? null : places;
}
/** The same for all sheets of two versions: [Map of sheet => Map of column => place, the same for the newer version] */
function commonPlaces(versions) {
  const [old, fresh] = versions.map(sheetsOf), renamed = [...fresh.keys()].filter((sheet) => !old.has(sheet)), places = [new Map(), new Map()];
  for (const [sheet, left] of old) {
    const other = fresh.has(sheet) ? sheet : renamed.shift(), own = other !== undefined && sameColumns(left, fresh.get(other));
    if (own) [sheet, other].forEach((title, side) => places[side].set(title, own[side]));
  }
  return places;
}
/** Two versions of a row, with a dash for an empty cell where the other one has something */
function laid(edit, places) {
  const own = [edit.before, edit.after];
  if (edit.kind !== "changed" || own.some(({ note }) => note) || !own.some(isRow)) return edit;
  const sides = own.map((row, side) => new Map(cellsOf(row).map((cell) => [placeOf(row, cell, places, side), cell]))), all = [...new Set(sides.flatMap((cells) => [...cells.keys()]))].sort((x, y) => x - y);
  if (sides.every(({ size }) => size === all.length)) return edit;
  const [before, after] = own.map((row, side) => {
    const cells = all.map((place) => sides[side].get(place) || { text: "\u2013", key: "" });
    return { ...row, text: cells.map(({ text }) => text).join(GAP), ...(row.key !== undefined && { key: cells.map(({ key }) => key).join(GAP) }) };
  });
  return { ...edit, before, after };
}

/** Enough text to see how the amounts and dates of two files are written, and first of all where they differ */
function* sample(lists, pairs) {
  let left = 400000;
  const part = (row) => {
    left -= row.text.length;
    return row.text.slice(0, 40000);
  };
  for (let k = 0; k < pairs.length && left > 0; k++) if (k % 3 < 2 && pairs[k] >= 0) yield part(lists[k % 3][pairs[k]]);
  for (const row of lists.flat()) {
    if (left <= 0) return;
    yield part(row);
  }
}

/**
 * The slow part of a comparison, which a worker can do. It gets two texts, or lists of rows that have been
 * read already. The answer names rows by their numbers, because the page has to unpack it:
 * { pairs, written, best, places }, for JSON { fields }, or { limit } if there are too many lines.
 */
export function search({ texts, json, readings }) {
  let raw = null;
  if (json) {
    try {
      return { fields: compareFields(...texts) };
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      raw = error.message === "repeated" ? "repeated" : "raw";
    }
  }
  if (texts) {
    const own = texts.map(linesOf);
    if (own.includes(null)) return { limit: true };
    readings = [own.map(({ rows }) => rows)];
  }
  let places = null;
  if (!texts && readings[0].some((rows) => rows.some(isRow))) {
    places = commonPlaces(readings[0]);
    readings = [readings[0].map((rows, side) => rows.map((row) => (isRow(row) ? { ...row, key: keyOf(row, places, side) } : row)))];
  }
  // A page is read straight across and, if it seems to have columns, column by
  // column. The reading with fewer differences is the one that fits the page.
  let best = 0, pairs = null;
  readings.forEach(([left, right], i) => {
    const own = pairLines(left, right, texts ? undefined : narrow);
    if (pairs && own.length >= pairs.length) return;
    pairs = own;
    best = i;
  });
  return { pairs: Int32Array.from(pairs), best, places, raw, written: writing(sample(readings[best], pairs)) };
}

export async function compareVersions(before, after, options) {
  const { signal } = options;
  signal?.throwIfAborted();
  const a = await readVersion(before, 0, options);
  const b = await readVersion(after, 1, options);
  signal?.throwIfAborted();
  const identical = a.info.size === b.info.size && a.info.sha256 === b.info.sha256;
  function finish(method, edits, reason = null, written) {
    // An empty file has no format of its own, and only a document can be saved in another one.
    if (reason === "mixed" && !(a.info.size && b.info.size)) reason = "empty";
    if (reason === "mixed" && ![a, b].every(({ info, office }) => office || info.format === "PDF" || info.lines != null)) reason = "oneBinary";
    const counts = edits ? { changed: 0, added: 0, removed: 0, moved: 0 } : null;
    if (edits) for (const edit of edits) counts[edit.kind]++;
    return { summary: { before: a.info, after: b.info, identical, method, reason, counts }, edits: edits || [], written };
  }
  const look = async (task) => {
    const found = await (options.search || search)(task, signal);
    signal?.throwIfAborted();
    return found;
  };
  if (identical) return finish("bytes", null);
  if (a.info.format === "PDF" || b.info.format === "PDF") {
    if (a.info.format !== b.info.format) return finish("bytes", null, "mixed");
    if ([a, b].some(({ info }) => info.pdf_status !== "ok")) return finish("bytes", null, "unread");
    if (a.limited || b.limited) return finish("bytes", null, "limit");
    const readings = [[a.rows, b.rows]];
    if (a.columns || b.columns) readings.push([a.columns || a.rows, b.columns || b.rows]);
    const { pairs, best, written } = await look({ readings });
    return finish("pdf", differences(...readings[best], pairs), a.partial || b.partial ? "partial" : null, written);
  }
  if (a.office || b.office) {
    const states = [a.office, b.office];
    if (states.includes(null)) return finish("bytes", null, "mixed");
    if (states.some((state) => state !== "ok")) return finish("bytes", null, "unread");
    if (a.limited || b.limited) return finish("bytes", null, "limit");
    if (!a.rows.length && !b.rows.length) {
      for (const { info } of [a, b]) info.office_status = "no_text";
      return finish("bytes", null, "unread");
    }
    if (a.info.format !== b.info.format) return finish("bytes", null, "mixed");
    const { pairs, places, written } = await look({ readings: [[a.rows, b.rows]] });
    return finish(a.info.format.toLowerCase(), differences(a.rows, b.rows, pairs).map((edit) => laid(edit, places)), null, written);
  }
  const words = [a, b].map(({ info }) => info.lines != null);
  if (words[0] !== words[1]) return finish("bytes", null, "mixed");
  if (!words[0]) return finish("bytes", null, "binary");
  if (a.limited || b.limited) return finish("bytes", null, "limit");
  const { fields, pairs, raw, limit, written } = await look({ texts: [a.text, b.text], json: [a, b].every(({ info }) => info.json === "valid") });
  if (limit) return finish("bytes", null, "limit");
  if (fields) {
    const edits = Array.from({ length: fields.length / 4 }, (_, i) => {
      const [path, old, fresh, to] = fields.slice(4 * i, 4 * i + 4), [before, after] = [old, fresh].map((text) => (text === null ? null : { text }));
      const kind = !before ? "added" : !after ? "removed" : old === fresh ? "moved" : "changed";
      return { kind, before, after, path, ...(to && (before && after ? { to } : { twin: { path: to } })) };
    });
    return finish("json", edits);
  }
  const [left, right] = [a, b].map(({ text }) => linesOf(text));
  a.info.line_endings = left.endings;
  b.info.line_endings = right.endings;
  const result = finish("text", differences(left.rows, right.rows, pairs), raw, written);
  if (!result.edits.length && onlyEndings(a, b)) result.summary.only_line_endings = true;
  return result;
}
/** True if two files are the same down to the last byte once their lines end alike. */
function onlyEndings(a, b) {
  const [one, two] = [a, b].map(({ text }) => text.replace(/\r\n?/g, "\n")), unit = /^UTF-16/.test(a.info.format) ? 2 : 1;
  // A mark at the start of a file is no part of its text, but of its size.
  return one === two && a.info.format === b.info.format && b.info.size - a.info.size === unit * (b.text.length - a.text.length);
}

// Keep whole amounts and dates legible. A number changed from 24.500 to
// 27.900 is highlighted in full, and so is one written as 24 500, or the
// SHA-256 of an attachment. An emoji stays whole, and whatever only changes the
// character before it stays with that one, as a thin blank does with its dash and a
// Persian ending with its number. Bound work for long or minified lines.
const WORDS = /(?:[0-9a-f]{64}(?![\p{L}\p{N}])|\p{N}{1,3}(?:[ \u00a0\u202f]\p{N}{3})+(?!\p{N})(?:[.,]\p{N}+)?|\p{N}+(?:[.,/:'’-]\p{N}+)*|\p{RI}{2}|\p{ExtPict}(?:[\p{M}\p{EMod}\u{e0020}-\u{e007f}]|\u200d\p{ExtPict})*|[\p{L}\p{M}\u200c\u200d]+|\u200a?[\u2012-\u2015\u2018-\u201d]\u200a?|(?:(?!\u200a[\u2012-\u2015\u2018-\u201d])\s)+|.)(?:\u200c[\u0620-\u06ff][\p{L}\p{M}\u200c\u200d]*|[\p{M}\u180e\u200b-\u200d])*/gu;
const MAX_MARKS = 1000000, MAX_LETTERS = 2 * 1024 * 1024;
// Never part of a word, a number or an emoji, so it is always a word of its own, together with what changes it
const SIGN = /[^\p{L}\p{M}\p{N}\p{Cf}\p{Cs}\p{ExtPict}\s.,/:'’-]/u, CLINGS = /[\p{M}\u180e\u200a-\u200d\udb40]/u;
// Letters of other alphabets that look like Latin ones, each above its double
const TWINS = ["\u0430\u0410\u0412\u0435\u0415\u0455\u0405\u0456\u0406\u0458\u0408\u041a\u041c\u041d\u041e\u043e\u0420\u0440\u0421\u0441\u0422\u0425\u0445\u0423\u0443\u0501\u0391\u0392\u0395\u0396\u0397\u0399\u039a\u039c\u039d\u039f\u03bf\u03a1\u03a4\u03a5\u03a7\u03bd", "aABeEsSiIjJKMHOoPpCcTXxYydABEZHIKMNOoPTYXv"];
const look = (text) => text.replace(/[\p{Cf}\p{DI}\u200a]/gu, "").normalize("NFKC").replace(/\u2010/g, "-").replace(/\u201a/g, ",").replace(/[\u0370-\u03ff\u0400-\u052f]/g, (letter) => TWINS[1][TWINS[0].indexOf(letter)] ?? letter);

/** How many letters two texts have in common at the beginning and at the end, without cutting through a word */
function common(a, b) {
  const most = Math.min(a.length, b.length);
  let start = 0, end = 0;
  while (start < most && a[start] === b[start]) start++;
  while (start && (!SIGN.test(a[start - 1]) || CLINGS.test(a[start] ?? "") || CLINGS.test(b[start] ?? ""))) start--;
  while (end < most - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  while (end && (!SIGN.test(a[a.length - end]) || [a, b].some((text) => text[text.length - end - 1] === "\u200a"))) end--;
  return [start, end];
}

/**
 * Both texts in pieces of [{ text, mark }]. mark is true where they differ, and "twin" where they differ
 * although they look the same. Null means that too much of them differs. room: what several texts may take together
 */
export function highlighted(before, after, same = (text) => text, room = { letters: MAX_LETTERS }) {
  // An invoice as XML can be a single line of many pages, with one price that has changed.
  const [start, end] = common(before, after), inner = [before, after].map((text) => text.slice(start, text.length - end));
  const letters = inner[0].length + inner[1].length;
  if (letters > room.letters) return null;
  room.letters -= letters;
  const sides = inner.map((text) => (text.match(WORDS) || []).map((word) => ({ text: word })));
  const number = numbers(same);
  for (const [i, m, j, n] of stretches(sides[0].map(number), sides[1].map(number), budget(MAX_MARKS))) {
    const parts = [sides[0].slice(i, m), sides[1].slice(j, n)],
      [a, b] = parts.map((own) => own.map(({ text }) => text).join("")), mark = a && b && look(a) === look(b) ? "twin" : true;
    for (const word of parts.flat()) word.mark = mark;
  }
  for (const words of sides) {
    if (start) words.unshift({ text: before.slice(0, start) });
    if (end) words.push({ text: before.slice(-end) });
  }
  // "30 November" and "15 December" are one change each, with the space in the middle.
  return sides.map((words) => words.reduce((joined, word, i) => {
    if (!word.mark && /^\s+$/u.test(word.text) && words[i - 1]?.mark === true && words[i + 1]?.mark === true) word = { ...word, mark: true };
    const last = joined.at(-1);
    if (last && last.mark === word.mark) last.text += word.text;
    else joined.push({ ...word });
    return joined;
  }, []));
}

/** How far apart two exact numbers are, counted in their last digit: 1234567.12 and 1234567.15 are 0.03 apart, not 0.0299999998. */
function apart(from, to) {
  const parts = [from, to].map((own) => own.split(".")), digits = Math.max(...parts.map(([, rest = ""]) => rest.length));
  const [a, b] = parts.map(([whole, rest = ""]) => BigInt(whole + rest.padEnd(digits, "0"))), own = Number(b - a);
  return Math.abs(own) < 1e15 ? own / 10 ** digits : 0;
}
/** The number in a cell that is known exactly, with whatever its format puts around it. */
function cellNumbers([a, b], [from, to], locale) {
  const parts = [a, b].map((text) => /^[+\-−]?([^\d\s.,'’]*)\s?[\d.,'’\s]*\d\s?([^\d\s]*)$/.exec(text));
  // Neither "10%" and "15%" nor "00007" and "00008" have a difference that anyone would write like this.
  if (parts.some((own, i) => !own || own[1] !== parts[0][1] || own[2] !== parts[0][2] || /%/.test(own[0]) || /^0\d/.test([a, b][i]))) return null;
  const point = new Intl.NumberFormat(locale).format(1.5)[1], decimals = [a, b].map((text) => /^\d*/.exec(text.split(point)[1] || "")[0].length);
  return inNumbers(apart(from, to), locale, parts[0][1], parts[0][2], Math.max(...decimals));
}
/** The last words before an amount: "Net: 500 TL" and "Gross: 700 TL" are two different things. */
function wordsBefore(own, at) {
  const words = [];
  for (let i = at - 1; i >= 0 && words.length < 4 && !/^[\0.,;!?()]/.test(own[i].key); i--) words.push(own[i].key);
  return words.join("\0");
}
const beside = (own, at) => `${own[at + 1]?.key}\0${wordsBefore(own, at)}`;
const isAmount = ({ key }) => key[0] === "\0";
/** In a mere list of amounts, or where one line has more of them, the same amount in both lines is the same entry. */
function withoutLabels(sides) {
  const [old, fresh] = sides.map((own) => own.flatMap((piece, at) => (isAmount(piece) ? [{ piece, bare: !wordsBefore(own, at) }] : [])));
  const same = new Set(fresh.map(({ piece }) => piece.text)), all = [...old, ...fresh], shared = old.filter(({ piece }) => same.has(piece.text)).map(({ piece }) => piece.text);
  for (const text of shared) {
    const own = all.filter(({ piece }) => piece.text === text);
    if (old.length !== fresh.length || own.some(({ bare }) => bare)) for (const { piece } of own) piece.key = text;
  }
}
/** How far apart the amounts and dates of two texts are that stand between the same words */
function distances(a, b, locale, written) {
  const sides = [a, b].map(pieces), number = numbers((text) => text);
  if (!sides[0].some(isAmount)) return [];
  withoutLabels(sides);
  const [left, right] = sides.map((own) => own.map(({ key }) => number({ text: key }))), own = [];
  let i = 0, j = 0;
  for (const [from, m, start, n] of [...stretches(left, right, budget(MAX_MARKS)), [left.length, 0, right.length, 0]]) {
    for (; i < from && j < start; i++, j++) {
      const [old, fresh] = [sides[0][i], sides[1][j]];
      if (isAmount(old) && old.text !== fresh.text && beside(sides[0], i) === beside(sides[1], j)) own.push(distance(old, fresh, locale, written));
    }
    [i, j] = [m, n];
  }
  return own;
}

const EXACT = /^-?\d{1,15}(?:\.\d{1,10})?$/;
/**
 * How far amounts and dates have moved, in the order of the line: ["+8.000 TL", "+7 gün"]. In a row of a
 * table, every cell is compared with the same cell of the other version.
 */
export function deltas({ kind, path, before, after }, locale, written) {
  if (kind !== "changed" || before.text.length + after.text.length > 40000) return [];
  // A number of a JSON file is exact, a text that looks like one is not.
  if (path) return [before, after].every(({ text }) => EXACT.test(text)) ? [inNumbers(apart(before.text, after.text))].filter(Boolean) : [];
  const split = (text) => (before.page || before.unit ? text.split("\u2003") : [text]);
  const texts = [before, after].map(({ text }) => split(text)), keys = [before, after].map(({ text, key = text }) => split(key));
  if (texts[0].length !== texts[1].length) return [];
  const own = texts[0].flatMap((a, i) => {
    const b = texts[1][i], exact = [keys[0][i], keys[1][i]].map((key) => key.split("\0")[0]);
    if (a === b) return [];
    if (before.key === undefined || !exact.every((key) => EXACT.test(key))) return distances(a, b, locale, written);
    // A cell of Excel knows its number, however it is written.
    return [a, b].map(pieces).every((own) => own.length === 1 && own[0].days) ? inDays(exact[1] - exact[0], locale) : cellNumbers([a, b], exact, locale);
  }).filter(Boolean);
  return own.length > MAX_DELTAS ? [] : own;
}

/** room: { letters } for all the differences that are described at once. They must not hold up the page. */
export function describeEdit(edit, locale, written, room) {
  return { deltas: deltas(edit, locale, written), words: highlighted(edit.before.text, edit.after.text, edit.before.page || edit.before.unit ? narrow : undefined, room) };
}

if (typeof DedicatedWorkerGlobalScope !== "undefined" && self instanceof DedicatedWorkerGlobalScope) {
  self.onmessage = ({ data }) => {
    const result = search(data);
    self.postMessage({ result }, result.pairs ? [result.pairs.buffer] : []);
  };
}
