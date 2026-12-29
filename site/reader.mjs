/*
 * Reads files on this device: digests, line counts, JSON checks and the text of PDF and Office files.
 *
 * Anything slow or large runs in a worker that is terminated on cancel. For a large file it receives
 * a reference, never a copy of all its bytes. It answers with numbers and digests only.
 */
import { startWorker } from "./trusted.mjs?v=e1aad62b";

const E = VerifyEngine;
const NATIVE = new Set(["SHA-1", "SHA-256", "SHA-384", "SHA-512"]);
const LARGE_TEXT = 512 * 1024;
export const legacy = E.codePage(document.documentElement.lang.split("-")[0]);
const locale = document.documentElement.lang === "ar" ? "ar-u-nu-latn" : document.documentElement.lang;

const hex = (buffer) => Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
const native = async (name, bytes) => hex(await crypto.subtle.digest(name, bytes));
export const hashBytes = (bytes) => native("SHA-256", bytes);

/** start() gives the worker, and done(worker) takes it back once it has answered. After a stop or an error it ends here. */
function ask(start, message, { signal, progress, done = (worker) => worker.terminate() } = {}) {
  let worker, cancel;
  return new Promise((resolve, reject) => {
    cancel = () => reject(signal.reason);
    signal?.addEventListener("abort", cancel, { once: true });
    try {
      worker = start();
    } catch {
      return reject(Error("worker"));
    }
    // Its script was refused or has not arrived. That says nothing about the file.
    worker.onerror = () => reject(Error("worker"));
    worker.onmessageerror = () => reject(Error("unreadable"));
    worker.onmessage = ({ data }) => {
      if (data?.error) reject(Error("unreadable"));
      else if (typeof data?.progress === "number") progress?.(data.progress);
      else resolve(data);
    };
    worker.postMessage(message);
  }).then((data) => (done(worker), data), (error) => {
    worker?.terminate();
    throw error;
  }).finally(() => signal?.removeEventListener("abort", cancel));
}
/** Where no worker can start, the page does the work itself. */
const orHere = (work) => (error) => {
  if (error.message !== "worker") throw error;
  return work();
};

// The worker of one file waits for the next one: starting a new one takes longer than reading a small file.
let spare = null;
async function stream(file, task, { signal, progress } = {}) {
  signal?.throwIfAborted();
  const start = () => {
    const worker = spare ?? startWorker("./file-stream.mjs?v=7a981cbd", import.meta.url, { type: "module" });
    spare = null;
    return worker;
  };
  const done = (worker) => {
    spare?.terminate();
    spare = worker;
  };
  return ask(start, { file, ...task }, { signal, progress, done }).then(({ result }) => result, orHere(async () => {
    const { digestStream, inspectStream } = await import("./file-stream.mjs?v=7a981cbd");
    return task.inspect ? inspectStream(file, task.tryText, progress, signal, task.algorithms, task.legacy) : digestStream(file, task.algorithms, progress, signal);
  }));
}
/** What a large file holds, in a single read. JSON is UTF-8 by definition. */
const large = (file, tryText, algorithms, options) => stream(file, { inspect: true, tryText, algorithms, legacy: /\.json$/i.test(file.name) ? "" : legacy }, options);

/** The digests of one file, computed in a single pass when Web Crypto cannot do the work alone. */
export async function digests(file, algorithms, { signal, progress } = {}) {
  if (file.size > E.MAXFILE || !algorithms.every((name) => NATIVE.has(name))) return stream(file, { algorithms }, { signal, progress });
  const bytes = await file.arrayBuffer();
  signal?.throwIfAborted();
  if (bytes.byteLength !== file.size) throw Error("unreadable");
  const found = {};
  for (const name of algorithms) found[name] = await native(name, bytes);
  signal?.throwIfAborted();
  return found;
}
export const sha256 = async (file, options) => (await digests(file, ["SHA-256"], options))["SHA-256"];

async function readText(bytes, isJson, signal) {
  const here = () => E.readText(bytes, isJson, undefined, legacy);
  if (bytes.length < LARGE_TEXT) return here();
  return ask(() => startWorker("./text-worker.js?v=4fa2be8f", import.meta.url), { bytes, isJson, legacy }, { signal }).catch(orHere(here));
}
const readPdf = (onPage) => async (bytes, signal, collect, side) => {
  const { inspectPdf } = await import("./pdf-lines.mjs?v=df023f8d");
  return inspectPdf(bytes, (page, total) => onPage?.(page, total, side), signal, collect);
};

/** Word, Excel or PowerPoint? The name of the program takes a moment, the text of a long file takes a worker. */
const officeKind = async (bytes) => {
  const { readOffice } = await import("./office.mjs?v=caef97b3");
  const own = await readOffice(bytes);
  return own && { format: own.format };
};
const officeRows = (bytes, signal) => {
  const task = { collect: true, locale };
  return ask(() => startWorker("./office.mjs?v=caef97b3", import.meta.url, { type: "module" }), { bytes, ...task }, { signal })
    .then(({ result }) => result, orHere(async () => (await import("./office.mjs?v=caef97b3")).readOffice(bytes, task)));
};

