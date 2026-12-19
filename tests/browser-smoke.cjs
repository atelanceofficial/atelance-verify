const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  crypto = require("crypto");
const base = "http://127.0.0.1:3000/";
const file = (name, value) => ({ name, buffer: Buffer.from(value), mimeType: "text/plain" });
// Create a small, valid PDF locally. Separate text runs share a baseline.
// The content streams contain no newlines between rows, so counting bytes
// instead of reading positioned text cannot pass the test.
function pdfFile(rows) {
  const refs = rows.map((_, index) => 4 + index * 2 + " 0 R").join(" ");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [" + refs + "] /Count " + rows.length + " >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  for (const count of rows) {
    const stream = Array.from({ length: count }, (_, i) => {
      const y = 750 - 18 * i;
      return (
        "BT /F1 12 Tf 40 " + y + " Td (Private sample) Tj ET BT /F1 12 Tf 260 " + y + " Td (Second run) Tj ET"
      );
    }).join(" ");
    const pageRef = objects.length + 2;
    objects.push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents " +
        pageRef +
        " 0 R >>",
      "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
    );
  }
  let source = "%PDF-1.4\n";
  const offsets = ["0000000000 65535 f "];
  for (const [index, object] of objects.entries()) {
    offsets.push(String(source.length).padStart(10, "0") + " 00000 n ");
    source += index + 1 + " 0 obj\n" + object + "\nendobj\n";
  }
  const start = source.length;
  source += "xref\n0 " + offsets.length + "\n" + offsets.join("\n") + "\n";
  source += "trailer\n<< /Root 1 0 R /Size " + offsets.length + " >>\nstartxref\n" + start + "\n%%EOF\n";
  return { ...file("sample.pdf", source), mimeType: "application/pdf" };
}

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
      if (!route.request().url().startsWith(base)) return route.abort();
      if (!["document", "script", "worker"].includes(route.request().resourceType())) return route.continue();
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

    // Simulate a slow connection without relying on a fixed network delay.
    // The first visible frame must start with the V, even if the SVG arrives late.
    await p.emulateMedia({ reducedMotion: "no-preference" });
    let release;
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    const signatureUrl = "**/signature.svg*";
    await p.route(signatureUrl, async (route) => {
      await pending;
      await route.fallback();
    });
    try {
      await p.goto(base, { waitUntil: "domcontentloaded" });
      const firstStroke = l(".trace path").first();
      const elapsed = await firstStroke.evaluate(async (el) => {
        const animation = await el.getAnimations()[0].ready;
        return animation.currentTime;
      });
      assert.equal(elapsed, 0);
    } finally {
      release();
      await p.unroute(signatureUrl);
    }
    await p.waitForFunction(() => document.querySelector(".trace path")?.getAnimations()[0]?.currentTime > 0);
    await p.evaluate(() => document.fonts.ready);
    const signature = l(".art img");
    assert.equal(await signature.evaluate((img) => getComputedStyle(img).opacity), "0");
    const position = await signature.boundingBox();
    await p.emulateMedia({ reducedMotion: "reduce" });
    await l(".trace").waitFor({ state: "detached" });
    assert.equal(await signature.evaluate((img) => getComputedStyle(img).opacity), "1");
    assert.deepEqual(await signature.boundingBox(), position);
    await verify("Delayed signature loading and switching to reduced motion");

    for (const lang of ["tr/", "", "fr/", "de/", "zh/", "ar/", "es/"]) {
      await p.goto(base + lang);
      await p.setViewportSize({ width: lang ? 375 : 1280, height: 850 });
      await l("#review-controls").waitFor();
      // Reduced motion starts with the complete signature and no timeline.
      const motion = l("#motion");
      const expectAction = async (action) => {
        assert.equal(await motion.getAttribute("data-action"), action);
        const label = await motion.getAttribute("data-" + action);
        assert(label);
        assert.equal(await motion.getAttribute("aria-label"), label);
      };
      await expectAction("replay");
      assert.equal(await count(".trace"), 0);
      assert(
        await l(".brand img, .art img").evaluateAll(
          (images) => images.length === 3 && images.every((img) => img.complete && img.naturalWidth > 0),
        ),
      );
      await click("#motion");
      await expectAction("pause");
      const pen = l(".trace path").last();
      await p.waitForFunction(() => document.querySelector(".trace path")?.getAnimations()[0]?.currentTime > 0);
      await click("#motion");
      await expectAction("resume");
      assert.equal(await pen.evaluate((el) => el.getAnimations()[0].playState), "paused");
      // A missing outline in the external SVG could otherwise leave an
      // empty animation while the static image still passes its load check.
      await p.waitForFunction(() => {
        const letters = [...document.querySelectorAll(".trace use")];
        return letters.length > 0 && letters.every((letter) => letter.getBBox().width > 0);
      });
      await click("#motion");
      await expectAction("pause");
      await l(".trace").waitFor({ state: "detached" });
      await expectAction("replay");
      await click(".language summary");
      await p.keyboard.press("Escape");
      if (lang) {
        await click(".menu");
        await click(".nav-links a:first-child");
      }
      await click("#copy-cli");
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), await txt("#start .command code"));
      const [picker] = await Promise.all([p.waitForEvent("filechooser"), click("#open-file")]);
      await picker.setFiles(file("data.json", data));
      await l("#checksum").waitFor();
      assert.equal(await txt("#fingerprint"), hash);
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
      assert.equal(out.file.lines, 1);
      assert.equal(out.file.json, "valid");
      assert.equal(out.file.json_type, "object");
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
      assert(await l(".example-dialog").isVisible());
      await p.keyboard.press("Escape");
      assert(await l(".example-dialog").isHidden());
      await click("#try-example");
      await click('[data-example="git"]');
      assert.equal(await txt("#changed-count"), "4");
      assert(await l("#example-notice").isVisible());
      assert(await l("#print-report").isHidden());
      const [cancelled] = await Promise.all([p.waitForEvent("filechooser"), click("#open-file")]);
      await cancelled.setFiles([]);
      assert.equal(await l("#mode-git").getAttribute("aria-pressed"), "true");
      assert.equal(await txt("#changed-count"), "4");
      const [selected] = await Promise.all([p.waitForEvent("filechooser"), click("#open-file")]);
      await selected.setFiles(file("data.json", data));
      await l("#checksum").waitFor();
      assert.equal(await l("#mode-single").getAttribute("aria-pressed"), "true");
      assert.equal(await txt("#fingerprint"), hash);
      await verify("Locale checks passed for " + (lang || "en"));
    }
    await p.goto(base + "tr/");
    await p.setViewportSize({ width: 390, height: 844 });
    const single = async (f) => {
      await upload("#single-file", f);
      await l("#checksum").waitFor();
      assert.equal(await txt(".file-name"), f.name);
      assert.equal(await txt("#fingerprint"), crypto.createHash("sha256").update(f.buffer).digest("hex"));
      assert(!(await txt("#review-result")).includes("Kontrol edilmedi"));
      assert.equal(await p.evaluate(() => document.activeElement.id), "result-title");
      assert.equal(await p.evaluate(() => document.body.scrollWidth), 390);
    };
    for (const [kind, status] of [
      ["json", "valid"],
      ["error", "invalid"],
    ]) {
      await click("#try-example");
      await click('[data-example="' + kind + '"]');
      await l("#checksum").waitFor();
      const demo = JSON.parse(await download("#save-report"));
      assert.equal(demo.example, true);
      assert.equal(demo.file.json, status);
      assert.equal(await txt("#result-title"), "Örnek rapor");
    }
    await p.goto(base + "tr/?example=pdf");
    await l("#checksum").waitFor();
    const sample = JSON.parse(await download("#save-report"));
    assert.equal(sample.example, true);
    assert.equal(sample.file.lines, 93);
    assert.equal(sample.file.pages, 6);
    assert.equal(await l("#single-file").inputValue(), "");
    // A label on every other column fits the Turkish page names. Check the
    // actual glyph bounds so that fractional index rounding cannot overlap them.
    await single(pdfFile(Array(14).fill(2)));
    await p.emulateMedia({ media: "print" });
    await p.evaluate(() => document.fonts.ready);
    assert(
      await l(".print-chart svg").evaluate((svg) => {
        const labels = Array.from(svg.querySelectorAll("text:nth-of-type(odd)"), (node) => node.getBBox());
        return (
          labels.length >= 2 &&
          labels.every(
            (box, i) =>
              box.x >= 0 &&
              box.x + box.width <= svg.viewBox.baseVal.width &&
              (i === 0 || labels[i - 1].x + labels[i - 1].width < box.x),
          )
        );
      }),
    );
    await p.emulateMedia({ media: "screen" });
    const pages = [15, 21, 11, 0, 13, 27, 6];
    await single(pdfFile(pages));
    assert.equal(await txt(".measure-lines dd"), "≈ 93");
    assert.equal(await txt(".measure-json dd"), "JSON değil");
    assert.equal(await txt(".measure-pages dd"), "7");
    assert.equal(await count(".page-preview rect"), pages.length);
    await fill("#expected", "excluded-from-print");
    await p.evaluate(() => {
      window.print = () => {
        window.printRequested = true;
      };
    });
    await click("#print-report");
    assert(await p.evaluate(() => window.printRequested));
    await p.emulateMedia({ media: "print" });
    assert(await l(".print-masthead img").isVisible());
    assert(await l(".print-chart").isVisible());
    assert.equal(await count(".print-chart text"), 2 * pages.length);
    assert(await l("#fingerprint").isVisible());
    assert(await l("#expected").isHidden());
    assert(await l(".hero").isHidden());
    assert(await l("#start").isHidden());
    assert(!(await l("body").innerText()).includes("excluded-from-print"));
    await p.emulateMedia({ media: "screen" });
    assert(await l(".print-chart").isHidden());
    await fill("#expected", "");
    await click(".distribution summary");
    await l(".distribution li:first-child").waitFor();
    assert.deepEqual((await l(".distribution li bdi").allTextContents()).map(Number), pages);
    const exported = JSON.parse(await download("#save-report"));
    assert.equal(exported.schema_version, "verify-single-2");
    assert.equal(exported.example, false);
    assert.equal(await txt("#result-title"), "Dosya raporu");
    assert.equal(exported.file.pdf_status, "ok");
    assert.equal(exported.file.pages_with_text, 6);
    assert.equal(exported.file.lines_approximate, true);
    assert((await txt(".distribution p")).includes("6 / 7"));
    assert.deepEqual(exported.file.page_lines, pages);
    assert.equal(exported.file.lines, 93);
    assert.equal(exported.file.json, "not_json");
    assert(!JSON.stringify(exported).includes("Private sample"));
    const plain = await download("#save-readable-report");
    assert(plain.includes("Satır sayısı: ≈ 93"));
    assert(plain.includes("JSON biçimi: JSON değil"));
    assert(plain.includes(pages.join(", ")));
    assert(!plain.includes("Private sample"));

    const [chooser] = await Promise.all([p.waitForEvent("filechooser"), click("#new-file")]);
    await chooser.setFiles(pdfFile([0]));
    await l(".pdf-note").waitFor();
    assert.equal(await txt(".measure-lines dd"), "Metin yok");
    assert((await txt(".pdf-note")).includes("OCR"));
    assert.equal(await count(".distribution"), 0);
    assert.equal(JSON.parse(await download("#save-report")).file.lines, null);
    await single(file("broken.pdf", "%PDF-1.4\ninvalid\n%%EOF"));
    assert.equal(await txt(".measure-lines dd"), "Okunamadı");
    await single(pdfFile(new Array(1001).fill(0)));
    assert.equal(await txt(".measure-lines dd"), "Sınır aşıldı");
    assert.equal(JSON.parse(await download("#save-report")).file.lines, null);
    // Cancel on the first progress notification, independent of CPU speed.
    await p.evaluate(() => {
      const progress = document.getElementById("progress");
      const observer = new MutationObserver(() => {
        if (!progress.hidden) {
          observer.disconnect();
          document.getElementById("clear-review").click();
        }
      });
      observer.observe(progress, { attributes: true, attributeFilter: ["hidden"] });
    });
    await upload("#single-file", pdfFile([10, 20, 30]));
    await p.waitForFunction(() =>
      document.getElementById("review-message").textContent.includes("iptal edildi"),
    );
    assert(await l("#progress").isHidden());
    assert(await l("#review-result").isHidden());
    assert.equal(await l("#single-file").inputValue(), "");
    assert(await l("#single-file").isEnabled());
    await single(file("settings.json", '{\n"key": "unexported",\n}'));
    assert.equal(await txt(".measure-lines dd"), "3");
    assert((await txt(".measure-json dd")).includes("Geçersiz"));
    assert.equal(await txt(".measure-json small"), "Satır 3, sütun 1");
    assert((await txt(".review-finding p")).includes("virgül"));
    const err = JSON.parse(await download("#save-report"));
    assert.deepEqual(err.file.json_error, { line: 3, column: 1, code: "trailing_comma" });
    assert(!JSON.stringify(err).includes("unexported"));
    await single(file("records.txt", '["' + "a".repeat(4 * 1024 * 1024) + '",\r\n12]\n'));
    const large = JSON.parse(await download("#save-report"));
    assert.equal(large.file.lines, 2);
    assert.equal(large.file.json, "valid");
    assert.equal(large.file.json_type, "array");
    assert.equal(await txt(".measure-json small"), "Dizi");
    assert.equal(await count(".review-finding"), 0);
    await click("#clear-review");
    assert.equal(await txt("#fingerprint"), "");
    assert.equal(await count(".file-name"), 0);
    assert(await l("#single-file").isVisible());
    await verify(
      "Mobile PDF, per-page counts, reader errors, JSON diagnostics, large text worker, TXT and JSON downloads",
    );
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
    assert.equal(await txt(".file-name"), "drop.txt");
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
