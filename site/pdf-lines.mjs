// Read the embedded text layer only. Never render a document, execute actions,
// load linked resources, or count bytes/newlines from compressed PDF streams.
import { getDocument, PDFWorker } from "./vendor/pdfjs/pdf.min.mjs";

const MAX_PAGES = 1000;
const MAX_RUNS_PER_PAGE = 100000;
const TIMEOUT_MS = 25000;

// A comparison opts in to short-lived text rows. Normal file inspections
// keep only the original numeric measurements, even for large documents.
function lineText(parts) {
  const rtl = parts[0].dir === "rtl";
  parts.sort((a, b) => (rtl ? b.start - a.start : a.start - b.start));
  const text = [];
  let last;
  for (const part of parts) {
    if (last) {
      const gap = rtl ? last.start - part.end : part.start - last.end;
      if (gap > Math.min(last.size, part.size) * 0.16) text.push(" ");
    }
    text.push(part.str);
    last = part;
  }
  return text.join("").replace(/\s+/gu, " ").trim();
}

async function pageLines(page, extraction) {
  const reader = page.streamTextContent().getReader();
  const rows = [];
  let runs = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      runs += value.items.length;
      if (runs > MAX_RUNS_PER_PAGE) throw new RangeError("limit");
      for (const item of value.items) {
        if (!item.str?.trim() || !item.transform) continue;
        // A line may be split into multiple runs by fonts, colors or columns.
        // Project each baseline onto its normal. Group nearby positions on
        // the same axis, even when the PDF draws its text out of order.
        const [a, b, , , x, y] = item.transform;
        let angle = Math.atan2(b, a);
        if (item.dir === "ttb") angle += Math.PI / 2;
        const axis = (Math.round((angle * 180) / Math.PI) + 180) % 180;
        const radians = (axis * Math.PI) / 180;
        const offset = y * Math.cos(radians) - x * Math.sin(radians);
        if (!Number.isFinite(offset)) continue;
        const row = { axis, offset, size: item.height || 1 };
        if (extraction?.active) {
          extraction.remaining -= item.str.length + 1;
          if (extraction.remaining < 0) {
            extraction.active = false;
            extraction.collect(null);
          } else {
            row.str = item.str;
            row.dir = item.dir;
            row.start = x * Math.cos(radians) + y * Math.sin(radians);
            row.end = row.start + (item.width || 0);
          }
        }
        rows.push(row);
      }
    }
  } finally {
    reader.releaseLock();
    page.cleanup();
  }

  rows.sort((a, b) => a.axis - b.axis || a.offset - b.offset);
  let count = 0;
  let last;
  const groups = extraction?.active ? [] : null;
  for (const row of rows) {
    const tolerance = Math.max(0.3, Math.min(3, row.size * 0.2));
    if (!last || last.axis !== row.axis || row.offset - last.offset > tolerance) {
      count++;
      last = row;
      groups?.push([]);
    }
    if (groups) groups[count - 1].push(row);
  }
  if (groups) extraction.collect(groups.reverse().map(lineText));
  return count;
}

export async function inspectPdf(bytes, progress, signal, collect) {
  signal?.throwIfAborted();
  const extraction = collect && { collect, active: true, remaining: 1024 * 1024 };
  const port = new Worker(new URL("./vendor/pdfjs/pdf.worker.min.mjs", import.meta.url), { type: "module" });
  const worker = PDFWorker.create({ port, verbosity: 0 });
  let task, timer, pages, onAbort;
  async function inspect() {
    task = getDocument({
      data: bytes,
      worker,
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
      const count = await pageLines(await doc.getPage(i), extraction);
      page_lines.push(count);
      lines += count;
    }
    return {
      pages,
      page_lines,
      pages_with_text: page_lines.filter((n) => n > 0).length,
      lines: lines || null,
      lines_approximate: lines > 0,
      pdf_status: lines ? "ok" : "no_text",
    };
  }

  try {
    const guard = new Promise((resolve, reject) => {
      onAbort = () => reject(signal.reason);
      signal?.addEventListener("abort", onAbort, { once: true });
      timer = setTimeout(() => resolve({ pdf_status: "limit", pages }), TIMEOUT_MS);
      port.onerror = () => resolve({ pdf_status: "unavailable", pages });
    });
    return await Promise.race([inspect(), guard]);
  } catch (error) {
    signal?.throwIfAborted();
    const status =
      error.name === "PasswordException" ? "locked" : error.message === "limit" ? "limit" : "unreadable";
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
