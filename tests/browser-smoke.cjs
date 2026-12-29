/*
 * The whole site in a real browser, served with the rules of site/_headers.
 *
 *   node tests/browser-smoke.cjs                 every part, four side by side
 *   node tests/browser-smoke.cjs print offline   only the parts whose name starts with one of these
 *
 * Playwright and its Chromium have to be available. CHROMIUM_PATH selects another browser and JOBS
 * another number of parts at a time. No part depends on another one, and every fixture is made here.
 * PATIENCE=5000 gives up after five seconds instead of twenty, which helps while a test is being written.
 * FIREFOX_PATH takes an ordinary Firefox instead. Its driver can do less, see firefox.cjs.
 */
const assert = require("node:assert/strict"), crypto = require("node:crypto"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { chromium } = require("playwright");
const { serve, SITE } = require("./site-server.cjs");
const FIREFOX = process.env.FIREFOX_PATH, ordinary = FIREFOX && require("./firefox.cjs");

const ROOT = path.join(__dirname, ".."), read = (...name) => fs.readFileSync(path.join(ROOT, ...name), "utf8");
const site = JSON.parse(read("src", "site.json")), copy = (code) => JSON.parse(read("src", "content", `${code}.json`));
const sha256 = (data) => crypto.createHash("sha256").update(data).digest("hex");
const file = (name, value = "", mimeType = "text/plain") => ({ name, mimeType, buffer: Buffer.from(value) });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
// "SHA-256" carries an invisible joiner on the screen, so that it never breaks at its hyphen
const plain = (text) => text.replace(/\u2060/g, "");
// ... and the dot between two facts stays on the line of the first one
const loose = (text) => text.replace(/\u00a0/g, " ");
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);

/** A valid PDF from the text of its objects. The first one is the catalogue. */
function bound(objects, name) {
  let source = "%PDF-1.4\n";
  const offsets = ["0000000000 65535 f "];
  objects.forEach((object, i) => {
    offsets.push(`${String(source.length).padStart(10, "0")} 00000 n `);
    source += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  return file(name, `${source}xref\n0 ${offsets.length}\n${offsets.join("\n")}\ntrailer\n<< /Root 1 0 R /Size ${offsets.length} >>\nstartxref\n${source.length}\n%%EOF\n`, "application/pdf");
}
const stream = (text, entries = "") => `<< ${entries} /Length ${text.length} >>\nstream\n${text}\nendstream`;
/**
 * rows: the number of lines on each page. Separate text runs share a baseline and the streams contain
 * no line breaks, so counting bytes instead of reading the text cannot pass.
 */
function pdf(rows, name = "sample.pdf") {
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${rows.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}] /Count ${rows.length} >>`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  for (const count of rows) {
    const text = Array.from({ length: count }, (_, i) => `BT /F1 12 Tf 40 ${750 - 18 * i} Td (Private sample) Tj ET BT /F1 12 Tf 260 ${750 - 18 * i} Td (Second run) Tj ET`).join(" ");
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length + 2} 0 R >>`, stream(text));
  }
  return bound(objects, name);
}
/** A document with more than a million letters. Its price stands near the end. */
const book = (name, price) => bound([
  "<< /Type /Catalog /Pages 2 0 R >>",
  `<< /Type /Pages /Kids [${Array.from({ length: 25 }, (_, i) => `${4 + i * 2} 0 R`).join(" ")}] /Count 25 >>`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ...Array.from({ length: 25 }, (_, page) => [
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + page * 2} 0 R >>`,
    stream(Array.from({ length: 45 }, (_, i) => `BT /F1 4 Tf 40 ${750 - 15 * i} Td (${page === 23 && i === 7 ? `Total ${price} EUR` : `${page + 1}.${i + 1} ${"lorem ipsum ".repeat(85)}`}) Tj ET`).join(" ")),
  ]).flat(),
], name);
/** A form with one field, one comment and one file inside. Its page has a single line of text. */
const form = (name, { total, comment, invoice }) => bound([
  "<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [6 0 R] /DA (/F1 12 Tf 0 g) /DR << /Font << /F1 3 0 R >> >> >> /Names << /EmbeddedFiles << /Names [(invoice.xml) 8 0 R] >> >> >>",
  "<< /Type /Pages /Kids [4 0 R] /Count 1 >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R /Annots [6 0 R 7 0 R] >>",
  stream("BT /F1 12 Tf 40 700 Td (Total amount:) Tj ET"),
  `<< /Type /Annot /Subtype /Widget /FT /Tx /T (total) /V (${total}) /DA (/F1 12 Tf 0 g) /Rect [150 694 300 714] >>`,
  `<< /Type /Annot /Subtype /Text /Contents (${comment}) /Rect [40 640 60 660] >>`,
  "<< /Type /Filespec /F (invoice.xml) /UF (invoice.xml) /EF << /F 9 0 R >> >>",
  stream(invoice, "/Type /EmbeddedFile"),
], name);
/** One line in a standard Chinese font, which is not part of the file. */
const chinese = (name, text) => bound([
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [4 0 R] /Count 1 >>",
  "<< /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /UniGB-UCS2-H /DescendantFonts [<< /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (GB1) /Supplement 2 >> >>] >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>",
  stream(`BT /F1 12 Tf 40 700 Td <${Buffer.from(text, "utf16le").swap16().toString("hex")}> Tj ET`),
], name);

/** A list with bullets from a symbol font. Such a font says that its bullet has a code that no other font knows. */
const bullets = (name, price) => bound([
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [5 0 R] /Count 1 >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Symbol /ToUnicode 7 0 R >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents 6 0 R >>",
  stream(`BT /F2 12 Tf 40 700 Td (\\267) Tj ET BT /F1 12 Tf 50 700 Td (Design ${price} EUR) Tj ET BT /F2 12 Tf 40 680 Td (\\267) Tj ET BT /F1 12 Tf 50 680 Td (Support 900 EUR) Tj ET`),
  stream("/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /Own def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange 1 beginbfchar <B7> <F0B7> endbfchar endcmap CMapName currentdict /CMap defineresource pop end end"),
], name);

/** One tab with everything the parts need. Whatever goes wrong in it is collected and checked by tidy(). */
async function open(browser, base, address = "", { width = 390, height = 844, clipboard = false, reducedMotion = "reduce", ...options } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion, acceptDownloads: true, permissions: clipboard ? ["clipboard-write", "clipboard-read"] : [], ...options });
  const errors = [], foreign = [];
  // All parts share one clipboard, so only the part that needs it writes to it.
  await context.addInitScript((real) => {
    const write = navigator.clipboard?.writeText.bind(navigator.clipboard);
    if (write) navigator.clipboard.writeText = async (text) => {
      window.copied = text;
      if (real) await write(text);
    };
    addEventListener("securitypolicyviolation", ({ violatedDirective, blockedURI }) => console.error(`policy: ${violatedDirective} ${blockedURI}`));
    // Safari writes other digits for plain "ar" than the page does, so every number needs its full language tag.
    Intl.NumberFormat = new Proxy(Intl.NumberFormat, { construct: (Format, [tag, ...rest]) => new Format(tag === "ar" ? "ar-u-nu-arab" : tag, ...rest) });
  }, clipboard);
  context.on("request", (request) => {
    if (!request.url().startsWith(base) && !request.url().startsWith("blob:")) foreign.push(request.url());
  });
  const page = await context.newPage();
  page.setDefaultTimeout(Number(process.env.PATIENCE) || 20000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const l = (selector) => page.locator(selector);
  const tab = {
    page, context, errors, foreign, l, base,
    async go(next) {
      await page.goto(base + next);
      await page.waitForSelector("html[data-ready]");
    },
    click: (selector) => l(selector).first().click(),
    text: async (selector) => plain((await l(selector).first().textContent()).trim()),
    texts: async (selector) => (await l(selector).allTextContents()).map((text) => plain(text.trim())),
    count: (selector) => l(selector).count(),
    fill: (selector, value) => l(selector).fill(value),
    /** The browser types a long text line by line for fill(), which takes minutes. A paste arrives at once. */
    paste: (selector, value) => l(selector).evaluate((field, text) => {
      field.value = text;
      field.dispatchEvent(new InputEvent("input", { inputType: "insertFromPaste", bubbles: true }));
    }, value),
    /** A paste that goes into no field. */
    pasteAnywhere: (value) => page.evaluate((text) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", text);
      document.activeElement?.blur();
      // Firefox takes the text from the last two only.
      document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true, bubbles: true, dataType: "text/plain", data: text }));
    }, value),
    upload: (selector, files) => l(selector).setInputFiles(files),
    seen: (selector) => l(selector).first().isVisible(),
    until: (selector) => l(selector).first().waitFor(),
    says: (selector, text) => page.waitForFunction(([where, wanted]) => document.querySelector(where)?.textContent.trim().replace(/\u2060/g, "") === wanted, [selector, plain(text)]),
    focus: () => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName),
    copied: () => page.evaluate(() => window.copied),
    address: () => new URL(page.url()),
    digest: async () => (await l("#fingerprint").textContent()).replace(/\s/g, ""),
    /** Opens the menu if the action lives in one, and returns what was saved. */
    async save(id) {
      if (!(await l(id).isVisible())) {
        await page.click(".save-menu summary");
        await tab.until(id);
      }
      const [download] = await Promise.all([page.waitForEvent("download"), page.click(id)]);
      const data = fs.readFileSync(await download.path());
      // Firefox counts files of the same name: "a.txt.verify(1).json".
      return { name: download.suggestedFilename().replace(/\(\d+\)(?=\.\w+$)/, ""), data, text: data.toString("utf8") };
    },
    async record() {
      const { text, name } = await tab.save("#save-report");
      assert(!text.includes("\u2060"), "a saved report has no invisible characters");
      assert.match(name, /\.verify\.json$/);
      return JSON.parse(text);
    },
    async chooser(selector, files) {
      const [picker] = await Promise.all([page.waitForEvent("filechooser"), tab.click(selector)]);
      await picker.setFiles(files);
    },
    /** Opens files and waits until their report has taken the place of the one before. */
    async report(files, id = "#single-file") {
      await page.evaluate(() => document.getElementById("result-title")?.setAttribute("data-old", ""));
      await tab.upload(id, files);
      await tab.until("#result-title:not([data-old])");
    },
    drop: (names, at = 0.5) => page.evaluate(([list, share]) => {
      const dataTransfer = new DataTransfer(), init = { bubbles: true, cancelable: true, dataTransfer, clientX: innerWidth * share, clientY: innerHeight * share };
      for (const [name, text] of list) dataTransfer.items.add(new File([text], name));
      document.body.dispatchEvent(new DragEvent("dragenter", init));
      document.body.dispatchEvent(new DragEvent("dragover", init));
      const offered = [...document.querySelectorAll(".drop-half")].map((half) => half.textContent + (half.hasAttribute("data-over") ? " *" : ""));
      document.body.dispatchEvent(new DragEvent("drop", init));
      return offered;
    }, [names, at]),
    /** No error, no request to another host, nothing wider than the screen, no hole in a sentence. */
    async tidy(label) {
      const found = await page.evaluate(() => {
        const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
        return {
          width: [document.body.scrollWidth, innerWidth],
          holes: document.body.innerText.match(/.*(?:(?<!\\u)\{\w+\}|undefined|NaN|\[object|[\u0660-\u0669]).*/g),
          twice: ids.filter((id, i) => ids.indexOf(id) !== i),
          torn: [...document.querySelectorAll(".digits > span > span")].filter((group) => new Set([...group.childNodes].flatMap((part) => {
            const range = document.createRange();
            range.selectNodeContents(part);
            return [...range.getClientRects()].map(({ bottom }) => Math.round(bottom / 4));
          })).size > 1).map((group) => group.textContent),
          unnamed: [...document.querySelectorAll("button, a, input:not([type=file]), textarea, summary")].filter((node) => node.checkVisibility() && !(node.textContent.trim() || node.getAttribute("aria-label") || node.labels?.length)).map((node) => node.outerHTML.slice(0, 120)),
        };
      });
      // Every visible line of text is asked, at both ends and in the middle, whether something lies on top of it.
      const covered = await page.evaluate(() => {
        const found = [], start = scrollY, range = document.createRange(), walk = document.createTreeWalker(document.querySelector("dialog[open]") || document.body, NodeFilter.SHOW_TEXT);
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
          const own = node.parentElement;
          if (!node.data.trim() || own.closest(".sr, .skip, svg, option") || !own.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || getComputedStyle(own).pointerEvents === "none") continue;
          range.selectNodeContents(node);
          const lines = range.getClientRects().length;
          for (let i = 0; i < lines; i++) {
            const part = () => range.getClientRects()[i], from = part();
            if (from.width < 4) continue;
            // The way to the next page stays at the lower edge of the window, over whatever passes there.
            if (from.top < 0 || from.bottom > innerHeight - 80) own.scrollIntoView({ block: "center", behavior: "instant" });
            let clip = own;
            while (clip && getComputedStyle(clip).overflow === "visible") clip = clip.parentElement;
            if (clip === document.body || clip === document.documentElement) clip = null;
            const middle = () => part().top + part().height / 2, inside = (at, { top, bottom } = clip.getBoundingClientRect()) => at >= top && at <= bottom;
            if (clip && !inside(middle())) continue;
            // A text can be taller than the window.
            if (middle() < 0 || middle() > innerHeight) scrollBy({ top: middle() - innerHeight / 2, behavior: "instant" });
            const { x, width } = part(), at = middle(), box = clip?.getBoundingClientRect();
            for (const left of [x + 1.5, x + width / 2, x + width - 1.5]) {
              if (box && (left < box.left || left > box.right)) continue;
              const top = document.elementFromPoint(left, at);
              if (!top || !(own.contains(top) || top.contains(own))) found.push(`"${node.data.trim().slice(0, 40)}" is under ${top ? `<${top.localName} class="${top.getAttribute("class") || ""}" id="${top.id}">` : "nothing"}`);
            }
          }
        }
        scrollTo({ top: start, behavior: "instant" });
        return [...new Set(found)];
      });
      assert.deepEqual(covered, [], label);
      assert.deepEqual(found.torn, [], `${label}: eight digits stay on one line`);
      assert.deepEqual(errors, [], label);
      assert.deepEqual(foreign, [], label);
      assert.equal(found.width[0], found.width[1], `${label}: wider than the screen`);
      assert.equal(found.holes, null, label);
      assert.deepEqual([found.twice, found.unnamed], [[], []], label);
    },
  };
  await tab.go(address);
  return tab;
}
/** Runs in the page: under which part of the two files the columns of a comparison start. */
const columns = () => {
  const starts = (selector) => [...new Set([...document.querySelectorAll(selector)].map((node) => node.getBoundingClientRect()).map(({ left, right }) => Math.round(document.dir === "rtl" ? right : left)))];
  const [older, newer] = starts(".version .seal"), [first, second] = starts(".version figcaption");
  const above = { [older]: "older seal", [first]: "older name", [newer]: "newer seal", [second]: "newer name" };
  return Object.fromEntries(Object.entries({ place: ".where > :first-child", before: ".value.before", deltas: ".deltas", after: ".value.after" }).map(([name, selector]) => [name, starts(selector).map((x) => above[x] ?? x).join()]));
};
/** Slows reading down until it is told to go on, here and in the workers, so a cancel never races the processor. */
const hold = (tab) => tab.page.evaluate(() => {
  const stream = Blob.prototype.stream, whole = Blob.prototype.arrayBuffer, post = Worker.prototype.postMessage;
  let release;
  const gate = new Promise((done) => (release = done));
  Blob.prototype.arrayBuffer = async function () {
    await gate;
    return whole.call(this);
  };
  Blob.prototype.stream = function () {
    return stream.call(this).pipeThrough(new TransformStream({ async transform(chunk, controller) {
      await gate;
      controller.enqueue(chunk);
    } }));
  };
  Worker.prototype.postMessage = function (...message) {
    gate.then(() => post.apply(this, message));
  };
  window.goOn = () => {
    Object.assign(Blob.prototype, { stream, arrayBuffer: whole });
    Worker.prototype.postMessage = post;
    release();
  };
});

/** Notes from now on what a screen reader is told: the text of every place that is read aloud whenever it changes. */
const listen = (tab) => tab.page.evaluate(() => {
  window.heard = [];
  new MutationObserver((records) => {
    const places = new Set(records.map(({ target }) => (target.closest ? target : target.parentElement)?.closest('[aria-hidden="true"], [role="status"], output, [aria-live]')));
    for (const place of places) if (place?.checkVisibility() && !place.matches('[aria-hidden="true"], [aria-live="off"]') && place.textContent.trim()) window.heard.push(place.textContent.trim());
  }).observe(document.body, { childList: true, characterData: true, subtree: true });
});
const heard = async (tab) => (await tab.page.evaluate(() => window.heard.splice(0))).map(plain);

const DATA = '{"foo":"</script>"}\n';
const parts = {};

// ---- every language ----
for (const { code, path: home, dir } of site.locales) parts[`locale-${code}`] = async (visit) => {
  const words = copy(code), t = words.app, wide = code === "en";
  const tab = await visit(home, { width: wide ? 1280 : 375, height: 850 });
  const { page, l, click, text, count, until } = tab;
  assert.deepEqual(await page.evaluate(() => [document.documentElement.dir, document.documentElement.lang.split("-")[0]]), [dir, code]);
  assert.equal(await page.title(), words.meta.title);
  await tab.tidy(`${code}: start page`);

  // Reduced motion starts with the complete signature and no timeline.
  const motion = l("#motion");
  const action = async (name) => {
    await page.waitForFunction((next) => document.getElementById("motion").dataset.action === next, name);
    assert.equal(await motion.getAttribute("aria-label"), words.hero[name]);
  };
  await action("replay");
  assert.equal(await count(".trace"), 0);
  assert(await l(".art img, .stage picture img").evaluateAll((images) => images.every((image) => image.complete && image.naturalWidth > 0)));
  await click("#motion");
  await action("pause");
  await page.waitForFunction(() => document.querySelector(".trace path")?.getAnimations()[0]?.currentTime > 0);
  await click("#motion");
  await action("resume");
  assert.equal(await l(".trace path").last().evaluate((node) => node.getAnimations()[0].playState), "paused");
  await page.waitForFunction(() => [...document.querySelectorAll(".trace use")].every((letter) => letter.getBBox().width > 0));
  await click("#motion");
  await l(".trace").waitFor({ state: "detached" });
  await action("replay");

  // header: the name stands where the lines begin, on the right in Arabic
  assert.deepEqual(await page.evaluate(() => {
    const [name, title] = [".brand", "h1"].map((selector) => document.querySelector(selector).getBoundingClientRect());
    return document.dir === "rtl" ? Math.round(name.right - title.right) : Math.round(name.left - title.left);
  }), 0);
  await click(".language summary");
  assert.equal(await count(".language-menu a"), 7);
  await page.keyboard.press("Escape");
  assert(!(await tab.seen(".language-menu a")));
  if (!wide) {
    const sign = async () => [await tab.seen(".menu .i-menu"), await tab.seen(".menu .i-close")];
    assert.deepEqual(await sign(), [true, false]);
    await click(".menu");
    assert.equal(await l(".menu").getAttribute("aria-expanded"), "true");
    assert.deepEqual(await sign(), [false, true], "the open menu shows how to close it");
    await click(".nav-links a:first-child");
    assert(!(await tab.seen(".nav-links a")));
  }
  await click("#copy-cli");
  assert.equal(await tab.copied(), await l("#start .command code").textContent());
  assert.equal(await text("#copy-cli"), t.copied);

  // one file, its value and what is saved about it
  await tab.chooser("#open-file", file("data.json", DATA));
  await until("#result-title");
  assert.equal(await tab.digest(), sha256(DATA));
  assert.equal(await tab.focus(), "result-title");
  await tab.tidy(`${code}: one file`);
  // On a wide screen its buttons share one line, however long their names are.
  const size = page.viewportSize();
  await page.setViewportSize({ width: 1440, height: 900 });
  const middles = await l(".main > .actions > *").evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect()).map(({ top, bottom }) => (top + bottom) / 2));
  assert(middles.length === 4 && Math.max(...middles) - Math.min(...middles) < 12, `${code}: buttons at ${middles}`);
  await page.setViewportSize(size);
  const state = (name) => until(`#match[data-state="${name}"]`);
  await tab.fill("#expected", "xyz");
  await state("invalid");
  assert.equal(await text("#expected-note"), plain(t.expect.unknown));
  await tab.fill("#expected", "0".repeat(64));
  await state("mismatch");
  assert.equal(await text("#result-title"), t.check.mismatch);
  await tab.tidy(`${code}: a value that does not match`);
  await tab.fill("#expected", sha256(DATA).toUpperCase());
  await state("match");
  assert.equal(await text("#result-title"), t.check.match);
  // name, type and size stand in the order in which the page is read
  assert.deepEqual(await l(".file-line > *").evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).direction)), [dir, dir, dir]);
  await click("#copy-hash");
  assert.equal(await tab.copied(), sha256(DATA));
  const saved = await tab.record();
  assert.deepEqual([saved.schema_version, saved.language, saved.example, saved.verification.match, saved.verification.algorithm], ["verify-single-2", code, false, true, "SHA-256"]);
  assert.deepEqual([saved.file.sha256, saved.file.lines, saved.file.json, saved.file.json_type], [sha256(DATA), 1, "valid", "object"]);
  assert(!JSON.stringify(saved).includes("foo"));
  const readable = await tab.save("#save-readable-report");
  assert(readable.text.includes(sha256(DATA)) && !/foo|\u2060|\{\w+\}/.test(readable.text));
  await tab.tidy(`${code}: a value that matches`);

  // two sets of files
  await click("#mode-files");
  await tab.tidy(`${code}: compare`);
  await tab.upload("#files-old", [file("app.txt", "A\n<b>"), file("deleted", "d")]);
  assert.equal(await text("#review-message"), t.compare.after);
  await tab.upload("#files-new", [file("app.txt", "A\n<script>"), file("new", "n")]);
  await until("#changed-list");
  assert.equal(await count("#changed-list li"), 3);
  assert.equal((await tab.record()).changes.length, 3);
  await tab.tidy(`${code}: changed files`);
  await click('#changed-list [data-kind="changed"] button');
  await until(".edit");
  assert.equal(await count(".edit"), 1);
  assert.equal(await text(".value.after bdi"), "<script>");
  assert.equal(await count(".edit script"), 0);
  assert(!(await tab.save("#save-readable-report")).text.includes("script>"));
  await tab.tidy(`${code}: changed lines`);

  // Git
  await click("#mode-git");
  await click("#copy-git-command");
  assert.equal(await tab.copied(), await l("#git-status-command").textContent());
  await tab.fill("#git-input", "bad");
  await click("#run-git");
  await until('#git-note[data-state="invalid"]');
  assert.deepEqual([await text("#git-note"), await text("#review-message"), await l("#git-input").getAttribute("aria-invalid"), await tab.focus()], [plain(t.messages.git), "", "true", "git-input"]);
  await tab.fill("#git-input", " M src/main.ts\n D tests/script.test.js\n?? <i>abc\n");
  await click("#run-git");
  await until("#changed-list");
  assert.equal(await count("#changed-list li"), 3);
  assert(await count(".finding") >= 2);
  await tab.tidy(`${code}: Git`);
  await tab.fill("#search", "SRC");
  assert.equal(await count("#changed-list li"), 1);
  await click('#filters [data-kind="untracked"]');
  assert.equal(await text("#changed-list li"), t.nothing);
  await tab.fill("#search", "");
  assert.equal(await text("#changed-list .name"), "<i>abc");
  assert.equal((await tab.record()).changes.length, 3);
  await click("#new-comparison");
  await tab.upload("#git-file", file("status", " M notes.md\0"));
  await until("#changed-list");
  assert.equal(await count("#changed-list li"), 1);

  // examples, and a picker that is closed without a choice
  await page.goBack();
  await page.goBack();
  await click(".brand");
  await click("#try-example");
  assert.equal(await count("dialog.examples li"), 6);
  await tab.tidy(`${code}: examples`);
  await page.keyboard.press("Escape");
  await l("dialog.examples").waitFor({ state: "detached" });
  assert.equal(await tab.focus(), "try-example");
  await click("#try-example");
  await click('dialog [data-example="git"]');
  await until("#changed-list");
  assert.equal(await text(".example-label"), t.examples.label);
  assert.equal(await count("#changed-list li"), 4);
  assert.equal((await tab.record()).example, true);
  await click("#mode-single");
  assert(await tab.seen("#choose-file") || (await tab.seen("#result-title")));
  await tab.tidy(`${code}: end`);
};

// ---- the signature ----
parts.signature = async (visit, { browser, base }) => {
  // The first visible frame starts with the V, even when the outlines arrive late.
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "no-preference" }), page = await context.newPage();
  let release;
  const late = new Promise((done) => (release = done));
  await page.route("**/signature.svg*", async (route) => {
    await late;
    await route.continue();
  });
  // where the first stroke stands when its animation is ready
  await page.addInitScript(() => {
    const { animate } = Element.prototype;
    Element.prototype.animate = function (...given) {
      const made = animate.apply(this, given);
      window.pen ??= made.ready.then(() => made.currentTime);
      return made;
    };
    // The pen gives up waiting after a moment. Here that moment never comes, however slow the computer is.
    performance.now = () => 0;
  });
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => "pen" in window);
  const art = page.locator(".art img"), shown = () => art.evaluate((image) => Number(getComputedStyle(image).opacity));
  assert.equal(await page.evaluate(() => window.pen), 0);
  release();
  // stopped at once, so a slow computer looks at the same picture as a fast one
  await page.waitForFunction(() => {
    const writing = document.querySelector(".trace path")?.getAnimations()[0]?.currentTime > 0;
    if (writing) document.getElementById("motion").click();
    return writing;
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector(".art img")).opacity) === 0.2);
  // The ink can be seen: with every stroke drawn and nothing below it, the trace looks like the finished drawing.
  const look = async (which) => {
    await page.evaluate((which) => {
      const [image, trace] = [".art img", ".trace"].map((selector) => document.querySelector(selector));
      image.style.transition = "none";
      image.style.opacity = which === "image" ? 1 : 0;
      trace.style.opacity = which === "trace" ? 1 : 0;
      for (const pen of trace.querySelectorAll("mask path")) for (const stroke of pen.getAnimations()) stroke.currentTime = stroke.effect.getComputedTiming().endTime - 0.01;
    }, which);
    const { x, y, width, height } = await art.boundingBox();
    const picture = (await page.screenshot({ clip: { x, y, width, height } })).toString("base64");
    return page.evaluate(async (data) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (sign) => sign.charCodeAt(0))])), pen = new OffscreenCanvas(image.width, image.height).getContext("2d");
      pen.drawImage(image, 0, 0);
      const { data: dots } = pen.getImageData(0, 0, image.width, image.height), sum = [0, 0, 0];
      for (let i = 0; i < dots.length; i++) if (i % 4 < 3) sum[i % 4] += dots[i];
      return sum.map((all) => all / (dots.length / 4));
    }, picture);
  };
  const nothing = await look("nothing"), finished = await look("image"), written = await look("trace");
  finished.forEach((value, i) => {
    assert(value - nothing[i] > 5, "the finished signature can be seen");
    assert(Math.abs(written[i] - value) < (value - nothing[i]) * 0.06, `the pen writes in the colour of the signature: ${written} instead of ${finished}`);
  });
  await art.evaluate((image) => image.removeAttribute("style"));
  if (!FIREFOX) {
    const place = await art.boundingBox();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".trace").waitFor({ state: "detached" });
    assert.equal(await shown(), 1);
    assert.deepEqual(await art.boundingBox(), place);
  }
  await context.close();

  const tab = await visit("/", { width: 1280, height: 900 }), before = await tab.l("#hero-digest").innerText();
  await tab.fill("#seal-word", "Deniz");
  await tab.page.waitForFunction((hex) => document.getElementById("hero-digest").textContent.replace(/\s/g, "") === hex, sha256("Deniz"));
  assert.notEqual(await tab.l("#hero-digest").innerText(), before);
  // spoken after a short rest, not after every letter
  await tab.page.waitForFunction((start) => document.getElementById("word-digest").textContent.includes(start), sha256("Deniz").slice(0, 8));
  // a published value belongs to the check, not to the game with words
  await tab.fill("#seal-word", sha256("a"));
  await tab.page.waitForFunction((hex) => document.getElementById("expectation").value === hex, sha256("a"));
  assert.equal(await tab.l("#seal-word").inputValue(), "");
  await tab.tidy("a word becomes a seal");

  // The first screen of a laptop shows the whole seal, and nothing lies on top of anything else.
  for (const [width, height] of [[900, 700], [1024, 640], [1280, 585], [1366, 625], [1536, 730], [1440, 780], [1920, 950]]) {
    await tab.page.setViewportSize({ width, height });
    const box = Object.fromEntries(await Promise.all([".art", ".stage", ".lead", "#seal-word", "#hero-digest"].map(async (selector) => [selector, await tab.l(selector).first().boundingBox()])));
    const { ".art": art, ".stage": stage, ".lead": lead, "#seal-word": field, "#hero-digest": digits } = box, at = `${width}x${height}`;
    // Safari makes this box a little too narrow for its own two lines.
    const [narrow, own] = await tab.l("#hero-digest").evaluate((node) => ["200px", ""].map((width) => (Object.assign(node.style, { width }), node.offsetHeight)));
    assert.equal(narrow, own, `${at}: the digits stay on their two lines`);
    assert(stage.y + stage.height <= height, `${at}: the seal and its signature fit the screen`);
    assert(lead.x + lead.width <= stage.x - 24, `${at}: the text stays clear of the seal`);
    assert(field.x >= art.x + art.width * 0.7, `${at}: the field stays clear of the signature`);
    assert(!digits || (digits.x >= art.x + art.width && digits.y + digits.height <= field.y), `${at}: the digits stay clear of the signature`);
  }
};

