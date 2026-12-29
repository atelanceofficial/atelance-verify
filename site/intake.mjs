/*
 * One door for everything that can be opened: a drop, a paste, a picker, "Open with".
 *
 * takeTransfer() must be called while the event is still being handled, because the browser empties
 * a DataTransfer afterwards. plan() then decides what the opening means, and nothing here touches
 * the page, so every case is covered by tests/intake.test.mjs.
 */
import { fileOf, filesNamed, isChecksumFile, isFile, isList, loosely } from "./checksum.mjs?v=36480407";
import { isReport, readText } from "./saved-report.mjs?v=4e42492e";

const MAX_FILES = 10000;
const SKIP_DIR = new Set([".git", "node_modules"]), SKIP_FILE = new Set([".DS_Store", "Thumbs.db", "desktop.ini"]);
/** What the page doesn't read from a folder: the name of the folder or system file that a path belongs to, or "". The page says so, and never calls it missing. */
export const leftOut = (path) => {
  const parts = path.split(/[\\/]/), last = parts.at(-1);
  return parts.find((part) => SKIP_DIR.has(part)) || (SKIP_FILE.has(last) ? last : "");
};

const { compare } = new Intl.Collator(undefined, { numeric: true });
/** File 2 before file 10, as a file manager shows them. A browser hands over a selection or a folder in any order. */
export const natural = (a, b) => compare(a.path, b.path);

export function takeTransfer(transfer) {
  const roots = Array.from(transfer.items || [])
    .filter((item) => item.kind === "file")
    .map((item) => {
      const entry = item.webkitGetAsEntry?.();
      return entry?.isDirectory ? entry : item.getAsFile() || entry;
    })
    .filter(Boolean);
  const loose = roots.length ? [] : Array.from(transfer.files || []);
  return async (signal) => {
    const files = [], dirs = [], skipped = new Set();
    const put = (path, file) => {
      if (files.length === MAX_FILES) throw Error("too-many");
      files.push({ path, file });
    };
    // One unreadable entry becomes a row, never an aborted drop.
    const fileOf = (entry) => new Promise((done) => entry.file(done, () => done(null)));
    async function walk(directory, prefix) {
      const reader = directory.createReader();
      for (;;) {
        signal?.throwIfAborted();
        // Chromium returns at most 100 entries per call.
        const batch = await new Promise((done) => reader.readEntries(done, () => done(null)));
        // A folder that cannot be opened is not an empty one.
        if (!batch) return put(prefix.slice(0, -1) || directory.name, null);
        if (!batch.length) return;
        for (const entry of batch) {
          const own = entry.name + (entry.isDirectory ? "/" : ""), out = leftOut(own);
          if (out) skipped.add(out);
          else if (entry.isDirectory) await walk(entry, prefix + own);
          else put(prefix + own, await fileOf(entry));
        }
      }
    }
    // Paths of a single folder start inside it, so a SHA256SUMS that lies there fits them.
    const single = roots.length === 1 && roots[0].isDirectory;
    for (const root of roots) {
      if (root instanceof File) put(root.name, root);
      else if (root.isDirectory) {
        dirs.push(root.name);
        await walk(root, single ? "" : `${root.name}/`);
      } else put(root.name, await fileOf(root));
    }
    for (const file of loose) put(file.name, file);
    return { files: files.sort(natural), dirs, skipped: [...skipped] };
  };
}

/** The same shape for a file or folder picker. */
export function takeFiles(chosen) {
  const files = [], dirs = new Set(), skipped = new Set();
  for (const file of chosen) {
    // A file somebody has chosen by itself is always read.
    const [root, ...rest] = (file.webkitRelativePath || "").split("/"), out = leftOut(rest.join("/"));
    if (rest.length) dirs.add(root);
    if (out) skipped.add(out);
    else if (files.length === MAX_FILES) throw Error("too-many");
    else files.push({ path: rest.length ? rest.join("/") : file.name, file });
  }
  return { files: files.sort(natural), dirs: [...dirs], skipped: [...skipped] };
}

