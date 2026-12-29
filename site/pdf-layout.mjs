/*
 * From loose pieces of text to the lines a person would read.
 *
 * A PDF places its pieces in any order and says nothing about lines, columns or cells, so this module
 * works with positions alone. A piece is { str, dir, axis, across, size, start, end }: axis is the
 * direction its line runs in, in degrees, across tells one line from the next, and start and end are
 * measured along the line.
 */
const DEGREE = Math.PI / 180;
const turn = (x, y, axis) => {
  const cos = Math.cos(axis * DEGREE), sin = Math.sin(axis * DEGREE);
  return [x * cos + y * sin, y * cos - x * sin];
};
const count = (text, pattern) => (text.match(pattern) || []).length;
const letters = (pieces, dir) => pieces.reduce((sum, piece) => sum + (piece.dir === dir ? count(piece.str, /\p{L}/gu) : 0), 0);

export function place({ str, dir, transform: [a, b, , , x, y], width, height }) {
  let angle = Math.atan2(b, a) / DEGREE, size = height, length = width;
  // Vertical writing runs down the page, and PDF.js gives its length as the height.
  if (dir === "ttb") [angle, size, length] = [angle - 90, width, height];
  const axis = (Math.round(angle) + 360) % 360, [start, across] = turn(x, y, axis);
  return { str, dir, axis, across, size: size || 1, start, end: start + (length || 0) };
}

const inOrder = (rows) => rows.sort((a, b) => b.axis - a.axis || b.across - a.across);

/** One row per baseline, from the top of the page to its bottom, in whatever order the PDF draws the pieces. */
export function rowsOf(pieces) {
  const rows = [];
  for (const piece of [...pieces].sort((a, b) => a.axis - b.axis || a.across - b.across)) {
    const row = rows.at(-1), tolerance = Math.max(0.3, Math.min(3, piece.size * 0.2));
    if (row?.axis === piece.axis && piece.across - row.across <= tolerance) row.pieces.push(piece);
    else rows.push({ axis: piece.axis, across: piece.across, pieces: [piece], notes: [] });
  }
  // The small figure of m² or H₂O and the mark of a footnote belong to the line they stand in.
  const largest = ({ pieces: own }) => own.reduce((most, piece) => (piece.size > most.size ? piece : most));
  return rows.filter((row, i) => {
    if (row.pieces.length > 50) return true;
    const { size, across } = largest(row), home = [rows[i - 1], rows[i + 1]].find((other) => {
      if (other?.axis !== row.axis) return false;
      const main = largest(other);
      return size <= main.size * 0.75 && Math.abs(main.across - across) < main.size / 2 &&
        row.pieces.every(({ start, end }) => other.pieces.some((own) => Math.abs(start - own.end) < own.size * 0.3 || (start > own.start && end < own.end)));
    });
    home?.pieces.push(...row.pieces);
    return !home;
  }).reverse();
}

// ---- what stands on a page without being part of its text layer ----
const split = (text) => String(text ?? "").split(/\r\n?|\n/).map((line) => line.trim()).filter(Boolean);

function fieldText({ checkBox, radioButton, pushButton, comb, exportValue, buttonValue, fieldValue, textContent, options }) {
  if (pushButton) return [];
  if (checkBox) return [exportValue != null && fieldValue === exportValue ? "☑" : "☐"];
  if (radioButton) return [buttonValue != null && fieldValue === buttonValue ? "◉" : "○"];
  const shown = comb ? [] : (textContent || []).flatMap(split);
  if (shown.length) return shown;
  // If two options have the same value, the first one counts.
  const names = new Map((options || []).map((option) => [option.exportValue, option.displayValue]).reverse());
  return [fieldValue].flat().flatMap((value) => split(names.get(value) ?? value));
}

/** Rows by the direction they run in, each from the top down. heightOf(row) tells where a row stands. */
function shelves(rows, heightOf) {
  const own = new Map();
  for (const row of rows) {
    if (!own.has(row.axis)) own.set(row.axis, []);
    own.get(row.axis).push({ row, height: heightOf(row) });
  }
  for (const shelf of own.values()) shelf.sort((a, b) => b.height - a.height);
  return own;
}
/** The rows just above and just below a height. A page can have many thousands, so it is not enough to look at one after the other. */
function around(shelf = [], height) {
  let from = 0, to = shelf.length;
  while (from < to) {
    const middle = (from + to) >> 1;
    if (shelf[middle].height > height) from = middle + 1;
    else to = middle;
  }
  return [shelf[from - 1], shelf[from]].filter(Boolean);
}

