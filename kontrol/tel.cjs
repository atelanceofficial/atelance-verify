const pw = require("playwright"), crypto = require("crypto"), { serve } = require("../tests/site-server.cjs");
(async () => {
  const server = await serve(), hash = (t) => crypto.createHash("sha256").update(t).digest("hex");
  for (const channel of [undefined, "chrome"]) {
    const browser = await pw.chromium.launch({ channel });
    for (const motion of ["no-preference", "reduce"]) for (let n = 0; n < 3; n++) {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: motion }), p = await c.newPage();
      await p.goto(server.base + "/tr/"); await p.setInputFiles("input[type=file]", { name: "bir.txt", mimeType: "text/plain", buffer: Buffer.from("1\n") }).catch((e) => console.log(e.message.slice(0, 80)));
      await p.waitForSelector("#result-title"); await p.waitForTimeout(800);
      const out = [];
      for (const v of [hash("1\n"), hash("2")]) {
        await p.locator("#expected").evaluate((f) => f.scrollIntoView({ block: "start", behavior: "instant" }));
        await p.click("#expected"); await p.locator("#expected").fill(v);
        const seen = []; for (const w of [300, 700, 1000, 2000]) { await p.waitForTimeout(w); seen.push(await p.evaluate(() => Math.round(document.getElementById("result-title").getBoundingClientRect().top))); }
        out.push(seen.join(">"));
      }
      console.log(browser.version(), motion, n, out.join("  |  "), await p.evaluate(() => [scrollY, visualViewport.offsetTop, visualViewport.height, innerHeight].join(",")));
      await c.close();
    }
    await browser.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