/** Windows PowerShell saves what a command prints as UTF-16. */
export async function textOf(file, options) {
  const data = await file.arrayBuffer(), [a, b] = new Uint8Array(data, 0, Math.min(2, data.byteLength));
  return new TextDecoder(a === 0xff && b === 0xfe ? "utf-16le" : a === 0xfe && b === 0xff ? "utf-16be" : "utf-8", options).decode(data);
}
/**
 * A file read as a list: { name, file, text, entries, damaged, why, share }, and saved or versions if it is a report of
 * this page. legacy: the old encoding that is usual for the language of the page. It is only a guess, so every line with
 * such letters also keeps its name without them, see lostOf().
 */
export async function listOf(file, legacy = "") {
  const text = await textOf(file), list = { name: file.name, file, text, ...readText(text, file.name) };
  const guess = legacy && text.includes("\uFFFD") && VerifyEngine.decodeText(new Uint8Array(await file.arrayBuffer()), undefined, legacy), named = guess && readText(guess.text, file.name);
  for (const kind of named ? ["entries", "damaged"] : []) {
    if (named[kind].length === list[kind].length) list[kind].forEach((line, i) => named[kind][i].name !== line.name && Object.assign(line, { name: named[kind][i].name, lost: line.name }));
  }
  return list;
}
/**
 * Takes the checksum lists and the saved reports out of an opening. The name only makes a file a candidate; its
 * content decides. Lists inside subfolders are ordinary files, because their names belong to that folder. So is
 * the report on one or two files in a folder, because it says nothing about the rest of the folder.
 */