// ---- links that carry a value ----
parts.link = async (visit) => {
  const words = copy("tr"), t = words.app, body = "Madde 1\nMadde 2\n", hash = `#sha256=${sha256(body)}&size=${Buffer.byteLength(body)}&name=${encodeURIComponent("Teklif \u202Efdp.txt")}`;
  const tab = await visit(`/tr/${hash}`, { width: 1280, height: 900 }), { page } = tab;
  assert(await tab.seen("#link-text"));
  assert(!(await tab.text("#link-text")).includes("\u202E"), "a file name cannot turn the text around");
  assert(!(await tab.seen("#seal-word")), "the seal belongs to the link, so there is no word to try");
  assert.equal(await tab.l("#expectation").inputValue(), sha256(body));
  assert.equal(await tab.count(`.language-menu a[href*="${sha256(body)}"]`), 7);
  await tab.tidy("arrival");
  await tab.report(file("Teklif.txt", body));
  assert.equal(await tab.text("#result-title"), t.check.match);
  assert.equal((await tab.record()).verification.source, "link");
  // Another file: the person may have chosen the wrong one, so its size says nothing.
  const steps = t.check.linkSteps.map((step) => plain(fill(step, { name: "Teklif fdp.txt" })));
  await tab.go("/tr/");
  await tab.go(`/tr/${hash}`);
  await tab.report(file("Teklif.txt", "Madde 1\n"));
  await tab.until('#match[data-state="mismatch"]');
  assert.deepEqual([await tab.texts(".why p"), await tab.texts(".why .steps li"), await tab.text("#choose-again")], [[t.check.linkText], steps, t.check.other]);
  await tab.tidy("another file through a link");
  // the same link and the same name, but a shorter file
  await tab.go("/tr/");
  await tab.go(`/tr/${hash}`);
  await tab.report(file("Teklif \u202Efdp.txt", "Madde 1\n"));
  assert.equal(await tab.text("#result-title"), t.check.mismatch);
  assert((await tab.text(".why")).includes(t.check.short));
  assert.deepEqual(await tab.texts(".why .steps li"), steps.slice(1));
  await tab.tidy("mismatch through a link");
  // Two sizes that differ by a few bytes are the same number in kilobytes, so the bytes are given.
  await tab.go("/tr/");
  await tab.go(`/tr/#sha256=${sha256(body)}&size=42543&name=foto.jpg`);
  await tab.report(file("foto.jpg", "x".repeat(42539)));
  await tab.until('#match[data-state="mismatch"]');
  assert.equal(loose((await tab.texts(".why p"))[1]), `${fill(t.check.size, { actual: "42.539 bayt", expected: "42.543 bayt" })} ${t.check.short}`);
  await tab.go("/tr/");
  await tab.go(`/tr/${hash}`);
  // The value stays for the next download and is given up only on request.
  await tab.report(file("Teklif.txt", body));
  await tab.until('#match[data-state="match"]');
  await tab.click("#forget-expected");
  await page.waitForFunction(() => !location.hash);
  assert.equal(await tab.l("#expected").inputValue(), "");
  // the link of a report leads back to the same question
  await tab.click("#copy-link");
  const made = new URL(await tab.copied());
  assert.equal(made.pathname, "/tr/");
  await tab.go("/tr/");
  await tab.go(made.pathname + made.hash);
  assert.equal(await tab.l("#expectation").inputValue(), sha256(body));
  assert((await tab.text("#link-text")).includes("Teklif.txt"));
  // Where the clipboard is out of reach, the link itself appears and is selected.
  await tab.report(file("Teklif.txt", body));
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await tab.click("#copy-link");
  assert.equal(await tab.text("#copy-link"), t.copyFailed);
  const shown = await tab.text(".by-hand");
  assert.equal(new URL(shown).hash, made.hash);
  assert.equal(await page.evaluate(() => getSelection().toString()), shown);
  // Nobody should pass on the value of a file that is not what it should be, so the link goes with its button.
  await tab.fill("#expected", sha256("x"));
  await tab.until('#match[data-state="mismatch"]');
  assert.deepEqual([await tab.count("#copy-link"), await tab.count(".by-hand")], [0, 0]);
  // damaged links say so and carry nothing over
  await tab.go("/tr/");
  await tab.go(`/tr/#sha256=${sha256(body).slice(0, 40)}`);
  assert.equal(await tab.text("#review-message"), plain(t.expect.broken));
  assert.equal(await tab.l("#expectation").inputValue(), "");
  // Pasted, such a link gets the same answer.
  await tab.fill("#expectation", `Kontrol et: ${made.href}&sha256=${sha256("x")}`);
  await page.waitForFunction((words) => document.getElementById("expectation-note").textContent.includes(words), plain(t.expect.broken).slice(0, 20));
  assert.equal(await tab.text("#expectation-note"), plain(t.expect.broken));
  await tab.tidy("damaged link");
};

// ---- two versions ----
parts.pairs = async (visit) => {
  const t = copy("tr").app, tab = await visit("/tr/?example=compare&campaign=other#review"), { page } = tab;
  await tab.until(".edit");
  assert.equal(await tab.count(".edit"), 4);
  assert.deepEqual(await tab.texts(".edit .delta"), ["+8.000 TL", "+7 gün"]);
  assert.match(loose((await tab.texts(".where")).join(" ")), /Sayfa 2/);
  // Somebody who copies the line below a name gets words, although the dots between the facts are only drawn.
  assert.match((await tab.texts(".version .meta"))[0], /^PDF 1,\d kB Sayfa sayısı: 2 Satır sayısı: ≈ 11$/);
  // each value stands under the name of its file, and an amount between the two; where there is less room, under the seals
  await page.setViewportSize({ width: 1440, height: 900 });
  assert.deepEqual(await page.evaluate(columns), { place: "older seal", before: "older name", deltas: "newer seal", after: "newer name" });
  await page.setViewportSize({ width: 1000, height: 900 });
  const { place, before, after } = await page.evaluate(columns);
  assert.deepEqual({ place, before, after }, { place: "older seal", before: "older seal", after: "newer seal" });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await tab.count('.language-menu a[href*="example=compare"]'), 7);
  assert.equal(await tab.count('.language-menu a[href*="campaign=other"]'), 7);
  await tab.click("#copy-example");
  assert.equal(new URL(await tab.copied()).searchParams.get("example"), "compare");
  await tab.click('.chip[data-kind="changed"]');
  assert.equal(await tab.count(".edit"), 2);
  await tab.click('.chip[data-kind="all"]');
  assert.equal(await tab.count(".edit"), 4);
  const saved = await tab.record();
  assert.deepEqual([saved.schema_version, saved.example, saved.comparison.counts], ["verify-pair-1", true, { changed: 2, added: 1, removed: 1, moved: 0 }]);
  assert.deepEqual([saved.comparison.before.lines, saved.comparison.before.pages], [11, 2]);
  assert(!JSON.stringify(saved).includes(t.examples.quote.fee[0]));
  await tab.tidy("two PDFs");
  await tab.click("#new-comparison");
  assert.equal(tab.address().search, "?campaign=other");
  assert.equal(await tab.count('.language-menu a[href*="example="]'), 0);

  // The seal of a chosen file appears at once, and the two sides can change places.
  await tab.upload("#files-old", pdf([1, 0, 3], "v1.pdf"));
  await tab.until('[data-slot="files-old"][data-filled]');
  assert.match(await tab.text('[data-slot="files-old"] .slot-hint'), /v1\.pdf/);
  await tab.click("#version-swap");
  assert.match(await tab.text('[data-slot="files-new"] .slot-hint'), /v1\.pdf/);
  assert.equal(await tab.text("#review-message"), t.compare.before);
  await tab.click("#version-swap");
  await tab.upload("#files-new", pdf([1, 0, 4], "v2.pdf"));
  await tab.until(".edit");
  assert.match(loose(await tab.text(".where")), /Sayfa 3 · Satır/);
  assert.match(await tab.text(".value.after"), /Private sample\u2003Second run/);
  const partial = await tab.record();
  assert.deepEqual([partial.comparison.reason, partial.comparison.counts.added], ["partial", 1]);
  assert(!JSON.stringify(partial).includes("Private sample"));
  await tab.click("#swap-report");
  await page.waitForFunction(() => document.querySelector(".version.before .name").textContent === "v2.pdf");
  assert.equal((await tab.record()).comparison.counts.removed, 1);
  await tab.tidy("PDF with an empty page");
  // A long PDF is compared up to the limit that the page names, not only its first million letters.
  await tab.report([book("book-v1.pdf", "1.200,00"), book("book-v2.pdf", "1.450,00")]);
  assert.deepEqual([await tab.count(".edit"), await tab.texts(".edit .delta")], [1, ["+250 EUR"]]);
  assert.match(loose(await tab.text(".where")), /Sayfa 24/);
  await tab.tidy("two long PDFs");

  // JSON is compared by its fields, and an example keeps its own address
  await page.evaluate(() => scrollTo(0, 0));
  await tab.go("/tr/?example=fields");
  await tab.until(".edit");
  assert.match((await tab.texts(".where")).join(" "), /\$\.order\.total/);
  assert(!(await tab.save("#save-report")).text.includes("order.total"));
  await tab.click("#new-comparison");
  await tab.click("#version-paste");
  assert.equal(await tab.focus(), "text-old");
  await tab.fill("#text-old", '{\n "private_key": "secret one",\n "qty": 1\n}');
  assert.equal(loose(await tab.text("#text-old-metrics")), "4 satır · 43 bayt");
  await tab.click("#run-text");
  assert.deepEqual([await tab.text("#text-new-metrics"), await tab.l("#text-new").getAttribute("aria-invalid"), await tab.focus()], [t.messages.textEmpty, "true", "text-new"]);
  assert.equal(await tab.l("#text-old").getAttribute("aria-invalid"), "false");
  await tab.fill("#text-new", '{"qty":3,"private_key":"secret two"}');
  await tab.click("#text-swap");
  assert.match(await tab.l("#text-old").inputValue(), /secret two/);
  await tab.click("#run-text");
  await tab.until(".edit");
  assert((await tab.texts(".edit .delta")).includes("-2") || (await tab.texts(".edit .delta")).includes("−2"));
  assert.equal(await tab.count("#copy-example"), 0);
  assert.equal(tab.address().searchParams.get("example"), null);
  const fields = await tab.record();
  assert.deepEqual([fields.example, fields.comparison.method, fields.comparison.before.json_type, fields.comparison.after.lines], [false, "json", "object", 4]);
  for (const text of [JSON.stringify(fields), (await tab.save("#save-readable-report")).text]) {
    assert.doesNotMatch(text, /private_key|secret/);
    assert(text.includes(fields.comparison.after.sha256));
  }
  await tab.click(".digests summary");
  await tab.click(".digests button");
  assert.equal(await tab.copied(), fields.comparison.before.sha256);
  await tab.click("#new-comparison");
  assert.match(await tab.l("#text-old").inputValue(), /secret two/);
  // a long list of differences is shown in pages
  await tab.fill("#text-old", Array.from({ length: 25 }, (_, i) => `before${i}`).join("\n"));
  await tab.fill("#text-new", Array.from({ length: 25 }, (_, i) => `<img>${i}`).join("\n"));
  await tab.click("#run-text");
  await tab.until(".pages:not([hidden])");
  assert.deepEqual([await tab.count(".edit"), await tab.count(".value img")], [10, 0]);
  await tab.click(".pages button:last-child");
  assert.match(await tab.text("#matches"), /11–20 \/ 25/);
  await tab.fill(".differences .search input", "BEFORE24");
  assert.equal(await tab.count(".edit"), 1);
  assert(!(await tab.seen(".pages")));
  await tab.fill(".differences .search input", "absent");
  assert.equal(await tab.text(".edits .empty"), t.nothing);
  await tab.click("#new-comparison");
  await tab.click("#clear-text");
  assert.deepEqual(await tab.page.evaluate(() => ["text-old", "text-new"].map((id) => document.getElementById(id).value)), ["", ""]);
  await tab.tidy("pasted texts");

  // a second file for the one that is open, chosen or dropped on its half of the page
  await tab.click("#mode-single");
  await tab.report(file("A.txt", "one"));
  await tab.chooser("#compare-with", []);
  assert.equal(await tab.text("#result-title bdi"), "A.txt");
  await tab.chooser("#compare-with", file("B.txt", "two"));
  await tab.until(".edit");
  assert.deepEqual(await tab.texts(".version .name"), ["A.txt", "B.txt"]);
  await page.goBack();
  await tab.until("#fingerprint");
  assert.equal(await tab.text("#result-title bdi"), "A.txt");
  const offered = await tab.drop([["B.txt", "two"]], 0.9);
  assert.deepEqual(offered.map(plain), [t.drop.fresh, `${fill(t.drop.against, { name: "A.txt" })} *`]);
  await tab.until(".edit");
  // the same bytes under two names, and bytes that are no text
  await tab.report([file("a-1.txt", "x"), file("a-2.txt", "x")]);
  await page.waitForFunction((title) => document.getElementById("result-title").textContent === title, t.versions.identical);
  const old = Buffer.alloc(3000, 7), now = Buffer.from(old);
  old[2] = now[2] = 0;
  now[1200] = 9;
  await tab.report([{ name: "setup-1.bin", mimeType: "", buffer: old }, { name: "setup-2.bin", mimeType: "", buffer: now }]);
  await tab.until(".byte-strip[data-ready] .on");
  assert.equal(await tab.text(".byte-map p"), fill(t.versions.bytes.aligned.one, { n: 1, at: "1.201", offset: "0x4B0" }));
  // Two scans have no text, and hardly a byte in common: a bar would be red from end to end. One that was only added to shows where.
  const scan = (bytes, seed) => Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.from(Array.from({ length: bytes }, (_, i) => (i * i * seed + i) % 251))]);
  for (const [after, shown] of [[scan(6000, 7), 0], [Buffer.concat([scan(5000, 3), Buffer.from("more")]), 1]]) {
    await tab.report([{ name: "scan-1.pdf", mimeType: "", buffer: scan(5000, 3) }, { name: "scan-2.pdf", mimeType: "", buffer: after }]);
    await page.waitForFunction(([title, reason]) => document.getElementById("result-title").textContent === title && document.querySelector(".result-head .why")?.textContent === reason, [t.versions.different, t.versions.unread.unreadable[1]]);
    await page.waitForFunction((n) => document.querySelectorAll(".byte-map").length === n && (!n || document.querySelector(".byte-strip[data-ready]")?.checkVisibility()), shown);
  }
  await tab.tidy("bytes");
  // Other line endings are one difference, and they do not hide the line that has really changed.
  await tab.report([file("liste-1.txt", "bir\niki\n"), file("liste-2.txt", "bir\r\niki\r\n")]);
  await page.waitForFunction((title) => document.getElementById("result-title").textContent === title, t.versions.sameText);
  const ends = fill(t.versions.endings, { before: "LF", after: "CRLF" });
  assert.deepEqual((await tab.texts(".result-head .why")).slice(0, 1), [fill(t.versions.onlyEndings, { before: "LF", after: "CRLF" })]);
  assert(!(await tab.texts(".result-head .why")).some((text) => [t.versions.invisible, ends].includes(text)), "one sentence says it all");
  assert.equal(await tab.count(".edit"), 0);
  await tab.report([file("liste-1.txt", "bir\niki\n\n"), file("liste-2.txt", "bir\r\nüç\r\n")]);
  await tab.until(".edit");
  assert.equal(await tab.count(".edit"), 2);
  assert.equal(await tab.text(".edit:last-child .value.before bdi"), t.versions.blank);
  assert((await tab.texts(".result-head .why")).includes(ends));
  await tab.tidy("line endings");

  // What stands in a form field, a comment or an attached file is part of a PDF too.
  const edits = async () => (await tab.texts(".edit")).map((text) => plain(loose(text)));
  await tab.report([form("form-1.pdf", { total: "48,000 EUR", comment: "agreed", invoice: "<total>48000</total>" }), form("form-2.pdf", { total: "58,000 EUR", comment: "not agreed", invoice: "<total>58000</total>" })]);
  await tab.until(".edit");
  const [field, comment, attached] = await edits();
  assert.match(field, /Sayfa 1 · Satır 1[^]*Total amount:\s48,000 EUR[^]*Total amount:\s58,000 EUR/);
  assert.match(comment, new RegExp(`Satır 1 · ${t.versions.notes.comment}[^]*not agreed`));
  assert.match(attached, new RegExp(`^${t.versions.notes.attachment}[^]*invoice\\.xml, SHA-256 [0-9a-f]{64}`));
  assert(!JSON.stringify(await tab.record()).match(/agreed|invoice|48,000/));
  await tab.tidy("PDF form");

  // Text in a standard Chinese font needs a table of characters. Without the table nothing is claimed.
  const contracts = [chinese("he-1.pdf", "合同金额 48000"), chinese("he-2.pdf", "合同金额 58000")], bare = await visit("/tr/", { serviceWorkers: "block" });
  await bare.page.route("**/maps/**", (route) => route.abort());
  await bare.report(contracts);
  await bare.page.waitForFunction((title) => document.getElementById("result-title").textContent === title, t.versions.different);
  assert.equal(await bare.text(".result-head .why"), t.versions.unread.unreadable[1]);
  bare.errors.length = 0;
  await tab.report(contracts);
  await tab.until(".edit");
  assert.deepEqual([await tab.text(".value.before bdi"), await tab.text(".value.after bdi")], ["合同金额 48000", "合同金额 58000"]);
  await tab.tidy("Chinese PDF");
  await tab.report([bullets("list-1.pdf", "48,000"), bullets("list-2.pdf", "58,000")]);
  await page.waitForFunction((name) => document.querySelector(".version.before .name")?.textContent === name, "list-1.pdf");
  await tab.until(".edit");
  assert.deepEqual([await tab.count(".edit"), await tab.l(".value.before bdi").first().textContent()], [1, "• Design 48,000 EUR"]);
  await tab.tidy("PDF with bullets of a symbol font");

  // What looks the same is written out, and the page adds nothing of its own to the text of a file.
  const texts = async (before, after) => {
    await tab.report([file("s-1.txt", before), file("s-2.txt", after)]);
    await page.waitForFunction((name) => document.querySelector(".version.before .name")?.textContent === name, "s-1.txt");
    await tab.until(".edit");
    return [await tab.l(".value.before bdi").first().textContent(), await tab.l(".value.after bdi").first().textContent()];
  };
  assert.deepEqual(await texts("SHA-256 for\u00a048 TL", "SHA-256 for 48 TL"), ["SHA-256 for\\u{a0}48 TL", "SHA-256 for␣48 TL"]);
  assert.equal(await tab.text(".differences .fine"), t.versions.hidden);
  await tab.click("#new-comparison");
  assert.deepEqual(await texts("atelance.com", "atel\u0430nce.com"), ["atelance.com", "atel\\u{430}nce.com"]);
  await tab.click("#new-comparison");
  assert.deepEqual(await texts("Order A-100", "Order A\u2011100"), ["Order A-100", "Order A\\u{2011}100"]);
  assert.equal(await tab.text(".report-body > .notice"), plain(t.versions.notice));
  await tab.click("#new-comparison");
  const long = "Unchanged words in one very long paragraph. ".repeat(40);
  const [cut] = await texts(`${long}Within thirty days. ${long}`, `${long}Within sixty days. ${long}`);
  assert.match(cut, /^… .{100,130}Within thirty days\. .{100,130} …$/);
  assert(!(await tab.seen(".differences .fine")));
  // An invoice as XML is often one line of many pages. Only the price that has changed is marked in it.
  const invoice = (price) => `<Invoice>${"<Line><Name>Vida M8</Name><Price>49.50</Price></Line>".repeat(2000)}<Line><Price>${price}</Price></Line></Invoice>`;
  await tab.click("#new-comparison");
  assert.match((await texts(invoice("49.50"), invoice("94.50")))[1], /^… .{100,130}<Price>94\.50<\/Price><\/Line><\/Invoice>$/);
  assert.deepEqual([await tab.texts(".edit del"), await tab.texts(".edit ins")], [["49.50"], ["94.50"]]);
  // Of a line without anything in common, the page shows the beginning. The rest would hold it up for seconds.
  await tab.click("#new-comparison");
  const [one, other] = await texts("ab,".repeat(100000), "cd;".repeat(100000));
  assert(one.length < 21000 && one.endsWith(" …") && other.length < 21000 && other.endsWith(" …"), `${one.length} and ${other.length} letters`);
  await tab.tidy("hidden characters");
};

// ---- text that only stands in another place ----
parts.moved = async (visit) => {
  const t = copy("tr").app, v = t.versions, tab = await visit("/tr/", { width: 1280, height: 900 }), { page } = tab, place = (n) => fill(v.line, { n });
  const secrecy = "Taraflar, birbirlerinden öğrendikleri ticari bilgileri gizli tutar.", courts = "Uyuşmazlıklarda İstanbul mahkemeleri yetkilidir.";
  const payment = "Müşteri, faturayı aldıktan sonra 30 gün içinde öder.", notice = "Taraflar, bu sözleşmeyi bir ay önceden bildirerek sona erdirebilir.";
  const compare = async (before, after, name = "sözleşme", type = "txt") => {
    await tab.go("/tr/");
    await tab.report([file(`${name} 1.${type}`, before.join("\n")), file(`${name} 2.${type}`, after.join("\n"))]);
    await tab.until(".edit");
  };
  const shown = async () => [await tab.texts(".edit .where > :first-child"), await tab.texts(".edit .value.before bdi"), await tab.texts(".edit .value.after")].map((texts) => texts.map((text) => plain(loose(text))));

  // One clause in another place is one difference. It is said where it stands now, and nothing in it is marked as new or gone.
  await compare([payment, secrecy, courts, notice], [payment, courts, notice, secrecy]);
  const to = fill(t.pair, { label: v.movedTo, value: place(4) });
  assert.deepEqual([await tab.text("#result-title"), ...(await shown())], [fill(v.found.one ?? v.found.other, { n: 1 }), [place(2)], [secrecy], [to]]);
  assert.deepEqual([(await tab.texts(".result-head .why"))[0], await tab.count(".edit :is(del, ins)")], [v.onlyMoved, 0]);
  const saved = await tab.record(), { text } = await tab.save("#save-readable-report");
  assert.deepEqual(saved.comparison.counts, { changed: 0, added: 0, removed: 0, moved: 1 });
  assert(text.includes(fill(t.pair, { label: v.filters.moved, value: "1" })) && text.includes(v.onlyMoved));
  for (const kept of [JSON.stringify(saved), text, await page.evaluate(() => document.querySelector(".print-facts").textContent)]) assert(!kept.includes("ticari"));
  await tab.click("#copy-differences");
  assert.deepEqual(loose(await tab.copied()).split("\n").slice(3), ["", `1. ${place(2)} → ${place(4)}`, fill(t.pair, { label: v.kinds.moved, value: secrecy })]);
  await tab.tidy("a clause in another place");

  // The filter finds what has moved among the other differences, and a text that is gone says where the same text still stands.
  await compare([payment, secrecy, courts, "Ek 1: Fiyat listesi", notice, payment], [payment.replace("30", "45"), courts, "Ek 2: Teslim planı", notice, secrecy, payment]);
  assert.deepEqual((await tab.texts(".chips .chip")).map(loose), [`${t.all} 3`, `${v.filters.changed} 2`, `${v.filters.moved} 1`]);
  await tab.click('.chips [data-kind="moved"]');
  assert.deepEqual(await shown(), [[place(2)], [secrecy], [fill(t.pair, { label: v.movedTo, value: place(5) })]]);
  assert.equal(await tab.count(".result-head .why"), 0, "the order isn't all that has changed");
  await compare([secrecy, payment, courts, secrecy], [secrecy, payment, courts]);
  const twin = fill(v.elsewhere.after, { place: place(1) });
  assert.deepEqual(await shown(), [[place(4)], [secrecy], [twin]]);
  await tab.click("#copy-differences");
  assert.deepEqual(loose(await tab.copied()).split("\n").slice(4), [`1. ${place(4)}`, fill(t.pair, { label: v.kinds.removed, value: secrecy }), twin]);

  // The same in the lists of a JSON file, where a place is a path
  await compare(['[{"name":"Masa","price":500},{"name":"Lamba","price":90},{"name":"Raf","price":70}]'], ['[{"name":"Lamba","price":90},{"name":"Raf","price":70},{"price":500,"name":"Masa"}]'], "fiyat", "json");
  assert.deepEqual(await shown(), [["$[0]"], ['{"name":"Masa","price":500}'], [fill(t.pair, { label: v.movedTo, value: "$[2]" })]]);
  await compare(['[{"name":"Masa","price":500},{"name":"Lamba","price":90},{"name":"Raf","price":70}]'], ['[{"name":"Lamba","price":90},{"name":"Raf","price":70},{"name":"Masa","price":550}]'], "fiyat", "json");
  assert.deepEqual(await shown(), [["$[0].price → $[2].price"], ["500"], [`${fill(t.pair, { label: v.after, value: "" }).trim()} 550`]]);
  assert(!JSON.stringify(await tab.record()).includes("$["));
  await tab.tidy("JSON items in another place");

  // From right to left the arrow points to the left, and the new place stands on the left.
  const arabic = await visit("/ar/", { width: 1280, height: 900 }), own = copy("ar").app;
  await arabic.report([file("a.txt", [`1. ${payment}`, `2. ${secrecy}`, courts, notice].join("\n")), file("b.txt", [`1. ${payment}`, courts, notice, `3. ${secrecy}`].join("\n"))]);
  await arabic.until(".edit");
  const line = (n) => fill(own.versions.line, { n });
  assert.equal(plain(loose(await arabic.text(".edit .where > :first-child"))), `${line(2)} ← ${line(4)}`);
  await arabic.report([file("a.txt", [payment, secrecy, courts, notice].join("\n")), file("b.txt", [payment, courts, notice, secrecy].join("\n"))]);
  await arabic.until(".value.moved");
  assert.deepEqual(await arabic.page.evaluate(columns), { place: "older seal", before: "older name", deltas: "", after: "newer name" });
  await arabic.tidy("moved text in Arabic");
};

