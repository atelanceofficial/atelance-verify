const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  crypto = require("crypto");
const base = "http://127.0.0.1:3000/";
const file = (name, value) => ({ name, buffer: Buffer.from(value), mimeType: "text/plain" });
const errors = [],
  other = [];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const temp = fs.mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "verify-test-"));
  try {
    const context = await b.newContext({
      reducedMotion: "reduce",
      permissions: ["clipboard-write", "clipboard-read"],
    });
    const p = await context.newPage();
    p.setDefaultTimeout(15000);
    const l = (id) => p.locator(id),
      click = (id) => l(id).click(),
      txt = (id) => l(id).textContent(),
      count = (id) => l(id).count(),
      fill = (id, value) => l(id).fill(value),
      upload = (id, files) => l(id).setInputFiles(files);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (!r.url().startsWith(base) && !r.url().startsWith("blob:")) other.push(r.url());
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const csp = fs.readFileSync("site/_headers", "utf8").split("Content-Security-Policy: ")[1].trim();
    await p.route("**/*", async (route) => {
      if (route.request().resourceType() !== "document") return route.continue();
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), "content-security-policy": csp } });
    });
    const download = async (id) => {
      const [d] = await Promise.all([p.waitForEvent("download"), click(id)]);
      return fs.readFileSync(await d.path(), "utf8");
    };
    const verify = async (label) => {
      assert.deepEqual(errors, []);
      assert.deepEqual(other, []);
      const w = await p.evaluate(() => [document.body.scrollWidth, innerWidth]);
      assert.equal(w[0], w[1], label);
      console.log(label);
    };
    const data = '{"foo":"</script>"}\n',
      hash = crypto.createHash("sha256").update(data).digest("hex");
    for (const lang of ["tr/", "", "fr/", "de/", "zh/", "ar/", "es/"]) {
      await p.goto(base + lang);
      await p.setViewportSize({ width: lang ? 375 : 1280, height: 850 });
      await l("#review-controls").waitFor();
      assert.equal(await l("#motion").getAttribute("aria-pressed"), "true");
      await click("#motion");
      await click("#motion");
      await click(".language summary");
      await p.keyboard.press("Escape");
      if (lang) {
        await click(".menu");
        await click(".nav-links a:first-child");
      }
      await click("#copy-cli");
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), await txt("#start .command code"));
      await click(".hero .primary");
      await upload("#single-file", file("data.json", data));
      await l("#checksum").waitFor();
      assert.equal(await txt("dd:last-child"), hash);
      await fill("#expected", "xyz");
      assert.equal(await l("#match").getAttribute("data-state"), "invalid");
      await fill("#expected", "0".repeat(64));
      assert.equal(await l("#match").getAttribute("data-state"), "mismatch");
      await fill("#expected", hash.toUpperCase());
      assert.equal(await l("#match").getAttribute("data-state"), "match");
      await click("#copy-hash");
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), hash);
      const out = JSON.parse(await download("#save-report"));
      assert.equal(out.file.sha256, hash);
      assert(!JSON.stringify(out).includes("foo"));
      assert((await download("#save-readable-report")).includes(hash));
      await click("#clear-review");
      assert.equal(await count("#single-details dd"), 0);
      await click("#mode-files");
      await upload("#files-old", [file("app.txt", "A\n<b>"), file("deleted", "d")]);
      await upload("#files-new", [file("app.txt", "A\n<script>"), file("new", "n")]);
      await click("#run-review");
      await l(".diff").waitFor();
      await click(".diff summary");
      await l(".diff .added").waitFor();
      assert.equal(await txt(".added code"), "<script>");
      assert.equal(await count(".diff script"), 0);
      assert.equal(await txt("#changed-count"), "3");
      assert(!(await download("#save-report")).includes("script>"));
      await click("#mode-git");
      if (lang === "tr/") await click(".review-help:has(#copy-git-command) summary");
      await click("#copy-git-command");
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), await txt("#git-status-command"));
      await fill("#git-input", "bad");
      await click("#run-review");
      assert.equal(await l("#review-message").getAttribute("data-error"), "true");
      await fill("#git-input", " M src/main.ts\n D tests/script.test.js\n?? <i>abc\n");
      await click("#run-review");
      assert.equal(await count("#changed-list tr"), 3);
      await fill("#search", "SRC");
      assert.equal(await count("#changed-list tr"), 1);
      await l("#status-filter").selectOption({ value: "??" });
      assert.equal(await count("#changed-list tr"), 0);
      await fill("#search", "");
      assert.equal(await count("#changed-list tr"), 1);
      assert.equal(JSON.parse(await download("#save-report")).changes.length, 3);
      await click("#git-source-file");
      await upload("#git-file", file("status", " M notes.md\0"));
      await l("#review-result").waitFor();
      assert.equal(await txt("#changed-count"), "1");
      await click("#try-example");
      assert.equal(await txt("#changed-count"), "4");
      assert(await l("#example-notice").isVisible());
      await verify("Locale checks passed for " + (lang || "en"));
    }
    await p.goto(base + "tr/");
    await p.setViewportSize({ width: 1280, height: 900 });
    await click("#mode-folder");
    for (const side of ["old", "new"]) {
      const dir = temp + "/" + side;
      fs.mkdirSync(dir + "/src", { recursive: true });
      fs.mkdirSync(dir + "/node_modules", { recursive: true });
      fs.writeFileSync(dir + "/src/code.txt", side);
      fs.writeFileSync(dir + "/node_modules/lib", "ignored");
      await upload("#folder-" + side, dir);
    }
    await click("#run-review");
    await l(".diff").waitFor();
    await click(".diff summary");
    await l(".added").waitFor();
    assert.equal(await txt(".added code"), "new");
    assert.equal(JSON.parse(await download("#save-report")).excluded_files, 2);
    await click("#clear-review");
    await click("#mode-single");
    await l(".drop").evaluate((e) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(["foo"], "drop.txt"));
      e.dispatchEvent(new DragEvent("drop", { dataTransfer, bubbles: true, cancelable: true }));
    });
    await l("#checksum").waitFor();
    assert.equal(await txt("dd:first-of-type"), "drop.txt");
    await click("#mode-git");
    await l("#git-input").evaluate((el) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", " M " + "ğ".repeat(4194304));
      if (el.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true, bubbles: true })))
        throw new Error("oversize paste accepted");
    });
    assert.equal(await l("#review-message").getAttribute("data-error"), "true");
    await l("#git-input").focus();
    await p.evaluate(
      (text) => navigator.clipboard.writeText(text),
      Array.from({ length: 10000 }, (_, i) => " M path" + i + ".txt").join("\n"),
    );
    await p.keyboard.press("ControlOrMeta+v");
    await click("#run-review");
    await l("#review-result").waitFor();
    assert.equal(await count("#changed-list tr"), 100);
    assert.equal(await txt("#changed-count"), "10000");
    await click("#filters button:last-child");
    assert((await txt("#matches")).includes("101"));
    await fill("#search", "path9999.");
    assert.equal(await count("#changed-list tr"), 1);
    assert.equal(JSON.parse(await download("#save-report")).changes.length, 10000);
    await verify("folders, exclusions, drop, 10000 paths, privacy");
  } finally {
    await b.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(errors, other, e);
  process.exitCode = 1;
});
