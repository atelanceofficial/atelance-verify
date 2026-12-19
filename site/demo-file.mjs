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
  const pages = sections.map((_, i) => 4 + i * 2 + " 0 R").join(" ");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages}] /Count ${sections.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  for (const [title, count] of sections) {
    const lines = [`BT /F1 18 Tf 54 738 Td (Atelance Sample  /  ${title}) Tj ET`];
    for (let n = 1; n <= count; n++) {
      lines.push(`BT /F1 12 Tf 54 ${720 - n * 22} Td (${title}  -  Document ${n}) Tj ET`);
    }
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