// ---- the differences as text, for a message ----
parts.copying = async (visit) => {
  const { cells, excel, n } = await import("./office-files.mjs");
  const t = copy("tr").app, v = t.versions, tab = await visit("/tr/?example=compare", { width: 1280, height: 900 }), { page } = tab;
  const is = (label, value) => fill(t.pair, { label, value }), older = (value) => is(v.before, value), newer = (value) => is(v.after, value);
  const label = () => tab.text("#copy-differences"), lines = async () => {
    await page.evaluate(() => delete window.copied);
    await tab.click("#copy-differences");
    await tab.says("#copy-differences", t.copied);
    return loose(await tab.copied()).split("\n");
  };
  const compare = async (before, after) => {
    await tab.go("/tr/");
    await tab.report([before, after]);
    await tab.until(".edit");
  };

  // Every difference with its place, both texts, and how far an amount or a date has moved
  await tab.until(".edit");
  assert.equal(await label(), v.copy);
  const all = await lines();
  assert.deepEqual(all, [
    older("Teklif-v1.pdf"), newer("Teklif-v2.pdf"), fill(v.found.other, { n: 4 }),
    "", "1. Sayfa 1 · Satır 3 (+8.000 TL)", older("Proje bedeli: 48.000,00 TL"), newer("Proje bedeli: 56.000,00 TL"),
    "", "2. Sayfa 1 · Satır 5 (+7 gün)", older("Teslim tarihi: 12 Mart 2027"), newer("Teslim tarihi: 19 Mart 2027"),
    "", "3. Sayfa 2 · Satır 3", is(v.kinds.removed, "Kargo dahil"),
    "", "4. Sayfa 2 · Satır 4", is(v.kinds.added, "Bir ek revizyon dahil"),
  ]);
  await tab.tidy("copied");
  // Only what is on the screen is copied, and the button says how much that is.
  await tab.click('.chips [data-kind="changed"]');
  assert.equal(await label(), `${v.copy} (2)`);
  const some = await lines();
  assert.deepEqual(some.slice(0, 5), [older("Teklif-v1.pdf"), newer("Teklif-v2.pdf"), is(v.filters.changed, "2 / 4"), "", all[4]]);
  assert.equal(some.length, 11);
  await tab.says("#copy-differences", `${v.copy} (2)`);

  // All of a long list, not only the page that is shown, or what a search has found
  await compare(file("a.txt", Array.from({ length: 25 }, (_, i) => `old line ${i}`).join("\n")), file("b.txt", Array.from({ length: 25 }, (_, i) => `new line ${i}`).join("\n")));
  assert.equal(await tab.count(".edit"), 10);
  assert.deepEqual([(await lines()).length, (await lines()).at(-1)], [3 + 25 * 4, newer("new line 24")]);
  await tab.fill(".differences .search input", "LINE 24");
  assert.equal(await label(), `${v.copy} (1)`);
  assert.deepEqual(await lines(), [older("a.txt"), newer("b.txt"), is(fill(t.quoted, { name: "LINE 24" }), "1 / 25"), "", "1. Satır 25", older("old line 24"), newer("new line 24")]);
  await tab.fill(".differences .search input", "absent");
  assert.deepEqual([await label(), await tab.l("#copy-differences").isDisabled()], [`${v.copy} (0)`, true]);
  await tab.fill(".differences .search input", "");
  assert.deepEqual([await label(), await tab.l("#copy-differences").isDisabled()], [v.copy, false]);

  // The cells of a row are parted by tabs, so that a spreadsheet takes them back as cells. What looks the same is written out.
  const row = (fee) => excel({ Fiyatlar: cells(['<c t="s"><v>0</v></c>', '<c t="s"><v>1</v></c>', n(fee, 1)]) }, { strings: ["Vida", "M8"], formats: ['#,##0.00 "TL"'] });
  await compare({ name: "a.xlsx", mimeType: "", buffer: Buffer.from(row(48000)) }, { name: "b.xlsx", mimeType: "", buffer: Buffer.from(row(56000)) });
  assert.deepEqual((await lines()).slice(4), ["1. Fiyatlar · Satır 1 (+8.000 TL)", older("Vida\tM8\t48.000,00 TL"), newer("Vida\tM8\t56.000,00 TL")]);
  await compare(file("a.txt", "same\nold line\nx y\nend\n"), file("b.txt", "same\nx\u00a0y\nend\n\n"));
  assert.deepEqual((await lines()).slice(4), [
    "1. Satır 2", is(v.kinds.removed, "old line"),
    "", "2. Satır 3 → Satır 2", older("x␣y"), newer("x\\u{a0}y"),
    "", "3. Satır 4", is(v.kinds.added, `(${v.blank})`),
    "", v.hidden,
  ]);

  // Of a very long line with many changes, only the beginning is shown, and the page says so. All of it is copied.
  const invoice = (fee) => `<Invoice>${Array.from({ length: 1200 }, (_, i) => `<Line><Id>${i}</Id><Price>${i % 4 ? "10.00" : fee}</Price></Line>`).join("")}</Invoice>`;
  await compare(file("a.xml", invoice("12.50")), file("b.xml", invoice("13.75")));
  assert.deepEqual([await tab.texts(".edit > .fine"), await tab.count(".value.after ins") < 300], [[v.cut], true]);
  assert.equal((await lines()).at(-1), newer(invoice("13.75")));
  await tab.tidy("a line that is cut off");
  await compare(file("a.xml", invoice("12.50")), file("b.xml", invoice("12.50").replace("10.00", "11.00")));
  assert.deepEqual([await tab.count(".value.after ins"), await tab.count(".edit > .fine")], [1, 0], "text that is left out because nothing in it has changed");

  // A browser allows a copy only for a few seconds. If time runs out, the last line says what is missing and from where on.
  await compare(file("a.txt", ["fee 48 EUR", "sum 10 EUR", "tax 1 EUR"].join("\n")), file("b.txt", ["fee 50 EUR", "sum 11 EUR", "tax 2 EUR"].join("\n")));
  await page.evaluate(() => { const now = performance.now.bind(performance); let calls = 0; performance.now = () => now() + 1500 * ++calls; });
  const cut = await lines();
  assert.deepEqual([cut[4], cut[8], cut[12]].map((line) => /\(\+/.test(line)), [true, false, false], cut.join("\n"));
  assert.deepEqual(cut.slice(-2), ["", fill(v.rest, { n: 2 })]);

  // Where the clipboard is out of reach, the text appears and is selected.
  await compare(file("a.txt", "one"), file("b.txt", "two"));
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await tab.click("#copy-differences");
  assert.equal(await label(), t.copyFailed);
  assert.equal(await tab.l(".by-hand").innerText(), [older("a.txt"), newer("b.txt"), fill(v.found.one ?? v.found.other, { n: 1 }), "", `1. Satır 1`, older("one"), newer("two")].join("\n"));
  assert((await page.evaluate(() => getSelection().toString())).includes(newer("two")));
  await tab.tidy("text to copy by hand");

  // From right to left, an arrow points to the left and a sign stays in front of its number.
  const arabic = await visit("/ar/", { width: 1280, height: 900 }), own = copy("ar").app;
  await arabic.report([file("a.txt", "price 48 EUR\nend"), file("b.txt", "new\nprice 50 EUR\nend")]);
  await arabic.until(".edit");
  await arabic.click("#copy-differences");
  const text = await arabic.copied(), place = (line) => fill(own.versions.line, { n: line });
  assert(text.includes(`${place(1)} \u2190 ${place(2)}`), text);
  assert.match(text, /\(\u200e\+/);
  await arabic.tidy("copied in Arabic");
};

// ---- Word, Excel and PowerPoint, and long lists ----
parts.office = async (visit) => {
  const { NAMES, cells, container, excel, n, p, powerpoint, shape, slide, table, word } = await import("./office-files.mjs");
  const t = copy("tr").app, v = t.versions, tab = await visit("/tr/"), { page } = tab, made = (name, data) => ({ name, mimeType: "", buffer: Buffer.from(data) });
  const where = async () => (await tab.texts(".where > :first-child")).map(loose), why = () => tab.texts(".result-head .why"), said = (text) => page.waitForFunction((title) => document.getElementById("result-title")?.textContent === title, text);

  // The line about the kinds of files belongs to files, not to pasted text or folders.
  await tab.click("#mode-files");
  assert(await tab.seen("#kinds"));
  await tab.click("#version-paste");
  assert(!(await tab.seen("#kinds")));
  await tab.click("#version-files");
  assert(await tab.seen("#kinds"));

  // Two contracts, as they come out of Word
  const broken = "<w:r><w:lastRenderedPageBreak/></w:r>", contract = (fee, date, ...more) => word([p("Sözleşme"), p(`Bedel ${fee} TL, teslim tarihi ${date}.`), p(broken, "Ek"), table(["Tasarım", "1", `${fee} TL`], ["Baskı", "2", "1.200,00 TL"]), ...more].join(""));
  await tab.upload("#files-old", made("sozlesme-1.docx", contract("48.000,00", "12 Mart 2027")));
  await tab.upload("#files-new", made("sozlesme-2.docx", contract("56.000,00", "19 Mart 2027", p("Gizli madde"))));
  await tab.until(".edit");
  assert.equal(await tab.text("#result-title"), fill(v.found.other || v.found.one, { n: 3 }));
  assert.deepEqual(await where(), ["Sayfa 1 · Paragraf 2", "Sayfa 2 · Paragraf 2", "Sayfa 2 · Paragraf 4"]);
  assert.deepEqual(await tab.texts(".edit .delta"), ["+8.000 TL", "+7 gün", "+8.000 TL"]);
  assert.deepEqual(await tab.texts(".edit:nth-child(2) .value.after bdi bdi"), ["Tasarım", "1", "56.000,00 TL"]);
  assert.deepEqual(await why(), [v.covers.word, v.approximate]);
  assert.equal(await tab.text(".version.before .meta > *"), "Word");
  const saved = await tab.record();
  assert.deepEqual([saved.schema_version, saved.comparison.method, saved.comparison.counts, saved.comparison.after.format], ["verify-pair-1", "word", { changed: 2, added: 1, removed: 0, moved: 0 }, "Word"]);
  for (const text of [JSON.stringify(saved), (await tab.save("#save-readable-report")).text]) assert.doesNotMatch(text, /Gizli|Bedel|48\.000|8\.000/);
  if (!FIREFOX) {
    await page.emulateMedia({ media: "print" });
    assert.doesNotMatch(await tab.l("body").innerText(), /Gizli|Bedel|48\.000|8\.000/);
    await page.emulateMedia({ media: null });
  }
  await tab.tidy("two contracts");

  // Two files of the same kind that are dropped at once are two versions, too.
  await tab.click("#mode-single");
  const prices = (fee, date, note) => made(`fiyat-${note}.xlsx`, excel({ Fiyatlar: cells(['<c t="s"><v>0</v></c>', '<c t="s"><v>1</v></c>'], ['<c t="s"><v>2</v></c>', n(fee, 1), n(date, 2)]) }, { strings: ["Ürün", "Fiyat", "Vida"], formats: ['#,##0.00 "TL"', 14] }));
  await tab.report([prices(48000, 46458, 1), prices(56000.5, 46465, 2)]);
  await tab.until(".edit");
  assert.deepEqual([await where(), await tab.texts(".edit .delta"), await tab.texts(".value.after bdi bdi"), (await why())[0]], [["Fiyatlar · Satır 2"], ["+8.000,50 TL", "+7 gün"], ["Vida", "56.000,50 TL", "19 Mart 2027"], v.covers.excel]);
  await tab.report([made("sunum-1.pptx", powerpoint([slide(shape("Giriş")), slide(shape("Bedel 48 TL"))])), made("sunum-2.pptx", powerpoint([slide(shape("Giriş")), slide(shape("Bedel 50 TL"))]))]);
  await page.waitForFunction((name) => document.querySelector(".version.before .name")?.textContent === name, "sunum-1.pptx");
  assert.deepEqual([await where(), await tab.texts(".edit .delta"), (await why())[0]], [["Slayt 2"], ["+2 TL"], v.covers.powerpoint]);
  // An amount goes from "debit" to "credit". A dash stands for the empty cell, and what isn't in a cell has a name.
  const ledger = (column, box) => made(`defter-${column}.xlsx`, excel({ Defter: [`${cells([`<c r="A1" t="s"><v>0</v></c>`, `<c r="${column}1" s="1"><v>48000</v></c>`])}<drawing r:id="d1"/>`, [["d1", "drawing", "../drawings/drawing1.xml"]]] }, { strings: ["Kira"], formats: ['#,##0.00 "TL"'], more: { "xl/drawings/drawing1.xml": `<xdr:wsDr ${NAMES} xmlns:xdr="urn:x"><a:p><a:r><a:t>${box}</a:t></a:r></a:p></xdr:wsDr>` } }));
  await tab.report([ledger("B", "Onaylandı"), ledger("C", "Onaylanmadı")]);
  await page.waitForFunction((name) => document.querySelector(".version.before .name")?.textContent === name, "defter-B.xlsx");
  assert.deepEqual(await where(), ["Defter · Satır 1", `Defter · ${v.notes.box}`]);
  assert.deepEqual([await tab.texts(".edit:nth-child(1) .value.before bdi bdi"), await tab.texts(".edit:nth-child(1) .value.after bdi bdi")], [["Kira", "48.000,00 TL", "–"], ["Kira", "–", "48.000,00 TL"]]);
  // The same text in another file: nobody has to look for a difference that isn't there.
  await tab.report([made("not-1.docx", word(p("Aynı"))), made("not-2.docx", word(p("Aynı"), {}, [], { stored: true }))]);
  await said(v.samePdf);
  assert.equal(await tab.count(".edit"), 0);
  await tab.tidy("workbooks and presentations");

  // What can't be read is never compared halfway. The page says which file it is, why, and what to do.
  const unread = (state, values) => fill(v.unread[state][values.name ? 0 : 1], { format: "Word", ending: ".docx", ...values });
  for (const [before, after, ...reasons] of [
    [made("a.doc", container("WordDocument")), made("b.doc", container("WordDocument\0")), unread("old", {})],
    [made("a.docx", container("EncryptedPackage")), made("b.docx", word(p("a"))), unread("locked", { name: "a.docx" })],
    [made("a.docx", word(p("a"))), made("b.docx", Buffer.from("PK\x03\x04 broken")), unread("unreadable", { name: "b.docx" })],
    [made("a.doc", container("WordDocument")), made("b.docx", container("EncryptedPackage")), unread("old", { name: "a.doc" }), unread("locked", { name: "b.docx" })],
    [made("a.docx", word(p("a"))), made("a.docx", container("EncryptedPackage")), fill(t.pair, { label: v.after, value: unread("locked", { name: "a.docx" }) })],
    [made("a.docx", word(p("a"))), prices(1, 1, 1), v.reasons.mixed],
    [made("a.docx", word(p("a"))), made("b.png", Buffer.from("89504e470d0a1a0a0000", "hex")), v.reasons.oneBinary],
    [made("a.docx", word(p("a"))), made("b.docx", Buffer.alloc(0)), fill(v.reasons.empty, { name: "b.docx" })],
    [made("a.docx", word(p(" ".repeat(65 * 1024 * 1024)))), made("b.docx", word(p("a"))), unread("large", { name: "a.docx" })],
    [made("a.docx", word(p(" ".repeat(65 * 1024 * 1024)))), made("b.docx", word(p(" ".repeat(66 * 1024 * 1024)))), unread("large", {})],
    [made("a.docx", word(p("a".repeat(8 * 1024 * 1024)))), made("b.docx", word(p("a"))), v.reasons.limit],
  ]) {
    await tab.go("/tr/");
    await tab.click("#mode-files");
    await tab.upload("#files-old", before);
    await tab.upload("#files-new", after);
    await said(v.different);
    assert.deepEqual(await why(), reasons, `${before.name}, ${after.name}`);
  }
  // Nobody has counted any differences, so the page doesn't say that a report shows how many there are.
  assert.equal(await tab.text(".report-body > .notice"), plain(v.noticePlain));
  await tab.tidy("files that can't be read");

  // One file by itself: the report names its program, and says so if the name promises another one.
  await tab.click("#mode-single");
  await tab.report(made("rapor.docx", word(p("a"))));
  const [promise, advice] = t.file.findings.signature, odd = made("rapor.xlsx", word(p("a")));
  assert.match(await tab.text(".report-body"), /rapor\.docxWord/);
  assert(!(await tab.text(".report-body")).includes(promise));
  await tab.report(odd);
  assert((await tab.text(".report-body")).includes(promise));
  await tab.tidy("one document");
  // Once the file has turned out to be the right one, nobody has to download it again. The remark stays.
  assert(await tab.seen(".finding p"));
  await tab.fill("#expected", sha256(odd.buffer));
  await tab.until('#match[data-state="match"]');
  assert.deepEqual([await tab.seen(".finding h3"), await tab.seen(".finding p")], [true, false]);
  const { text: written } = await tab.save("#save-readable-report");
  assert.deepEqual([written.includes(promise), written.includes(advice), (await tab.record()).findings], [true, false, [{ id: "signature", title: promise }]]);
  await tab.click("#forget-expected");
  assert(await tab.seen(".finding p"));

  // A price list with thousands of rows is compared in the background, or on the page where no worker can start.
  const list = (step, more = "") => file(`liste${step}.csv`, `${more}${Array.from({ length: 6000 }, (_, i) => `Ürün ${i};${i % 7};${(i * step) % 900},00 TL`).join("\n")}`);
  for (const worker of [true, false]) {
    const own = await visit("/tr/");
    if (!worker) {
      await own.page.addInitScript(() => (window.Worker = class { constructor() { throw Error("blocked"); } }));
      await own.go("/tr/");
    }
    const started = [];
    own.page.on("worker", (each) => started.push(new URL(each.url()).pathname));
    await own.report([list(7), list(11, "Menteşe;1;5,00 TL\n")]);
    await own.until(".edit");
    assert.deepEqual([await own.text('.chip[data-kind="added"]'), await own.text(".edit .value.after")].map(loose), [`${v.filters.added} 1`, `${v.after}: Menteşe;1;5,00 TL`]);
    assert.equal((await own.record()).comparison.counts.removed, 0);
    assert.equal(started.includes("/compare-versions.mjs"), worker);
    await own.tidy("a long list");
  }

  // In an Arabic row, every cell keeps its own direction.
  const arabic = await visit("/ar/", { width: 1280, height: 900 }), offer = (fee) => made(`${fee}.xlsx`, excel({ الأسعار: cells(['<c t="inlineStr"><is><t>تصميم</t></is></c>', n(fee, 1), n(0.15, 2)]) }, { formats: ['#,##0.00 "SAR"', "0%"] }));
  await arabic.report([offer(48000), offer(56000)]);
  await arabic.until(".edit");
  assert.deepEqual([await arabic.texts(".value.after bdi bdi"), await arabic.texts(".edit .delta")], [["تصميم", "56,000.00 SAR", "15%"], ["+8,000 SAR"]]);
  const boxes = await arabic.l(".value.after bdi bdi").evaluateAll((all) => all.map((own) => own.getBoundingClientRect().x));
  assert(boxes[0] > boxes[1] && boxes[1] > boxes[2], "the first cell stands on the right");
  await arabic.tidy("an Arabic workbook");
};

// ---- one file ----
parts.single = async (visit) => {
  const words = copy("tr"), t = words.app, tab = await visit("/tr/"), { page } = tab;
  const single = async (one) => {
    await tab.upload("#single-file", one);
    await page.waitForFunction((hex) => document.getElementById("fingerprint")?.textContent.replace(/\s/g, "") === hex, sha256(one.buffer));
    assert.equal(await tab.l("#result-title bdi").evaluate((name) => name.textContent), one.name, "a name is shown as it is, so it can be copied");
    assert.equal(await tab.focus(), "result-title");
    await tab.tidy(one.name);
  };
  await tab.go("/tr/?example=verify");
  await tab.until("#fingerprint");
  const sample = await tab.record();
  assert.deepEqual([sample.example, sample.verification.match, sample.file.lines, sample.file.pages], [true, true, 93, 6]);
  await tab.go("/tr/?example=error");
  await tab.until(".finding");
  assert.deepEqual([(await tab.record()).file.json, await tab.text(".example-label")], ["invalid", t.examples.label]);
  assert((await tab.text(".finding")).includes(t.file.hints.trailing_comma));
  // The mark is on the comma, and the bracket that makes it one too many stands right below it.
  assert.equal(await tab.text(".finding .source .wrong mark"), ",");
  assert.deepEqual([await tab.count(".finding .source .wrong + *"), (await tab.text(".finding .source > :last-child")).endsWith("}")], [1, true]);
  // The mark is on the mistake, however long the line is and whatever stands in it.
  for (const [i, [text, wrong, shown]] of [
    [`{"a": [${"12345,".repeat(60000)}oops]}`, "o", /^1….{36}oops\]\}$/], ['{"a": \u200b1}', "\\u{200b}", /^1\{"a": \\u\{200b\}1\}$/],
    ['{"👩\u200d💻": "e\u0301" x}', "x", /^1\{"👩\u200d💻": "e\u0301" x\}$/], [`{"a": 1\ufe0f,\r\n"b": 2}`, "1\\u{fe0f}", /^1\{"a": 1\\u\{fe0f\},$/],
  ].entries()) {
    await tab.upload("#single-file", file(`mistake-${i}.json`, text));
    await page.waitForFunction((hex) => document.getElementById("fingerprint")?.textContent.replace(/\s/g, "") === hex, sha256(text));
    await tab.until(".finding .source .wrong mark");
    assert.equal(await tab.text(".finding .source .wrong mark"), wrong);
    assert.match(await tab.text(".finding .source .wrong"), shown);
  }

  const pages = [15, 21, 11, 0, 13, 27, 6];
  await single(pdf(pages));
  assert.deepEqual([await tab.text(".measure-lines dd > span"), await tab.text(".measure-pages dd"), await tab.count(".measure-json")], ["≈ 93", "7", 0]);
  assert.equal(await tab.count(".page-preview rect"), pages.length);
  assert.match(await tab.text(".measure-lines small"), /6/);
  await tab.click(".distribution summary");
  await tab.until(".distribution li");
  assert.deepEqual((await tab.texts(".distribution li > bdi")).map(Number), pages);
  const exported = await tab.record();
  assert.deepEqual([exported.example, exported.file.pdf_status, exported.file.pages_with_text, exported.file.lines_approximate, exported.file.lines, exported.file.json], [false, "ok", 6, true, 93, "not_json"]);
  assert.deepEqual(exported.file.page_lines, pages);
  const readable = await tab.save("#save-readable-report");
  assert.equal(readable.name, "sample.pdf.verify.txt");
  assert(readable.text.startsWith("\uFEFF") && readable.text.includes(`${fill(t.pair, { label: t.file.lines, value: "≈ 93" })}\r\n`) && readable.text.includes(t.file.pdf.ok) && readable.text.includes(pages.join(" · ")));
  assert(!/Private sample/.test(readable.text + JSON.stringify(exported)));
  const drawing = await tab.save("#save-seal-svg");
  assert.equal(drawing.name, "sample.pdf.verify-seal.svg");
  assert.match(drawing.text, /^<svg[^>]+xmlns=/);

  await single(pdf([0], "empty.pdf"));
  assert.deepEqual([await tab.text(".measure-lines dd > span"), await tab.count(".distribution"), (await tab.record()).file.lines], [t.file.pdf.no_text[0], 0, null]);
  assert.match(await tab.text(".measure-lines small"), /OCR/);
  await single(file("broken.pdf", "%PDF-1.4\ninvalid\n%%EOF"));
  assert.equal(await tab.text(".measure-lines dd > span"), t.file.pdf.unreadable[0]);
  await single(pdf(new Array(1001).fill(0), "long.pdf"));
  assert.equal(await tab.text(".measure-lines dd > span"), t.file.pdf.limit[0]);
  assert.equal((await tab.record()).file.lines, null);

  await single(file("settings.json", '{\n"key": "unexported",\n}'));
  assert.deepEqual([await tab.text(".measure-lines dd"), await tab.text(".measure-json dd > span"), await tab.text(".measure-json small")], ["3", t.file.jsonStates.invalid, "Satır 2, sütun 20"]);
  const wrong = await tab.record();
  assert.deepEqual(wrong.file.json_error, { line: 2, column: 20, code: "trailing_comma" });
  assert(!JSON.stringify(wrong).includes("unexported"));
  await single(file("records.txt", `["${"a".repeat(4 * 1024 * 1024)}",\r\n12]\n`));
  const large = (await tab.record()).file;
  assert.deepEqual([large.lines, large.json, large.json_type, await tab.text(".measure-json small"), await tab.count(".finding")], [2, "valid", "array", t.file.types[1], 0]);
  assert.equal(plain(await tab.text(".main > .actions + .fine")), plain(t.file.linkNote));
  await single(file("picture.jpg", "no picture at all"));
  assert.equal((await tab.record()).findings[0].id, "signature");
  // Nobody should send a file with passwords on, so the page doesn't suggest it either.
  await single(file(".env", "KEY=1\n"));
  assert.deepEqual([(await tab.record()).findings.map(({ id }) => id), await tab.l(".main > .actions + .fine").textContent()], [["sensitive"], ""]);
  await tab.click("#new-file");
  assert.equal(await tab.focus(), "choose-file");
  assert.equal(await tab.count("#fingerprint"), 0);
  await tab.tidy("back at the start");
};

// ---- published values in every shape ----
parts.values = async (visit) => {
  const words = copy("tr"), t = words.app, tab = await visit("/tr/", { width: 1280, height: 900, clipboard: true }), { page } = tab;
  const body = "bir dosya\n", hash = (name, data = body) => crypto.createHash(name).update(data).digest("hex");
  const paste = async (text) => {
    await page.evaluate((value) => navigator.clipboard.writeText(value), text);
    await page.keyboard.press("ControlOrMeta+v");
  };
  // The page says what belongs into the field, for as long as it is empty.
  assert.equal(await tab.text("#expectation-note"), plain(t.expect.help));
  // Pasting works anywhere on the page, not only in the field.
  await tab.pasteAnywhere(`SHA2-512(kurulum.txt)= ${hash("sha512")}`);
  await tab.says("#expectation-note", fill(t.expect.ready, { algorithm: "SHA-512" }));
  await tab.report(file("kurulum.txt", body));
  await tab.until('#match[data-state="match"]');
  assert.equal((await tab.record()).verification.algorithm, "SHA-512");
  assert.equal(await tab.digest(), hash("sha256"));
  // A digest that is selected and copied by hand is one word, although its groups stand in columns.
  await page.evaluate(() => {
    addEventListener("copy", ({ clipboardData }) => (window.byHand = clipboardData.getData("text/plain")), { once: true });
    getSelection().selectAllChildren(document.getElementById("fingerprint"));
  });
  await page.keyboard.press("ControlOrMeta+c");
  assert.equal(await page.evaluate(() => window.byHand), hash("sha256"));
  // The field shows the beginning of what was pasted, not its end.
  await tab.l("#expected").focus();
  await page.keyboard.press("ControlOrMeta+a");
  await paste(hash("sha256", "x").match(/../g).join(":").toUpperCase());
  await tab.until('#match[data-state="mismatch"]');
  assert.equal(await tab.l("#expected").evaluate((node) => node.scrollLeft), 0);
  assert.equal(await tab.focus(), "expected");
  assert.equal(await tab.count("#wanted mark") > 0, true);
  // nobody should pass on a link with the value of a wrong file
  assert.equal(await tab.count("#copy-link"), 0);
  assert.equal(await tab.text('label[for="expected"]'), t.check.label);
  // one wrong digit is probably a slip of the hand, so the page asks for the value again
  const slip = hash("sha256").replace(/.$/, (digit) => (digit === "0" ? "1" : "0"));
  await tab.fill("#expected", slip);
  await page.waitForFunction((title) => document.querySelector(".why").textContent.includes(title), fill(t.check.near.one, { n: 1 }));
  await tab.click("#repaste");
  assert.equal(await tab.focus(), "expected");
  // a value with too few digits, and MD5 with a warning about its strength
  await tab.fill("#expected", hash("sha256").slice(1));
  await tab.until('#match[data-state="invalid"]');
  await tab.fill("#expected", hash("md5"));
  await tab.until('#match[data-state="match"]');
  assert.equal(await tab.text(".weak"), fill(t.check.weak, { algorithm: "MD5" }));
  assert.equal(await tab.text("#match .why p"), fill(t.check.weakMatch, { algorithm: "MD5" }), "equal MD5 values are not called proof of equal files");
  // several values: one of them fits, and the page says that it tried both
  await tab.fill("#expected", `${hash("sha1", "x")}\n${hash("sha1")}`);
  await page.waitForFunction((text) => document.querySelector("#match .why").textContent.includes(text), fill(t.check.several.other, { n: 2 }));
  assert.equal(await tab.l("#match").getAttribute("data-state"), "match");
  // A weak value that fits never outweighs a strong one that does not.
  await tab.fill("#expected", `SHA256: ${hash("sha256", "x")}\nSHA1: ${hash("sha1")}`);
  await tab.until('#match[data-state="mismatch"]');
  // Two unusable values, one after the other: the page speaks of the second one only.
  await tab.click("#new-file");
  await tab.fill("#expectation", "abc");
  await tab.report(file("kurulum.txt", body));
  assert.deepEqual([await tab.count("#match .why p"), await tab.text("#match .why p")], [2, plain(t.check.notCompared)]);
  await tab.fill("#expected", hash("sha256").slice(1));
  await page.waitForFunction(() => document.querySelectorAll("#match .why p").length === 1);
  assert.equal(await tab.text("#match .why p"), plain(t.check.notCompared));
  // A list on the clipboard is kept until the files are there.
  await tab.click("#new-file");
  await tab.pasteAnywhere(`${hash("sha256", "1")}  a.txt\n${hash("sha256", "2")}  b.txt\n`);
  await tab.says("#expectation-note", fill(t.expect.list.other, { n: 2 }));
  await tab.report([file("a.txt", "1"), file("b.txt", "2")]);
  await tab.until(".report[data-match]");
  assert.equal(await tab.text("#result-title"), fill(t.list.allMatch.other, { n: 2 }));
  // A long text is there at once, whichever way its lines run.
  await tab.click("#mode-files");
  await tab.click("#version-paste");
  await tab.l("#text-old").focus();
  await paste(Array.from({ length: 30000 }, (_, i) => (i % 2 ? `satır ${i}` : `سطر ${i}`)).join("\n"));
  await page.waitForFunction((text) => document.getElementById("text-old-metrics").textContent.startsWith(text), "30.000 satır", { timeout: 5000 });
  await tab.tidy("values");
};

// ---- which value belongs to which file ----
parts.expected = async (visit) => {
  const words = copy("tr"), t = words.app, tab = await visit("/tr/", { width: 1280, height: 900 }), { page } = tab;
  const one = file("bir.txt", "1"), two = file("iki.txt", "2"), of = ({ buffer }) => sha256(buffer);
  const state = (name) => tab.until(`#match[data-state="${name}"]`);
  // The value has half of a seal. The other half is up to the file.
  await tab.fill("#expectation", of(one));
  await tab.until(".bench .tally .half.expected");
  assert.equal(await tab.text("#expectation-note"), fill(t.expect.ready, { algorithm: "SHA-256" }));
  assert(!(await tab.seen("#blank")));
  await tab.click("#clear-expectation");
  await tab.until("#blank");
  assert.equal(await tab.l("#expectation").inputValue(), "");

  // The last word counts, even if it comes while the file is being read.
  await tab.fill("#expectation", of(two));
  await hold(tab);
  await tab.upload("#single-file", one);
  await tab.until("#progress:not([hidden])");
  await tab.fill("#expectation", of(one));
  await page.evaluate(() => window.goOn());
  await state("match");
  assert.equal(await tab.l("#expected").inputValue(), of(one));
  // A value that has matched has done its work. One that has not waits for the next download.
  await tab.report(two);
  await state("empty");
  await tab.fill("#expected", of(one));
  await state("mismatch");
  await tab.report(one);
  await state("match");
  // Every report keeps the value it was judged by.
  await tab.fill("#expected", of(two));
  await state("mismatch");
  await page.goBack();
  await state("mismatch");
  assert.match(await tab.text(".report-body"), /iki\.txt/);
  assert.equal(await tab.l("#expected").inputValue(), of(one));
  await page.goForward();
  await tab.until("#result-title");
  assert.equal(await tab.l("#expected").inputValue(), of(two));
  await tab.tidy("a value for each report");

  // The buttons can be used while another checksum is still worked out. The answer closes no list and takes nobody's place away.
  const longer = crypto.createHash("sha512").update(two.buffer).digest("hex");
  const gap = () => page.evaluate(async () => {
    const parts = [...document.querySelector("details.save-menu[open]").children];
    await Promise.all(parts[1].getAnimations().map(({ finished }) => finished));
    const [control, list] = parts.map((part) => part.getBoundingClientRect());
    return Math.round(list.top > control.top ? list.top - control.bottom : control.top - list.bottom);
  });
  // The driver of Firefox brings a button to the middle of the window before every click, so the list always has room below.
  for (const block of FIREFOX ? ["start"] : ["start", "end"]) {
    await tab.click("#forget-expected");
    await tab.report(one);
    await state("empty");
    await hold(tab);
    await tab.fill("#expected", longer);
    await state("pending");
    await tab.l(".save-menu summary").evaluate((control, where) => control.scrollIntoView({ block: where }), block);
    await tab.click(".save-menu summary");
    assert.deepEqual([await tab.count(".save-menu[data-up]"), await gap()], [block === "end" ? 1 : 0, 8]);
    await page.evaluate(() => window.goOn());
    await state("mismatch");
    assert.deepEqual([await tab.seen("#save-report"), await tab.seen("#choose-again"), await gap()], [true, true, 8], block);
    await tab.click("#save-readable-report");
  }
  // A button that is drawn anew keeps the focus. Where it is gone, the answer gets it.
  for (const [spot, value, after] of [["compare-with", longer, "compare-with"], ["copy-hash", of(two), "copy-hash"], ["copy-link", longer, "result-title"]]) {
    await tab.click("#forget-expected");
    await tab.report(one);
    await state("empty");
    await hold(tab);
    await tab.fill("#expected", value);
    await state("pending");
    await tab.l(`#${spot}`).focus();
    await page.evaluate(() => window.goOn());
    await state("mismatch");
    assert.equal(await tab.focus(), after);
  }
  // On a tablet the list opens below its own button, too, and not at the beginning of the row.
  await page.setViewportSize({ width: 768, height: 900 });
  await tab.click(".save-menu summary");
  assert.deepEqual(await page.evaluate(() => {
    const [control, list, row] = [".save-menu summary", ".menu-list", ".report .actions"].map((part) => document.querySelector(part).getBoundingClientRect());
    return [control.left > row.left + 100, Math.round(list.left - control.left), list.right <= row.right];
  }), [true, 0, true]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await tab.click("#save-readable-report");
  await tab.tidy("the answer comes while a list is open");

  // A search for one value among several files can be stopped, and the value is still there.
  await tab.click("#new-file");
  await tab.fill("#expectation", of(two));
  await tab.until("#clear-expectation:not([hidden])");
  await hold(tab);
  // (none of these can be a list of checksums, so the search begins at once)
  await tab.upload("#single-file", [one, two, file("uc.txt", "3")].map((next) => ({ ...next, name: next.name.replace(".txt", ".bin") })));
  await tab.until(".list li:nth-child(3)");
  await tab.until("#progress:not([hidden])");
  await tab.click("#cancel");
  await page.evaluate(() => window.goOn());
  await tab.until("#resume-list");
  await tab.click("#resume-list");
  await page.waitForFunction((title) => document.getElementById("result-title").textContent === title, fill(t.list.found, { name: "iki.bin" }));
  await tab.tidy("a value among several files");
  // Two values, and nobody says how they were made. One file has the first. The page still tries the rarer algorithms for the second.
  const sha3 = crypto.createHash("sha3-256").update("3").digest("hex");
  for (const [values, states] of [[[sha256("2"), sha3], "different match match"], [[sha256("3"), sha256("2")], "different match match"], [[sha256("2"), sha256("x")], "different match different"]]) {
    await tab.go("/tr/");
    await tab.fill("#expectation", values.join("\n"));
    await tab.report(["1", "2", "3"].map((content) => file(`${content}.bin`, content)));
    await tab.until(".report-body[data-phase=done]");
    const { files, values: told } = await tab.record(), { algorithm, expected, expected_any: any } = files.find(({ path: own }) => own === "1.bin");
    assert.equal(files.map(({ path: own, status }) => `${own} ${status}`).sort().map((row) => row.replace(/^.+? /, "").replace("mismatch", "different")).join(" "), states);
    // What was looked for is told once for the whole report, not again for every file.
    assert.deepEqual([algorithm, values.includes(expected), any], ["SHA-256", true, undefined]);
    assert.deepEqual(told, values.map((hex) => ({ algorithm: hex === sha3 ? "SHA3-256" : "SHA-256", hex })));
  }
  await tab.tidy("two values among several files");

  // A report that is finished while somebody is in another tab says so and pulls nobody away.
  await tab.go("/tr/");
  await tab.report(one);
  await hold(tab);
  await tab.upload("#single-file", two);
  await tab.until("#progress:not([hidden])");
  await tab.click("#mode-files");
  await page.evaluate(() => window.goOn());
  await tab.until("#open-report");
  assert.match(await tab.text("#review-message"), new RegExp(`^${t.messages.ready.replace(".", "\\.")}`));
  assert.equal(await tab.l("#mode-files").getAttribute("aria-pressed"), "true");
  await tab.click("#open-report");
  await page.waitForFunction((name) => document.getElementById("result-title")?.textContent.includes(name), two.name);

  // An aborted reading leaves everything as it was, whichever file it was.
  for (const next of [file("not.txt", "x"), file("SHA256SUMS", `${of(one)}  bir.txt\n`)]) {
    await hold(tab);
    await tab.upload("#single-file", next);
    await tab.until("#progress:not([hidden])");
    await page.keyboard.press("Escape");
    await page.waitForFunction((text) => document.getElementById("review-message").textContent.startsWith(text), t.messages.cancelled);
    await page.evaluate(() => window.goOn());
    assert.match(await tab.text("#result-title"), /iki\.txt/);
  }
  await tab.tidy("cancelled");
};

// ---- lists that come with the files ----
/** A page and a download: the right file, a bad copy of it, and two ways to ask what the page says about them. */
const downloaded = async (visit) => {
  const t = copy("tr").app, tab = await visit("/tr/", { width: 1280, height: 900 }), one = file("kurulum.exe", "gercek");
  return {
    t, l: t.list, tab, page: tab.page, one, bad: { ...one, buffer: Buffer.from("sahte") },
    hash: (name, { buffer }) => crypto.createHash(name).update(buffer).digest("hex"),
    title: (text) => tab.page.waitForFunction((wanted) => document.getElementById("result-title")?.textContent.replace(/\u2060/g, "") === wanted, plain(text)),
    fresh: () => tab.go("/tr/"),
  };
};
// what publishers put beside a download
parts.beside = async (visit) => {
  const { t, tab, one, bad, hash, title, fresh } = await downloaded(visit);
  // gpg --print-md breaks long values
  const groups = hash("sha512", one).toUpperCase().match(/.{8}/g), indent = `\n${" ".repeat(13)}`;
  for (const [name, body] of [
    ["kurulum.exe.sha256", `${hash("sha256", one)}  kurulum.exe\n`],
    ["kurulum.exe.sha512", hash("sha512", one)],
    ["kurulum.exe.sha512.txt", `kurulum.exe: ${groups.slice(0, 7).join(" ")}${indent}${groups.slice(7, 14).join(" ")}${indent}${groups.slice(14).join(" ")}\n`],
    ["SHA256SUMS.txt", `Araç 1.2 (1 Aralık 2026)\nSHA256 checksums:\n\n${hash("sha256", one)}  kurulum.exe\n`],
    ["SHA256SUMS", `${hash("sha256", one)} *kurulum.exe\r\n${sha256("x")} *baska.exe\r\n`],
    ["B2SUMS", `${hash("blake2b512", one)}  kurulum.exe\n`],
    ["checksums.txt", `SHA3-256 (kurulum.exe) = ${hash("sha3-256", one)}\n`],
    ["liste.csv", `"Algorithm","Hash","Path"\r\n"SHA256","${hash("sha256", one).toUpperCase()}","C:\\Yeni klasör\\kurulum.exe"\r\n`],
  ]) {
    await fresh();
    await tab.upload("#single-file", [one, file(name, body)]);
    await title(t.check.match);
    assert((await tab.text("#expected-note")).includes(name), name);
    await fresh();
    await tab.upload("#single-file", [file(name, body), bad]);
    await title(t.check.mismatch);
    assert(!(await tab.text("#expected-note")).includes(plain(t.expect.signed)), name);
  }
  // Whoever chooses a signed list learns that the signature isn't checked, also with a single file.
  const signed = `-----BEGIN PGP SIGNED MESSAGE-----\nHash: SHA256\n\n${hash("sha256", one)}  kurulum.exe\n-----BEGIN PGP SIGNATURE-----\n\niQIz\n-----END PGP SIGNATURE-----\n`;
  for (const [chosen, state] of [[one, "match"], [bad, "mismatch"]]) {
    await fresh();
    await tab.upload("#single-file", [chosen, file("SHA256SUMS.asc", signed)]);
    await title(t.check[state]);
    const told = await tab.text("#expected-note");
    assert(told.includes("SHA256SUMS.asc") && told.includes(plain(t.expect.signed)), told);
  }
  await tab.tidy("a file with its list");
  // A file that holds nothing but the value counts like the value itself: for the next file, or for the one on the screen.
  for (const [name, body] of [["checksum.txt", hash("sha256", one)], ["SHA256SUMS", `${hash("sha256", one)}\n`], ["not.txt", `SHA-256: ${hash("sha256", one)}\n`]]) {
    for (const [chosen, state] of [[one, "match"], [bad, "mismatch"]]) {
      await fresh();
      await tab.upload("#single-file", file(name, body));
      await tab.until("#clear-expectation:not([hidden])");
      assert.equal(await tab.count("#result-title"), 0, name);
      assert((await tab.text("#expectation-note")).startsWith(plain(fill(t.expect.ready, { algorithm: "SHA-256" }))), name);
      await tab.upload("#single-file", chosen);
      await title(t.check[state]);
      await fresh();
      await tab.report(chosen);
      await tab.upload("#single-file", file(name, body));
      await title(t.check[state]);
    }
  }
  await tab.tidy("a file that holds nothing but the value");
  // What a program says about a file it has refused: only the value the file should have had counts.
  const message = `Error: SHA256 mismatch\nExpected: ${hash("sha256", one)}\n  Actual: ${hash("sha256", bad)}\n    File: /tmp/kurulum.exe\n`, unclear = `SHA256 mismatch: ${hash("sha256", bad)}`;
  for (const [chosen, state] of [[one, "match"], [bad, "mismatch"]]) {
    await fresh();
    await tab.pasteAnywhere(message);
    await tab.until("#clear-expectation:not([hidden])");
    await tab.upload("#single-file", chosen);
    await title(t.check[state]);
  }
  await fresh();
  await tab.pasteAnywhere(unclear);
  await tab.says("#expectation-note", t.expect.refused);
  await tab.report(bad);
  assert.equal(await tab.l("#match").getAttribute("data-state"), "invalid");
  await tab.tidy("a message that doesn't say which value is right");
  // A value nobody can tell the meaning of neither approves a file nor refuses it, even if the text also has the right one.
  for (const [chosen, state] of [[one, "match"], [bad, "invalid"]]) {
    await fresh();
    await tab.pasteAnywhere(`Beklenen: ${hash("sha256", one)}\nDosya: ${hash("sha256", bad)}`);
    await tab.report(chosen);
    await tab.until(`#match[data-state="${state}"]`);
  }
  assert((await tab.texts(".why p")).includes(plain(t.expect.refused)));
  // What was wrong with an earlier text goes with it. Otherwise it would stand in red above "It matches".
  for (const wrong of [hash("sha256", one).slice(4), unclear]) {
    await fresh();
    await tab.report(one);
    await tab.pasteAnywhere(wrong);
    await tab.until("#review-message[data-error]");
    await tab.fill("#expected", hash("sha256", one));
    await title(t.check.match);
    assert.deepEqual([await tab.text("#review-message"), await tab.count("#review-message[data-error]")], ["", 0]);
  }
  // A second file with a value takes the place of the first one. It isn't what the first one is about, unless its name says so.
  for (const [name, body] of [["sha512.txt", hash("sha512", one)], ["SHA256SUMS", `${hash("sha256", one)}  kurulum.exe\n`]]) {
    await fresh();
    await tab.upload("#single-file", file("sha256.txt", hash("sha256", one)));
    await tab.until("#clear-expectation:not([hidden])");
    await tab.upload("#single-file", file(name, body));
    await tab.page.waitForFunction((text) => document.querySelector(".held bdi")?.textContent === text, name);
    assert.equal(await tab.count("#result-title"), 0, name);
    await tab.upload("#single-file", one);
    await title(t.check.match);
  }
  const listed = `${hash("sha256", one)}  kurulum.exe\n`;
  await fresh();
  await tab.upload("#single-file", file("SHA256SUMS.sha256", sha256(listed)));
  await tab.until("#clear-expectation:not([hidden])");
  await tab.upload("#single-file", file("SHA256SUMS", listed));
  await title(t.check.match);
  await tab.tidy("one file with a value after the other");
  // The value of a list itself: the list is checked first, and only if it is right, it waits for its files. In which order they come makes no difference.
  const full = `${hash("sha256", one)}  kurulum.exe\n${sha256("x")}  baska.exe\n`, forged = full.replace(hash("sha256", one), hash("sha256", bad)), waits = fill(t.expect.list.other, { n: 2 });
  const values = { bare: file("SHA256SUMS.sha256", sha256(full)), named: file("SHA256SUMS.sha256", `${sha256(full)}  SHA256SUMS\n`) };
  for (const [how, value] of Object.entries(values)) for (const first of [value, file("SHA256SUMS", full)]) {
    await fresh();
    await tab.upload("#single-file", first);
    await tab.until("#clear-expectation:not([hidden])");
    await tab.upload("#single-file", first === value ? file("SHA256SUMS", full) : value);
    await title(t.check.match);
    await tab.says("#review-message", waits);
    await tab.upload("#single-file", bad);
    await title(t.check.mismatch);
    await tab.upload("#single-file", one);
    await title(t.check.match);
    assert((await tab.text("#expected-note")).includes("SHA256SUMS"), how);
  }
  for (const value of Object.values(values)) {
    await fresh();
    await tab.upload("#single-file", value);
    await tab.until("#clear-expectation:not([hidden])");
    await tab.upload("#single-file", file("SHA256SUMS", forged));
    await title(t.check.mismatch);
    await tab.upload("#single-file", bad);
    await tab.page.waitForFunction(() => document.querySelector(".result-line bdi, #match bdi")?.textContent === "kurulum.exe");
    await title(t.check.mismatch);
    // All three at once
    await fresh();
    await tab.upload("#single-file", [value, file("SHA256SUMS", forged), bad]);
    // What didn't match goes to the top once every file is done.
    await tab.page.waitForFunction((own) => JSON.stringify([...document.querySelectorAll(".list > li")].map((row) => [row.dataset.state, row.querySelector("bdi").textContent])) === own, JSON.stringify([["mismatch", "SHA256SUMS"], ["match", "kurulum.exe"]]));
  }
  // A pasted value that also stands on the list is that of the file, not that of the list.
  for (const list of [file("SHA256SUMS", full), file("kurulum.exe.sha256", hash("sha256", one))]) {
    await fresh();
    await tab.pasteAnywhere(hash("sha256", one));
    await tab.until("#clear-expectation:not([hidden])");
    await tab.upload("#single-file", list);
    await tab.page.waitForFunction((name) => document.querySelector(".held bdi")?.textContent === name, list.name);
    assert.equal(await tab.count("#result-title"), 0);
    await tab.upload("#single-file", one);
    await title(t.check.match);
  }
  await tab.tidy("a list that is checked itself");
  // What is wrong with a chosen file is said once, and the next file has nothing to do with it.
  await fresh();
  const spoilt = file("kurulum.exe.verify.txt", `Atelance Verify\n\nDoesn’t match\nExpected checksum (SHA-256): ${hash("sha256", one).slice(0, 40)} …\nThis file’s checksum (SHA-256): ${hash("sha256", bad)}\n\nFile: kurulum.exe\nSize: 5 bytes\n`);
  await tab.upload("#single-file", [spoilt, bad]);
  await tab.until('#match[data-state="invalid"]');
  assert((await tab.texts(".why p")).includes(plain(t.expect.report)));
  assert.deepEqual([await tab.text("#expected-note"), await tab.l("#expected").getAttribute("aria-invalid")], [plain(t.expect.help), "false"]);
  await tab.upload("#single-file", file("foto.txt", "başka"));
  await tab.until('#match[data-state="empty"]');
  await fresh();
  await tab.upload("#single-file", [file("SHA256SUMS", `${hash("sha256", one).slice(0, 60)}  kurulum.exe\n`), one]);
  await tab.until('#match[data-state="damaged"]');
  await tab.click("#new-file");
  await tab.until("#choose-file");
  assert.equal(await tab.l("#clear-expectation").isVisible(), false);
  await tab.report(file("foto.txt", "başka"));
  assert.equal(await tab.l("#match").getAttribute("data-state"), "empty");
  // A list that is chosen on the empty workspace takes no step of its own in the history.
  await tab.go("/tr/");
  await tab.upload("#single-file", file("SHA256SUMS", full));
  await tab.until("#clear-expectation:not([hidden])");
  const steps = await tab.page.evaluate(() => history.length);
  await tab.upload("#single-file", file("sha256.txt", full));
  await tab.page.waitForFunction(() => document.querySelector(".held bdi")?.textContent === "sha256.txt");
  assert.equal(await tab.page.evaluate(() => history.length), steps);
  await tab.tidy("a file without a value that can be used");
};

/** A file that changes, and what a page says about it when it is chosen together with a saved report */
async function rechecked(visit) {
  const t = copy("tr").app, tab = await visit("/tr/", { width: 1280, height: 900 });
  return {
    t, c: t.check, tab, why: () => tab.texts(".why p"),
    // Windows begins some names with a character nobody can see.
    before: "Madde 1\nMadde 2\n", after: "Madde 1\nMadde 3\n", name: "\u200FSözleşme: 2026.txt",
    as: ({ name: own, data }, title = own) => ({ name: title, mimeType: "text/plain", buffer: data }),
    async answer(files, state) {
      await tab.go("/tr/");
      await tab.report(files);
      await tab.until(`#match[data-state="${state}"]`);
    },
  };
}
parts.again = async (visit) => {
  const { t, c, tab, why, before, after, name, as, answer } = await rechecked(visit), saved = {}, { readReport } = await import("../site/saved-report.mjs");
  // The report of every language is understood in every other. If the file didn't match, only the value it should have had counts.
  let json, failed, record;
  for (const { code, path: home } of site.locales) {
    await tab.go(home);
    await tab.report(file(name, before));
    saved[code] = await tab.save("#save-readable-report");
    json = await tab.save("#save-report");
    await tab.fill("#expected", sha256("x"));
    await tab.until('#match[data-state="mismatch"]');
    failed = await tab.save("#save-readable-report");
    record = await tab.save("#save-report");
    for (const { text } of [failed, record]) assert.deepEqual(readReport(text).entries.filter(({ joined }) => !joined).map((entry) => [entry.name, entry.hex, entry.wanted]), [[name, sha256("x"), true]], code);
    // If the text didn't say which value is right, the report says that nothing has been compared.
    await tab.fill("#expected", `SHA256 mismatch: ${sha256("x")}`);
    await tab.until('#match[data-state="invalid"]');
    const { text } = await tab.save("#save-readable-report");
    assert(plain(text).includes(`\r\n\r\n${plain(copy(code).app.check.notCompared)}\r\n\r\n`), text);
    assert.deepEqual(readReport(text).entries.map((entry) => [entry.name, entry.hex, Boolean(entry.wanted)]), [[name, sha256(before), false]], code);
  }
  assert.match(saved.en.text, /^Created: \d{1,2} \p{L}+ \d{4} at \d\d:\d\d\r?$/mu, "British English writes the day first");
  const txt = saved.tr;
  for (const report of [failed, record]) {
    await answer([file(name, before), as(report)], "mismatch");
    assert.deepEqual([(await why())[0], await tab.text("#choose-again"), await tab.l("#expected").inputValue()], [plain(c.mismatchText), c.again, sha256("x")]);
    // The new download is what the publisher has promised.
    await tab.chooser("#choose-again", file(name, "x"));
    await tab.until('#match[data-state="match"]');
    assert.deepEqual(await why(), [c.matchText, c.trust].map(plain));
    await answer([as(report), file(name, "x")], "match");
    assert.equal(await tab.text("#expected-note"), fill(c.fromList, { name: report.name }));
  }
  await tab.tidy("the right file and the report on the wrong one");
  // One of two values would have been right, and one digit of the other is mistyped. The report keeps both of them.
  await tab.go("/tr/");
  const typo = sha256(before).replace(/^./, (digit) => (digit === "0" ? "1" : "0"));
  await tab.fill("#expectation", `${typo}\n${sha256("x")}`);
  await tab.report(file(name, before));
  for (const report of [await tab.save("#save-readable-report"), await tab.save("#save-report")]) {
    await answer([file(name, "x"), as(report)], "match");
    await answer([file(name, before), as(report)], "mismatch");
    assert.deepEqual([(await why())[0], await tab.text("#repaste")], [plain(fill(c.near.one, { n: 1 })), c.repaste]);
  }
  // A SHA-512 value on two lines looks like two SHA-256 values. The report on the wrong file still knows the right one.
  await tab.go("/tr/");
  await tab.fill("#expectation", crypto.createHash("sha512").update("x").digest("hex").replace(/^.{64}/, "$&\n"));
  await tab.report(file(name, before));
  await tab.until('#match[data-state="mismatch"]');
  for (const report of [await tab.save("#save-readable-report"), await tab.save("#save-report")]) {
    await answer([file(name, "x"), as(report)], "match");
    await answer([file(name, before), as(report)], "mismatch");
  }
  for (const report of [...Object.values(saved), json]) {
    await answer([file(name, before), as(report)], "match");
    assert.deepEqual(await why(), [c.unchanged, c.trust].map(plain), report.name);
    assert.equal(await tab.text("#expected-note"), fill(c.fromList, { name: report.name }));
  }
  assert.deepEqual([await tab.l("#expected").inputValue(), (await tab.record()).verification.source], [sha256(before), "report"]);
  await tab.tidy("a file that has not changed");
  for (const report of [txt, json]) {
    await answer([as(report), file(name, after)], "mismatch");
    assert.deepEqual([await why(), await tab.text("#choose-again")], [[c.changed].map(plain), c.other]);
  }
  await tab.tidy("a file that has changed");
  // A new name is no change. A different file with a different name is probably the wrong one.
  await answer([file("yeni ad.txt", before), as(txt)], "match");
  assert.equal((await why())[0], plain(c.unchanged));
  await answer([file("yeni ad.txt", after), as(txt)], "mismatch");
  assert.deepEqual(await why(), [fill(c.otherFile, { name: `\\u{200f}${name.slice(1)}` })]);
  // The report can come first, or as text.
  await tab.go("/tr/");
  await tab.upload("#single-file", as(txt, "rapor.verify (1).txt"));
  await tab.until(".held:not([hidden])");
  assert.equal(await tab.text("#expectation-note"), fill(t.expect.ready, { algorithm: "SHA-256" }));
  await tab.report(file(name, after));
  assert.deepEqual(await why(), [plain(c.changed)]);
  await tab.go("/tr/");
  await tab.pasteAnywhere(txt.text);
  await tab.report(file(name, before));
  assert.equal((await why())[0], plain(c.unchanged));
  // A copy without a whole value is named once: for the file it came with, or above the comparison. The next check begins without it.
  const cut = { ...as(txt), buffer: Buffer.from(txt.text.replace(sha256(before), sha256(before).slice(0, 60))) };
  await tab.go("/tr/");
  await tab.report([file(name, before), cut]);
  assert((await why()).includes(plain(t.expect.report)));
  await tab.click("#new-file");
  await tab.until("#choose-file");
  assert.deepEqual([await tab.count(".held:not([hidden])"), await tab.text("#expectation-note")], [0, plain(t.expect.help)]);
  await tab.report(file("foto.jpg", "foto"));
  assert(!(await why()).includes(plain(t.expect.report)));
  await tab.go("/tr/");
  await tab.report([file("v1.txt", "bir\n"), file("v2.txt", "iki\n"), cut]);
  assert.equal(await tab.text("#review-message"), plain(t.expect.report));
  await tab.tidy("a copy without a whole value");
};
parts.reports = async (visit, { temp }) => {
  const { t, c, tab, why, before, after, name, as, answer } = await rechecked(visit), other = file("diğer.txt", "x");
  // several files, each with its own report
  await tab.report(file(name, before));
  const txt = await tab.save("#save-readable-report");
  await tab.go("/tr/");
  await tab.report(other);
  const second = await tab.save("#save-readable-report");
  await tab.go("/tr/");
  await tab.report([file(name, after), other, as(txt), as(second)]);
  await tab.until("#choose-again");
  assert.deepEqual((await tab.record()).files.map(({ path: own, status }) => [own, status]), [[name, "mismatch"], [other.name, "match"]]);
  await tab.tidy("two files and their reports");
  // A list with a wrong download: its report must not take that one for the right file later.
  await tab.go("/tr/");
  const sums = file("SHA256SUMS", `${sha256("a")}  a.zip\n${sha256("b")}  b.zip\n${sha256("c")}  x/c.zip\n${sha256("d")}  y/c.zip\n`), some = (b, c2) => [file("a.zip", "a"), file("b.zip", b), file("c.zip", c2), file("not.txt", "n")];
  await tab.report([sums, ...some("bad", "bad")]);
  await tab.until("#choose-again");
  for (const report of [await tab.save("#save-readable-report"), await tab.save("#save-report")]) {
    const states = async (files) => {
      await tab.go("/tr/");
      await tab.report([as(report), ...files]);
      await tab.until(".report-body[data-phase=done]");
      return (await tab.record()).files.map(({ path: own, status }) => `${own} ${status}`).sort();
    };
    assert.deepEqual(await states(some("bad", "bad")), ["a.zip match", "b.zip mismatch", "c.zip mismatch", "not.txt match"]);
    assert.deepEqual(await states(some("b", "d")), ["a.zip match", "b.zip match", "c.zip match", "not.txt match"]);
  }
  await tab.tidy("the report on a list with a wrong file");
  // A copy that was changed says so and vouches for nothing. The file itself is checked all the same.
  await tab.go("/tr/");
  await tab.report(as({ name, data: Buffer.from(after) }));
  await tab.fill("#expected", sha256(before));
  await tab.until('#match[data-state="mismatch"]');
  const failed = await tab.save("#save-readable-report"), spoilt = Buffer.from(failed.text.replace(sha256(before), `${sha256(before).slice(0, 40)} …`));
  assert.notEqual(spoilt.toString(), failed.text);
  for (const content of [before, after]) {
    await tab.go("/tr/");
    await tab.report([as({ name, data: Buffer.from(content) }), as({ name: failed.name, data: spoilt })]);
    assert.equal(await tab.count('#match[data-state="match"], #match[data-state="mismatch"]'), 0);
    assert((await tab.text("#review-result")).includes(plain(t.expect.report)));
  }
  await tab.tidy("a changed copy of a report");
  // The report on a value that was looked for among files asks for it again. A file it didn't fit doesn't become right.
  await tab.go("/tr/");
  await tab.fill("#expectation", sha256("b"));
  await tab.report(["a", "b", "c"].map((letter) => file(`${letter}.zip`, letter)));
  await tab.until(".report-body[data-phase=done]");
  const headline = await tab.text("#result-title");
  for (const report of [await tab.save("#save-readable-report"), await tab.save("#save-report")]) {
    await tab.go("/tr/");
    await tab.report([as(report), ...["a", "b", "c"].map((letter) => file(`${letter}.zip`, letter))]);
    await tab.until(".report-body[data-phase=done]");
    const { files: rows, values } = await tab.record();
    assert.deepEqual([await tab.text("#result-title"), values, rows.map(({ path: own, status }) => `${own} ${status}`).sort()], [headline, [{ algorithm: "SHA-256", hex: sha256("b") }], ["a.zip mismatch", "b.zip match", "c.zip mismatch"]]);
    for (const [own, content, state] of [["a.zip", "a", "mismatch"], ["yeni.zip", "b", "match"]]) {
      await tab.go("/tr/");
      await tab.report([as(report), file(own, content)]);
      await tab.until(`#match[data-state="${state}"]`);
      // It wasn't this file then, so nobody can say that it hasn't changed since.
      if (state === "match") assert((await tab.text("#review-result")).includes(plain(t.check.matchText)) && !(await tab.text("#review-result")).includes(plain(t.check.unchanged)));
    }
  }
  // Inside a folder, the report on one file is a file like any other.
  const folder = path.join(temp, "klasör");
  fs.mkdirSync(folder);
  for (const [own, data] of [["a.txt", "a"], ["b.txt", "b"], ["a.txt.verify.txt", txt.data]]) fs.writeFileSync(path.join(folder, own), data);
  await tab.go("/tr/");
  await tab.upload("#single-folder", folder);
  await tab.until("#save-list");
  assert.equal((await tab.record()).totals.files, 3);
  // A new list can be held against one that was made before.
  const earlier = await tab.save("#save-list"), changed = earlier.text.replace(sha256("a"), sha256("eski"));
  assert.equal(await tab.text("#other-list"), t.list.earlier);
  await tab.chooser("#other-list", file("SHA256SUMS", changed));
  await tab.until("#choose-again");
  assert.deepEqual([(await tab.record()).totals.mismatch, (await why())[0]], [1, plain(t.list.wrong)]);
  await tab.click('.list [data-state="mismatch"] button');
  await tab.until('#match[data-state="mismatch"]');
  assert.deepEqual(await why(), [t.check.listChanged].map(plain));
  // In the comparison, two reports are two files.
  await tab.go("/tr/");
  await tab.click("#mode-files");
  await tab.drop([["a.verify.txt", txt.text], ["a.verify (1).txt", second.text]]);
  await tab.until(".differences");
  await tab.tidy("two reports side by side");
  // The report on two versions knows both of them, and nothing else.
  await tab.click("#new-comparison");
  await tab.drop([["Teklif-v1.txt", before], ["Teklif-v2.txt", after]]);
  await tab.until(".differences");
  for (const report of [await tab.save("#save-readable-report"), await tab.save("#save-report")]) {
    for (const [own, text] of [["Teklif-v1.txt", before], ["Teklif-v2.txt", after]]) {
      await answer([file(own, text), as(report)], "match");
      assert.equal((await why())[0], plain(c.unchanged), own);
    }
    await answer([file("Teklif-v2.txt", "Madde 1\nMadde 4\n"), as(report)], "mismatch");
    assert.deepEqual(await why(), [plain(c.changed)]);
  }
  await tab.tidy("a file and the report on its comparison");
  // The report on two folders has no values. A name that looks like a row of a list must not become one.
  for (const [dir, own] of [["önce", "aynı.txt"], ["sonra", "aynı.txt"], ["sonra", ` ${sha256("x")}  kurulum.exe`]]) {
    fs.mkdirSync(path.join(temp, dir), { recursive: true });
    fs.writeFileSync(path.join(temp, dir, own), "x");
  }
  await tab.go("/tr/");
  await tab.click("#mode-files");
  await tab.click("#mode-folder");
  await tab.upload("#folder-old", path.join(temp, "önce"));
  await tab.upload("#folder-new", path.join(temp, "sonra"));
  await tab.until("#changed-list");
  const crafted = await tab.save("#save-readable-report");
  assert(crafted.text.includes(sha256("x")));
  await tab.go("/tr/");
  await tab.report([file("kurulum.exe", "x"), as(crafted, "rapor.txt")]);
  await tab.until("#save-list");
  assert.equal(await tab.count("#match"), 0);
};
parts.given = async (visit, { temp }) => {
  const { t, l, tab, page, one, bad, hash, title, fresh } = await downloaded(visit);
  // A value somebody has given counts more than a list that lies beside the file: both can come from the same thief.
  await fresh();
  await tab.fill("#expectation", hash("sha256", one));
  await tab.until("#clear-expectation:not([hidden])");
  await tab.upload("#single-file", [bad, file("kurulum.exe.sha256", hash("sha256", bad))]);
  await title(t.check.mismatch);
  assert((await tab.text("#review-message")).startsWith(fill(t.messages.aside, { name: "kurulum.exe.sha256" })));
  await tab.tidy("a list that was left aside");
  await tab.click("#use-list");
  await title(t.check.match);

  // A line that lost some of its digits is neither a match nor a mismatch.
  await fresh();
  await tab.upload("#single-file", [one, file("SHA256SUMS", `${hash("sha256", one).slice(0, 50)}  kurulum.exe\n${sha256("x")}  baska.exe\n`)]);
  await tab.until('#match[data-state="damaged"]');
  await tab.tidy("a damaged line");
  await fresh();
  await tab.upload("#single-file", [one, file("baska.exe", "x"), file("SHA256SUMS", `TBD  kurulum.exe\n${sha256("x")}  baska.exe\n`)]);
  await title(fill(l.problems.damaged.one, { n: 1 }));
  assert.deepEqual((await tab.record()).files.map(({ path, status }) => [path, status]), [["kurulum.exe", "damaged"], ["baska.exe", "match"]]);

  // A list may name itself and files the page leaves out. Neither of them is missing.
  await fresh();
  await tab.upload("#single-file", [one, file("baska.exe", "x"), file("SHA256SUMS", [`${sha256("")}  SHA256SUMS`, `${sha256("y")}  .DS_Store`, `${hash("sha256", one)}  kurulum.exe`, `${sha256("x")}  baska.exe`].join("\n"))]);
  await title(fill(l.allMatch.other, { n: 2 }));

  // A list for what is already open is used for it.
  await fresh();
  await tab.report(one);
  await tab.drop([["kurulum.exe.sha256", `${hash("sha256", one)}  kurulum.exe\n`]], 0.2);
  await title(t.check.match);
  await fresh();
  await tab.upload("#single-file", [one, file("baska.zip", "x")]);
  await tab.until("#save-list");
  await tab.pasteAnywhere(`${hash("sha256", one)}  kurulum.exe\n${sha256("z")}  baska.zip\n`);
  await title(fill(l.problems.mismatch.one, { n: 1 }));
  assert.equal(await tab.text(".result-head .why p"), l.wrong, "what a wrong value means comes first");
  assert((await tab.text(".result-head .why .fine")).startsWith(l.pasted));
  await tab.tidy("a pasted list for an open one");

  // None of the files is on the list. The headline counts them.
  await fresh();
  await tab.fill("#expectation", `${sha256("x")}  x.exe\n${sha256("y")}  y.exe\n`);
  await tab.until("#clear-expectation:not([hidden])");
  await tab.upload("#single-file", [one, file("baska.exe", "x2")]);
  await title(fill(l.problems.not_listed.other, { n: 2 }));

  // A folder has to hold every file of its list. The second half of a Spanish headline starts small.
  const spanish = await visit("/es/"), folder = path.join(temp, "entrega");
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, "a.txt"), "otro");
  fs.writeFileSync(path.join(folder, "SHA256SUMS"), `${sha256("a")}  a.txt\n${sha256("b")}  b.txt\n`);
  await spanish.upload("#single-folder", folder);
  await spanish.until("#choose-again");
  assert.equal(await spanish.text("#result-title"), "1 archivo no coincide y falta 1 archivo");
  await spanish.tidy("a folder with its list");

  // A line of the list means one place in the folder. A file of the same name in another place must not pass for it.
  const english = await visit("/", { width: 1280, height: 900 }), own = copy("en").app, release = path.join(temp, "release");
  const put = (name, text) => (fs.mkdirSync(path.dirname(path.join(release, name)), { recursive: true }), fs.writeFileSync(path.join(release, name), text));
  put("vendor/LICENSE", "MIT");
  put("linux/tool.iso", "iso");
  put("sha256", "script");
  put("MD5SUMS", `${hash("md5", file("", "iso"))}  tool.iso\n`);
  put("SHA256SUMS", `${sha256("Apache")}  app/LICENSE\n${sha256("iso")}  tool.iso\n${sha256("script")}  sha256\n`);
  await english.upload("#single-folder", release);
  await english.until("#choose-again");
  assert.equal(await english.text("#result-title"), fill(own.list.problems.missing.one, { n: 1 }));
  assert.deepEqual((await english.record()).files.map(({ path: at, status }) => [at, status]), [["app/LICENSE", "missing"], ["linux/tool.iso", "match"], ["sha256", "match"], ["vendor/LICENSE", "not_listed"]]);
  assert((await english.text(".list li:nth-child(2)")).includes(loose(fill(own.list.renamed, { name: "tool.iso" }))), "the row says what the list calls it");
  // Nobody has looked at the MD5 of a file that has a SHA-256, so its list isn't named.
  assert.equal((await english.text(".result-head .why")).includes("MD5SUMS"), false);
  await english.tidy("files in other places");
};

