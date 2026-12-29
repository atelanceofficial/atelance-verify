/* What the documents say about files, links, examples and versions has to be true. */
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url)), read = (path) => readFile(join(ROOT, path), "utf8");
const DOCUMENTS = ["README.md", "README.tr.md", "CONTRIBUTING.md", "SECURITY.md", "SITE_DEPLOYMENT.md"];
/** The address GitHub gives a heading. */
const anchor = (heading) => heading.trim().toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").replace(/ /g, "-");
const headings = (text) => [...text.replace(/^```[^]*?^```/gm, "").matchAll(/^#{1,6} (.+)$/gm)].map(([, heading]) => anchor(heading));

test("links between the documents lead somewhere", async () => {
  for (const name of DOCUMENTS) {
    const text = await read(name), prose = text.replace(/^```[^]*?^```/gm, "").replace(/(`+)[^`]*?\1/g, "");
    for (const [, target] of prose.matchAll(/(?:\]\(|src=")((?!https?:)[^)"]+)[)"]/g)) {
      const [path, part] = target.split("#");
      if (path) await assert.doesNotReject(access(join(ROOT, path)), `${name}: ${target}`);
      if (part) assert(headings(path ? await read(path) : text).includes(part), `${name}: ${target}`);
    }
  }
});

test("the site links to headings that the documents have", async () => {
  for (const name of ["site/index.html", "site/tr/index.html"]) {
    const found = [...(await read(name)).matchAll(/atelanceofficial\/atelance-verify(?:\/blob\/main\/([\w.]+))?#([\w%-]+)"/g)];
    assert(found.length > 0, name);
    for (const [, file = "README.md", part] of found) assert(headings(await read(file)).includes(decodeURIComponent(part)), `${name}: ${file}#${part}`);
  }
});

test("the documents name the current versions and the examples that exist", async () => {
  const text = await read("README.md"), turkish = await read("README.tr.md"), site = JSON.parse(await read("src/site.json"));
  assert(text.includes(`Browser tool ${site.version} · Command line ${site.cli}`));
  assert(turkish.includes(`Tarayıcı aracı ${site.version} · Komut satırı ${site.cli}`));
  assert(text.includes(`Atelance Verify ${site.cli}, Git status`));
  assert(turkish.includes(`Atelance Verify ${site.cli}, Git durumu`));
  assert((await read("atelance_verify/__init__.py")).includes(`"${site.cli}"`) || (await read("atelance_verify/__init__.py")).includes(`'${site.cli}'`));
  const known = Object.keys(JSON.parse(await read("src/content/en.json")).app.examples.kinds);
  for (const guide of [text, turkish]) assert.deepEqual([...guide.matchAll(/\?example=(\w+)/g)].map(([, name]) => name).sort(), known.sort());
});

test("the Turkish guide says the same as the English one", async () => {
  // The same headings, tables and lists in the same order, and every command, option and limit in both.
  const shape = (text) => text.replace(/^```[^]*?^```/gm, "```").split("\n").map((line) => /^(#+|\||- |```|<)/.exec(line)?.[0]).filter(Boolean).join("");
  const code = (text) => [...text.replace(/^```[^]*?^```/gm, "").matchAll(/`([^`]+)`/g)].map(([, words]) => words).filter((words) => !words.startsWith("+")).flatMap((words) => words.split(" ")).filter((word) => !/^(?:FOLDER|FILE|KLASÖR|DOSYA)$/.test(word)).sort();
  const numbers = (text) => (/^### (?:Limits|Sınırlar)$([^]*?)^##/m.exec(text)[1].match(/\d[\d.,]*/g)).map((number) => number.replace(/\D/g, "")).sort();
  const [english, turkish] = await Promise.all(["README.md", "README.tr.md"].map(read));
  assert.equal(shape(turkish), shape(english));
  assert.deepEqual([...new Set(code(turkish))], [...new Set(code(english))]);
  assert.deepEqual(numbers(turkish), numbers(english));
});

test("the files and folders the documents name in code exist", async () => {
  for (const name of DOCUMENTS) {
    for (const [, path] of (await read(name)).matchAll(/`((?:site|src|tests|atelance_verify|examples)\/[\w./-]*)`/g)) {
      await assert.doesNotReject(access(join(ROOT, path)), `${name}: ${path}`);
    }
  }
});
