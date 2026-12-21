// Read large files in bounded slices. Only counters, the digest and the
// encoding leave the worker. Do not retain or evaluate the file contents.
import { sha256, bytesToHex } from "./vendor/noble/sha256.mjs";

const CHUNK = 2 * 1024 * 1024;

function textCounter(bytes) {
  const encoding =
    bytes[0] === 255 && bytes[1] === 254
      ? "UTF-16LE"
      : bytes[0] === 254 && bytes[1] === 255
        ? "UTF-16BE"
        : "UTF-8";
  const decoder = new TextDecoder(encoding, { fatal: true });
  let breaks = 0;
  let last = 0;
  return {
    push(part, final) {
      let text;
      try {
        text = decoder.decode(part, { stream: !final });
      } catch {
        return false;
      }
      if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)) return false;
      // Carry the last code unit over chunk boundaries. A split CRLF
      // counts once, and an incomplete character stays in the decoder.
      for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code === 13 || (code === 10 && last !== 13)) breaks++;
        last = code;
      }
      return true;
    },
    result() {
      const lines = breaks + (last === 0 || last === 10 || last === 13 ? 0 : 1);
      return { encoding, lines };
    },
  };
}

export async function inspectStream(file, tryText, progress, signal) {
  let counter;
  const digest = sha256.create();
  let lastPercent = -1;
  try {
    for (let offset = 0; offset < file.size; offset += CHUNK) {
      signal?.throwIfAborted();
      const end = Math.min(offset + CHUNK, file.size);
      const bytes = new Uint8Array(await file.slice(offset, end).arrayBuffer());
      signal?.throwIfAborted();
      if (bytes.length !== end - offset) throw Error("unreadable");
      digest.update(bytes);
      if (tryText && offset === 0) counter = textCounter(bytes);
      if (counter && !counter.push(bytes, end === file.size)) counter = null;
      const percent = Math.floor((end / file.size) * 100);
      if (percent > lastPercent) progress?.(percent);
      lastPercent = percent;
    }
    signal?.throwIfAborted();
    return { sha256: bytesToHex(digest.digest()), ...counter?.result() };
  } finally {
    digest.destroy();
  }
}

if (typeof DedicatedWorkerGlobalScope !== "undefined" && self instanceof DedicatedWorkerGlobalScope) {
  self.onmessage = async ({ data: { file, tryText } }) => {
    try {
      const result = await inspectStream(file, tryText, (progress) => self.postMessage({ progress }));
      self.postMessage({ result });
    } catch {
      self.postMessage({ error: "unreadable" });
    }
  };
}
