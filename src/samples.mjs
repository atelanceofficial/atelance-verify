/*
 * Everything the start page shows as an example is made from the example files themselves: the same
 * code builds them in the browser, and every value is computed here, never typed by hand.
 */
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { describeEdit } from "../site/compare-versions.mjs";
import { exampleFile, exampleInvoice, exampleList, quotePages } from "../site/demo-file.mjs";
import { plan } from "../site/seal.mjs";

const { jsonSyntax } = createRequire(import.meta.url)("../site/review-engine.js");
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const digest = async (file) => sha256(Buffer.from(await file.arrayBuffer()));

/** A value with the digits that differ from the other version set apart: [["4", true], ["8.000,00 TL", false]] */
export function marked(value, other) {
  const parts = [];
  for (let i = 0; i < value.length; i++) {
    const changed = value[i] !== other[i];
    if (parts.length && parts.at(-1)[1] === changed) parts.at(-1)[0] += value[i];
    else parts.push([value[i], changed]);
  }
  return parts;
}

/** The same line as ui.mjs writes: a label, the colon of the language and a value. */
const pairs = (pattern) => (label, value) => pattern.replace(/\{(\w+)\}/g, (_, key) => ({ label, value })[key]);

export async function samples({ pair, examples: { invoice, quote, list: folder } }, lang) {
  const files = exampleInvoice(invoice, pairs(pair)), fees = invoice.fee.slice(1);
  const [before, after] = await Promise.all(files.map(async (file, i) => ({
    name: file.name, sha256: await digest(file), fee: marked(fees[i], fees[1 - i]),
  })));

  // the first line in which the two PDF quotes differ, as the comparison shows it
  const [[first], [second]] = quotePages(quote), at = first.findIndex((line, i) => line !== second[i]);
  const { words, deltas: [delta] } = describeEdit({ kind: "changed", before: { text: first[at] }, after: { text: second[at] } }, lang);

  const json = await exampleFile("error", lang).text(), { json_error: error } = jsonSyntax(json), lines = json.split("\n");

  const { files: now, list } = await exampleList(folder, digest), listed = new Map((await list.text()).trim().split("\n").map((line) => line.split("  ").reverse()));
  return {
    invoice, before, after,
    different: [...before.sha256].filter((digit, i) => digit !== after.sha256[i]).length,
    word: sha256("Verify"),
    pdf: await digest(exampleFile("pdf")),
    lines: words, delta,
    json: { ...error, lines: [error.line - 1, error.line, error.line + 1].map((line) => [line, lines[line - 1]]) },
    list: { sha256: await digest(list), rows: await Promise.all(now.map(async (file) => [file.name, listed.get(file.name) === (await digest(file)) ? "match" : "mismatch"])) },
  };
}

/** The pair has to show what the page says about it: one digit apart, and two seals nobody can mix up. */
export async function checkInvoice({ pair, examples: { invoice } }) {
  const problems = [], [before, after] = await Promise.all(exampleInvoice(invoice, pairs(pair)).map(digest));
  const [, one, two] = invoice.fee, changed = marked(one, two).filter(([, differs]) => differs);
  if (one.length !== two.length || changed.length !== 1 || changed[0][0].length !== 1) problems.push("the two totals have to differ in exactly one digit");
  const [a, b] = [before, after].map(plan);
  if (a.tone === b.tone || a.outer.style === b.outer.style || a.inner.style === b.inner.style) problems.push("the two seals have to differ in colour and in both cuts; change the number of the invoice");
  return problems;
}
