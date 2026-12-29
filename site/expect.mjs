/*
 * What a file should be, and whether it is.
 *
 * An expectation is whatever somebody has given: a pasted value, a verification link, one or more lists, or the
 * reports this page has saved. A report says what its file was at that time, or what it should have been (wanted).
 * judge() is a pure function. When it needs a digest nobody has computed yet, it says which.
 *
 * If a file has several values, the strongest algorithm decides. Anybody can make two files with the
 * same MD5, so an MD5 that fits must never outvote a SHA-256 that doesn't.
 */
import { base, decisive, distance, filesNamed, isSigned, leaders, means, rank, strongest, valuesFor, WEAK } from "./checksum.mjs?v=36480407";
import { readText, withoutFailures } from "./saved-report.mjs?v=4e42492e";

const NEAR = 4;

/**
 * Of digits on two lines, only the likelier reading. Two lines of 32 digits are one SHA-256 rather than two MD5
 * values, but two lines of 64 digits are rather two SHA-256 values than one SHA-512.
 */
function likelier(pool) {
  const [lead] = [...pool].sort((a, b) => rank(a) - rank(b));
  return lead?.joined ? [lead] : pool.filter(({ joined }) => !joined);
}
/** How many values decide, and what the first of them is */
function weigh(entries) {
  const pool = likelier(decisive(entries)), [lead] = pool;
  return { values: pool.length, algorithm: lead?.algorithms[0], hex: pool.length === 1 ? lead.hex : "" };
}
/**
 * kind     "empty", "invalid" (see why), "value" for the file at hand, "list" for several files
 * values   how many values decide about the file at hand, algorithm: what they are, hex: the digits of a single one
 * files    how many files are named, saved: all of it comes from saved reports
 * open     digits in the text that nobody can tell the meaning of
 * used     set by a report whose file has matched. A value is good for one file.
 */
function shape({ entries, damaged, why, saved = false, open = [] }, rest) {
  const files = filesNamed({ entries, damaged }).size, kind = entries.length ? (files > 1 ? "list" : "value") : rest.text.trim() ? "invalid" : "empty";
  return { ...rest, entries, damaged, files, saved, open, kind, ...weigh(entries), ...(kind === "invalid" && { why }) };
}
/** The text is kept as it came, because the field shows it. */
export const expectation = (text) => shape(readText(text), { text, source: "typed", listName: "", signed: isSigned(text) });
/** hash: the end of the address, so that the address can carry it again. */
export const fromLink = ({ sha256, size, name }, hash) => shape(
  { entries: [{ hex: sha256, algorithms: ["SHA-256"], ...(name && { name }), ...(size !== null && { size }) }], damaged: [] },
  { text: sha256, source: "link", listName: "", signed: false, hash });
const few = (names) => (names.length < 4 ? names.join(", ") : `${names.slice(0, 2).join(", ")} (+${names.length - 2})`);
const from = (name, lines) => lines.map((line) => ({ ...line, from: name }));
/** Lists and saved reports that came as files. Several of them count as one, but every line knows which one it is from. lists: [{ name, text, file, entries, damaged, why, saved, failures }] */
export const fromLists = (lists) => shape({
  entries: withoutFailures(lists.flatMap(({ name, entries }) => from(name, entries)), lists.flatMap(({ failures = [] }) => failures)),
  damaged: lists.flatMap(({ name, damaged }) => from(name, damaged)),
  why: lists[0].why,
  open: lists.flatMap(({ open = [] }) => open),
  saved: lists.every(({ saved }) => saved),
}, { text: lists.map(({ text }) => text).join("\n"), source: "list", listName: few(lists.map(({ name }) => name)), signed: lists.some(({ text }) => isSigned(text)), lists: lists.map(({ file }) => file) });
/**
 * The names of the lists that decide. If SHA256SUMS decides about a file, nobody has looked at its value in MD5SUMS,
 * so the page must not claim it. rows: the entries of each file
 */
export function decidedBy({ damaged = [], listName }, rows) {
  const names = new Set([...rows.flatMap(strongest), ...damaged].map((line) => line.from));
  names.delete(undefined);
  return few([...names]) || listName;
}
/**
 * What a list says about one of its rows. The opened file has to get the same answer as the row did.
 * apart: the name of a file that the list doesn't name, or names differently. Only the contents of such a file count,
 * because the list can have a file with the same name in another folder.
 */
export function lineOf(list, { expected, damaged, renamed, state, file }) {
  const own = { ...list, source: "list", used: false };
  if (damaged) return { ...own, entries: [], files: 1, kind: "invalid" };
  const line = expected ? { ...own, entries: expected, damaged: [], files: 1, kind: "value", ...weigh(expected) } : own;
  return !expected || (renamed && state === "match" && !means(renamed, file.name)) ? { ...line, apart: file?.name } : line;
}
const isApart = ({ apart }, fileName) => apart !== undefined && apart === fileName;
const valuesOf = (expected, fileName) => (isApart(expected, fileName) ? { listed: false, entries: [] } : valuesFor(expected, fileName));

/**
 * Looks for a file among values: { hit, algorithm }, or { pending: algorithms still to compute, tried }, or
 * { best }, the value to show beside the file's own. accept(entry) can refuse a hit. last: nothing more is computed.
 */