/** What two versions have in common is found in a worker, too, unless they are so short that starting one takes longer. */
const searchFor = ({ search }) => (task, signal) => {
  const long = task.texts?.some((text) => text.length > 50000) || task.readings?.[0].some((rows) => rows.length > 1000);
  if (!long) return search(task);
  return ask(() => startWorker("./compare-versions.mjs?v=ab2554bb", import.meta.url, { type: "module" }), task, { signal }).then(({ result }) => result, orHere(() => search(task)));
};

// The browser cannot interrupt File.arrayBuffer() or a module download. Release the page at once
// and let the readers discard whatever arrives later.
export function release(work, signal) {
  let cancel;
  return Promise.race([
    work,
    new Promise((_, reject) => {
      cancel = () => reject(signal.reason);
      signal.addEventListener("abort", cancel, { once: true });
    }),
  ]).finally(() => signal.removeEventListener("abort", cancel));
}

/**
 * Everything the report says about one file, and every digest an expected value may need, from a
 * single read wherever possible: { facts, known: { "SHA-256": digits, … } }.
 */
export function inspect(file, { algorithms = ["SHA-256"], signal, onProgress, onPage }) {
  const known = {}, rest = () => algorithms.filter((name) => !known[name]);
  async function work() {
    const facts = await E.inspect(file, async (bytes) => {
      for (const name of rest()) if (NATIVE.has(name)) known[name] = await native(name, bytes);
      return (known["SHA-256"] ||= await hashBytes(bytes));
    }, undefined, {
      pdf: readPdf(onPage),
      office: officeKind,
      text: readText,
      async large(source, tryText, progress, stop) {
        const { digests: found, ...counted } = await large(source, tryText, [...new Set(["SHA-256", ...algorithms])], { signal: stop, progress });
        Object.assign(known, { "SHA-256": counted.sha256 }, found);
        return counted;
      },
      progress: onProgress,
      signal,
    });
    if (rest().length) Object.assign(known, await digests(file, rest(), { signal, progress: onProgress }));
    return { facts, known };
  }
  return release(work(), signal);
}

/** Gives an error the name of the file that is gone or has changed. A part of the page that didn't load is no such error. */
const naming = (name) => (error) => {
  if (/^Not(?:Readable|Found)Error$/.test(error.name) || /^(?:unreadable|invalid)$/.test(error.message)) error.lost = name;
  throw error;
};
export function compare(before, after, { signal, onProgress, onPage }) {
  const engine = { ...E, inspect: (file, ...more) => E.inspect(file, ...more).catch(naming(file.name)) };
  return release(
    import("./compare-versions.mjs?v=ab2554bb").then(async (versions) => {
      const { compareVersions, describeEdit } = versions;
      signal.throwIfAborted();
      const data = await compareVersions(before, after, {
        engine, hash: hashBytes, pdf: readPdf(onPage), office: officeRows, search: searchFor(versions), readText, legacy, onProgress, signal,
        large: (file, tryText, progress, stop) => large(file, tryText, ["SHA-256"], { signal: stop, progress }),
      });
      return { ...data, describeEdit: (edit, locale, room) => describeEdit(edit, locale, data.written, room) };
    }),
    signal,
  );
}

/** sides: arrays of { path, file }. Files with the same path are compared, nothing leaves this device. */
export function compareSets(before, after, mode, { signal, onFile }) {
  const wrap = (side) => side.map(({ path, file }) => ({ name: path, size: file.size, webkitRelativePath: `side/${path}`, file }));
  let done = 0;
  return release(E.compare(wrap(before), wrap(after), async ({ name, file }) => {
    signal.throwIfAborted();
    const digest = await sha256(file, { signal }).catch(naming(name));
    onFile?.(++done);
    return digest;
  }, mode), signal);
}

/**
 * The line with a mistake and the ones before and after it, for the screen only: [{ line, signs, cut, at }].
 * Long lines are cut to the part that matters. signs are its characters, and at is the one with the mistake.
 */
export async function excerpt(file, { line, column }) {
  if (file.size > 4 * 1024 * 1024) return [];
  const decoded = E.decodeText(new Uint8Array(await file.arrayBuffer()));
  if (!decoded) return [];
  const lines = decoded.text.split(/\r\n|\r|\n/, line + 1), first = Math.max(1, line - 1);
  // An empty line at the end explains nothing.
  if (lines.length > line && !lines[line].trim()) lines.pop();
  return lines.slice(first - 1).map((whole, i) => {
    // The column counts whole characters, and some of them take two places in a string.
    let place = 0, at = 0;
    if (first + i === line) for (let n = 1; n < column && place < whole.length; n++) place += whole.codePointAt(place) > 0xffff ? 2 : 1;
    const from = Math.max(0, place - 1000), letters = E.signs(whole.slice(from, place + 1000));
    for (let left = place - from; at < letters.length && (left -= letters[at].length) >= 0; at++);
    const start = Math.max(0, at - 36), signs = letters.slice(start, start + 72);
    return { line: first + i, signs, cut: [from + start > 0, letters.length > start + 72 || whole.length > place + 1000], at: first + i === line ? at - start : -1 };
  });
}