export async function separateLists({ files, dirs, skipped = [] }, legacy = "") {
  if (dirs.length > 1) return { files, dirs, skipped, lists: [] };
  const top = files.filter(({ path, file }) => file?.size && !path.includes("/")), found = [], spoilt = [];
  // Any text file can be a list. With more than twenty of them, reading all would take too long.
  const texts = top.filter(({ file }) => file.size <= 1024 * 1024 && /\.(?:txt|asc|csv)$/i.test(file.name));
  for (const { file } of top) {
    const told = isChecksumFile(file.name, file.size);
    if (!told && !isReport(file.name, file.size) && (texts.length > 20 || !texts.some((entry) => entry.file === file))) continue;
    const list = await listOf(file, legacy).catch(() => null);
    if (list && !list.text.includes("\0") && (list.saved ? !dirs.length || (!list.versions && filesNamed(list).size > 1) : isList(list, { told }))) found.push(list);
    // A copy of a report that nobody can rely on. The page has to say so, or its file would seem to be unchecked.
    else if (list?.why?.report && !list.entries.length && !dirs.length && isReport(file.name, file.size)) spoilt.push(list);
  }
  // Beside a real list, a saved report is a file like any other: it must not overrule what the list says.
  const real = found.filter(({ saved }) => !saved), lists = real.length ? real : found.length ? found : spoilt, taken = new Set(lists.map(({ file }) => file));
  const rest = files.filter(({ file }) => !taken.has(file)), present = new Set(rest.map(({ path }) => loosely(path)));
  for (const list of lists) {
    // A list that was made inside its own folder also names itself, with the value of an empty file.
    const others = list.entries.filter(({ name }) => !name || name.replace(/^\.\//, "") !== list.name);
    if (others.length) list.entries = others;
    // "tool.zip.sha256" holds the value of tool.zip, even if nothing or another name is written inside.
    const own = fileOf(list.name), named = filesNamed(list), here = (name) => present.has(loosely(name)) || lists.some((other) => other !== list && loosely(other.name) === loosely(name));
    if (own && (named.size ? named.size === 1 && here(own) && ![...named].some(here) : here(own) || isFile(own))) {
      for (const line of [...list.entries, ...list.damaged]) if (!line.doubt) line.name = own;
    }
  }
  // A list can be on another list. Then it is a file to be checked as well.
  const mentions = new Map(), names = lists.map(filesNamed);
  for (const name of names.flatMap((own) => [...own])) mentions.set(name, (mentions.get(name) || 0) + 1);
  const named = lists.filter(({ name }, i) => rest.length && (mentions.get(name) || 0) > (names[i].has(name) ? 1 : 0));
  return { files: [...rest, ...named.map(({ name, file }) => ({ path: name, file }))], dirs, skipped, lists };
}

const kind = (path) => /\.([^./\\]+)$/.exec(path)?.[1].toLowerCase() ?? "";
/**
 * What an opening means. files: without the lists, dirs: names of the folders, lists: how many checksum
 * lists were among them, slot: "before", "after" or "second" if a place was named, expect: what is waiting
 * for files: null, "value" (somebody pasted it or followed a link) or "list", busy: a list check is running.
 */
export function plan({ files, dirs, lists = 0, slot = null, expect = null, busy = false }) {
  const n = files.length, flat = !dirs.length;
  if (busy) return "busy";
  if (!n && !lists) return dirs.length ? "empty-folder" : "ignore";
  if (slot) return `fill-${slot}`;
  // Publishers also give the value of a list itself. In a folder, everything on the list is missing.
  if (!n) return !flat ? "check-list" : lists === 1 && expect === "value" ? "single" : "await-files";
  // A value somebody brought counts more than a list that only lies beside the file.
  if (n === 1 && flat) return expect !== "value" && (lists || expect === "list") ? "single-from-list" : "single";
  if (lists || expect === "list") return "check-list";
  if (expect === "value") return "find-value";
  if (n === 2 && flat && kind(files[0].path) === kind(files[1].path)) return "compare-files";
  if (dirs.length === 2 && files.every(({ path }) => dirs.some((name) => path === name || path.startsWith(`${name}/`)))) return "compare-folders";
  return "list";
}

const YEARS = /(?:^|\D)((?:19|20)\d\d)(?!\d)/g, DATE = /(?:^|\D)(\d\d?)([._-])(\d\d?)\2(?:19|20)\d\d(?!\d)/, SHORT_DATE = /(?:^|\D)(\d\d?)([._-])(\d\d?)\2(\d\d)(?!\d)/;
/** Below 0 if the first name is the older one, 0 if the names don't tell. They differ in nothing but their numbers. */
function byName(a, b) {
  const years = [a, b].map((name) => Array.from(name.matchAll(YEARS), ([, year]) => Number(year))), counted = a.localeCompare(b, "en", { numeric: true });
  // "Payroll 12-2026" is older than "Payroll 01-2027": a year counts more than the numbers before it.
  const at = years[0].findIndex((year, i) => year !== years[1][i]);
  if (at >= 0 && years[1][at]) return years[0][at] - years[1][at];
  // "10.11.12" can be a version, or a date that is written in one of several ways. The order is certain if each of its numbers
  // rises or stays: "31.12.26 v1" and "31.12.26 v2", "23.1.27" and "23.6.27".
  if (!years[0].length) {
    const [one, other] = [a, b].map((name) => SHORT_DATE.exec(name) || []), ways = [1, 3, 4].map((group) => Math.sign(one[group] - other[group]));
    return ways.includes(1) && ways.includes(-1) ? 0 : counted;
  }
  const dates = [a, b].map((name) => DATE.exec(name));
  if (!dates.every(Boolean)) return counted;
  // "12.03.2027" is a day in March. With other signs between the numbers, only one above 12 shows which of them is the day.
  const [first, second] = [1, 3].map((group) => dates.map((date) => Number(date[group]))), large = [first, second].map((numbers) => numbers.some((n) => n > 12));
  if ((first[0] - first[1]) * (second[0] - second[1]) < 0 && large[0] === large[1] && (large[0] || dates[0][2] !== ".")) return 0;
  const [day, month] = large[1] ? [second, first] : [first, second];
  return month[0] - month[1] || day[0] - day[1] || counted;
}
/** Which of two files came first. The page never asks: it decides, says so, and offers a swap. If the names don't tell, the dates of the files do. */
export function order(a, b) {
  const [one, other] = [a, b].map(({ name }) => name.replace(/\d+/g, "#"));
  return ((one === other && byName(a.name, b.name)) || a.lastModified - b.lastModified) <= 0 ? [a, b] : [b, a];
}
