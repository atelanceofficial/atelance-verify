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
    // Cancel on the first progress notification, independent of CPU speed.
    const cancelOnProgress = () =>
      p.evaluate(() => {
        const progress = document.getElementById("progress");
        const observer = new MutationObserver(() => {
          if (!progress.hidden) {
            observer.disconnect();
            document.getElementById("clear-review").click();
          }
        });
        observer.observe(progress, { attributes: true, attributeFilter: ["hidden"] });
      });

    // Two renamed documents follow the same path as local examples. Neither
    // report downloads nor the print layout include the displayed excerpts.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(base + "tr/?example=compare&campaign=other#review");
    await l(".version-edit").first().waitFor();
    assert.equal(await count(".version-edit"), 4);
    assert.deepEqual(await l(".version-delta").allTextContents(), ["+8.000 TL", "+7 gün"]);
    assert.match(await txt(".version-edits"), /Sayfa 2/);
    assert.equal(await count('.language-menu a[href$="?example=compare"]'), 7);
    await click(".version-link button");
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), base + "tr/?example=compare");
    await click('.version-filters [data-kind="changed"]');
    assert.equal(await count(".version-edit"), 2);
    await fill(".version-search input", "Teslim");
    assert.equal(await count(".version-edit"), 1);
    await fill(".version-search input", "absent");
    assert(await l(".version-empty").isVisible());
    const comparison = JSON.parse(await download("#save-report"));
    assert.equal(comparison.schema_version, "verify-pair-1");
    assert.equal(comparison.example, true);
    assert.deepEqual(comparison.comparison.counts, { changed: 2, added: 1, removed: 1 });
    assert.equal(comparison.comparison.before.lines, 11);
    assert.equal(comparison.comparison.before.pages, 2);
    assert(!JSON.stringify(comparison).includes("Kargo"));
    await click(".version-reset");
    assert.equal(new URL(p.url()).search, "?campaign=other");
    assert.equal(await count('.language-menu a[href*="example="]'), 0);
    assert.equal(await count("#version-heading"), 0);
    await click("#version-paste");
    await click("#version-sample");
    await l(".version-edit").first().waitFor();
    assert.match(await txt(".version-edits"), /\$\.order\.total/);
    assert(!JSON.stringify(await download("#save-report")).includes("order.total"));
    assert.equal(new URL(p.url()).searchParams.get("example"), "fields");
    await click(".version-reset");
    await fill("#text-old", '{\n  "qty": 1,\n}');
    await l('#text-old-metrics[data-status="invalid"]').waitFor();
    assert.match(await txt("#text-old-metrics"), /Geçersiz/);
    await fill("#text-old", '{\n "private_key": "secret one",\n "qty": 1\n}');
    await fill("#text-new", '{"qty":3,"private_key":"secret two"}');
    await l('#text-old-metrics[data-status="valid"]').waitFor();
    assert.match(await txt("#text-old-metrics"), /Satır sayısı 4/);
    await click("#version-swap");
    assert.match(await l("#text-old").inputValue(), /secret two/);
    await click("#run-review");
    await l(".version-edit").first().waitFor();
    assert.equal(await txt(".version-delta"), "-2");
    assert.equal(await count(".version-link"), 0);
    assert.equal(await l("#checksum").isVisible(), false);
    assert.equal(new URL(p.url()).searchParams.get("example"), null);
    const fields = JSON.parse(await download("#save-report"));
    assert.equal(fields.example, false);
    assert.equal(fields.comparison.method, "json");
    assert.equal(fields.comparison.before.json_type, "object");
    assert.equal(fields.comparison.after.lines, 4);
    for (const report of [JSON.stringify(fields), await download("#save-readable-report")]) {
      assert.doesNotMatch(report, /private_key|secret/);
      assert(report.includes(fields.comparison.after.sha256));
    }
    await click(".version-digests summary");
    await l(".version-digests button").first().click();
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), fields.comparison.before.sha256);
    await p.emulateMedia({ media: "print" });
    const print = await l("body").innerText();
    assert.doesNotMatch(print, /private_key|secret|Yeni karşılaştırma/);
    assert(print.includes(fields.comparison.before.sha256));
    assert(print.includes(fields.comparison.after.sha256));
    assert.match(print, /Değişen 2/);
    await p.emulateMedia({ media: "screen" });
    await click(".version-reset");
    assert.match(await l("#text-old").inputValue(), /secret two/);
    await fill("#text-old", Array.from({ length: 25 }, (_, i) => "before" + i).join("\n"));
    await fill("#text-new", Array.from({ length: 25 }, (_, i) => "<img>" + i).join("\n"));
    await click("#run-review");
    await l(".version-pages").waitFor();
    assert.equal(await count(".version-edit"), 10);
    assert.equal(await count(".version-value img"), 0);
    await click(".version-pages button:last-child");
    assert.match(await txt(".version-pages output"), /11–20/);
    await fill(".version-search input", "before24");
    assert.equal(await count(".version-edit"), 1);
    assert(await l(".version-pages").isHidden());
    await click("#clear-review");
    assert.equal(await l("#text-old").inputValue(), "");
    assert.equal(await l("#text-new").inputValue(), "");
    assert.equal(await count(".version-edit"), 0);

    await click("#version-files");
    await upload("#files-old", file("large.json", '[\n"' + "z".repeat(1048576) + '"\n]'));
    await upload("#files-new", file("small.json", "[]"));
    await p.evaluate(() => {
      const selected = document.querySelector("#files-old").files[0];
      selected.arrayBuffer = async () => {
        delete selected.arrayBuffer;
        throw new DOMException("File changed", "NotReadableError");
      };
    });
    await click("#run-review");
    await l('#review-message[data-error="true"]').waitFor();
    assert.match(await txt("#review-message"), /Sürümlerden biri okunamadı/);
    assert(await l("#run-review").isEnabled());
    await click("#run-review");
    await l(".version-files").waitFor();
    const largePair = JSON.parse(await download("#save-report")).comparison;
    assert.equal(largePair.reason, "limit");
    assert.equal(largePair.before.lines, 3);
    assert.equal(largePair.before.json, "valid");
    assert.equal(largePair.before.json_type, "array");
    assert.equal(largePair.before.format, "UTF-8");
    await click("#clear-review");
    const older = { ...pdfFile([1, 0, 3]), name: "v1.pdf" };
    const newer = { ...pdfFile([1, 0, 4]), name: "v2.pdf" };
    await upload("#files-old", older);
    await upload("#files-new", newer);
    await click("#version-swap");
    assert.match(await txt("#files-old-feedback"), /v2\.pdf/);
    await cancelOnProgress();
    await click("#run-review");
    await p.waitForFunction(() =>
      document.getElementById("review-message").textContent.includes("iptal edildi"),
    );
    assert(await l("#review-result").isHidden());
    assert(await l("#progress").isHidden());
    assert(await l("#run-review").isEnabled());
    await click("#run-review");
    await l(".version-alert").waitFor();
    assert.match(await txt(".version-edits"), /Sayfa 3/);
    assert.match(await txt(".version-edits"), /Private sample Second run/);
    const custom = JSON.parse(await download("#save-report"));
    assert.equal(custom.comparison.reason, "partial");
    assert.equal(custom.comparison.counts.removed, 1);
    assert(!JSON.stringify(custom).includes("Private sample"));
    await click("#clear-review");
    await click("#mode-single");
    await upload("#single-file", file("A.txt", "one"));
    await l("#compare-with").waitFor();
    const second = async (value) => {
      const [picker] = await Promise.all([p.waitForEvent("filechooser"), click("#compare-with")]);
      await picker.setFiles(value);
    };
    await second([]);
    assert.equal(await txt(".file-name"), "A.txt");
    await second(file("B.txt", "two"));
    await l(".version-edit").waitFor();
    assert.deepEqual(await l(".version-file > bdi").allTextContents(), ["A.txt", "B.txt"]);
    await click("#mode-git");
    assert.equal(await count("#version-heading"), 0);
    assert.equal(await count(".version-edit"), 0);
    await verify("Deep links, PDF and JSON comparisons, filters, paste, swapping, paging, private exports");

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
    const pdfNote = "Satır sayısı yaklaşıktır. Görsellerdeki yazılar hesaba katılmaz.";
    assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "light");
    assert((await l(".print-note").innerText()).includes(pdfNote));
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
    assert((await txt(".distribution p")).includes(pdfNote));
    assert.deepEqual(exported.file.page_lines, pages);
    assert.equal(exported.file.lines, 93);
    assert.equal(exported.file.json, "not_json");
    assert(!JSON.stringify(exported).includes("Private sample"));
    const plain = await download("#save-readable-report");
    assert(plain.includes("Satır sayısı: ≈ 93"));
    assert(plain.includes(pdfNote));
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
    await cancelOnProgress();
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
    // Build the File in the browser. Reuse one Blob to avoid transferring
    // a whole 65 MiB fixture over the automation protocol.
    for (const id of ["#single-file", "#files-old", "#files-new"]) {
      assert.equal(await l(id).getAttribute("accept"), null);
    }
    const pickBinary = () =>
      l("#single-file").evaluate((input) => {
        const part = new Blob([new Uint8Array(1024 * 1024)]);
        const transfer = new DataTransfer();
        transfer.items.add(new File(Array(65).fill(part), "uzantısız", { type: "image/jpeg" }));
        input.files = transfer.files;
        input.dispatchEvent(new Event("change"));
      });
    await cancelOnProgress();
    await pickBinary();
    await p.waitForFunction(() =>
      document.getElementById("review-message").textContent.includes("iptal edildi"),
    );
    assert(await l("#review-result").isHidden());
    assert(await l("#progress").isHidden());
    await pickBinary();
    await l("#checksum").waitFor();
    const streamed = JSON.parse(await download("#save-report")).file;
    const expectedHash = crypto.createHash("sha256");
    const block = Buffer.alloc(1024 * 1024);
    for (let i = 0; i < 65; i++) expectedHash.update(block);
    assert.equal(streamed.sha256, expectedHash.digest("hex"));
    assert.equal(streamed.streamed, true);
    assert.equal(streamed.name, "uzantısız");
    assert.equal(streamed.size, 65 * block.length);
    assert.equal(streamed.format, "unknown");
    assert.equal(streamed.lines, null);
    assert((await txt(".file-meta")).includes("İkili dosya"));
    await click("#clear-review");
    await verify("Extensionless 65 MiB file, streaming worker, cancellation and independent checksum");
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
