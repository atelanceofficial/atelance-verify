/*
 * Reads the words of a PDF: its text layer and, for a comparison, also what its form fields, comments,
 * links and attachments say. It never renders a page, runs an action, loads a linked resource, or
 * counts the bytes and line breaks of compressed streams.
 */
import "./with-resolvers.mjs?v=0c9d2d2f";
import { annotate, place, readRows, rowsOf } from "./pdf-layout.mjs?v=1cb03f60";
import { drawn } from "./symbols.mjs?v=3446a288";
import { startWorker } from "./trusted.mjs?v=e1aad62b";
import { getDocument, PDFWorker } from "./vendor/pdfjs/pdf.min.mjs?v=522ad2c8";

const MAX_PAGES = 1000;
const MAX_RUNS_PER_PAGE = 100000;
// as much as a comparison reads: MAX_TEXT in compare-versions.mjs
const MAX_TEXT = 8 * 1024 * 1024;
const TIMEOUT_MS = 25000;

// Text in the standard Chinese, Japanese and Korean fonts can only be read with a table of characters.
// The tables are large, so one is loaded when a document needs it.
const TABLES = [
  [/^(?:GB|UniGB|Adobe-GB1)/, () => import("./vendor/pdfjs/maps/gb1.mjs?v=852cc4a8")],
  [/^(?:B5|HKscs|ETen|CNS|UniCNS|Adobe-CNS1)/, () => import("./vendor/pdfjs/maps/cns1.mjs?v=71acad64")],
  [/^(?:KSC|UniKS|Adobe-Korea1)/, () => import("./vendor/pdfjs/maps/korea1.mjs?v=6770d73f")],
  [/RKSJ|^EUC|^[HV]$|^UniJIS|^Adobe-Japan1/, () => import("./vendor/pdfjs/maps/japan1.mjs?v=4c5ad08d")],
];
async function characters(name) {
  const [, load] = TABLES.find(([names]) => names.test(name)) || [];
  const table = (await load?.())?.default[name];
  if (!table) throw new Error(name);
  return Uint8Array.from(atob(table), (letter) => letter.charCodeAt(0));
}

const count = (text, pattern) => (text.match(pattern) || []).length;

/** The number of lines on one page. While a comparison collects, also what they say. */
async function pageLines(page, extraction, seen) {
  const pieces = [], reader = page.streamTextContent().getReader();
  const keep = (text) => {
    extraction.remaining -= text.length + 1;
    if (extraction.remaining >= 0) return;
    extraction.active = false;
    extraction.collect(null);
  };
  let runs = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      runs += value.items.length;
      if (runs > MAX_RUNS_PER_PAGE) throw new RangeError("limit");
      for (const item of value.items) {
        if (!item.str?.trim() || !item.transform) continue;
        const piece = place(item);
        if (!Number.isFinite(piece.across)) continue;
        if (extraction?.active) {
          // Codes in place of letters: the font doesn't say what its characters mean. A single one from
          // the private range is a sign of a symbol font, which has a space of its own as well.
          piece.str = drawn(piece.str.replace(/[\uf020\uf0a0]/g, " "));
          seen.letters += count(piece.str, /\S/gu);
          seen.lost += count(piece.str, /[\0-\x08\x0e-\x1f\x7f-\x84\x86-\x9f\ufffd]/g);
          seen.own += count(piece.str, /\p{Co}/gu);
          seen.words ||= /\p{Co}{2}/u.test(piece.str);
          keep(piece.str);
        } else piece.str = "";
        pieces.push(piece);
      }
    }
    let rows = rowsOf(pieces);
    const lines = rows.length;
    if (extraction?.active) {
      const annotations = await page.getAnnotations();
      if (runs + annotations.length > MAX_RUNS_PER_PAGE) throw new RangeError("limit");
      rows = annotate(rows, annotations);
      for (const { notes } of rows) for (const { str } of notes) keep(str);
      if (extraction.active) {
        const read = readRows(rows);
        if (read.rows.length) seen.any = true;
        else seen.gaps = true;
        extraction.collect(read);
      }
    }
    return lines;
  } finally {
    reader.releaseLock();
    page.cleanup();
  }
}

