// Demo files take the regular inspection path. No report or digest is precomputed.
export function exampleFile(kind) {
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
    const invalid = '{\n  "language": "tr",\n  "pages": 12,\n}\n';
    return new File([invalid], "settings.json", { type: "application/json" });
  }
  throw new Error("Unknown sample");
}

// A synthetic, text-only PDF of an archive index. ASCII keeps /Length and
// cross-reference offsets equal to JavaScript string lengths.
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

export function exampleVersions(kind, lang) {
  if (kind === "fields") {
    const before = {
      order: { currency: "TRY", total: 48000 },
      shipping: "standard",
      items: [{ qty: 400 }],
      gift: false,
    };
    const after = {
      items: [{ qty: 500 }],
      order: { total: 56000, currency: "TRY" },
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
  if (kind !== "compare") throw new Error("Unknown comparison");
  const tr = lang === "tr";
  return [false, true].map((revised) => {
    const price = revised ? "56.000,00 TL" : "48.000,00 TL";
    const day = revised ? "19" : "12";
    const offer = tr
      ? [
          [
            "ATELANCE STUDIO   /   Teklif 024",
            "Katalog projesi",
            "Proje bedeli: " + price,
            "Para birimi: TRY",
            "Teslim tarihi: " + day + " Mart 2027",
            "Teslim: PDF, SVG",
          ],
          [
            "ATELANCE STUDIO   /   Kapsam",
            "Renk ve tipografi",
            ...(!revised ? ["Kargo dahil"] : []),
            "Dijital prova dahil",
            ...(revised ? ["Bir ek revizyon dahil"] : []),
            "Referans: 024",
          ],
        ]
      : [
          [
            "ATELANCE STUDIO   /   Estimate 024",
            "Catalogue design",
            "Project fee: " + (revised ? "56,000.00" : "48,000.00") + " TRY",
            "Currency: TRY",
            "Delivery: " + day + " March 2027",
            "Deliverables: PDF, SVG",
          ],
          [
            "ATELANCE STUDIO   /   Scope",
            "Colour and typography",
            ...(!revised ? ["Shipping included"] : []),
            "Digital proof included",
            ...(revised ? ["One extra revision included"] : []),
            "Valid for 14 days.",
          ],
        ];
    const file = (tr ? "Teklif" : "Estimate") + (revised ? "-v2.pdf" : "-v1.pdf");
    return new File([buildPdf(offer)], file, { type: "application/pdf" });
  });
}

function buildPdf(sections) {
  const pages = sections.map((_, i) => 4 + i * 2 + " 0 R").join(" ");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages}] /Count ${sections.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  for (const [title, ...body] of sections) {
    const lines = [`BT /F1 18 Tf 54 738 Td (${title}) Tj ET`];
    body.forEach((line, n) => lines.push(`BT /F1 12 Tf 54 ${698 - n * 22} Td (${line}) Tj ET`));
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
