// Demo files take the regular inspection path. No report or digest is precomputed.
const text = (lines, name) => new File([lines.join("\n") + "\n"], name, { type: "text/plain" });

/** The two invoices of the start page. The page is built from the same words, so it can name their digests. pair(label, value) joins a line. */
export function exampleInvoice({ file, title, fee: [label, ...fees], rows }, pair) {
  return fees.map((fee, i) => text([title, pair(label, fee), ...rows.map((row) => pair(...row))], `${file}-v${i + 1}.txt`));
}

/**
 * A folder as it was when its SHA256SUMS was written, except for the last line of one file.
 * digest(file) resolves to the SHA-256 of a file.
 */
export async function exampleList({ same, changed }, digest) {
  const [first, second] = same.map(([name, ...lines]) => text(lines, name));
  const [name, ...lines] = changed, [then, now] = lines.splice(-2).map((last) => text([...lines, last], name));
  const list = await Promise.all([first, then, second].map(async (file) => `${await digest(file)}  ${file.name}`));
  return { files: [first, now, second], list: text(list, "SHA256SUMS") };
}

export function exampleFile(kind, lang = "en") {
  if (kind === "pdf") return new File([catalog()], "Atelance-Sample.pdf", { type: "application/pdf" });
  if (kind === "json") {
    const data = {
      library: "Sample",
      version: 1,
      documents: [
        { title: "Field notes", pages: 8 },
        { title: "Inventory", pages: 16 },
      ],
    };
    return new File([JSON.stringify(data, null, 2) + "\n"], "catalog.json", { type: "application/json" });
  }
  if (kind === "error") {
    return new File([`{\n  "language": "${lang}",\n  "pages": 12,\n}\n`], "settings.json", { type: "application/json" });
  }
  throw new Error("Unknown sample");
}

// A synthetic, text-only PDF of an archive index.
function catalog() {
  const sections = [
    ["Research", 14],
    ["Illustrations", 20],
    ["Interviews", 10],
    ["Maps", 12],
    ["Field notes", 26],
    ["Appendices", 5],
  ];
  return buildPdf(
    sections.map(([title, count]) => [
      "Atelance Sample  /  " + title,
      ...Array.from({ length: count }, (_, i) => title + "  -  Document " + (i + 1)),
    ]),
  );
}

/**
 * The two price quotes as text, page by page. The PDF files are written from these lines, and the start
 * page quotes one of them, so both always say the same.
 */
export function quotePages({ title, scope, work, fee, currency, date, delivery, lines, removed, added }) {
  return [1, 2].map((version) => [
    [`ATELANCE STUDIO   /   ${title}`, work, `${fee[0]} ${fee[version]}`, currency, `${date[0]} ${date[version]}`, delivery],
    [`ATELANCE STUDIO   /   ${scope}`, lines[0], ...(version === 1 ? [removed] : []), lines[1], ...(version === 2 ? [added] : []), lines[2]],
  ]);
}
/** quote: the words of the price quote in the language of the page. */
export function exampleVersions(kind, quote) {
  if (kind === "fields") {
    // The line about the currency ends with its code, such as "Currency: USD".
    const currency = quote.currency.slice(-3), before = {
      order: { currency, total: 48000 },
      shipping: "standard",
      items: [{ qty: 400 }],
      gift: false,
    };
    const after = {
      items: [{ qty: 500 }],
      order: { total: 56000, currency },
      shipping: "standard",
      insured: true,
    };
    return [before, after].map(
      (data, i) =>
        new File([JSON.stringify(data, null, i ? 2 : 4)], "order-v" + (i + 1) + ".json", {
          type: "application/json",
        }),
    );
  }
  if (kind !== "compare") throw new Error("Unknown sample");
  return quotePages(quote).map((pages, i) => new File([buildPdf(pages)], `${quote.file}-v${i + 1}.pdf`, { type: "application/pdf" }));
}

// The built-in fonts of a PDF know the letters of Western European languages. Written as octal
// escapes they stay ASCII, so an offset in the file is an index into the string.
const WINDOWS = { "€": 0x80, "’": 0x92, "–": 0x96, "“": 0x93, "”": 0x94 };
const literal = (text) => text.replace(/[^\x20-\x7e]|[()\\]/g, (letter) => {
  const code = WINDOWS[letter] || letter.charCodeAt(0);
  if (code > 255) throw new Error(`"${letter}" is not in the encoding of the sample PDF`);
  return `\\${code.toString(8).padStart(3, "0")}`;
});

function buildPdf(sections) {
  const pages = sections.map((_, i) => 4 + i * 2 + " 0 R").join(" ");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages}] /Count ${sections.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
  for (const [title, ...body] of sections) {
    const lines = [`BT /F1 18 Tf 54 738 Td (${literal(title)}) Tj ET`];
    body.forEach((line, n) => lines.push(`BT /F1 12 Tf 54 ${698 - n * 22} Td (${literal(line)}) Tj ET`));
    const stream = lines.join("\n");
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length + 2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
  }
  let pdf = "%PDF-1.4\n";
  const xref = ["0000000000 65535 f "];
  for (const [index, body] of objects.entries()) {
    xref.push(String(pdf.length).padStart(10, "0") + " 00000 n ");
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  }
  const start = pdf.length;
  pdf += `xref\n0 ${xref.length}\n${xref.join("\n")}\n`;
  return pdf + `trailer\n<< /Root 1 0 R /Size ${xref.length} >>\nstartxref\n${start}\n%%EOF\n`;
}