/** Puts the text of form fields and text boxes into the lines they stand in, and notes comments, crossed-out words and link addresses beside them. */
export function annotate(rows, annotations) {
  const added = [], links = new Set(), boxes = [];
  const box = ({ rect: [x1, y1, x2, y2], rotation, defaultAppearanceData }, strings) => {
    const axis = ((rotation || 0) + 360) % 360, [a, b] = [turn(x1, y1, axis), turn(x2, y2, axis)];
    const [start, end] = [a[0], b[0]].sort((p, q) => p - q), [low, high] = [a[1], b[1]].sort((p, q) => p - q);
    const size = Math.min(defaultAppearanceData?.fontSize || 12, high - low) || 12, step = Math.min(size * 1.2, (high - low) / strings.length);
    strings.forEach((str, i) => {
      const across = strings.length > 1 ? high - step * (i + 0.9) : (low + high) / 2 - size * 0.35;
      const piece = { str, dir: /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(str) ? "rtl" : "ltr", axis, across, size, start, end };
      const [from, to] = strings.length > 1 ? [across - size / 2, across + size / 2] : [low, high];
      boxes.push({ piece, axis, across, from, to, tall: to - from > 2 * size });
    });
  };
  const notes = [];
  for (const own of annotations) {
    const { subtype, contentsObj, state, overlaidText } = own, said = [], note = (kind, str) => str && said.push({ note: kind, str });
    if (subtype === "Widget") box(own, fieldText(own));
    else if (subtype === "FreeText") box(own, own.textContent?.length ? own.textContent.flatMap(split) : split(contentsObj?.str));
    else if (subtype === "Link") {
      const address = own.url || own.unsafeUrl;
      if (address && !links.has(address)) note("link", address);
      links.add(address);
    } else if (subtype !== "Popup" && !state) {
      if (subtype === "StrikeOut") note("struck", overlaidText?.replace(/\s+/gu, " ").trim());
      split(contentsObj?.str).forEach((line) => note("comment", line));
    }
    if (said.length) notes.push({ rect: own.rect, said });
  }
  // A field stands in the line of its label, or in one that another field has begun. A tall one fits into several lines, so it comes last.
  for (const last of [false, true]) {
    const lines = shelves([...rows, ...added], ({ across }) => across);
    for (const { piece, axis, across, from, to } of inOrder(boxes.filter(({ tall }) => tall === last))) {
      // From the top down, the line that was begun last is the nearest of all that were begun.
      const begun = added.at(-1), apart = (row) => Math.abs(row.across - across);
      const near = [...around(lines.get(axis), across).map(({ row }) => row), ...(begun?.axis === axis ? [begun] : [])];
      const [row] = near.filter((own) => own.across >= from && own.across <= to).sort((a, b) => apart(a) - apart(b));
      if (row) row.pieces.push(piece);
      else added.push({ axis, across, pieces: [piece], notes: [] });
    }
  }
  const all = inOrder([...rows, ...added]);
  if (notes.length && !all.length) all.push({ axis: 0, across: notes[0].rect[1], pieces: [], notes: [] });
  const marked = shelves(all, ({ across, pieces }) => across + (pieces[0]?.size || 12) / 3);
  for (const { rect: [x1, y1, x2, y2], said } of notes) {
    let row, least = Infinity;
    for (const [axis, shelf] of marked) {
      const [, height] = turn((x1 + x2) / 2, (y1 + y2) / 2, axis);
      for (const other of around(shelf, height)) {
        const distance = Math.abs(height - other.height);
        if (distance < least || !row) [row, least] = [other.row, distance];
      }
    }
    const [start] = turn(x1, y1, row.axis), [end] = turn(x2, y2, row.axis);
    for (const note of said) row.notes.push({ ...note, start: Math.min(start, end), end: Math.max(start, end) });
  }
  return all;
}

// ---- lines ----
/** Stands for a gap wider than a letter, such as the one between two cells of a table. */
export const CELL = "\u2003";

/** mirrored: the page is mostly read from right to left. That decides for lines with letters of both directions, or of none. */
export function lineText(pieces, mirrored = false) {
  const own = ["rtl", "ltr"].map((dir) => letters(pieces, dir) > 0), rtl = own[0] === own[1] ? mirrored : own[0], other = rtl ? "ltr" : "rtl";
  const line = [...pieces].sort((a, b) => (rtl ? b.start - a.start : a.start - b.start)), said = [];
  line.forEach((piece, i) => {
    const before = line[i - 1];
    if (before) {
      const [left, right] = rtl ? [piece, before] : [before, piece], gap = (right.start - left.end) / Math.min(left.size, right.size);
      // Two numbers with a gap between them are two cells. "5" and "450.00" never make an amount of 5,450.00.
      const numbers = /\p{N}\s*$/u.test(left.str) && /^\s*\p{N}/u.test(right.str);
      said.push(gap > (numbers ? 0.16 : 1) ? CELL : gap > 0.16 ? " " : "");
    }
    said.push(piece.str);
  });
  // An English name in an Arabic line runs the other way, and so does an Arabic one in an English line.
  const strong = ({ dir, str }) => dir === other && /[\p{L}\p{N}]/u.test(str), plain = ({ str }) => !/[\p{L}\p{N}]/u.test(str);
  for (let i = 0; i < line.length; i++) {
    if (!strong(line[i])) continue;
    let last = i;
    for (let j = i + 1; j < line.length && said[2 * j - 1] !== CELL && (strong(line[j]) || plain(line[j])); j++) if (strong(line[j])) last = j;
    if (last > i) said.splice(2 * i, 2 * (last - i) + 1, ...said.slice(2 * i, 2 * last + 1).reverse());
    i = last;
  }
  // Some fonts give Arabic letters in the shapes they take inside a word.
  return said.join("").replace(/[\ufb50-\ufdff\ufe70-\ufefc]+/g, (shapes) => shapes.normalize("NFKC"))
    .replace(/\s+/gu, (space) => (space.includes(CELL) ? CELL : " ")).trim();
}

