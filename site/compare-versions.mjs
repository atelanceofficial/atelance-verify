// The returned "summary" is the only part that may be exported. Text and
// JSON paths stay separate, for the on-screen comparison only.
const MAX_TEXT = 1024 * 1024;
const MAX_ROWS = 5000;
const MAX_CELLS = 4000000;
const MAX_NODES = 20000;

function linesOf(text) {
  const rows = [];
  for (const match of text.matchAll(/([^\r\n]*)(\r\n|\r|\n|$)/g)) {
    if (!match[0]) break;
    if (rows.length === MAX_ROWS) return null;
    rows.push({
      text: match[1],
      line: rows.length + 1,
      ending: { "\r\n": "CRLF", "\r": "CR", "\n": "LF", "": "EOF" }[match[2]],
    });
  }
  return rows;
}

function change(before, after, path) {
  return { kind: !before ? "added" : !after ? "removed" : "changed", before, after, path };
}

// Align lines across page boundaries, so an inserted line doesn't make the
// remainder of a document appear changed. Replace adjacent deletions and
// insertions in order. Only the unshared middle needs an LCS matrix.
export function compareLines(left, right) {
  const keys = new Map();
  const index = (row) => {
    const key = (row.ending || "") + "\0" + row.text;
    if (!keys.has(key)) keys.set(key, keys.size);
    return keys.get(key);
  };
  const a = left.map(index),
    b = right.map(index);
  let start = 0,
    m = a.length,
    n = b.length;
  while (start < m && start < n && a[start] === b[start]) start++;
  while (m > start && n > start && a[m - 1] === b[n - 1]) {
    m--;
    n--;
  }
  const width = n - start + 1;
  const cells = (m - start + 1) * width;
  if (cells > MAX_CELLS) return null;
  const lengths = new Uint16Array(cells);
  for (let i = m - 1; i >= start; i--) {
    for (let j = n - 1; j >= start; j--) {
      const k = (i - start) * width + j - start;
      lengths[k] = a[i] === b[j] ? 1 + lengths[k + width + 1] : Math.max(lengths[k + width], lengths[k + 1]);
    }
  }
  const edits = [];
  let i = start,
    j = start;
  while (i < m || j < n) {
    if (i < m && j < n && a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    let old = i,
      fresh = j;
    while ((i < m || j < n) && !(i < m && j < n && a[i] === b[j])) {
      const k = (i - start) * width + j - start;
      if (j === n || (i < m && lengths[k + width] >= lengths[k + 1])) i++;
      else j++;
    }
    while (old < i || fresh < j) {
      edits.push(change(old < i ? left[old++] : null, fresh < j ? right[fresh++] : null));
    }
  }
  return edits;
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
      if (children.has(key)) throw new RangeError("duplicate");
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
  return { text: tokens.join("") };
}

function compareFields(before, after) {
  const edits = [];
  let budget = MAX_TEXT * 2;
  function visit(a, b, path) {
    budget -= path.length;
    if (budget < 0 || edits.length > MAX_ROWS) throw new RangeError("fields");
    if (!a || !b || a.type !== b.type || a.type === "value") {
      if (a?.type !== b?.type || a?.text !== b?.text) {
        edits.push(change(fieldValue(a), fieldValue(b), path));
      }
      return;
    }
    const names = new Set([...a.children.keys(), ...b.children.keys()]);
    for (const name of names) {
      const segment =
        typeof name === "string" && /^[A-Za-z_$][\w$]*$/.test(name)
          ? "." + name
          : "[" + JSON.stringify(name) + "]";
      visit(a.children.get(name), b.children.get(name), path + segment);
    }
  }
  visit(tree(before), tree(after), "$");
  if (edits.length > MAX_ROWS) throw new RangeError("fields");
  return edits;
}

async function readVersion(file, side, { engine, hash, pdf, readText, large, onProgress, signal }) {
  let text = null,
    rows = [],
    page = 0,
    limited = false;
  const facts = await engine.inspect(file, hash, undefined, {
    signal,
    large,
    progress: (percent) => onProgress?.(percent, side),
    text(bytes, isJson) {
      limited = bytes.length > MAX_TEXT;
      // The diff budget only limits retained text. The same cancellable
      // worker used for single files can still return the file's metadata.
      if (limited) return readText ? readText(bytes, isJson, signal) : engine.readText(bytes, isJson);
      const decoded = engine.decodeText(bytes);
      text = decoded?.text ?? null;
      if (!decoded) return { format: "unknown", lines: null, json: "not_json" };
      const syntax = engine.jsonSyntax(text);
      if (!isJson && syntax.json === "invalid" && !/^\s*[[{]/.test(text)) syntax.json = "not_json";
      return { format: decoded.encoding, lines: engine.countLines(text), ...syntax };
    },
    pdf(bytes, signal) {
      return pdf(
        bytes,
        signal,
        (lines) => {
          if (limited) return;
          if (!lines || rows.length + lines.length > MAX_ROWS) {
            rows = [];
            limited = true;
            return;
          }
          page++;
          lines.forEach((text, index) => rows.push({ text, page, line: index + 1 }));
        },
        side,
      );
    },
  });
  signal?.throwIfAborted();
  const { name, size, sha256, format, pages, pages_with_text, pdf_status, lines, json, json_type } = facts;
  const info = { name, size, sha256, format };
  if (lines != null) info.lines = lines;
  if (lines != null && format !== "PDF") Object.assign(info, { json, json_type });
  if (format === "PDF") Object.assign(info, { pages, pages_with_text, pdf_status });
  if (facts.streamed) info.streamed = true;
  return { info, text, rows, limited: limited || Boolean(facts.streamed) };
}

export async function compareVersions(before, after, options) {
  const { signal } = options;
  signal?.throwIfAborted();
  const a = await readVersion(before, 0, options);
  const b = await readVersion(after, 1, options);
  signal?.throwIfAborted();
  const identical = a.info.size === b.info.size && a.info.sha256 === b.info.sha256;
  function finish(method, edits, reason = null) {
    const counts = edits ? { changed: 0, added: 0, removed: 0 } : null;
    if (edits) for (const edit of edits) counts[edit.kind]++;
    return {
      summary: { before: a.info, after: b.info, identical, method, reason, counts },
      edits: edits || [],
    };
  }
  if (identical) return finish("bytes", null);
  if (a.limited || b.limited) return finish("bytes", null, "limit");
  if (a.info.format === "PDF" || b.info.format === "PDF") {
    if (a.info.format !== b.info.format) return finish("bytes", null, "mixed");
    if ([a, b].some(({ info }) => info.pdf_status === "limit")) return finish("bytes", null, "limit");
    if ([a, b].some(({ info }) => info.pdf_status !== "ok")) return finish("bytes", null, "unavailable");
    const edits = compareLines(a.rows, b.rows);
    if (!edits) return finish("bytes", null, "limit");
    const partial = [a, b].some(({ info }) => info.pages > info.pages_with_text);
    return finish("pdf", edits, partial ? "partial" : null);
  }
  if (a.text === null || b.text === null) return finish("bytes", null, "binary");
  let fallback = null;
  if ([a, b].every(({ info }) => info.json === "valid")) {
    try {
      return finish("json", compareFields(a.text, b.text));
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      fallback = "raw";
    }
  }
  const left = linesOf(a.text),
    right = linesOf(b.text);
  const edits = left && right && compareLines(left, right);
  return edits ? finish("text", edits, fallback) : finish("bytes", null, "limit");
}

// Keep whole amounts and dates legible. A number changed from 24.500 to
// 27.900 is highlighted in full. Bound work for long or minified lines.
export function highlighted(before, after) {
  // An emoji and the mark that makes it one stay together, or the mark reads as hidden text.
  const split = (text) =>
    text.match(
      /\p{Extended_Pictographic}[\uFE0E\uFE0F]|[0-9#*]\uFE0F\u20E3|\p{N}+(?:[.,/:-]\p{N}+)*|[\p{L}\p{M}]+|\s+|./gu,
    ) || [];
  if (before.length + after.length > 4096) return null;
  const a = split(before),
    b = split(after);
  if (a.length > 160 || b.length > 160) return null;
  const rows = (tokens) => tokens.map((text) => ({ text }));
  const left = rows(a),
    right = rows(b);
  for (const edit of compareLines(left, right)) {
    if (edit.before) edit.before.mark = true;
    if (edit.after) edit.after.mark = true;
  }
  return [left, right];
}

// Only annotate full, equally labelled values. Avoid guessing a date order,
// inferring units from surrounding text, or projecting rounded JSON numbers.
function utcDay(value) {
  const iso = /^([1-9]\d{3})-(\d{2})-(\d{2})$/.exec(value);
  let year, month, day;
  if (iso) {
    year = +iso[1];
    month = +iso[2];
    day = +iso[3];
  } else {
    const words = /^(\d{1,2})\s+(\p{L}+)\s+([1-9]\d{3})$/u.exec(value);
    if (!words) return;
    const months = [
      "ocak january",
      "şubat february",
      "mart march",
      "nisan april",
      "mayıs may",
      "haziran june",
      "temmuz july",
      "ağustos august",
      "eylül september",
      "ekim october",
      "kasım november",
      "aralık december",
    ];
    year = +words[3];
    month =
      1 +
      months.findIndex((pair) =>
        pair
          .split(" ")
          .some((name) => name === words[2].toLocaleLowerCase("tr") || name === words[2].toLowerCase()),
      );
    day = +words[1];
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day)
    return date.getTime() / 86400000;
}

// Work in hundredths within Number's exact integer range. A stand-alone
// dot or comma followed by three digits can be ambiguous, so require the
// decimal separator too when thousands groups use punctuation.
function hundredths(value) {
  const match =
    /^([+-]?)(\d{1,12}|\d{1,3}(?: \d{3}){1,3}|\d{1,3}(?:\.\d{3}){1,3}(?=,)|\d{1,3}(?:,\d{3}){1,3}(?=\.))(?:[.,](\d{1,2}))?$/.exec(
      value,
    );
  if (!match) return;
  const digits = match[2].replace(/[., ]/g, "") + (match[3] || "").padEnd(2, "0");
  return Number(match[1] + digits);
}

export function delta(edit, locale) {
  if (edit.kind !== "changed") return null;
  let a = edit.before.text,
    b = edit.after.text;
  if (a.length > 160 || b.length > 160 || a === b) return null;
  let unit = "";
  if (edit.path) {
    // Compare numeric JSON values, never strings that resemble numbers.
    if (![a, b].every((value) => /^-?\d{1,12}(?:\.\d{1,2})?$/.test(value))) return null;
  } else {
    const label = (text) => text.slice(0, text.lastIndexOf(":") + 1);
    const prefix = label(a);
    if (prefix !== label(b)) return null;
    [a, b] = [a, b].map((value) => value.slice(prefix.length).trim());
    const amount = /^([+-]?\d[\d., ]*?)\s*(TL|TRY|USD|EUR|GBP|₺|€|£)$/;
    const old = amount.exec(a),
      fresh = amount.exec(b);
    if (old && fresh && old[2] === fresh[2]) {
      unit = " " + old[2];
      a = old[1];
      b = fresh[1];
    } else {
      const days = utcDay(b) - utcDay(a);
      if (!days || !Number.isFinite(days)) return null;
      return new Intl.NumberFormat(locale, {
        style: "unit",
        unit: "day",
        unitDisplay: "long",
        signDisplay: "always",
      }).format(days);
    }
  }
  const result = hundredths(b) - hundredths(a);
  if (!result || !Number.isFinite(result)) return null;
  return (
    new Intl.NumberFormat(locale, { signDisplay: "always", maximumFractionDigits: 2 }).format(result / 100) +
    unit
  );
}

export function describeEdit(edit, locale) {
  return { delta: delta(edit, locale), words: highlighted(edit.before.text, edit.after.text) };
}
