// Read files in bounded slices. Only counters, digests and the encoding
// leave the worker. Do not retain or evaluate the file contents.
import { hashes, bytesToHex } from "./vendor/noble/hashes.mjs?v=5bfdb005";

const CHUNK = 2 * 1024 * 1024;

/** Reads the bytes in one encoding. push() says no as soon as they can't be text in it. */
function reading(encoding, { length = 0, breaks = 0, last = 0 } = {}, old = false) {
  const decoder = new TextDecoder(encoding, { fatal: true });
  const count = { length, breaks, last, high: 0, arabic: 0 };
  return {
    encoding, count, old,
    push(part, final) {
      let text;
      try {
        text = decoder.decode(part, { stream: !final });
      } catch {
        return false;
      }
      if (/[\x00-\x08\x0b\x0e-\x1f]/.test(text)) return false;
      // Carry the last code unit over chunk boundaries. A split CRLF
      // counts once, and an incomplete character stays in the decoder.
      let { breaks, last, high, arabic } = count;
      for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code === 13 || (code === 10 && last !== 13)) breaks++;
        else if (old && code > 127) {
          if (code < 160) return false;
          high++;
          if (code >= 0x600 && code < 0x700) arabic++;
        }
        last = code;
      }
      Object.assign(count, { length: count.length + text.length, breaks, last, high, arabic });
      return true;
    },
  };
}

/**
 * Counts the lines of a text. legacy is the old encoding it can have if it isn't UTF-8. While all bytes are ASCII,
 * both read the same, so the second reading starts only after that. Its counters let the caller tell text from other
 * data, as with a small file.
 */
function textCounter(bytes, legacy) {
  const wide = bytes[0] === 255 && bytes[1] === 254 ? "UTF-16LE" : bytes[0] === 254 && bytes[1] === 255 ? "UTF-16BE" : "";
  let main = reading(wide || "UTF-8"), other = null, open = Boolean(legacy) && !wide;
  return {
    push(part, final) {
      const before = main && { ...main.count };
      if (main && !main.push(part, final)) main = null;
      if (open && (!main || main.count.length - before.length !== part.length)) {
        other = reading(legacy, before, true);
        open = false;
      }
      if (other && !other.push(part, final)) other = null;
      return Boolean(main || other || open);
    },
    result() {
      const { encoding, old, count: { length, breaks, last, high, arabic } } = main || other;
      const lines = breaks + (last === 0 || last === 10 || last === 13 ? 0 : 1);
      return { encoding, lines, ...(old && { letters: { length, high, arabic } }) };
    },
  };
}

async function eachSlice(file, progress, signal, use) {
  let lastPercent = -1;
  for (let offset = 0; offset < file.size; offset += CHUNK) {
    signal?.throwIfAborted();
    const end = Math.min(offset + CHUNK, file.size);
    const bytes = new Uint8Array(await file.slice(offset, end).arrayBuffer());
    signal?.throwIfAborted();
    if (bytes.length !== end - offset) throw Error("unreadable");
    use(bytes, offset, end === file.size);
    const percent = Math.floor((end / file.size) * 100);
    if (percent > lastPercent) progress?.(percent);
    lastPercent = percent;
  }
  signal?.throwIfAborted();
}

// Several digests of one file in a single pass.
export async function digestStream(file, algorithms, progress, signal) {
  const states = algorithms.map((name) => hashes[name].create());
  try {
    await eachSlice(file, progress, signal, (bytes) => states.forEach((state) => state.update(bytes)));
    return Object.fromEntries(states.map((state, i) => [algorithms[i], bytesToHex(state.digest())]));
  } finally {
    states.forEach((state) => state.destroy());
  }
}

/** Counts lines and computes SHA-256, together with any other digest that is wanted, in one read. */
export async function inspectStream(file, tryText, progress, signal, algorithms = ["SHA-256"], legacy = "") {
  let counter;
  const states = algorithms.map((name) => hashes[name].create());
  try {
    await eachSlice(file, progress, signal, (bytes, offset, final) => {
      for (const state of states) state.update(bytes);
      if (tryText && offset === 0) counter = textCounter(bytes, legacy);
      if (counter && !counter.push(bytes, final)) counter = null;
    });
    const digests = Object.fromEntries(states.map((state, i) => [algorithms[i], bytesToHex(state.digest())]));
    return { sha256: digests["SHA-256"], ...(algorithms.length > 1 && { digests }), ...counter?.result() };
  } finally {
    states.forEach((state) => state.destroy());
  }
}

if (typeof DedicatedWorkerGlobalScope !== "undefined" && self instanceof DedicatedWorkerGlobalScope) {
  self.onmessage = async ({ data: { file, inspect, tryText, algorithms, legacy } }) => {
    const report = (progress) => self.postMessage({ progress });
    try {
      const result = await (inspect ? inspectStream(file, tryText, report, undefined, algorithms, legacy) : digestStream(file, algorithms, report));
      self.postMessage({ result });
    } catch {
      self.postMessage({ error: "unreadable" });
    }
  };
}