// ---- lists ----
parts.lists = async (visit) => {
  const words = copy("tr"), t = words.app, l = t.list, tab = await visit("/tr/", { width: 1280, height: 900 }), { page } = tab;
  const many = Array.from({ length: 140 }, (_, i) => file(`belge-${String(i + 1).padStart(3, "0")}.bin`, `belge ${i}`));
  const list = many.map((one) => `${sha256(one.buffer)}  ${one.name}\n`).join("");
  await tab.upload("#single-file", many);
  await tab.until("#save-list");
  assert.equal(await tab.text("#result-title"), fill(l.made.other, { n: 140 }));
  assert.deepEqual([await tab.text(".result-head .why p"), await tab.text(".values .fine")], [l.madeText, l.ownText].map(plain));
  assert.equal(loose(await tab.text(".result-head .why .fine")), fill(l.total, { files: fill(t.files.other, { n: 140 }), size: "1,2 kB" }));
  assert.equal(await tab.count(".list li"), 100);
  assert(!(await tab.seen(".print-digest")), "the complete value of every row is for paper");
  // The first and the last digits of every value are in view, whatever the size of the window.
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert(await tab.seen(".list li:first-child .row > code"), `${width} px`);
    assert.equal(await tab.text(".list li:first-child .row > code"), `${sha256(many[0].buffer).slice(0, 8)} … ${sha256(many[0].buffer).slice(-8)}`);
  }
  // The way to the next page is always in view, and it never covers the row that has the focus.
  const inView = async (selector) => {
    const { y, height } = await tab.l(selector).first().boundingBox();
    return y >= 0 && y + height <= 900;
  };
  assert(await inView(".pages"));
  await tab.l(".list button.row").first().focus();
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press("Tab");
    assert(await page.evaluate(() => document.activeElement.matches("button.row") && document.activeElement.getBoundingClientRect().bottom <= document.querySelector(".pages").getBoundingClientRect().top), `row ${i + 2}`);
  }
  await tab.click(".pages button:last-child");
  assert(await inView(".pages"));
  assert.match(await tab.text("#matches"), /101–140 \/ 140/);
  const saved = await tab.save("#save-list");
  assert.deepEqual([saved.name, saved.text], ["SHA256SUMS", list]);
  assert.equal(await tab.digest(), sha256(list));
  const record = await tab.record();
  assert.deepEqual([record.schema_version, record.totals.files, record.files[0].sha256], ["verify-list-1", 140, sha256(many[0].buffer)]);
  await tab.tidy("a new list");

  // Checking against it: one changed, one missing, one renamed, one that nobody mentions
  const [changed, missing, moved, ...rest] = many.slice(0, 6), small = [changed, missing, moved, ...rest].map((one) => `${sha256(one.buffer)}  ${one.name}`).join("\n");
  await tab.click("#new-file");
  await tab.upload("#single-file", file("SHA256SUMS", small));
  await tab.until(".held:not([hidden])");
  assert.equal(await tab.text("#expectation-note"), fill(t.expect.list.other, { n: 6 }));
  await tab.upload("#single-file", [{ ...changed, buffer: Buffer.from("anders") }, { ...moved, name: "yeni-ad.bin" }, file("fazla.txt", "yok"), ...rest]);
  await tab.until("#choose-again");
  const checked = await tab.record();
  assert.deepEqual([checked.totals.match, checked.totals.mismatch, checked.totals.not_listed, checked.totals.not_checked], [4, 1, 1, 1]);
  assert.equal(await tab.text(".list li .name bdi"), changed.name);
  assert.match(await tab.text(".list"), /yeni-ad\.bin/);
  assert.deepEqual((await tab.texts(".result-head .why p")).slice(0, 2), [l.wrong, fill(l.restNamed.one, { names: fill(t.quoted, { name: missing.name }) })], "the file that is only on the list is named");
  await tab.until(".tally .half.expected :is(canvas, svg)");
  assert.equal(await tab.count("#save-list"), 0, "a new list would vouch for the wrong file");
  await tab.tidy("a check");
  // a row opens as a report of its own, with a way back
  await tab.click('.list [data-state="mismatch"] button');
  await tab.until('#match[data-state="mismatch"]');
  await tab.click("#back-to-list");
  await tab.until("#choose-again");
  // a new download takes the place of the bad one
  await tab.chooser("#choose-again", changed);
  const both = `${fill(l.matching.other, { n: 5 })} ve ${fill(l.problems.not_listed.one, { n: 1 })}`;
  await page.waitForFunction((title) => document.getElementById("result-title").textContent === title, both);
  assert.equal((await tab.record()).totals.match, 5);
  assert.equal(await tab.count(".save-menu #save-list"), 1, "nothing is wrong any more");
  assert.equal(await tab.count("[data-match]"), 0, "one file is not on the list, so the page doesn't claim that everything matches");

  // One value for several files: which of them is it?
  await tab.click("#new-file");
  await tab.click("#clear-expectation");
  await tab.fill("#expectation", sha256(many[2].buffer));
  await tab.until("#clear-expectation:not([hidden])");
  await tab.upload("#single-file", many.slice(0, 5));
  await page.waitForFunction((name) => document.getElementById("result-title")?.textContent.includes(name), many[2].name);
  await tab.tidy("one value for several files");

  // Stopping keeps what is done, and the rest can follow. The value was found, so the next files start without one.
  await tab.click("#new-file");
  assert.equal(await tab.l("#expectation").inputValue(), "");
  await hold(tab);
  await tab.upload("#single-file", many.slice(0, 28));
  await tab.until(".list li:nth-child(28)");
  await tab.until("#progress:not([hidden])");
  await tab.drop([["x.txt", "x"]]);
  assert.equal(await tab.text("#review-message"), t.messages.busy);
  await page.evaluate(() => scrollTo({ top: 900, behavior: "instant" }));
  assert(await inView("#cancel"), "the way to stop stays in view");
  await tab.click("#cancel");
  await page.evaluate(() => window.goOn());
  await tab.until("#resume-list");
  assert.equal(`${await tab.text("#result-title")}.`, t.messages.cancelled, "nothing was finished, so nothing is said to be kept");
  assert.equal(await tab.focus(), "result-title", "the button that had the focus is gone");
  await tab.click("#resume-list");
  await tab.until("#save-list");
  assert.equal(await tab.focus(), "result-title");
  assert.equal((await tab.record()).totals.files, 28);
  // A list with a single name says nothing about the other files beside it, neither in the row nor in the opened report.
  await tab.report([file("kurulum.iso", "kurulum"), file("notlar.txt", "notlar"), file("kurulum.iso.sha256", `${sha256("kurulum")}  kurulum.iso\n`)]);
  await tab.until('.list li[data-state="not_listed"]');
  await tab.click('.list li[data-state="not_listed"] button');
  await tab.until('#match[data-state="unlisted"]');
  assert.deepEqual((({ match, listed, expected }) => [match, listed, expected])((await tab.record()).verification), [false, false, undefined]);
  await tab.tidy("a file that is not on the list");
  await tab.go("/tr/?example=list");
  await tab.until('.list [data-state="mismatch"]');
  await tab.tidy("the example of a list");
  // The first download is broken, the second one below it is not. Both have the line of kurulum.exe, and the row says what its report says.
  await tab.click("#new-file");
  const good = file("kurulum (1).exe", "gerçek"), names = [["kurulum.exe", "mismatch", ""], [good.name, "match", "kurulum.exe"], ["notlar.txt", "match", ""]];
  await tab.report([file("SHA256SUMS", `${sha256("gerçek")}  kurulum.exe\n${sha256("not")}  notlar.txt\n`), file("kurulum.exe", "bozuk"), good, file("notlar.txt", "not")]);
  await tab.until("#choose-again");
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".list li")].map((row) => [row.querySelector(".name > bdi").textContent, row.dataset.state, row.querySelector("small bdi[translate]")?.textContent ?? ""])), names);
  await tab.click(".list li:nth-child(2) button.row");
  await tab.until('#match[data-state="match"]');
  assert.deepEqual([await tab.text("#result-title"), await tab.text(".file-line bdi"), await tab.text("#match .why p")], [t.check.match, good.name, plain(t.check.matchText)]);
  await tab.tidy("a second download");

  // Files that are chosen in several steps get the same answers as files that are chosen at once.
  const A = "a.zip", B = "b.zip", sums = file("SHA256SUMS", `${sha256("A")}  ${A}\n${sha256("C")}  c.zip\n`), c = file("c.zip", "C");
  const rows = (own) => page.waitForFunction((own) => document.querySelector(".report-body")?.dataset.phase === "done" && JSON.stringify([...document.querySelectorAll(".list li")].map((row) => [row.querySelector(".name > bdi").textContent, row.dataset.state, row.querySelector("small bdi[translate]")?.textContent ?? ""]).sort()) === own, JSON.stringify(own.map((row) => [...row, ""].slice(0, 3)).sort()));
  const all = [[A, "mismatch"], [B, "match", A], ["c.zip", "match"]];
  await tab.go("/tr/");
  await tab.report([sums, file(B, "A"), file(A, "spoiled"), c]);
  await rows(all);
  // The good copy came first, then the file with the published name.
  await tab.go("/tr/");
  await tab.report([sums, file(B, "A"), file("c.zip", "spoiled")]);
  await rows([[B, "match", A], ["c.zip", "mismatch"]]);
  await tab.chooser("#choose-again", [file(A, "spoiled"), c]);
  await rows(all);
  await tab.click(`.list [data-state="mismatch"] button.row`);
  await tab.until('#match[data-state="mismatch"]');
  // One row gets another file, and then a third. All of them are for the same line, whatever they are called.
  await tab.chooser("#choose-again", file("e.zip", "spoiled, too"));
  await page.waitForFunction((name) => document.querySelector(".file-line bdi")?.textContent === name, "e.zip");
  await tab.click("#back-to-list");
  await rows([["e.zip", "mismatch", A], [B, "match", A], ["c.zip", "match"]]);
  await tab.click(`.list [data-state="mismatch"] button.row`);
  await tab.until('#match[data-state="mismatch"]');
  await tab.chooser("#choose-again", file("f.zip", "still spoiled"));
  await page.waitForFunction((name) => document.querySelector(".file-line bdi")?.textContent === name, "f.zip");
  await tab.click("#back-to-list");
  await rows([["f.zip", "mismatch", A], [B, "match", A], ["c.zip", "match"]]);
  await tab.click(`.list [data-state="mismatch"] button.row`);
  await tab.until('#match[data-state="mismatch"]');
  // The list doesn't vouch for the ones that have been given up.
  await tab.chooser("#choose-again", file("d.zip", "A"));
  await tab.until('#match[data-state="match"]');
  await tab.click("#back-to-list");
  await rows([["d.zip", "match", A], [B, "match", A], ["c.zip", "match"]]);
  await tab.go("/tr/");
  await tab.report([sums, file(A, "spoiled"), c]);
  await tab.chooser("#choose-again", [file(A, "spoiled, too"), file(B, "A")]);
  await rows(all);
  // A log that says c.zip has failed vouches for the other files, but not for c.zip.
  for (const line of [`${sha256("C")}  MISMATCH c.zip`, `c.zip: ${sha256("C")} (hatalı)`]) {
    await tab.go("/tr/");
    await tab.report([file("SHA256SUMS", `${sha256("A")}  ${A}\n${line}\n${sha256("D")}  d.zip\n`), file(A, "A"), c, file("d.zip", "D")]);
    await rows([["c.zip", "not_listed"], [A, "match"], ["d.zip", "match"]]);
  }
  // A bad file that was chosen earlier is replaced by a good one with another name.
  await tab.go("/tr/");
  await tab.report([sums, file(A, "spoiled"), c]);
  await tab.chooser("#choose-again", file(B, "A"));
  await rows([[B, "match", A], ["c.zip", "match"]]);
  await tab.tidy("files that are chosen in several steps");

  // For one row, the file of another line is picked by mistake. It goes there, and the row keeps its own file.
  await tab.go("/tr/");
  await tab.report([sums, file(A, "spoiled"), file("x.txt", "x")]);
  await rows([[A, "mismatch"], ["x.txt", "not_listed"]]);
  await tab.click(`.list [data-state="mismatch"] button.row`);
  await tab.until('#match[data-state="mismatch"]');
  await tab.chooser("#choose-again", c);
  await page.waitForFunction((text) => document.querySelector("#match .why p")?.textContent === text, fill(t.check.listFor, { name: A }));
  await tab.click("#back-to-list");
  await rows([[A, "mismatch"], ["c.zip", "match"], ["x.txt", "not_listed"]]);
  // The same mistake once more, and then the right file at once
  await tab.click(`.list [data-state="mismatch"] button.row`);
  await tab.until('#match[data-state="mismatch"]');
  await tab.chooser("#choose-again", c);
  await page.waitForFunction((name) => document.querySelector(".file-line bdi")?.textContent === name, c.name);
  await tab.chooser("#choose-again", file("g.zip", "A"));
  await tab.until('#match[data-state="match"]');
  await tab.click("#back-to-list");
  await rows([["g.zip", "match", A], ["c.zip", "match"], ["x.txt", "not_listed"]]);
  // A file keeps its own name when it is chosen once more.
  await tab.go("/tr/");
  await tab.report([sums, file("MyApp.zip", "A"), file("c.zip", "spoiled")]);
  await rows([["MyApp.zip", "match", A], ["c.zip", "mismatch"]]);
  await tab.chooser("#choose-again", [file("MyApp.zip", "A"), c]);
  await rows([["MyApp.zip", "match", A], ["c.zip", "match"]]);
  // The list has two files called tool.zip. The contents tell which one was dropped later.
  await tab.go("/tr/");
  await tab.report([file("SHA256SUMS", `${sha256("Linux")}  linux/tool.zip\n${sha256("Mac")}  mac/tool.zip\n${sha256("r")}  readme.txt\n`), file("readme.txt", "r"), file("notes.txt", "n")]);
  await rows([["readme.txt", "match"], ["notes.txt", "not_listed"]]);
  await tab.drop([["tool.zip", "Mac"]]);
  await rows([["tool.zip", "match", "mac/tool.zip"], ["readme.txt", "match"], ["notes.txt", "not_listed"]]);
  // A name with two values, and a value without a name: Whichever file has these contents is the right one.
  await tab.go("/tr/");
  await tab.report([file("SHA256SUMS", `${sha256("1")}  a.txt\n${sha256("2")}  a.txt\n${sha256("3")}\n${sha256("4")}  d.txt\n`), file("x.txt", "2"), file("y.txt", "1"), file("z.txt", "3"), file("d.txt", "4")]);
  await rows([["x.txt", "match", "a.txt"], ["y.txt", "match", "a.txt"], ["z.txt", "match"], ["d.txt", "match"]]);
  // The name of a line is only told if the row doesn't show it already.
  await tab.go("/tr/");
  await tab.report([file("SHA256SUMS", `${sha256("1")}  a.txt\n${sha256("2")}  x/a.txt\n${sha256("4")}  d.txt\n`), file("a.txt", "1"), file("d.txt", "4")]);
  await rows([["a.txt", "match"], ["d.txt", "match"]]);
  // Two names that differ in one blank look different too, on the list and in the opened report.
  await tab.go("/tr/");
  await tab.report([file("SHA256SUMS", `${sha256("new")}  Teklif  2024.txt\n${sha256("not")}  notlar.txt\n`), file("Teklif 2024.txt", "old"), file("Teklif  2024.txt", "new")]);
  await rows([["Teklif 2024.txt", "not_listed"], ["Teklif  2024.txt", "match"]]);
  const shown = (selector) => tab.l(selector).evaluateAll((nodes) => nodes.map((node) => node.innerText));
  assert.deepEqual((await shown(".list .name > bdi")).sort(), ["Teklif  2024.txt", "Teklif 2024.txt"]);
  await tab.click('.list [data-state="match"] button.row');
  await tab.until('#match[data-state="match"]');
  assert.deepEqual(await shown(".file-line bdi[translate]"), ["Teklif  2024.txt"]);
  await tab.tidy("names on a list");
};