// ---- columns ----
const LINES = 5; // so many lines on both sides make a column
const WIDE = 10; // and they are at least ten letters wide, unlike the numbers of a table
const NEAR = 2;
const EDGES = 40; // more edges than any page has columns

/** Cuts the rows wherever a line runs across the edge, and counts the wide pieces on both sides of it. */
function regions(rows, edge) {
  const found = [];
  let own;
  for (const row of rows) {
    if (row.cells.some(({ start, end }) => start < edge - NEAR && end > edge + NEAR)) {
      found.push({ rows: [row], left: 0, right: 0 });
      own = null;
      continue;
    }
    if (!own) found.push((own = { rows: [], left: 0, right: 0 }));
    own.rows.push(row);
    for (const { start, wide } of row.cells) if (wide) own[start < edge - NEAR ? "left" : "right"]++;
  }
  return found;
}
const sideBySide = ({ left, right }) => left >= LINES && right >= LINES;

/** The left edge that most lines share, if there is text beside it. */
function columnEdge(rows) {
  const edges = [];
  for (const { start } of rows.flatMap(({ cells }) => cells.filter(({ wide }) => wide)).sort((a, b) => a.start - b.start)) {
    const last = edges.at(-1);
    if (last && start - last.at <= NEAR) last.lines++;
    else edges.push({ at: start, lines: 1 });
  }
  // Every edge means another look at the whole page. A crafted one can have thousands, so the most common ones are tried.
  const likely = edges.filter(({ lines }) => lines >= LINES).sort((a, b) => b.lines - a.lines).slice(0, EDGES).sort((a, b) => a.at - b.at);
  let best = null, most = 0;
  for (const { at } of likely) {
    const support = regions(rows, at).filter(sideBySide).reduce((sum, { left, right }) => sum + Math.min(left, right), 0);
    if (support > most) [best, most] = [at, support];
  }
  return best;
}
function inColumns(rows, depth = 0) {
  const edge = depth < 3 ? columnEdge(rows) : null;
  if (edge === null) return rows;
  return regions(rows, edge).flatMap((region) => {
    if (!sideBySide(region)) return region.rows;
    const side = (own) => region.rows
      .map((row) => ({ ...row, cells: row.cells.filter(own), notes: row.notes.filter(own) }))
      .filter(({ cells, notes }) => cells.length || notes.length);
    return [side(({ start }) => start < edge - NEAR), side(({ start }) => start >= edge - NEAR)].flatMap((part) => inColumns(part, depth + 1));
  });
}
function cellsOf({ pieces }, flip) {
  const cells = [];
  for (const own of pieces.map((piece) => ({ piece, ...flip(piece) })).sort((a, b) => a.start - b.start)) {
    const last = cells.at(-1), { piece, start, end } = own;
    if (last && start - last.end <= Math.min(last.size, piece.size)) {
      last.pieces.push(piece);
      last.end = Math.max(last.end, end);
    } else cells.push({ start, end, size: piece.size, pieces: [piece] });
  }
  for (const cell of cells) cell.wide = cell.end - cell.start >= WIDE * cell.size;
  return cells;
}

/**
 * The lines of one page as [{ text, line, note }], read in two ways: straight across the page and, if
 * the page seems to have columns of text, one column after the other (otherwise null). Nobody can tell
 * a wide table from two columns by their positions, so the comparison tries both.
 */
export function readRows(rows) {
  const all = rows.flatMap(({ pieces }) => pieces), mirrored = letters(all, "rtl") > letters(all, "ltr");
  const write = (own) => own.flatMap(({ line, pieces, cells, notes }) => {
    const text = lineText(cells ? cells.flatMap((cell) => cell.pieces) : pieces, mirrored);
    return [...(text ? [{ text, line }] : []), ...[...notes].sort((a, b) => a.start - b.start).map(({ note, str }) => ({ text: str, line, note }))];
  });
  const numbered = rows.map((row, i) => ({ ...row, line: i + 1 }));
  // Right-to-left pages are read like their mirror image.
  const flip = mirrored ? ({ start, end }) => ({ start: -end, end: -start }) : ({ start, end }) => ({ start, end });
  const apart = numbered.map((row) => ({ ...row, cells: cellsOf(row, flip), notes: row.notes.map((note) => ({ ...note, ...flip(note) })) }));
  const columns = [...new Set(rows.map(({ axis }) => axis))].flatMap((axis) => inColumns(apart.filter((row) => row.axis === axis)));
  return { rows: write(numbered), columns: columns.length === rows.length ? null : write(columns) };
}