/** The files inside the PDF, by name and SHA-256. An e-invoice carries its machine-readable copy this way. */
async function attachments(doc) {
  const rows = [];
  for (const [id, { filename }] of (await doc.getAttachments()) || []) {
    const data = await doc.getAttachmentContent(id).catch(() => null);
    const digest = data && Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    rows.push({ text: digest ? `${filename}, SHA-256 ${digest}` : filename, note: "attachment" });
  }
  return rows.sort((a, b) => (a.text < b.text ? -1 : 1));
}

/** With collect(lines) every page hands over its lines, for a comparison on the screen. */
export async function inspectPdf(bytes, progress, signal, collect) {
  signal?.throwIfAborted();
  const extraction = collect && { collect, active: true, remaining: MAX_TEXT };
  const seen = { letters: 0, lost: 0, own: 0, words: false, any: false, gaps: false, table: true };
  const port = startWorker("./pdf-worker.mjs?v=5904aafc", import.meta.url, { type: "module" });
  const worker = PDFWorker.create({ port, verbosity: 0 });
  // PDF.js asks for tables of characters and for standard fonts. The fonts are only needed to draw.
  class Tables {
    async fetch({ kind, filename }) {
      if (kind !== "cMapUrl") throw new Error(kind);
      try {
        return await characters(filename.replace(/\.bcmap$/, ""));
      } catch (error) {
        seen.table = false;
        throw error;
      }
    }
  }
  let task, timer, pages, onAbort;
  async function inspect() {
    task = getDocument({
      data: bytes,
      worker,
      BinaryDataFactory: Tables,
      disableWorkerRendering: true,
      disableFontFace: true,
      useSystemFonts: false,
      useWorkerFetch: false,
      enableXfa: false,
      stopAtErrors: true,
      useWasm: false,
      verbosity: 0,
    });
    const doc = await task.promise;
    pages = doc.numPages;
    if (pages > MAX_PAGES) return { pdf_status: "limit", pages };

    const page_lines = [];
    let lines = 0;
    const interval = Math.ceil(pages / 20);
    for (let i = 1; i <= pages; i++) {
      signal?.throwIfAborted();
      if (i === 1 || i % interval === 0 || i === pages) progress?.(i, pages);
      const own = await pageLines(await doc.getPage(i), extraction, seen);
      page_lines.push(own);
      lines += own;
    }
    // Without its table a font leaves no trace in the text, so the rest can't stand for the whole.
    let unreadable = !seen.table, partial = false;
    if (extraction) {
      const { info } = await doc.getMetadata();
      // A form that only Adobe Reader can draw shows the same "Please wait" page in every version.
      unreadable ||= info.IsXFAPresent && !info.IsAcroFormPresent;
      unreadable ||= seen.lost > seen.letters * 0.2 || seen.own > seen.letters * 0.3;
      partial = seen.gaps || seen.lost > 0 || seen.words;
      const files = extraction.active && !unreadable ? await attachments(doc) : [];
      if (files.length) {
        extraction.collect({ rows: files, columns: null });
        seen.any = true;
      }
    }
    return {
      pages,
      page_lines,
      pages_with_text: page_lines.filter((n) => n > 0).length,
      lines: lines || null,
      lines_approximate: lines > 0,
      pdf_status: unreadable ? "unreadable" : lines || seen.any ? "ok" : "no_text",
      ...(partial && { pdf_partial: true }),
    };
  }

  try {
    const guard = new Promise((resolve, reject) => {
      onAbort = () => reject(signal.reason);
      signal?.addEventListener("abort", onAbort, { once: true });
      // The time counts from the first message on. Before that, the reader itself is still being downloaded.
      port.addEventListener("message", () => (timer = setTimeout(() => resolve({ pdf_status: "limit", pages }), TIMEOUT_MS)), { once: true });
      port.onerror = () => resolve({ pdf_status: "unavailable", pages });
    });
    return await Promise.race([inspect(), guard]);
  } catch (error) {
    signal?.throwIfAborted();
    const status = error.name === "PasswordException" ? "locked" : error.message === "limit" ? "limit" : "unreadable";
    return { pdf_status: status, pages };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
    // Terminate even a stalled parser. The port belongs to this review only.
    task?.destroy().catch(() => {});
    worker.destroy();
    port.terminate();
  }
}
