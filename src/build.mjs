#!/usr/bin/env node
/*
 * Builds the seven pages from one template and one copy file per language.
 *
 *   node src/build.mjs           writes the pages, the manifests, the sitemap, the content stamps and the offline copy
 *   node src/build.mjs --check   fails when the committed files are out of date
 *   node src/build.mjs --draft   leaves out languages whose copy is not ready and tolerates missing files
 *
 * There are no dependencies. Everything under site/ stays readable and is served as it is.
 * A reference such as "/style.css?v=1a2b3c4d" carries the first digits of the file's own SHA-256,
 * so a changed file gets a new address and an unchanged one stays cached.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { whole } from "./html.mjs";
import { commonHeaders, offline } from "./offline.mjs";
import { missing, page } from "./page.mjs";
import { checkInvoice } from "./samples.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "site");
const json = async (path) => JSON.parse(await readFile(path, "utf8"));

// ---- copy ----
const PLURAL = new Set(["zero", "one", "two", "few", "many", "other"]);
const isPlural = (node) => typeof node.other === "string" && Object.keys(node).every((key) => PLURAL.has(key));
function leaves(node, path = "") {
  if (typeof node === "string" || isPlural(node)) return [[path, node]];
  if (Array.isArray(node)) return node.flatMap((value, i) => leaves(value, `${path}[${i}]`));
  return Object.entries(node).flatMap(([key, value]) => leaves(value, path ? `${path}.${key}` : key));
}
const marks = (text) => [
  ...(text.match(/\{\w+\}/g) || []),
  ...(text.match(/\]\(\w+\)/g) || []),
  ...(text.match(/`[^`]+`/g) || []),
  ...(text.match(/\*[^*]+\*/g) || []).map(() => "*"),
].sort().join(" ");

/** The Chinese headings are set in a font that holds only the characters they use. */
async function missingCharacters(copy, keys) {
  const cut = await readFile(join(here, "noto-serif-sc.txt"), "utf8").catch(() => ""), text = JSON.stringify(keys.map((key) => key.split(".").reduce((node, part) => node[part], copy)));
  return [...new Set(text)].filter((letter) => letter.codePointAt(0) > 0x2e00 && !cut.includes(letter)).join("");
}

/** Every language has the same keys, the same placeholders, its own plural forms and no empty text. */
export function compareCopy(reference, copy, code) {
  const problems = [], expected = new Map(leaves(reference)), found = new Map(leaves(copy));
  const forms = new Intl.PluralRules(code).resolvedOptions().pluralCategories;
  for (const [path, value] of expected) {
    const own = found.get(path);
    if (own === undefined) {
      problems.push(`${code}: ${path} is missing`);
      continue;
    }
    if (typeof value !== typeof own) {
      problems.push(`${code}: ${path} has the wrong shape`);
      continue;
    }
    if (typeof value === "object" && String(Object.keys(own).sort()) !== String([...forms].sort())) {
      problems.push(`${code}: ${path} needs the plural forms ${forms.join(", ")}`);
      continue;
    }
    const model = marks(typeof value === "string" ? value : value.other);
    for (const [form, text] of typeof own === "string" ? [["", own]] : Object.entries(own)) {
      // "a single file" may leave the number out, everything else has to be there
      const optional = form && form !== "other" ? model.replace(/ ?\{n\}/, "").trim() : model;
      if (!text.trim()) problems.push(`${code}: ${path} ${form} is empty`);
      else if (marks(text) !== model && marks(text) !== optional) problems.push(`${code}: ${path} ${form} needs the marks "${model}", has "${marks(text)}"`);
    }
  }
  for (const path of found.keys()) if (!expected.has(path)) problems.push(`${code}: ${path} is unknown`);
  return problems;
}