function seek(pool, known, { accept = () => true, last = false } = {}) {
  for (const entry of pool) {
    const algorithm = entry.algorithms.find((name) => known[name] === entry.hex);
    if (algorithm && accept(entry)) return { hit: entry, algorithm };
  }
  const unknown = (names) => [...new Set(names)].filter((name) => !known[name]), likeliest = pool.map(({ algorithms }) => algorithms[0]);
  if (unknown(likeliest).length) return { pending: unknown(likeliest), tried: [] };
  // A mistyped value first, then the likeliest one
  const [best] = pool.map((entry) => {
    const off = distance(known[entry.algorithms[0]], entry.hex);
    return { entry, algorithm: entry.algorithms[0], expected: entry.hex, off, near: off <= NEAR };
  }).sort((a, b) => b.near - a.near || rank(a.entry) - rank(b.entry) || a.off - b.off);
  // Nothing says which algorithm made these digits, so a file is called different only when none of them fits.
  const rest = best?.near || last ? [] : unknown(pool.flatMap(({ algorithms }) => algorithms));
  if (rest.length) return { pending: rest, tried: [...new Set(likeliest)] };
  // A report has to keep every value the file could have had, in their order. Digits over two lines are a single one.
  const any = best && !best.entry.joined ? pool.filter(({ joined }) => !joined).map(({ hex }) => hex) : [];
  return { best: any.length > 1 ? { ...best, any } : best };
}

/** The digests worth computing in the same pass as SHA-256. */
export function algorithmsFor(expected, fileName) {
  if (!expected) return ["SHA-256"];
  const { listed, entries } = valuesOf(expected, fileName);
  return [...new Set(["SHA-256", ...(listed ? entries : expected.entries).map((entry) => entry.algorithms[0])])];
}

/**
 * known: { "SHA-256": digits, … } of the file. States:
 *   empty, invalid { why }, damaged: the list has no usable value for this file, unlisted { count },
 *   pending { algorithms: still to compute, tried: the ones that didn't fit },
 *   match { algorithm, expected, weak, renamed, values }, mismatch { algorithm, expected, any: if there are several, off, near, size, values }
 */
export function judge(expected, file, known) {
  if (!expected || expected.kind === "empty") return { state: "empty" };
  const apart = isApart(expected, file.name);
  if (expected.kind === "invalid" && !apart) {
    if (expected.source !== "list" || !expected.damaged.length) return { state: "invalid", why: expected.why };
    return expected.files < 2 || valuesOf(expected, file.name).damaged ? { state: "damaged" } : { state: "unlisted", count: expected.files };
  }
  const { listed, damaged, entries } = valuesOf(expected, file.name), values = entries.filter(({ joined }) => !joined).length;
  if (damaged) return { state: "damaged" };
  // A file the list does not name may still be on it under another name. Its contents decide.
  const { hit, algorithm, pending, tried, best } = listed ? seek(entries, known) : seek(expected.entries, known, { accept: leaders(expected.entries) });
  if (hit) return { state: "match", algorithm, expected: hit.hex, weak: WEAK.has(algorithm), renamed: listed ? "" : base(hit.name || ""), values: hit.joined ? 1 : values };
  if (pending) return { state: "pending", algorithms: pending, tried };
  // "MISMATCH lib.zip: A": nobody can tell what such a value means for lib.zip, or for a file with this value.
  const own = Object.values(known), name = file.name.toLowerCase(), doubtful = !listed || expected.files < 2 ? expected.entries.filter(({ doubt }) => doubt) : [];
  const unclear = doubtful.length > 0 && !entries.some(({ doubt }) => doubt) && (doubtful.length === expected.entries.length || doubtful.some(({ hex, name: listedName, caption }) => own.includes(hex) || (listedName || caption).toLowerCase().includes(name)));
  if (unclear || expected.open?.some((hex) => own.includes(hex))) return { state: "invalid", why: { refused: true } };
  if (!listed) return { state: "unlisted", count: expected.files };
  const { entry, ...told } = best;
  return { state: "mismatch", ...told, values: entry.joined ? 1 : values, size: (entry.size ?? file.size) === file.size ? null : entry.size };
}

/**
 * The values that decide about one row of a list. settled remembers for each number of digits which algorithm
 * the list uses, if it doesn't say so itself. After the first match, the other rows try that one first. Values that
 * are looked for (settled.each) can be from different algorithms, so each of them is remembered by itself.
 */
const key = ({ hex }, { each }) => (each ? hex : hex.length);
export function rowPool(entries, settled = {}) {
  const pool = decisive(entries), found = settled.each && pool.find((entry) => settled[entry.hex]);
  // Digits on two lines are one value or two. Once a file has shown which, the other reading is out.
  return pool.filter((entry) => !found || Boolean(entry.joined) === Boolean(found.joined)).map((entry) => {
    const first = settled[key(entry, settled)];
    return entry.algorithms.includes(first) ? { ...entry, algorithms: [...new Set([first, ...entry.algorithms])] } : entry;
  });
}
/** The values that are looked for, as far as the files have shown what they are: [{ algorithm, hex }] */
export const sought = (entries, settled) => likelier(rowPool(entries, settled)).map(({ algorithms, hex }) => ({ algorithm: algorithms[0], hex }));
/** match { algorithm, expected, name: of the line, if only one has this value }, mismatch { algorithm, expected, any: if there are several }, or pending { algorithms } */
export function judgeRow(entries, known, settled = {}, last = false) {
  const { hit, algorithm, pending, best } = seek(rowPool(entries, settled), known, { last });
  if (pending) return { state: "pending", algorithms: pending };
  if (!hit) return { state: "mismatch", algorithm: best.algorithm, expected: best.expected, ...(best.any && { any: best.any }) };
  if (settled.each || hit.algorithms.length > 1) settled[key(hit, settled)] = algorithm;
  const names = new Set(entries.filter(({ hex }) => hex === hit.hex).map(({ name }) => name));
  return { state: "match", algorithm, expected: hit.hex, name: names.size === 1 ? hit.name : "" };
}