// ---- a large file ----
parts.stream = async (visit) => {
  const tab = await visit("/tr/"), { page } = tab, MiB = 1024 * 1024;
  for (const id of ["#single-file", "#single-folder", "#files-old", "#files-new", "#git-file"]) assert.equal(await tab.l(id).getAttribute("accept"), null);
  // The file is put together inside the browser from one part, so 65 MiB never travel through the test.
  const pick = () => tab.l("#single-file").evaluate((input, size) => {
    const part = new Blob([new Uint8Array(size)]), transfer = new DataTransfer();
    transfer.items.add(new File(Array(65).fill(part), "uzantısız", { type: "image/jpeg" }));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, MiB);
  await hold(tab);
  await pick();
  await tab.until("#progress:not([hidden])");
  assert((await tab.l("#progress").boundingBox()).width > 300, "on a phone the progress has the whole line");
  await tab.click("#cancel");
  assert.equal(await tab.text("#review-message"), copy("tr").app.messages.cancelled);
  assert(!(await tab.seen("#review-result")) && !(await tab.seen("#progress")));
  await page.evaluate(() => window.goOn());
  await pick();
  await tab.until("#fingerprint");
  const expected = crypto.createHash("sha256"), block = Buffer.alloc(MiB);
  for (let i = 0; i < 65; i++) expected.update(block);
  const { file: found } = await tab.record();
  assert.deepEqual([found.sha256, found.streamed, found.name, found.size, found.format, found.lines], [expected.digest("hex"), true, "uzantısız", 65 * MiB, "unknown", null]);
  await tab.tidy("65 MiB");

  // A text of this size is recognised like a small one, also if it was saved in the encoding of an old Windows.
  const { file: f, versions: v } = copy("tr").app, large = (...files) => tab.l("#single-file").evaluate((input, { size, files }) => {
    const transfer = new DataTransfer();
    for (const [name, line, end] of files) transfer.items.add(new File([...Array(65).fill(new Blob([line.repeat(size / line.length)])), new Uint8Array(end)], name));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, { size: MiB, files });
  const row = (label) => tab.l("#review-result dt").filter({ hasText: new RegExp(`^${label}$`) }).count(), old = [0xde, 0x75, 0x62, 0x61, 0x74];
  await tab.go("/tr/");
  await large(["liste.csv", "Tutar;1\n", old]);
  await tab.until("#fingerprint");
  const { file: list } = await tab.record(), text = await tab.text("#review-result");
  assert.deepEqual([list.format, list.lines, list.json], ["Windows-1254", 65 * MiB / 8 + 1, "size_limit"]);
  assert(text.includes(plain(`${fill(f.assumed, { encoding: "Windows-1254" })} ${f.largeText}`)), text);
  assert.deepEqual([await row(f.lines), await row(f.json)], [1, 0], "nobody asked whether a table is JSON");
  await tab.go("/tr/");
  await large(["veri.json", " ".repeat(8), [0x7b, 0x7d]]);
  await tab.until("#fingerprint");
  assert.equal(await row(f.json), 1);
  await tab.go("/tr/");
  await large(["eski.csv", "Tutar;1\n", old], ["yeni.csv", "Tutar;2\n", old]);
  await tab.until("#swap-report");
  const compared = await tab.text("#review-result");
  assert(compared.includes(plain(v.reasons.limit)) && !compared.includes(plain(v.reasons.binary)));
  assert(!compared.includes(plain(fill(f.assumed, { encoding: "Windows-1254" }))), "no letters are shown");
  await tab.tidy("large texts");

  // An Arabic percentage begins with a mark that reads from left to right. The line around it still doesn't.
  await tab.go("/ar/");
  const direction = page.evaluate(() => new Promise((done) => new MutationObserver((changes, eye) => {
    const pace = document.querySelector("#progress-text .pace");
    if (!pace) return;
    eye.disconnect();
    done(getComputedStyle(pace).direction);
  }).observe(document.getElementById("progress-text"), { childList: true })));
  await pick();
  assert.equal(await direction, "rtl");
  await tab.until("#fingerprint");
};

// ---- "Open with": the system hands files to the installed page ----
parts.handed = async (visit) => {
  const t = copy("en").app, tab = await visit("/"), { page } = tab;
  await page.addInitScript(() => Object.defineProperty(window, "launchQueue", { value: { setConsumer: (use) => (window.hand = use) } }));
  const hand = async (...files) => {
    await tab.go("/");
    await page.evaluate((list) => window.hand({ files: list.map(([name, text]) => ({ kind: "file", name, getFile: async () => {
      if (text === undefined) throw new DOMException("It is gone.", "NotFoundError");
      return new File([text], name);
    } })) }), files);
  };
  const title = (text) => page.waitForFunction((wanted) => document.getElementById("result-title")?.textContent === wanted, text);
  await hand(["setup.exe", "setup"]);
  await tab.until("#fingerprint");
  assert.equal(await tab.text("#result-title bdi"), "setup.exe");
  await hand(["SHA256SUMS", `${sha256("setup")}  setup.exe\n`], ["setup.exe", "setup"]);
  await title(t.check.match);
  await hand(["a.txt", "one\ntwo\n"], ["b.txt", "one\nthree\n"]);
  await tab.until(".edits .edit");
  await hand(["setup.exe"]);
  await page.waitForFunction((text) => document.getElementById("review-message").textContent === text, t.messages.unreadableAny);
  // started from its icon
  await hand();
  assert.deepEqual([await tab.text("#review-message"), await page.evaluate(() => document.documentElement.dataset.view)], ["", "home"]);
  await tab.tidy("handed over by the system");
};

// ---- folders and Git ----
parts.folders = async (visit, { temp }) => {
  const t = copy("tr").app, tab = await visit("/tr/", { width: 1280, height: 900 });
  await tab.click("#mode-files");
  await tab.click("#mode-folder");
  for (const side of ["old", "new"]) {
    const dir = path.join(temp, side);
    fs.mkdirSync(path.join(dir, "src"), { recursive: true });
    fs.mkdirSync(path.join(dir, "node_modules"), { recursive: true });
    fs.writeFileSync(path.join(dir, "src", "code.txt"), side);
    fs.writeFileSync(path.join(dir, "src", "same.txt"), "same");
    fs.writeFileSync(path.join(dir, "node_modules", "lib"), "ignored");
    // one file has another name, one is in another folder
    fs.mkdirSync(path.join(dir, side));
    fs.writeFileSync(path.join(dir, "src", `${side}-name.txt`), "renamed");
    fs.writeFileSync(path.join(dir, side, "place.txt"), "moved");
    await tab.upload(`#folder-${side}`, dir);
  }
  await tab.until("#changed-list");
  const was = (name) => fill(t.changes.was, { name });
  assert.deepEqual(await tab.texts("#changed-list .name"), [`new/place.txt${was("old/place.txt")}`, "src/code.txt", `src/new-name.txt${was("src/old-name.txt")}`]);
  assert.deepEqual(await tab.texts("#changed-list .state"), [t.versions.kinds.moved, t.versions.kinds.changed, t.changes.kinds.renamed[0]]);
  // Folders are compared by their contents. What the suggestions for a project find or don't find says nothing about them.
  assert.deepEqual([await tab.count(".result-head .why"), await tab.count(".notice")], [0, 0]);
  const saved = await tab.record();
  assert.deepEqual([saved.schema_version, saved.excluded], ["verify-folder-1", ["node_modules"]]);
  assert((await tab.text(".result-head")).includes(plain(fill(t.leftOut, { names: "node_modules" }))));
  assert.deepEqual(saved.changes.slice(1), [{ path: "src/code.txt", status: " M" }, { path: "src/new-name.txt", from: "src/old-name.txt", status: "R " }]);
  assert((await tab.save("#save-readable-report")).text.includes(`${t.changes.kinds.renamed[0]}: src/new-name.txt\r\n  ${was("src/old-name.txt")}`));
  await tab.fill("#search", "OLD-name");
  assert.equal(await tab.count("#changed-list li"), 1, "the old name is found, too");
  await tab.click("#changed-list button");
  await tab.page.waitForFunction((title) => document.getElementById("result-title")?.textContent === title, t.versions.identical);
  await tab.page.goBack();
  await tab.until("#changed-list");
  await tab.fill("#search", "code");
  await tab.click("#changed-list button");
  await tab.until(".edit");
  assert.equal(await tab.text(".value.after bdi"), "new");
  await tab.page.goBack();
  await tab.until("#changed-list");
  // a folder by itself becomes a list
  await tab.click("#mode-single");
  await tab.upload("#single-folder", path.join(temp, "new"));
  await tab.until("#save-list");
  assert.deepEqual((await tab.record()).files.map((one) => one.path), ["new/place.txt", "src/code.txt", "src/new-name.txt", "src/same.txt"]);
  // What was left out is said on the screen and in both reports, also after the files were held against a list.
  const leaves = async (label) => {
    const { excluded } = await tab.record(), { text } = await tab.save("#save-readable-report"), told = fill(t.leftOut, { names: "node_modules" });
    assert.deepEqual([excluded, text.includes(told), (await tab.text(".result-head")).includes(plain(told))], [["node_modules"], true, true], label);
    return text;
  };
  await leaves("a new list");
  await tab.pasteAnywhere(["new/place.txt", "src/code.txt", "src/new-name.txt", "src/same.txt"].map((name) => `${crypto.createHash("md5").update(fs.readFileSync(path.join(temp, "new", name))).digest("hex")}  ${name}\n`).join(""));
  await tab.until('.list li[data-state="match"]');
  assert((await leaves("checked against a list")).includes(fill(t.check.weak, { algorithm: "MD5" })), "the report says what an MD5 is worth");
  // A folder that holds nothing but a value has no file to check yet.
  const bare = path.join(temp, "yalnizca-deger");
  fs.mkdirSync(bare);
  fs.writeFileSync(path.join(bare, "checksum.txt"), sha256("new"));
  await tab.go("/tr/");
  await tab.upload("#single-folder", bare);
  await tab.says("#expectation-note", fill(t.expect.ready, { algorithm: "SHA-256" }));
  await tab.report(file("code.txt", "new"));
  await tab.until('#match[data-state="match"]');
  await tab.tidy("a folder that holds nothing but a value");
  await tab.go("/tr/");
  // One of the three only has a new name, so nobody can say that three files are different.
  await tab.click("#mode-files");
  await tab.click("#mode-folder");
  for (const side of ["old", "new"]) await tab.upload(`#folder-${side}`, path.join(temp, side));
  await tab.until("#changed-list");
  assert.equal(await tab.text("#result-title"), fill(t.versions.found.other, { n: 3 }));
  await tab.tidy("folders");
  // A folder that was only tidied up holds the same as before.
  await tab.go("/tr/");
  await tab.click("#mode-files");
  await tab.click("#mode-folder");
  for (const [side, names] of [["old", ["a.txt", "b.txt", "c.txt"]], ["new", ["a.txt", "arsiv/b.txt", "d.txt"]]]) {
    const dir = path.join(temp, `tidy-${side}`);
    fs.mkdirSync(path.join(dir, "arsiv"), { recursive: true });
    names.forEach((name, i) => fs.writeFileSync(path.join(dir, name), `dosya ${i}`));
    await tab.upload(`#folder-${side}`, dir);
  }
  await tab.until("#changed-list");
  assert.deepEqual([await tab.text("#result-title"), await tab.text(".result-head .why")], [t.changes.none.contents, fill(t.changes.places.other, { n: 2 })]);
  await tab.tidy("tidied folders");
  // A new comparison begins with places for what has just been compared: folders, files or texts.
  const starts = async () => {
    await tab.click("#new-comparison");
    await tab.until("#version-slots:not([hidden]), #folder-slots:not([hidden]), #version-editor:not([hidden])");
    return [await Promise.all(["#version-slots", "#folder-slots", "#version-editor"].map(tab.seen)), await tab.count("[data-filled]"), await tab.page.evaluate(() => document.activeElement.closest("[data-slot]")?.dataset.slot || document.activeElement.id)];
  };
  await tab.go("/tr/");
  // A script can't make a folder to be dropped, so these two only behave like one.
  await tab.page.evaluate(() => {
    const entry = (name, own) => (typeof own === "string" ? { name, isDirectory: false, file: (done) => done(new File([own], name)) }
      : { name, isDirectory: true, createReader: () => { const rest = Object.entries(own).map(([key, value]) => entry(key, value)); return { readEntries: (done) => done(rest.splice(0)) }; } });
    const items = [["eski", { "a.txt": "1", "b.txt": "b" }], ["yeni", { "a.txt": "2", "b.txt": "b" }]].map(([name, own]) => ({ kind: "file", webkitGetAsEntry: () => entry(name, own), getAsFile: () => null }));
    for (const type of ["dragenter", "dragover", "drop"]) document.body.dispatchEvent(Object.defineProperty(new Event(type, { bubbles: true, cancelable: true }), "dataTransfer", { value: { types: ["Files"], files: [], items, getData: () => "" } }));
  });
  await tab.until("#changed-list");
  assert.deepEqual(await tab.texts("#changed-list .name"), ["a.txt"]);
  assert.deepEqual(await starts(), [[false, true, false], 0, "folder-old"]);
  await tab.click("#version-paste");
  await tab.fill("#text-old", "bir");
  await tab.click("#run-text");
  await tab.says("#text-new-metrics", t.messages.textEmpty);
  await tab.fill("#text-new", "iki");
  await tab.click("#run-text");
  await tab.until(".edit");
  assert.deepEqual(await starts(), [[false, false, true], 0, "text-old"]);
  assert.deepEqual([await tab.l("#text-old").inputValue(), await tab.l("#text-new").inputValue()], ["bir", "iki"], "pasted texts stay");
  await tab.report([file("v1.txt", "bir"), file("v2.txt", "iki")]);
  await tab.until(".edit");
  assert.deepEqual(await starts(), [[true, false, false], 0, "files-old"]);
  await tab.tidy("new comparisons");
};
parts.git = async (visit) => {
  const t = copy("tr").app, tab = await visit("/tr/", { width: 1280, height: 900 }), { page } = tab;
  await tab.click("#mode-git");
  await tab.l("#git-input").evaluate((field) => {
    const clipboardData = new DataTransfer(), data = ` M ${"ğ".repeat(4194304)}`;
    clipboardData.setData("text/plain", data);
    if (field.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true, bubbles: true, dataType: "text/plain", data }))) throw new Error("oversize paste accepted");
  });
  assert.equal(await tab.text("#git-note"), plain(t.messages.gitLimit));
  await tab.paste("#git-input", Array.from({ length: 10000 }, (_, i) => ` M path${i}.txt`).join("\n"));
  await tab.click("#run-git");
  await tab.until("#changed-list");
  assert.equal(await tab.text("#result-title"), fill(t.changes.uncommitted.other, { n: "10.000" }));
  assert.equal(await tab.count("#changed-list li"), 100);
  await tab.click(".pages button:last-child");
  assert.match(await tab.text("#matches"), /101–200 \/ 10\.000/);
  await tab.fill("#search", "path9999.");
  assert.equal(await tab.count("#changed-list li"), 1);
  assert.equal((await tab.record()).changes.length, 10000);
  await tab.click("#new-comparison");
  await tab.paste("#git-input", Array.from({ length: 10001 }, (_, i) => ` M path${i}.txt`).join("\n"));
  await tab.click("#run-git");
  await tab.says("#git-note", t.messages.gitLimit);
  // On a small screen, too, the error and at least half of the field it is about are in view together.
  for (const [width, height] of [[360, 640], [320, 480]]) {
    await page.setViewportSize({ width, height });
    await tab.fill("#git-input", "this is not Git");
    assert.deepEqual([await tab.text("#git-note"), await tab.l("#git-input").getAttribute("aria-invalid")], ["", "false"], "somebody is on it");
    await tab.click("#run-git");
    await tab.says("#git-note", t.messages.git);
    await page.waitForFunction(() => {
      const [note, field] = ["git-note", "git-input"].map((id) => document.getElementById(id).getBoundingClientRect());
      return note.top >= 0 && note.bottom <= innerHeight && field.top + field.height / 2 >= 0;
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  // The same goes for a file. The focus stays on its button, so the error has to be said.
  await listen(tab);
  await tab.l("#git-source-file").focus();
  await tab.chooser("#git-source-file", file("notes.txt", "this is not Git"));
  await tab.says("#git-note", t.messages.git);
  await wait(100);
  assert.deepEqual([await tab.focus(), await heard(tab)], ["git-source-file", [plain(t.messages.git)]]);
  // The next check takes back what was wrong with the last one, on the screen and for a screen reader.
  await tab.upload("#git-file", file("status.txt", " M app.js\n"));
  await tab.until("#changed-list");
  await tab.click("#new-comparison");
  assert.deepEqual([await tab.text("#git-note"), await tab.l("#git-note").getAttribute("data-state"), await tab.l("#git-input").getAttribute("aria-invalid")], ["", "", "false"]);
  assert(!(await tab.texts('[role="status"]')).includes(plain(t.messages.git)));
  // staged, partly staged, in conflict, and a file name made of markup
  await tab.fill("#git-input", "M  staged.ts\nMM partly.ts\nUU conflict.ts\n?? <img src=x onerror=alert(1)>\n");
  await tab.click("#run-git");
  await tab.until(".finding");
  assert.deepEqual((await tab.texts("#changed-list small")).sort(), [...t.changes.staged].sort());
  assert.equal(await tab.count("#changed-list img"), 0);
  await tab.click(".finding summary");
  await tab.until(".finding li");
  assert.equal(await tab.count(".result-head .why"), 0, "nothing was renamed");
  await tab.click("#new-comparison");
  // Copied from the first letter on, or with the command itself, the output is still the output. A renamed file is explained.
  const renamed = (kind) => fill(t.changes.renames, { removed: t.versions.kinds.removed, added: kind });
  await tab.fill("#git-input", "D  tests/cart.test.js\nA  tests/basket.test.js\n");
  await tab.click("#run-git");
  await tab.until("#changed-list");
  assert.deepEqual(await tab.texts(".result-head .why"), [renamed(t.versions.kinds.added)]);
  assert((await tab.save("#save-readable-report")).text.includes(renamed(t.versions.kinds.added)));
  await tab.click("#new-comparison");
  await tab.fill("#git-input", `$ ${await tab.text("#git-status-command")}\n D old.txt\n?? new.txt\n$ `);
  await tab.click("#run-git");
  await tab.until("#changed-list");
  assert.deepEqual([await tab.texts("#changed-list .name"), await tab.texts(".result-head .why")], [["new.txt", "old.txt"], [renamed(t.changes.kinds.untracked[0])]]);
  await tab.click("#new-comparison");
  await tab.fill("#git-input", "M src/cart.js\n D old.txt\n?? notes.md");
  await tab.click("#run-git");
  await tab.until("#changed-list");
  assert.deepEqual(await tab.texts("#changed-list .name"), ["notes.md", "old.txt", "src/cart.js"]);
  assert.equal(await tab.count(".result-head .why"), 0, "a new file with another ending is no renamed file");
  await tab.click("#new-comparison");
  // An empty status is an answer too, and a saved report opens again.
  await tab.upload("#git-file", file("status.txt", "\n"));
  await tab.until("#result-title");
  assert.equal(await tab.text("#result-title"), t.changes.none.git);
  // names in quotes, an empty line around the text, one file with two entries
  await tab.click("#new-comparison");
  await tab.fill("#git-input", '\n M "my notes.txt"\nD  .env\n?? .env\n\n');
  await tab.click("#run-git");
  await tab.until("#changed-list");
  assert.equal(await tab.text("#result-title"), fill(t.changes.uncommitted.other, { n: "2" }));
  assert.deepEqual(await tab.texts("#changed-list .name"), [".env", ".env", "my notes.txt"]);
  assert.equal(await tab.count(".result-head .why"), 0, "one file with two entries was not renamed");
  // what Windows PowerShell saves, and a report of the command-line tool about staged changes only
  await tab.click("#new-comparison");
  await tab.upload("#git-file", { name: "status.txt", mimeType: "text/plain", buffer: Buffer.from("\ufeff M ağaç.txt\r\n", "utf16le") });
  await tab.until("#changed-list");
  assert.deepEqual(await tab.texts("#changed-list .name"), ["ağaç.txt"]);
  await tab.click("#new-comparison");
  await tab.upload("#git-file", file("review.json", JSON.stringify({ schema_version: 1, review_mode: "staged", changes: [{ path: "a.txt", status: "M " }] })));
  await tab.until("#changed-list");
  assert.equal(await tab.text(".result-head .why"), t.changes.only.staged);
  assert.equal((await tab.record()).review_mode, "staged");
  assert((await tab.save("#save-readable-report")).text.includes(t.changes.only.staged));
  // Staged changes alone can't tell that no test has changed. The tool has seen all changes, so the page repeats what the tool says.
  const code = { schema_version: 1, review_mode: "staged", changes: [{ path: "app.py", status: "M " }, { path: "uv.lock", status: "M " }] };
  for (const [findings, ids] of [[undefined, []], [[{ id: "no_test_change" }], ["no_test_change"]], [[null, { id: "lock_only" }, { id: "conflict" }], ["lock_only"]]]) {
    await tab.click("#new-comparison");
    await tab.upload("#git-file", file("review.json", JSON.stringify({ ...code, findings })));
    await tab.until("#changed-list");
    assert.deepEqual(await tab.texts(".finding h3"), ids.map((id) => plain(t.changes.findings[id][0])));
    const saved = await tab.save("#save-report");
    assert.deepEqual(JSON.parse(saved.text).findings.map(({ id }) => id), ids);
    await tab.click("#new-comparison");
    await tab.upload("#git-file", file("review.json", saved.text));
    await tab.until("#changed-list");
    assert.equal(await tab.count(".finding"), ids.length, "a report the page has saved says the same again");
  }
  // The tool can't be sure of files behind a filter such as Git LFS. The page says so, too, and finds nothing in them.
  await tab.click("#new-comparison");
  const doubt = [{ path: "logo.psd", status: "AM", filtered: true }, { path: "notes.txt", status: " M" }, { path: "tests/large.bin", status: " M", filtered: true }];
  await tab.upload("#git-file", file("review.json", JSON.stringify({ schema_version: 1, review_mode: "all", changes: doubt })));
  await tab.until("#changed-list li:nth-child(3)");
  assert.deepEqual([await tab.texts(".result-head .why"), await tab.count(".finding")], [[t.changes.filtered, t.changes.noFindings], 0]);
  assert.deepEqual(await tab.texts("#changed-list .state"), [["added", t.changes.staged[1], t.changes.uncertain], ["changed"], ["changed", t.changes.uncertain]].map(([kind, ...notes]) => plain([t.versions.kinds[kind], ...notes].join(""))));
  assert.deepEqual((await tab.record()).changes, doubt);
  const { text: kept } = await tab.save("#save-readable-report");
  assert(kept.includes(t.changes.filtered) && kept.split(t.changes.uncertain).length === 3, "the mark is in the saved report, too");
  await tab.tidy("Git");
};

// ---- paper ----
parts.print = async (visit, { temp }) => {
  const words = copy("tr"), t = words.app, tab = await visit("/tr/"), { page } = tab;
  const onPaper = async (check) => {
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => document.fonts.ready);
    await check(plain(await page.locator("body").innerText()));
    await page.emulateMedia({ media: "screen" });
  };
  await tab.report(pdf(Array(14).fill(2)));
  await onPaper(async () => {
    // Every other label is left out. The rest must not touch, whatever the language calls a page.
    const labels = await tab.l(".print-chart svg").evaluate((svg) => [...svg.querySelectorAll("text:nth-of-type(odd)")].map((node) => node.getBBox()).map(({ x, width }) => [x, x + width]));
    assert(labels.length >= 2 && labels.every(([start, end], i) => start >= 0 && end <= 654 && (!i || labels[i - 1][1] < start)));
  });
  await tab.report(pdf([15, 21, 11, 0, 13, 27, 6]));
  // What to do next on the screen has no place on paper.
  assert((await tab.text(".result-head .why")).includes(t.file.alone));
  await onPaper(async (text) => assert(!text.includes(t.file.alone) && !text.includes(t.file.later) && text.includes(t.file.notice)));
  await tab.fill("#expected", "excluded-from-print");
  await tab.until('#match[data-state="invalid"]');
  await page.evaluate(() => (window.print = () => (window.printed = true)));
  await tab.click(".save-menu summary");
  await tab.click("#print-report");
  assert(await page.evaluate(() => window.printed));
  await onPaper(async (text) => {
    for (const selector of [".print-head", ".print-chart", "#fingerprint", ".print-seal"]) assert(await tab.seen(selector), selector);
    for (const selector of [".hero", "#start", "#expected", ".tally", ".actions", ".tabs", ".foot"]) assert(!(await tab.seen(selector)), selector);
    assert.equal(await tab.count(".print-chart text"), 14);
    assert(text.includes(t.file.pdf.ok) && text.includes(t.file.notice) && !text.includes("excluded-from-print"));
    const [ink, ground] = await page.evaluate(() => [getComputedStyle(document.getElementById("result-title")).color, getComputedStyle(document.body).backgroundColor]);
    assert(ink.match(/\d+/g).slice(0, 3).every((part) => part < 60) && ground === "rgba(0, 0, 0, 0)");
  });
  assert(!(await tab.seen(".print-chart")) && !(await tab.seen(".print-head")));
  // A comparison on paper says how much has changed, never what.
  await tab.go("/tr/?example=fields");
  await tab.until(".edit");
  const { comparison } = await tab.record();
  await onPaper(async (text) => {
    assert.doesNotMatch(text, /\$\.order|total/);
    const digits = text.replace(/\s/g, "");
    assert(digits.includes(comparison.before.sha256) && digits.includes(comparison.after.sha256));
    assert(digits.includes(`${t.versions.filters.changed}${comparison.counts.changed}`));
  });
  // A long list is printed completely and goes back to its pages afterwards.
  await tab.go("/tr/");
  await tab.upload("#single-file", Array.from({ length: 130 }, (_, i) => file(`${i}.txt`, String(i))));
  await tab.until("#save-list");
  await page.evaluate(() => addEventListener("beforeprint", () => (window.rows = document.querySelectorAll(".list li").length)));
  const paper = await page.pdf({ path: path.join(temp, "list.pdf"), format: "A4" });
  assert(paper.length > 10000);
  assert.deepEqual([await page.evaluate(() => window.rows), await tab.count(".list li")], [130, 100]);
  await onPaper(async () => assert.deepEqual([await tab.seen(".list .print-digest"), await tab.seen(".list .row > code")], [true, false], "each value stands there once"));
  // Paper says what a file that doesn't match should have been, as the saved report does.
  const sha512 = (text) => crypto.createHash("sha512").update(text).digest("hex");
  await tab.go("/tr/");
  await tab.report([file("SHA512SUMS", `${sha512("a")}  a.zip\n${sha512("b")}  b.zip\n`), file("a.zip", "a"), file("b.zip", "x")]);
  await tab.until("#choose-again");
  assert(!(await tab.l("#review-result").innerText()).includes(t.check.label));
  await onPaper(async (text) => {
    const digits = text.replace(/\s/g, "");
    const said = (label, algorithm, value) => digits.includes(`${label}(${algorithm}):${value}`.replace(/\s/g, ""));
    assert(said(t.check.actual, "SHA-256", sha256("x")) && said(t.check.label, "SHA-512", sha512("b")));
    assert(digits.includes(sha256("a")) && !said(t.check.actual, "SHA-256", sha256("a")) && !digits.includes(sha512("a")), "a file that matches needs no words beside its value");
    assert(await tab.l(".list").evaluate((list) => list.scrollWidth <= list.clientWidth), "a long value stays on the sheet");
  });
  // For one file with several values, the screen compares with the nearest one. Paper has all of them.
  await tab.go("/tr/");
  await tab.fill("#expectation", [1, 2, 3].map((digit) => String(digit).repeat(64)).join("\n"));
  await tab.report(file("a.zip", "a"));
  await tab.until('#match[data-state="mismatch"]');
  assert(!(await tab.seen(".print-due")));
  await onPaper(async () => {
    const digits = (await tab.l(".values").innerText()).replace(/\s/g, "");
    assert.deepEqual([1, 2, 3].map((digit) => digits.split(String(digit).repeat(64)).length - 1), [1, 1, 1]);
  });
  // Safari goes by the width of the window, others by the width of the paper. A wide one must not bring back the columns of the screen.
  await tab.go("/tr/?example=git");
  await tab.until("#changed-list");
  const rows = () => page.evaluate(() => [...document.querySelectorAll("#changed-list .row > *")].map((node) => node.checkVisibility() && getComputedStyle(node).gridRowStart + getComputedStyle(node).textAlign + (node.offsetTop - node.parentElement.offsetTop < 20)));
  let narrow;
  await onPaper(async () => (narrow = await rows()));
  await page.setViewportSize({ width: 1280, height: 900 });
  await onPaper(async () => assert.deepEqual([await rows(), narrow.slice(0, 3)], [narrow, ["autostarttrue", false, "autoendtrue"]]));
  await tab.tidy("print");
};

// ---- a report is never lost ----
parts.states = async (visit) => {
  const words = copy("tr"), t = words.app, tab = await visit("/tr/", { width: 1280, height: 900 }), { page } = tab;
  await tab.report(file("ilk.txt", "ilk"));
  await tab.click("#mode-git");
  assert(await tab.seen("#git-input"));
  await tab.click("#mode-single");
  assert.equal(await tab.digest(), sha256("ilk"), "each tab keeps its report");
  // cancelling the next file, with the button and with Escape
  const under = () => tab.l("#review-result").evaluate((node) => node.getBoundingClientRect().top), before = await under();
  for (const cancel of [() => tab.click("#cancel"), () => page.keyboard.press("Escape")]) {
    await hold(tab);
    await tab.upload("#single-file", file("ikinci.txt", "ikinci"));
    await tab.until("#progress:not([hidden])");
    assert.equal(await tab.l("#review").getAttribute("aria-busy"), "true");
    assert.equal(await under(), before, "the report stands still when the line about the next file appears");
    await cancel();
    await page.waitForFunction((text) => document.getElementById("review-message").textContent.startsWith(text), t.messages.cancelled);
    await page.evaluate(() => window.goOn());
    assert.equal(await tab.digest(), sha256("ilk"));
    assert(!(await tab.seen("#progress")));
    assert.equal(await tab.l("#review").getAttribute("aria-busy"), null);
  }
  // A file that cannot be read says so, keeps the open report and offers another try.
  await tab.l("#single-file").evaluate((input) => {
    const transfer = new DataTransfer(), real = Blob.prototype.stream, whole = Blob.prototype.arrayBuffer;
    transfer.items.add(new File(["sonra"], "sonra.txt"));
    const fail = () => {
      throw new DOMException("File changed", "NotReadableError");
    };
    Object.assign(Blob.prototype, { stream: fail, arrayBuffer: async () => fail() });
    window.repair = () => Object.assign(Blob.prototype, { stream: real, arrayBuffer: whole });
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await tab.until("#retry");
  assert((await tab.text("#review-message")).includes(t.messages.kept));
  assert.equal(await tab.digest(), sha256("ilk"));
  await page.evaluate(() => window.repair());
  await tab.click("#retry");
  await page.waitForFunction(() => document.querySelector("#result-title bdi")?.textContent === "sonra.txt");
  // In a comparison it is one of several files, so its name is said.
  await page.evaluate(() => {
    const whole = Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer = async function () {
      if (this.name === "yeni.txt") throw new DOMException("File changed", "NotReadableError");
      return whole.call(this);
    };
    window.repair = () => Object.assign(Blob.prototype, { arrayBuffer: whole });
  });
  await tab.upload("#single-file", [file("eski.txt", "1"), file("yeni.txt", "2")]);
  await tab.until("#retry");
  assert((await tab.text("#review-message")).startsWith(fill(t.messages.unreadable, { name: "yeni.txt" })));
  await page.evaluate(() => window.repair());
  await tab.click("#retry");
  await tab.until(".edit");
  await page.goBack();
  // back and forward walk through the reports
  await page.goBack();
  assert.equal(await tab.digest(), sha256("ilk"));
  assert.equal(await tab.focus(), "result-title");
  await page.goForward();
  assert.equal(await tab.digest(), sha256("sonra"));
  // Each of them is as it was left, however somebody leaves it.
  const standing = () => page.evaluate(() => [Math.round(scrollY), document.activeElement.id || document.activeElement.className]);
  await page.evaluate(() => scrollTo({ top: 260, behavior: "instant" }));
  await tab.l("#copy-hash").evaluate((node) => node.focus({ preventScroll: true }));
  await page.goBack();
  assert.deepEqual(await standing(), [0, "result-title"]);
  await page.goForward();
  assert.deepEqual(await standing(), [260, "copy-hash"]);
  await tab.click("#new-file");
  assert(await tab.seen("#choose-file"));
  await page.goBack();
  assert.equal(await tab.digest(), sha256("sonra"));
  // a tab that was emptied offers its last report
  await tab.click("#new-file");
  await tab.click("#mode-git");
  await tab.click("#mode-single");
  await tab.click("#previous-report");
  await tab.until("#fingerprint");
  assert.equal(await tab.digest(), sha256("sonra"));
  // the start page is one click away, and so is the way back
  await tab.click(".brand");
  assert(await tab.seen("#open-file"));
  await page.goBack();
  assert.equal(await tab.digest(), sha256("sonra"));
  await tab.click('.nav-links a[href="#privacy"]');
  assert(await tab.seen("#privacy"));
  await tab.tidy("states");

  // drops: one file, two versions, and a value that is waiting for its file
  await tab.go("/tr/");
  assert.deepEqual((await tab.drop([["tek.txt", "tek"]])).map(plain), [`${t.drop.open} *`]);
  await tab.until("#fingerprint");
  assert.equal(await tab.digest(), sha256("tek"));
  await tab.click("#new-file");
  await tab.fill("#expectation", sha256("beklenen"));
  await tab.until("#clear-expectation:not([hidden])");
  assert.deepEqual((await tab.drop([["b.txt", "beklenen"]])).map(plain), [`${t.drop.check} *`]);
  await tab.until('#match[data-state="match"]');
  await tab.click("#mode-files");
  assert.deepEqual((await tab.drop([["v1.txt", "a"]], 0.1)).map(plain), [`${words.bench.compare.before} *`, words.bench.compare.after]);
  await tab.until('[data-slot="files-old"][data-filled]');
  await tab.drop([["v2.txt", "b"]], 0.9);
  await tab.until(".edit");
  // both versions at once, even if they are of different kinds
  await tab.click("#new-comparison");
  assert.deepEqual((await tab.drop([["eski.csv", "a;1\n"], ["yeni.json", "{}"]], 0.1)).map(plain), [`${t.drop.both} *`]);
  await tab.until(".report .versus");
  assert.deepEqual(await tab.texts(".version .name"), ["eski.csv", "yeni.json"]);
  await tab.tidy("drops");
};

// ---- hands on the keyboard ----
parts.keyboard = async (visit) => {
  const tab = await visit("/", { width: 1280, height: 900 }), { page } = tab, press = (key) => page.keyboard.press(key);
  await press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.className), "skip");
  assert((await tab.l(".skip").boundingBox()).y >= 0);
  await press("Enter");
  assert.equal(await tab.focus(), "main");
  // everything that can be focused shows it, and nothing that is hidden can be focused
  const seen = new Set();
  for (let i = 0; i < 80; i++) {
    await press("Tab");
    const at = await page.evaluate(() => {
      const node = document.activeElement, style = getComputedStyle(node), box = node.getBoundingClientRect();
      if (node === document.body) return null;
      // the ring of a field is drawn around the whole of it, that of a place for a file around its circle
      const ring = [node, node.closest(".entry, .search, .word"), node.querySelector(".ring")].filter(Boolean).some((one) => getComputedStyle(one).outlineStyle !== "none" || getComputedStyle(one).boxShadow !== "none");
      return { key: node.id || node.outerHTML.slice(0, 90), ring: ring || style.borderColor !== "" && node.matches(".search input"), shown: node.checkVisibility() && box.width > 0 };
    });
    if (!at || seen.has(at.key)) break;
    seen.add(at.key);
    assert(at.shown, `hidden but focusable: ${at.key}`);
    assert(at.ring, `no focus ring: ${at.key}`);
  }
  assert(seen.size > 15, `only ${seen.size} stops`);
  // a dialog keeps the focus and gives it back
  await tab.l("#try-example").focus();
  await press("Enter");
  await tab.until("dialog.examples[open]");
  for (let i = 0; i < 12; i++) await press("Tab");
  assert(await page.evaluate(() => document.querySelector("dialog.examples").contains(document.activeElement) || document.activeElement === document.body));
  await press("Escape");
  assert.equal(await tab.focus(), "try-example");
  // In Safari, a click gives a button no focus. The dialog brings it back there all the same.
  await page.evaluate(() => {
    document.activeElement.blur();
    document.getElementById("try-example").click();
  });
  await press("Escape");
  assert.equal(await tab.focus(), "try-example");
  // the save menu: open, leave with Escape, focus stays on its button
  await tab.report(file("a.txt", "a"));
  await tab.l(".save-menu summary").focus();
  await press("Enter");
  assert(await tab.seen("#save-report"));
  await press("Escape");
  assert(!(await tab.seen("#save-report")));
  assert.equal(await page.evaluate(() => document.activeElement.closest("details")?.className), "save-menu");
  assert.equal(await tab.digest(), sha256("a"));
  // A menu that stays open would cover what has the focus next.
  await press("Enter");
  for (let i = 0; i < 9 && (await page.evaluate(() => document.activeElement.closest(".save-menu"))); i++) await press("Tab");
  assert.deepEqual([await tab.seen("#save-report"), await page.evaluate(() => document.activeElement.checkVisibility())], [false, true]);
  await tab.l(".save-menu summary").focus();
  // It opens to the side that has room for it, and the focus comes back to its button after a choice.
  const menu = tab.l(".save-menu summary"), list = tab.l(".menu-list");
  for (const { width, height, near } of [{ width: 1280, height: 640, near: "end" }, { width: 1280, height: 900, near: "start" }, { width: 390, height: 700, near: "end" }]) {
    await page.setViewportSize({ width, height });
    await menu.evaluate((node, block) => node.scrollIntoView({ block, behavior: "instant" }), near);
    await menu.click();
    await list.evaluate((node) => Promise.all(node.getAnimations().map(({ finished }) => finished)));
    const [button, box] = [await menu.boundingBox(), await list.boundingBox()], at = `${width}×${height}, ${near}`;
    assert(box.y >= 0 && box.y + box.height <= height, `the whole menu is in view: ${at}`);
    assert(Math.abs(near === "end" ? button.y - box.y - box.height - 8 : box.y - button.y - button.height - 8) < 1.5, `right beside its button: ${at}`);
    await menu.click();
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await menu.click();
  await tab.save("#save-readable-report");
  assert.deepEqual([await tab.seen(".menu-list"), await page.evaluate(() => document.activeElement.localName)], [false, "summary"]);
  // Enter ends a value instead of starting a second line that nobody sees
  await tab.l("#expected").focus();
  await page.keyboard.type("abc");
  await press("Enter");
  assert.deepEqual([await tab.l("#match").getAttribute("data-state"), await tab.l("#expected").inputValue()], ["invalid", "abc"]);
  await page.keyboard.press("ControlOrMeta+a");
  // typing a value keeps the hand in the field
  await page.keyboard.type(sha256("a"));
  await tab.until('#match[data-state="match"]');
  assert.equal(await tab.focus(), "expected");
  await tab.tidy("keyboard");
};

// ---- the seal on its way ----
parts.motion = async (visit) => {
  const tab = await visit("/", { width: 1280, height: 900, reducedMotion: "no-preference" }), { page } = tab, tools = await tab.context.newCDPSession(page);
  // Twenty times slower, so that every look falls into the movement.
  await tools.send("Animation.enable");
  await tools.send("Animation.setPlaybackRate", { playbackRate: 0.05 });
  await page.addInitScript(() => {
    const start = Document.prototype.startViewTransition;
    Document.prototype.startViewTransition = function (change) {
      window.origin = document.documentElement.dataset.seal;
      return start.call(this, change);
    };
  });
  // The seal that is in view turns into the seal of the report: the large one of the start page, the one on the plate, or none.
  for (const [place, origin] of [[".hero", "stage"], ["#review", "plate"], ["#privacy", ""]]) {
    await tab.go("/");
    await tab.l(place).evaluate((node) => node.scrollIntoView({ block: "start", behavior: "instant" }));
    await tab.upload("#single-file", file("a.txt", "a"));
    const moving = await (await page.waitForFunction(() => {
      const names = document.getAnimations().map(({ effect }) => effect.pseudoElement).filter((name) => name?.startsWith("::view-transition"));
      return names.length && [...new Set(names.map((name) => name.replace(/.*\(|\)/g, "")))];
    })).jsonValue();
    assert.deepEqual([await page.evaluate(() => window.origin), moving], [origin, ["seal"]], `${place}: nothing but the seal moves`);
    // The page is there at once and can be used, although the seal is still on its way.
    const { x, y, width, height } = await tab.l("#mode-git").boundingBox();
    await page.mouse.click(x + width / 2, y + height / 2);
    assert.equal(await tab.l("#mode-git").getAttribute("aria-pressed"), "true", `${place}: a click goes through the movement`);
  }
  await tools.send("Animation.setPlaybackRate", { playbackRate: 1 });
  await tab.tidy("motion");
};

// ---- what a screen reader says, and where the keyboard goes ----
parts.voice = async (visit) => {
  const t = copy("tr").app, words = copy("tr"), tab = await visit("/tr/", { width: 1280, height: 900 }), { page } = tab, press = (key) => page.keyboard.press(key);
  // A list is counted aloud once, at the end, and not file by file.
  await listen(tab);
  await tab.upload("#single-file", Array.from({ length: 60 }, (_, i) => file(`belge-${i}.bin`, `belge ${i}`)));
  await tab.until('.report-body[data-phase="done"]');
  await wait(200);
  assert.deepEqual((await heard(tab)).filter((text) => !text.startsWith("“")), [plain(fill(t.list.made.other, { n: 60 }))]);
  // The headline of the start page is hidden while somebody works, so the work has one of its own.
  assert.equal(await page.evaluate(() => [...document.querySelectorAll("h1, h2")].filter((node) => node.checkVisibility() && (node.getAttribute("aria-level") || node.localName[1]) === "1").length), 1);

  // Somebody who types letter by letter hears once that this is no value, and once what the value says.
  await tab.report(file("a.txt", "a"));
  await tab.l("#expected").focus();
  await wait(100);
  await heard(tab);
  for (const letter of "abc123") {
    await page.keyboard.type(letter);
    await wait(400);
  }
  assert.deepEqual(await heard(tab), [plain(t.expect.unknown)]);
  await tab.fill("#expected", "");
  await tab.until('#match[data-state="empty"]');
  assert.deepEqual(await heard(tab), [plain(t.expect.help)]);
  await tab.fill("#expected", "0".repeat(64));
  await tab.until('#match[data-state="mismatch"]');
  await wait(100);
  const told = await heard(tab);
  assert.equal(told.filter((text) => text.startsWith(plain(t.check.mismatch))).length, 1, told.join(" | "));
  assert(!told.some((text) => text.startsWith(plain(t.messages.ready))), "the name of the file is no news");
  // Another wrong value is another answer, even in the same words.
  await tab.fill("#expected", "1".repeat(64));
  await wait(600);
  assert.equal((await heard(tab)).filter((text) => text.startsWith(plain(t.check.mismatch))).length, 1);

  // The two places of a comparison are buttons that say what they hold, and only one of them wears the ring of the focus.
  await tab.click("#mode-files");
  // A seal that is drawn in lines has its digits as text. No screen reader comes across them.
  assert.equal(await page.evaluate(() => [...document.querySelectorAll("svg text")].filter((node) => !node.closest("[aria-hidden=true], [role=img]")).length), 0);
  const older = words.bench.compare.before, named = (id) => tab.l(`[data-slot="${id}"] .slot-pick`).evaluate((node) => node.innerText.replace(/\b[\dA-F]{64}\b/g, "").trim().split(/\s*\n\s*/));
  assert.deepEqual([await named("files-old"), await named("files-new")], [[older, words.bench.pick], [words.bench.compare.after, words.bench.pick]]);
  await tab.chooser('[data-slot="files-old"] .slot-pick', file("teklif-1.txt", "bir\n"));
  await tab.until('[data-slot="files-old"][data-filled]');
  assert.deepEqual((await named("files-old")).slice(0, 2), [older, "teklif-1.txt"]);
  const remove = tab.l('[data-slot="files-old"] .slot-clear');
  assert.equal(await remove.evaluate((node) => document.getElementById(node.getAttribute("aria-describedby")).textContent), older);
  await remove.focus();
  await press("Shift+Tab");
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#version-slots *")].filter((node) => getComputedStyle(node).outlineStyle !== "none").map((node) => node.className)), ["ring"]);
  await press("Tab");
  await press("Enter");
  assert.deepEqual([await tab.count("[data-filled]"), await page.evaluate(() => document.activeElement.closest("[data-slot]")?.dataset.slot)], [0, "files-old"]);
  // A new comparison is about other files, so both places are empty again. A pasted text stays.
  await tab.upload("#files-old", file("teklif-1.txt", "bir\n"));
  await tab.upload("#files-new", file("teklif-2.txt", "iki\n"));
  await tab.until(".edit");
  await tab.click("#new-comparison");
  assert.deepEqual([await tab.count("[data-filled]"), await page.evaluate(() => document.activeElement.closest("[data-slot]")?.dataset.slot)], [0, "files-old"]);

  // A search says how many it has found, in words, and nothing while the number stays the same.
  await tab.click("#version-paste");
  await tab.fill("#text-old", Array.from({ length: 30 }, (_, i) => `Kalem ${i}: ${100 + i} TL`).join("\n"));
  await tab.fill("#text-new", Array.from({ length: 30 }, (_, i) => `Kalem ${i}: ${200 + i} TL`).join("\n"));
  await tab.click("#run-text");
  await tab.until(".edit");
  await tab.l(".differences .search input").focus();
  await heard(tab);
  await page.keyboard.type("Kalem", { delay: 60 });
  await wait(300);
  const [first, ...again] = await heard(tab);
  assert.deepEqual([first, again], [plain(fill(t.versions.found.other, { n: 30 })), []]);
  await page.keyboard.type(" 29", { delay: 60 });
  await wait(300);
  assert.equal((await heard(tab)).at(-1), plain(fill(t.versions.found.one, { n: 1 })));

  // On a narrow screen the menu leads into its links and closes behind the last one.
  const small = await visit("/ar/", { width: 390, height: 844 });
  await small.l(".menu").focus();
  await small.page.keyboard.press("Enter");
  const links = await small.count(".nav-links a");
  for (let i = 0; i < links; i++) {
    await small.page.keyboard.press("Tab");
    assert.equal(await small.page.evaluate(() => [...document.querySelectorAll(".nav-links a")].indexOf(document.activeElement)), i);
  }
  await small.page.keyboard.press("Tab");
  assert.deepEqual([await small.seen(".nav-links a"), await small.l(".menu").getAttribute("aria-expanded")], [false, "false"]);
  // The button that shows a language says it in the same letters.
  assert.equal(await small.l(".language summary").evaluate((node) => node.getAttribute("aria-label").includes(node.textContent.trim())), true);
  await tab.tidy("voice");
};

// ---- where a phone stands when an answer comes ----
parts.phone = async (visit) => {
  const tab = await visit("/tr/", { hasTouch: true, isMobile: true, reducedMotion: "no-preference" }), { page } = tab, one = file("bir.txt", "1\n");
  // While a file is read, the page stands still. The line about it comes to the edge of the window.
  await hold(tab);
  await page.evaluate(() => addEventListener("scroll", () => (window.moved = true), { once: true }));
  await tab.chooser("#open-file", one);
  await tab.until("#progress[data-afar]");
  await page.waitForFunction(() => Math.abs(document.getElementById("progress").getBoundingClientRect().bottom - innerHeight) < 1);
  assert(await tab.seen("#cancel"));
  await page.evaluate(() => window.goOn());
  await tab.until("#result-title");
  await wait(700);
  assert.deepEqual(await page.evaluate(() => [scrollY, window.moved]), [0, undefined], "the page never moved");
  // The value is pasted far below the answer, so the page goes to the answer.
  const title = tab.l("#result-title"), top = () => title.evaluate((node) => Math.round(node.getBoundingClientRect().top));
  for (const [value, state] of [[sha256(one.buffer), "match"], [sha256("2"), "mismatch"]]) {
    await tab.l("#expected").evaluate((field) => field.scrollIntoView({ block: "start", behavior: "instant" }));
    await tab.click("#expected");
    assert(await top() < 0);
    await tab.paste("#expected", value);
    await tab.until(`#match[data-state="${state}"]`);
    await page.waitForFunction(() => Math.abs(document.getElementById("result-title").getBoundingClientRect().top - 24) < 2);
    assert.equal(await tab.focus(), "expected");
  }
  // The same goes for a value that is pasted without a field.
  await tab.l(".report .note, .report .fine").last().evaluate((node) => node.scrollIntoView({ block: "end", behavior: "instant" }));
  assert(await top() < 0);
  await tab.pasteAnywhere(sha256(one.buffer));
  await tab.until('#match[data-state="match"]');
  await page.waitForFunction(() => Math.abs(document.getElementById("result-title").getBoundingClientRect().top - 24) < 2);
  // A value that is not complete is explained where it was typed.
  await tab.l("#expected").evaluate((field) => field.scrollIntoView({ block: "start", behavior: "instant" }));
  await tab.paste("#expected", sha256("2").slice(1));
  await tab.until('#expected-note[data-state="invalid"]');
  await wait(500);
  assert(await top() < 0);
  // A value that is pasted anywhere brings the page to the place where it counts: in one step for people who want less motion.
  for (const reducedMotion of ["reduce", "no-preference"]) {
    const other = await visit("/tr/", { reducedMotion });
    // Counting the steps would only tell how quickly this computer draws. So look where the page is right after the order to move.
    await other.page.evaluate(() => {
      const move = Element.prototype.scrollIntoView;
      window.there = () => Math.abs(document.getElementById("review").getBoundingClientRect().top - 24) < 2;
      Element.prototype.scrollIntoView = function (...how) {
        move.apply(this, how);
        window.atOnce ??= window.there();
      };
    });
    await other.pasteAnywhere(sha256("2"));
    await other.page.waitForFunction(() => window.atOnce !== undefined && window.there());
    assert.equal(await other.page.evaluate(() => window.atOnce), reducedMotion === "reduce", reducedMotion);
  }
  // An iPhone reports a touch beside buttons and links, but no click. That is enough to close a list that covers the page.
  await tab.go("/tr/");
  for (const [button, menu] of [[".menu", "#links a"], [".language summary", ".language-menu"]]) {
    await tab.click(button);
    assert(await tab.seen(menu), menu);
    await tab.l(".lead").first().dispatchEvent("pointerdown", { pointerType: "touch" });
    assert(!(await tab.seen(menu)), `${menu} covers the page`);
  }
  await tab.tidy("phone");
};

/** The texts that stand out too little from what is behind them: less than 4.5 to 1 */
function faint() {
  const read = (value) => {
    const [r, g, b, a = 1] = value.match(/[\d.]+/g).map(Number);
    return { a, rgb: [r, g, b] };
  };
  const over = ({ a, rgb }, under) => rgb.map((value, i) => value * a + under[i] * (1 - a));
  const light = (rgb) => {
    const [r, g, b] = rgb.map((value) => (value <= 10.31 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const canvas = document.body.appendChild(document.createElement("i"));
  canvas.style.background = "Canvas";
  const page = read(getComputedStyle(canvas).backgroundColor).rgb;
  canvas.remove();
  const behind = (node) => (node ? over(read(getComputedStyle(node).backgroundColor), behind(node.parentElement)) : page);
  const written = (node) => /^(?:INPUT|TEXTAREA)$/.test(node.tagName) || [...node.childNodes].some(({ nodeType, nodeValue }) => nodeType === 3 && nodeValue.trim());
  return [...document.body.querySelectorAll("*")].filter((node) => node.checkVisibility({ visibilityProperty: true }) && written(node) && !node.closest("svg")).flatMap((node) => {
    const { color } = getComputedStyle(node), ground = behind(node), [low, high] = [over(read(color), ground), ground].map(light).sort((a, b) => a - b);
    return (high + 0.05) / (low + 0.05) < 4.5 ? [`${node.tagName} ${(node.value || node.textContent).trim().slice(0, 30)}: ${color} on ${ground}`] : [];
  });
}

// ---- targets, zoom and other ways of seeing ----
parts.access = async (visit) => {
  const tab = await visit("/tr/", { width: 360, height: 780, hasTouch: true, isMobile: true }), { page } = tab;
  // Every target is at least 44 px high and 24 px wide, counting the space around it that belongs to it.
  const small = () => page.evaluate(() => [...document.querySelectorAll("button, a, summary, input:not([type=file]), textarea")]
    .filter((node) => node.checkVisibility() && !node.closest("p, .sr") && !node.classList.contains("skip"))
    .filter((node) => {
      const { width, height } = node.getBoundingClientRect();
      if (!height || (height >= 43.5 && width >= 24)) return false;
      node.scrollIntoView({ block: "center" });
      const box = node.getBoundingClientRect(), x = box.x + box.width / 2, y = box.y + box.height / 2;
      return ![[-12, 0], [12, 0], [0, -21], [0, 21]].every(([dx, dy]) => node.contains(document.elementFromPoint(x + dx, y + dy)));
    }).map((node) => `${Math.round(node.offsetWidth)}×${Math.round(node.offsetHeight)} ${node.outerHTML.slice(0, 80)}`));
  assert.deepEqual(await small(), []);
  for (const example of ["verify", "compare", "error", "list", "fields", "git"]) {
    await tab.go(`/tr/?example=${example}`);
    await tab.until("#result-title");
    await wait(200);
    assert.deepEqual(await small(), [], example);
    await tab.tidy(example);
  }
  // a name without a blank that is wider than the screen
  const long = "a_name_without_a_blank_".repeat(5), named = [file(`${long}1.txt`, "1"), file(`${long}2.txt`, "2")];
  await tab.go("/tr/");
  await tab.fill("#expectation", sha256("1"));
  await tab.report(named[0]);
  await tab.until('#match[data-state="match"]');
  await tab.tidy("long name: match");
  await tab.report([...named, file(`${long}.sha256`, named.map(({ name }) => `${sha256("1")}  ${name}\n`).join(""))]);
  await tab.until(".list li[data-state]");
  await tab.tidy("long names: list");
  await tab.go("/tr/");
  await tab.report([file("other.txt", "3"), file(`${long}.sha256`, `${sha256("1")}  ${named[0].name}\n${sha256("2")}  ${named[1].name}\n`)]);
  await tab.until('#match[data-state="unlisted"]');
  await tab.tidy("long name: not on the list");
  // text at twice its size on a narrow screen
  await page.setViewportSize({ width: 320, height: 700 });
  await tab.tidy("320 px");
  // With the colours of the system every text can be read, and a button has an edge.
  const other = await visit("/ar/?example=verify", { width: 1280, height: 900, forcedColors: "active", contrast: "more" });
  for (const example of ["verify", "list", "compare"]) {
    await other.go(`/ar/?example=${example}`);
    await other.until("#result-title");
    assert(await other.page.evaluate(() => matchMedia("(forced-colors: active)").matches));
    assert.deepEqual(await other.page.evaluate(faint), [], example);
    await other.tidy(`forced colours: ${example}`);
  }
  assert(await other.l("#copy-differences").evaluate((node) => getComputedStyle(node).borderStyle !== "none"));
  // From right to left, too, everything stands under the seal or the name it belongs to; an amount reads from left to right and still does so.
  assert.deepEqual(await other.page.evaluate(columns), { place: "older seal", before: "older name", deltas: "newer seal", after: "newer name" });
  if (FIREFOX) return;
  // without JavaScript the page still says what it is and what it needs
  const bare = await other.context.browser().newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } }), still = await bare.newPage();
  await still.goto(`${tab.base}/tr/`);
  assert(await still.locator(".bench .no-start").isVisible());
  assert(!(await still.locator("#choose-file").isVisible()));
  assert(await still.locator("#privacy").isVisible());
  await bare.close();
};

// ---- without a connection ----
parts.offline = async (visit, { own }) => {
  let server = await own();
  const { port } = new URL(server.base), base = server.base;
  const tab = await visit("/tr/", { width: 1280, height: 900, base }), { page } = tab, t = copy("tr").app;
  await page.waitForFunction(() => !document.getElementById("offline").hidden);
  const kept = () => page.evaluate(async () => {
    const [name] = await caches.keys();
    return name ? (await (await caches.open(name)).keys()).length : 0;
  });
  const all = await kept();
  assert(all > 40, `${all} files are kept`);
  await server.close();
  await tab.report(file("a.txt", "bir\niki\n"));
  assert.equal(await tab.digest(), sha256("bir\niki\n"));
  await tab.go("/tr/?example=verify");
  await tab.until(".measure-pages");
  assert.equal(await tab.text("#result-title"), t.check.match);
  // Many Chinese invoices use a font that is not in the file. The tables for it are part of the copy.
  await tab.go("/zh/");
  await tab.report([chinese("fapiao-1.pdf", "合同金额 48000"), chinese("fapiao-2.pdf", "合同金额 58000")]);
  await tab.until(".edit");
  assert.equal(await tab.text(".value.after bdi"), "合同金额 58000");
  await tab.go("/");
  assert.equal(await page.title(), copy("en").meta.title);
  assert(await page.evaluate(() => document.fonts.check('20px "Cormorant Garamond"')));
  // The copy is under the same rules as the site itself. Chromium names the type it wants, Firefox the rule.
  assert.match(await page.evaluate(() => {
    try {
      return String(new Worker("/file-stream.mjs"));
    } catch (error) {
      return error.message;
    }
  }), /TrustedScriptURL|Sink type mismatch/);
  // An emptied copy repairs itself, with and without a connection.
  const empty = () => page.evaluate(async () => {
    for (const name of await caches.keys()) await caches.delete(name);
  });
  await empty();
  await tab.go("/tr/?example=compare");
  await tab.until(".edit");
  assert.equal(await kept(), all);
  server = await own({ port: Number(port) });
  await empty();
  await tab.go("/tr/");
  await page.waitForFunction(async (n) => {
    const [name] = await caches.keys();
    return name && (await (await caches.open(name)).keys()).length === n;
  }, all);
  await server.close();
  tab.errors.length = 0; // the test itself has just tried to start a forbidden worker
};

// ---- old browsers, bad connections, very large text ----
parts.trouble = async (visit, { own, browser }) => {
  const servers = [], start = async (extra) => {
    servers.push(await own({ extra }));
    return servers.at(-1).base;
  };
  const answer = (response, type, text) => {
    response.writeHead(200, { "content-type": type });
    response.end(text);
    return true;
  };
  try {
    // One script does not arrive. The page says what it needs and offers no button that would do nothing.
    const cut = await start((request) => /^\/icons\.mjs/.test(request.url) && Boolean(request.socket.destroy()));
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), page = await context.newPage();
    await page.goto(`${cut}/tr/`);
    await page.locator(".bench .no-start").waitFor();
    for (const id of ["open-file", "try-example", "choose-file", "review-controls"]) assert(!(await page.locator(`#${id}`).isVisible()), id);
    assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
    await context.close();

    // A browser from 2023 lacks a function that PDF.js calls, both in the page and in its worker.
    const old = await start((request, response) => request.url.startsWith("/with-resolvers.mjs") && answer(response, "text/javascript", `delete Promise.withResolvers;\n${fs.readFileSync(path.join(SITE, "with-resolvers.mjs"), "utf8")}`));
    const reader = await visit("/tr/", { base: old, serviceWorkers: "block" });
    await reader.report(pdf([3, 2]));
    assert.equal(await reader.text(".measure-lines dd > span"), "≈ 5");
    assert.doesNotMatch(await reader.page.evaluate(() => String(Promise.withResolvers)), /native code/, "the test has really taken the function away");
    await reader.tidy("a PDF in an old browser");

    // A connection that is there but silent, and a server with a problem: the kept copy opens instead.
    let mood = "";
    const moody = await start((request, response) => {
      if (mood === "error") response.writeHead(503).end("503");
      return Boolean(mood);
    });
    const patient = await visit("/tr/", { base: moody });
    await patient.page.waitForFunction(() => !document.getElementById("offline").hidden);
    for (mood of ["silent", "error"]) {
      await patient.go("/tr/");
      await patient.report(file("a.txt", mood));
      assert.equal(await patient.digest(), sha256(mood));
    }
    patient.errors.length = 0; // the browser reports the answer 503

    // An operating system can enlarge the text alone. Nothing may be cut off, and no line may lie on another.
    const larger = (css) => css.replace(/(font(?:-size)?\s*:\s*)([^;}]+)/g, (all, property, value) => property + value.replace(/(\d*\.?\d+)(px|vw|vh)/g, (_, n, unit) => `${n * 2}${unit}`));
    const large = await start((request, response) => request.url.startsWith("/style.css") && answer(response, "text/css", larger(fs.readFileSync(path.join(SITE, "style.css"), "utf8"))));
    for (const [address, width] of [["/tr/", 1280], ["/tr/", 390], ["/tr/?example=verify", 390], ["/de/?example=list", 320]]) {
      const tab = await visit(address, { base: large, width, height: 844, serviceWorkers: "block" });
      if (address.includes("example")) await tab.until("#result-title");
      await tab.tidy(`${address}, ${width} px, text at twice its size`);
      assert.deepEqual(await tab.page.evaluate(() => {
        const range = document.createRange(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), found = [];
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
          if (!node.data.trim() || !node.parentElement.checkVisibility() || node.parentElement.closest(".sr, .skip, svg, pre, .source")) continue;
          range.selectNodeContents(node);
          const { left, right, width: wide } = range.getBoundingClientRect(), paper = node.parentElement.closest(".sheet, .slip")?.getBoundingClientRect() ?? { left: 0, right: innerWidth };
          if (wide && (left < paper.left - 1 || right > paper.right + 1)) found.push(node.data.trim().slice(0, 40));
        }
        return found;
      }), [], `${address}, ${width} px`);
      await tab.context.close();
    }
  } finally {
    for (const server of servers) await server.close();
  }
};