// ---- content stamps ----
const TEXT = /\.(?:m?js|css|svg|html|webmanifest)$/;
// "/style.css?v=0", "./seal.mjs?v=0" and the path of an address on this site, never the host in front of it
const REFERENCE = /(?<=["'`(,\s]|\/\/[\w-]+(?:\.[\w-]+)+)((?:\/|\.{1,2}\/)[\w@./-]+\.(?:m?js|css|svg|png|jpg|webp|avif|woff2|webmanifest))\?v=[\w.]+/g;
const addressed = (text, from) => [...text.matchAll(REFERENCE)].map(([whole, reference]) => [posix.resolve(posix.dirname(from), reference), whole.slice(reference.length + 3)]);
const digest = (data) => createHash("sha256").update(data).digest("hex").slice(0, 8);

function stamper(draft) {
  const files = new Map(), open = new Set();
  async function load(path) {
    if (files.has(path)) return files.get(path);
    if (open.has(path)) throw new Error(`Circular reference through ${path}`);
    open.add(path);
    let data = await readFile(join(out, path)).catch((error) => {
      if (!draft) throw new Error(`${path} is referred to but does not exist`, { cause: error });
      return Buffer.alloc(0);
    });
    const before = data;
    if (TEXT.test(path) && !path.startsWith("/vendor/")) data = Buffer.from(await stamp(data.toString("utf8"), path));
    open.delete(path);
    const file = { data, changed: !data.equals(before), stamp: digest(data) };
    files.set(path, file);
    return file;
  }
  async function stamp(text, from) {
    const stamps = new Map();
    for (const [path] of addressed(text, from)) stamps.set(path, (await load(path)).stamp);
    return text.replace(REFERENCE, (_, reference) => `${reference}?v=${stamps.get(posix.resolve(posix.dirname(from), reference))}`);
  }
  return { files, load, stamp };
}

async function tree(folder, prefix = "") {
  const entries = await readdir(folder, { withFileTypes: true });
  const lists = await Promise.all(entries.map((entry) => {
    const path = `${prefix}/${entry.name}`;
    return entry.isDirectory() ? tree(join(folder, entry.name), path) : [path];
  }));
  return lists.flat().sort();
}

/** The modules a page loads before it can start, in the order they are found. */
function graph(files, entry) {
  const found = new Map();
  (function visit(path) {
    for (const [, reference, stamp] of files.get(path).data.toString("utf8").matchAll(/^import [^;]*?"(\.[^"?]+)\?v=(\w+)"/gm)) {
      const target = posix.resolve(posix.dirname(path), reference);
      if (found.has(target)) continue;
      found.set(target, `${target}?v=${stamp}`);
      visit(target);
    }
  })(entry);
  return [...found.values()];
}

// Chromium has no word for "any file" and ignores an entry that tries. These are the usual downloads and documents.
const OPENS = {
  "application/octet-stream": [".7z", ".apk", ".appimage", ".bin", ".bz2", ".deb", ".dmg", ".exe", ".gz", ".img", ".iso", ".jar", ".msi", ".pkg", ".rar", ".rpm", ".tar", ".tgz", ".xz", ".zip", ".zst"],
  "application/pdf": [".pdf"],
  "application/json": [".json"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
  "text/plain": [".asc", ".csv", ".log", ".md", ".md5", ".sha1", ".sha256", ".sha512", ".txt"],
};
/** An installed copy opens in the language it was installed from. */
const manifest = ({ site, locale, t }) => ({
  id: locale.path,
  name: "Atelance Verify",
  short_name: "Verify",
  description: t.meta.description,
  lang: locale.tag,
  dir: locale.dir,
  start_url: locale.path,
  scope: "/",
  display: "standalone",
  background_color: "#090b0a",
  theme_color: "#090b0a",
  icons: site.icons.map(([src, sizes, purpose]) => ({ src: `${src}?v=0`, sizes, type: src.endsWith(".svg") ? "image/svg+xml" : "image/png", ...(purpose && { purpose }) })),
  file_handlers: [{ action: locale.path, accept: OPENS }],
});

export async function build({ draft = false } = {}) {
  const site = await json(join(here, "site.json"));
  const copies = new Map(), problems = [], cards = await json(join(here, "cards.json")).catch(() => ({}));
  for (const { code } of site.locales) copies.set(code, await json(join(here, "content", `${code}.json`)).catch(() => null));
  for (const { code } of site.locales) {
    const own = copies.get(code), found = own ? compareCopy(copies.get("en"), own, code) : [`${code}: the copy file is missing`];
    if (!found.length) found.push(...(await checkInvoice(own.app)).map((text) => `${code}: ${text}`));
    if (!found.length && code === "zh") {
      const missing = await missingCharacters(own, site.display);
      if (missing) found.push(`zh: the heading font has no ${missing}; run python src/fonts.py`);
    }
    if (!draft && !found.length && cards[code] !== own.hero.title) found.push(`${code}: the share picture shows another headline; run node src/cards.mjs ${code}`);
    if (!found.length) continue;
    if (!draft) problems.push(...found);
    else {
      // English stays in any case: every other language is compared with it.
      if (code !== "en") copies.delete(code);
      console.warn(`${code === "en" ? "Please correct" : "Left out"}:\n${found.join("\n")}`);
    }
  }
  if (problems.length) throw new Error(`The copy files are not ready:\n${problems.join("\n")}`);

  const { files, load, stamp } = stamper(draft), output = new Map();
  // Stamp every script and style sheet, including those that only another module refers to.
  const own = (path) => /\.(?:m?js|css)$/.test(path) && !/^\/(?:vendor|offline)\/|^\/sw\.js$/.test(path);
  for (const path of await tree(out)) if (own(path)) await load(path);
  for (const [path, file] of files) if (file.changed) output.set(path, file.data);
  const modules = graph(files, "/app.mjs");
  for (const locale of site.locales) {
    const t = copies.get(locale.code);
    if (!t) continue;
    output.set(`${locale.path}index.html`, Buffer.from(await stamp(whole(String(await page({ site, locale, t, modules }))), "/index.html")));
    output.set(`${locale.path}404.html`, Buffer.from(await stamp(whole(String(missing({ site, locale, t }))), "/index.html")));
    output.set(`${locale.path}manifest.webmanifest`, Buffer.from(await stamp(`${JSON.stringify(manifest({ site, locale, t }), null, 2)}\n`, "/index.html")));
  }
  const alternates = [...site.locales.map((l) => [l.tag, l.path]), ["x-default", "/"]]
    .map(([tag, path]) => `    <xhtml:link rel="alternate" hreflang="${tag}" href="${site.origin}${path}"/>`).join("\n");
  output.set("/sitemap.xml", Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${site.locales.map(({ path }) => `  <url>\n    <loc>${site.origin}${path}</loc>\n${alternates}\n  </url>`).join("\n")}
</urlset>
`));

  const pages = new Map(site.locales.filter(({ code }) => copies.get(code)).map(({ path }) => [path, output.get(`${path}index.html`)]));
  const { name, kit, worker } = offline({
    pages, addressed, headers: commonHeaders(await readFile(join(out, "_headers"), "utf8")),
    worker: await readFile(join(here, "sw.js"), "utf8"), read: (path) => files.get(path).data,
  });
  output.set(name, kit);
  output.set("/sw.js", worker);
  return output;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check"), stale = [], output = await build({ draft: process.argv.includes("--draft") });
  // The copy of the version before this one has another name.
  for (const path of await tree(join(out, "offline"), "/offline").catch(() => [])) {
    if (output.has(path)) continue;
    stale.push(path);
    if (!check) await unlink(join(out, path));
  }
  for (const [path, data] of output) {
    const target = join(out, path);
    const current = await readFile(target).catch(() => null);
    if (current?.equals(data)) continue;
    stale.push(path);
    if (check) continue;
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);
  }
  if (check && stale.length) {
    console.error(`Out of date: ${stale.join(", ")}\nRun node src/build.mjs and commit the result.`);
    process.exitCode = 1;
  } else console.log(stale.length ? `Wrote ${stale.join(", ")}` : "Everything is up to date.");
}