// ---- rules ----
parts.security = async (visit, { base, log }) => {
  const tab = await visit("/", { width: 1280, height: 900 }), { page } = tab;
  const answer = await fetch(`${base}/`), policy = answer.headers.get("content-security-policy");
  // "Open with" is only offered if the browser accepts every entry of the manifest.
  const { errors: complaints, data } = await (await tab.context.newCDPSession(page)).send("Page.getAppManifest");
  assert.deepEqual(complaints, []);
  const kinds = Object.values(JSON.parse(data).file_handlers[0].accept).flat();
  assert(kinds.includes(".iso") && kinds.includes(".pdf") && kinds.length <= 300 && kinds.every((kind) => /^\.[a-z0-9]+$/.test(kind)));
  for (const rule of ["default-src 'none'", "connect-src 'none'", "form-action 'none'", "frame-ancestors 'none'", "require-trusted-types-for 'script'"]) assert(policy.includes(rule), rule);
  assert.doesNotMatch(policy, /unsafe-|https?:|data:|blob:|\*/);
  for (const [name, value] of [["strict-transport-security", /max-age=\d{8}/], ["x-content-type-options", /nosniff/], ["referrer-policy", /no-referrer/], ["cross-origin-opener-policy", /same-origin/]]) assert.match(answer.headers.get(name), value);
  // Every page follows from files, never from text inside the page.
  for (const { path: home } of site.locales) {
    const page404 = await fetch(`${base}${home}no-such-page`), html = await (await fetch(base + home)).text();
    assert.equal(page404.status, 404);
    assert.doesNotMatch(html, /<script(?![^>]*(?:src=|type="application\/(?:ld\+)?json"))[^>]*>/);
    assert.doesNotMatch(html, /\son\w+=|\sstyle=|javascript:/i);
  }
  const blocked = await page.evaluate(async () => {
    // From a timer, because Playwright allows its own code things that the page may not do.
    const later = (run) => new Promise((resolve, reject) => setTimeout(() => {
      try { resolve(run()); } catch (error) { reject(error); }
    }));
    const tried = {}, attempt = async (name, run) => (tried[name] = await later(run).then(() => "allowed", () => "blocked"));
    await attempt("fetch", () => fetch("/"));
    await attempt("elsewhere", () => fetch("https://example.com/"));
    await attempt("markup", () => (document.createElement("p").innerHTML = "<b>x</b>"));
    await attempt("code", () => (0, eval)("1"));
    await attempt("worker", () => new Worker("/file-stream.mjs"));
    await attempt("beacon", () => navigator.sendBeacon("https://example.com/", "x") && Promise.reject(Error("queued, then blocked")));
    return tried;
  });
  assert.deepEqual(blocked, { fetch: "blocked", elsewhere: "blocked", markup: "blocked", code: "blocked", worker: "blocked", beacon: "blocked" });
  assert.deepEqual(tab.foreign.filter((url) => !url.startsWith("https://example.com")), []);
  assert(log.every((line) => !/example\.com/.test(line)));
  // Links may only lead where the allowlist of the headers lets the browser go.
  const patterns = [...answer.headers.get("connection-allowlist").matchAll(/"([^"]+)"/g)].map(([, pattern]) => pattern);
  const refused = await page.evaluate((list) => {
    const allowed = list.map((pattern) => new URLPattern(pattern));
    return [...document.querySelectorAll('a[href^="http"]')].map((link) => link.href).filter((href) => new URL(href).origin !== location.origin && !allowed.some((pattern) => pattern.test(href)));
  }, patterns);
  assert.deepEqual(refused, []);
  assert(await page.evaluate(() => document.querySelectorAll('a[href^="http"]').length) > 5);
  tab.errors.length = tab.foreign.length = 0; // these were the attempts above
};
parts.missing = async (visit, { browser, base }) => {
  for (const [address, code] of [["/no-such-page", "en"], ["/tr/no-such-page", "tr"]]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage(), words = copy(code);
    const answer = await page.goto(base + address);
    assert.equal(answer.status(), 404);
    assert.equal(await page.title(), words.missing.meta);
    assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
    await page.click(".actions a");
    await page.waitForSelector("html[data-ready]");
    assert.equal(await page.title(), words.meta.title);
    await context.close();
  }
};

// ---- the pictures in the user guides ----
parts.guides = async (visit) => {
  const words = JSON.parse(read("src", "cards.json"));
  await Promise.all(["en", "tr"].flatMap((code) => [["verify", ".digest"], ["compare", ".differences"]].map(async ([name, end]) => {
    const tab = await visit(`${site.locales.find((locale) => locale.code === code).path}?example=${name}`, { width: 1240, height: 900 });
    await tab.until(`.report ${end}`);
    // as in src/cards.mjs: the digits around a seal are no words
    const shown = await tab.page.evaluate(() => {
      const report = document.querySelector(".report-body");
      for (const seal of report.querySelectorAll(".seal, .tally")) seal.hidden = true;
      return report.innerText;
    });
    assert.equal(sha256(shown), words[`${name}-${code}`], `examples/${name}-${code}.jpg shows older words; run node src/cards.mjs ${code}`);
  })));
};

/** The report of the command-line tool: one file without scripts, whose ticks and filters work all the same. */
parts.sample = async (visit, { browser, base }) => {
  for (const code of ["en", "tr"]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await context.newPage();
    const address = `${base}/demo-${code}.html`, asked = [], wrong = [];
    page.on("request", (request) => asked.push(request.url()));
    page.on("console", (message) => wrong.push(message.text()));
    assert.equal((await page.goto(address)).headers()["x-robots-tag"], "noindex");
    assert.deepEqual(await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].map(({ status }) => status);
    }), ["loaded", "loaded", "loaded"]);
    assert.deepEqual([asked.filter((url) => !url.startsWith("data:")), wrong, await page.evaluate(() => document.scripts.length)], [[address], [], 0]);
    // The number of ticks is written by the style sheet, so it is read the way a screen reader does.
    const tree = await context.newCDPSession(page);
    const seen = async () => {
      const { nodes } = await tree.send("Accessibility.getFullAXTree");
      return /\d+ \/ \d+/.exec(nodes.filter(({ role }) => role?.value === "StaticText").map(({ name }) => name.value).join(""))?.[0];
    };
    assert.equal(await seen(), "0 / 5");
    await page.click('label[for="review-1"]');
    await page.focus("#review-3");
    await page.keyboard.press("Space");
    assert.equal(await seen(), "2 / 5");
    const rows = () => page.evaluate(() => [...document.querySelectorAll("#files tbody tr")].filter((row) => row.offsetParent).map((row) => row.dataset.kind));
    assert.equal((await rows()).length, 7);
    await page.focus("#show-all");
    await page.keyboard.press("ArrowRight");
    assert.deepEqual(await rows(), Array(5).fill("changed"));
    await page.click("label:has(#show-removed)");
    assert.deepEqual(await rows(), ["removed"]);
    await page.emulateMedia({ media: "print" });
    assert.equal((await rows()).length, 7);
    await page.emulateMedia({ media: "screen" });
    for (const width of [320, 860, 861]) {
      await page.setViewportSize({ width, height: 800 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    // "a  b.txt" and "a b.txt" are two names, and a long run of blanks doesn't push the end of a name out of sight.
    await page.setViewportSize({ width: 320, height: 800 });
    assert.deepEqual(await page.evaluate((names) => names.map((name) => {
      const part = document.querySelector("#files td code bdi");
      part.textContent = name;
      return [part.innerText === name, document.documentElement.scrollWidth];
    }), ["a  b.txt", " a.txt", `photo.jpg${" ".repeat(300)}.exe`]), Array(3).fill([true, 320]));
    await context.close();
  }
};

// ---- a seal in motion. A card on paper takes the orders, so nothing here depends on the computer. ----
parts.glide = async (visit) => {
  const tab = await visit("/", { reducedMotion: "no-preference", deviceScaleFactor: 3 }), { page } = tab;
  await page.addInitScript(() => {
    const { prototype } = HTMLCanvasElement, { getContext } = prototype, { drawImage } = CanvasRenderingContext2D.prototype;
    const until = (ms) => { for (const end = performance.now() + ms; performance.now() < end; ); };
    let grid = 0;
    const due = {};
    // each drawing: width in pixels, samples per side, and whether the card was still busy with the last one of this width
    window.drawings = [];
    window.pace = 0;
    const orders = {
      fenceSync: () => ({ due: performance.now() + window.pace }),
      getSyncParameter(fence) { return performance.now() >= fence.due ? this.SIGNALED : this.UNSIGNALED; },
      isContextLost: () => false,
      getExtension: () => null,
      getParameter: () => "A card",
      getProgramParameter(_, name) { return name === this.ACTIVE_UNIFORMS ? 1 : true; },
      getActiveUniform: () => ({ name: "uGrid" }),
      getUniformLocation: (_, name) => name,
      uniform1i(place, value) { if (place === "uGrid") grid = value; },
      viewport(x, y, width) { this.width = width; },
      drawArrays() {
        window.drawings.push([this.width, grid, performance.now() < due[this.width]]);
        due[this.width] = performance.now() + window.pace;
      },
    };
    let card;
    prototype.getContext = function (type, ...rest) {
      if (type !== "webgl2") return getContext.call(this, type, ...rest);
      return (card ||= new Proxy(Object.assign(Object.create(WebGL2RenderingContext), orders), { get: (all, name) => (name in all ? all[name] : () => ({})) }));
    };
    // A phone that saves power: a frame every 33 milliseconds, and a third of it goes into copying the picture.
    CanvasRenderingContext2D.prototype.drawImage = function (picture, ...rest) {
      if (picture.width > 600) until(12);
      return drawImage.call(this, picture, ...rest);
    };
    window.requestAnimationFrame = (step) => setTimeout(() => step(performance.now()), 33 - (performance.now() % 33));
  });
  await tab.go("/");
  await tab.until('#hero-seal[data-seal="live"] canvas');
  // the widths of the canvas and the drawings while the page glides past the seal and once it is at rest again
  const glide = (pace) => page.evaluate(async (ms) => {
    const host = document.getElementById("hero-seal"), full = Math.round(host.clientWidth * 2), widths = new Set();
    const pause = (time) => new Promise((done) => setTimeout(done, time)), drawn = () => window.drawings.splice(0).filter(([width]) => width === full);
    host.scrollIntoView({ block: "center", behavior: "instant" });
    await pause(1500);
    const middle = scrollY;
    window.pace = ms;
    window.drawings.length = 0;
    for (let i = 0; i < 150; i++) {
      scrollTo({ top: middle + 250 * Math.sin(i / 8), behavior: "instant" });
      await pause(16);
      widths.add(host.querySelector("canvas").width);
    }
    const moving = drawn();
    await pause(1500 + 12 * ms);
    return { widths: [...widths], full, moving, still: drawn().slice(-6) };
  }, pace);
  const quick = await glide(0);
  assert.deepEqual(quick.widths, [quick.full], "a seal in motion keeps every pixel");
  assert(quick.moving.length > 25, `the light moved ${quick.moving.length} times`);
  // A slow card moves the light less often.
  const slow = await glide(150);
  assert.deepEqual(slow.widths, [slow.full], "... on a slow card too");
  assert(slow.moving.length > 4 && slow.moving.length * 3 < quick.moving.length, `the light moved ${slow.moving.length} times on a slow card and ${quick.moving.length} times on a quick one`);
  for (const { moving, still } of [quick, slow]) {
    assert.equal([...moving, ...still].filter(([, , early]) => early).length, 0, "no picture is asked for before the last one is finished");
    assert.deepEqual(still.map(([, grid]) => grid), Array(6).fill(4), "the resting picture is the fine one");
  }
  await tab.tidy("a seal in motion");
};

// ---- the seal itself, drawn by the graphics card (here by the processor in its place) ----
parts.seal = async (visit, { launch }) => {
  const browser = await launch(["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]);
  try {
    const tab = await visit("/", { width: 1280, height: 900, browser }), { page } = tab;
    // How long the "card" needs is up to the test and not to this computer: milliseconds for its first answer, the second and so on.
    await page.addInitScript(() => {
      const { prototype } = WebGL2RenderingContext, { fenceSync } = prototype, due = new WeakMap(), paces = (sessionStorage.pace || "0").split(",").map(Number);
      prototype.fenceSync = function (...rest) {
        const fence = fenceSync.apply(this, rest);
        due.set(fence, performance.now() + (paces.length > 1 ? paces.shift() : paces[0]));
        return fence;
      };
      prototype.getSyncParameter = function (fence) { return performance.now() >= due.get(fence) ? this.SIGNALED : this.UNSIGNALED; };
      // SwiftShader has to pass for a card here, because the page compiles nothing for a program that stands in for one.
      const { getParameter } = prototype;
      prototype.getParameter = function (name) { return name === this.RENDERER ? "A card" : getParameter.call(this, name); };
    });
    await tab.go("/");
    await page.waitForFunction(() => document.querySelector("#hero-seal canvas"));
    await wait(1500);
    const painted = (selector) => page.evaluate((query) => {
      const canvas = document.querySelector(query), probe = document.createElement("canvas"), size = (probe.width = probe.height = 64), pen = probe.getContext("2d");
      pen.drawImage(canvas, 0, 0, size, size);
      const { data } = pen.getImageData(0, 0, size, size), colours = new Set();
      let filled = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) filled++, colours.add(`${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`);
      return [filled / (size * size), colours.size];
    }, selector);
    const [filled, colours] = await painted("#hero-seal canvas");
    assert(filled > 0.6 && filled < 0.85, `a disc fills ${filled} of its square`);
    assert(colours > 20, `${colours} colours`);
    await tab.report(file("a.txt", "a"));
    await wait(1200);
    assert((await painted(".report .half.actual canvas"))[1] > 20);
    const picture = await tab.save("#save-seal-png");
    assert.equal(picture.name, "a.txt.verify-seal.png");
    assert.deepEqual([...picture.data.subarray(1, 4)], [0x50, 0x4e, 0x47]);
    assert.equal(picture.data.readUInt32BE(16), 1600);
    await tab.tidy("the seal");
    // The browser can take the graphics card away. Until it is back, every seal is a line drawing.
    await page.addInitScript(() => {
      const ask = HTMLCanvasElement.prototype.getContext, contexts = new Set();
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        const context = ask.call(this, type, ...rest);
        if (context && /webgl/.test(type)) contexts.add(context);
        return context;
      };
      window.lose = () => contexts.forEach((context) => (window.card = context.getExtension("WEBGL_lose_context")).loseContext());
      window.lost = () => [...contexts].some((context) => context.isContextLost());
      // A driver works out a program for as long as the test wants.
      const { prototype } = WebGL2RenderingContext, { getExtension, getProgramParameter } = prototype, DONE = 0x91b1;
      prototype.getExtension = function (name) { return getExtension.call(this, name) || (name === "KHR_parallel_shader_compile" ? { COMPLETION_STATUS_KHR: DONE } : null); };
      prototype.getProgramParameter = function (program, name) { return name === DONE ? !window.busy : getProgramParameter.call(this, program, name); };
    });
    await tab.go("/");
    await page.waitForFunction(() => document.querySelector("#hero-seal canvas"));
    await wait(800);
    await page.evaluate(() => window.lose());
    await tab.report(file("b.txt", "b"));
    await tab.until(".report .half.actual svg");
    await tab.tidy("without a graphics card");
    // It is back, but not ready yet. The line drawing stays until there is something better, even if the seal changes meanwhile.
    await tab.go("/");
    await tab.until('#hero-seal[data-seal="live"]');
    await page.evaluate(() => window.lose());
    await tab.fill("#seal-word", "Deniz");
    await tab.until('#hero-seal[data-seal="drawn"] svg');
    await page.evaluate(() => {
      window.busy = true;
      window.card.restoreContext();
    });
    await page.waitForFunction(() => !window.lost());
    await tab.fill("#seal-word", "Deniz K");
    await page.waitForFunction((digest) => document.getElementById("word-digest").textContent.replace(/\s/g, "").includes(digest.slice(0, 16)), sha256("Deniz K"));
    await wait(200);
    assert.deepEqual([await tab.l("#hero-seal").getAttribute("data-seal"), await tab.count("#hero-seal svg")], ["drawn", 1]);
    await page.evaluate(() => (window.busy = false));
    await tab.until('#hero-seal[data-seal="live"]');
    assert.equal(await tab.count("#hero-seal svg"), 0);
    await tab.tidy("the graphics card is back");
    // Until the card answers, the line drawing stands in the place of the seal. Its digits are no part of a copied text.
    await page.evaluate(() => (sessionStorage.pace = "900,900,0"));
    await tab.go("/?example=verify");
    await tab.until('.report .half.actual[data-seal="drawn"] svg');
    const copied = await page.evaluate(() => {
      getSelection().selectAllChildren(document.querySelector(".report"));
      return getSelection().toString();
    });
    assert.match(copied, /f437768e/);
    assert.doesNotMatch(copied, /(?:\n[0-9A-F]){3}/);
    await tab.until('.report .half.actual[data-seal="live"] canvas');
    assert.equal(await tab.count(".report .tally svg"), 0);
    await tab.tidy("while the card is on trial");
    // A processor that passes for a card would hold up the page, and some of them never answer. Pictures and line drawings take the place of such seals.
    for (const pace of [90, 1e9]) {
      await page.evaluate((ms) => (sessionStorage.pace = ms), pace);
      await tab.go("/");
      await tab.report(file("c.txt", "c"));
      await tab.until(".report .half.actual svg");
      await tab.go("/");
      await wait(1500);
      assert.deepEqual(await page.evaluate(() => [document.querySelectorAll("canvas").length, getComputedStyle(document.querySelector("#hero-seal picture")).visibility]), [0, "visible"]);
      await tab.tidy("with a slow card");
    }
    // A program that says its name is asked for nothing else: compiling the seal alone can keep it busy for ten seconds and more.
    const honest = await visit("/", { width: 1280, height: 900, browser });
    await honest.page.addInitScript(() => {
      const { prototype } = WebGL2RenderingContext, { linkProgram } = prototype;
      window.linked = 0;
      prototype.linkProgram = function (program) { window.linked++; return linkProgram.call(this, program); };
    });
    await honest.go("/");
    await wait(1500);
    assert.deepEqual(await honest.page.evaluate(() => [window.linked, document.querySelectorAll("canvas").length, getComputedStyle(document.querySelector("#hero-seal picture")).visibility]), [0, 0, "visible"]);
    await honest.tidy("with a program in place of a card");
  } finally {
    await browser.close();
  }
};

(async () => {
  const wanted = process.argv.slice(2), known = Object.keys(parts).filter((name) => !wanted.length || wanted.some((start) => name.startsWith(start)));
  const names = known.filter((name) => !ordinary?.LEFT_OUT.includes(name)), left = known.filter((name) => !names.includes(name));
  if (left.length) console.log(`Not possible with an ordinary Firefox: ${left.join(", ")}`);
  if (!known.length) throw new Error(`No such part. There are: ${Object.keys(parts).join(", ")}`);
  // Without a UTF-8 locale the browser cannot give a download a name like "uzantısız".
  const launch = (args = []) => FIREFOX ? ordinary.start(FIREFOX) : chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args, env: { ...process.env, LC_ALL: "C.UTF-8" } });
  const log = [], server = await serve({ log: (method, url) => log.push(`${method} ${url}`) }), shared = FIREFOX ? null : await launch(), failed = [];
  // the parts that take longest go first
  const long = ["beside", "pairs", "trouble", "access", "given", "link", "lists", "states", "offline", "expected"], queue = [...long.filter((name) => names.includes(name)), ...names.filter((name) => !long.includes(name))];
  async function worker() {
    // Firefox gives the focus to one window only, so parts that run side by side can't share a browser.
    const browser = shared ?? launch();
    for (let name; (name = queue.shift()); ) {
      const began = Date.now(), temp = fs.mkdtempSync(path.join(os.tmpdir(), "verify-test-")), contexts = [];
      const visit = async (address, { base = server.base, browser: other = browser, ...options } = {}) => {
        const tab = await open(other, base, address, options);
        contexts.push(tab.context);
        return tab;
      };
      try {
        await parts[name](visit, { browser, base: server.base, log, temp, launch, own: (options) => serve(options) });
        console.log(`ok      ${name} (${((Date.now() - began) / 1000).toFixed(1)} s)`);
      } catch (error) {
        failed.push(name);
        console.error(`FAILED  ${name}\n${error.stack}`);
        for (const context of contexts) for (const page of context.pages()) if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) }).catch(() => {});
      } finally {
        await Promise.all(contexts.map((context) => context.close().catch(() => {})));
        fs.rmSync(temp, { recursive: true, force: true });
      }
    }
    if (!shared) await browser.close();
  }
  await Promise.all(Array.from({ length: Number(process.env.JOBS) || Math.min(4, os.cpus().length) }, worker));
  await shared?.close();
  await server.close();
  console.log(failed.length ? `${failed.length} of ${names.length} parts failed: ${failed.join(", ")}` : `All ${names.length} parts passed.`);
  process.exitCode = failed.length ? 1 : 0;
})().catch((error) => {
  // Without a browser nothing else ends the run: the server is still listening.
  console.error(error);
  process.exit(1);
});
