// Yayından önceki gözle kontrol: imza yeniden yazılırken görünüyor mu, sayfa taşıyor mu, hata var mı.
const pw = require("playwright"), fs = require("fs");
const BASE = process.env.BASE;
(async () => {
  let base = BASE, server;
  if (!base) { server = await require("../tests/site-server.cjs").serve(); base = server.base; }
  fs.mkdirSync("cikti", { recursive: true });
  let bad = 0;
  for (const engine of ["chromium", "webkit"]) {
    const browser = await pw[engine].launch();
    for (const [name, opts] of [["telefon", { ...pw.devices["iPhone 13"] }], ["bilgisayar", { viewport: { width: 1440, height: 900 } }]]) {
      delete opts.defaultBrowserType;
      const context = await browser.newContext(opts), page = await context.newPage(), log = [];
      page.on("pageerror", (e) => log.push("hata: " + e.message));
      page.on("console", (m) => m.type() === "error" && log.push("konsol: " + m.text().slice(0, 200)));
      page.on("response", (r) => r.status() >= 400 && log.push(r.status() + " " + r.url()));
      for (const path of ["/", "/tr/", "/de/", "/fr/", "/es/", "/zh/", "/ar/"]) {
        await page.goto(base + path, { waitUntil: "load" });
        await page.waitForTimeout(300);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (over > 0) { bad++; console.log("TASMA", engine, name, path, over); }
      }
      await page.goto(base + "/tr/", { waitUntil: "load" });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `cikti/${engine}-${name}-ana.png` });
      const art = page.locator(".art"); await art.scrollIntoViewIfNeeded(); await page.waitForTimeout(4000);
      const light = async (file) => {
        const box = await art.boundingBox();
        const shot = await page.screenshot({ path: file, clip: { x: Math.max(0, box.x), y: box.y, width: Math.min(box.width, page.viewportSize().width - box.x), height: box.height } });
        return page.evaluate(() => 0).then(() => shot.length);
      };
      await light(`cikti/${engine}-${name}-imza-once.png`);
      await page.locator("#motion").click();
      for (const [i, wait] of [[1, 250], [2, 500], [3, 700], [4, 2500]]) {
        await page.waitForTimeout(wait);
        const state = await page.evaluate(() => ({ iz: +getComputedStyle(document.querySelector(".art img")).opacity, gorunur: getComputedStyle(document.querySelector(".art img")).visibility, harf: document.querySelector(".art .trace") ? getComputedStyle(document.querySelector(".art .trace")).fill : null }));
        await light(`cikti/${engine}-${name}-imza-${i}.png`);
        if (state.gorunur !== "visible" || state.iz < 0.1) bad++;
        console.log(engine, name, "kare", i, JSON.stringify(state));
      }
      console.log(engine, name, "kayit:", log.length ? [...new Set(log)].join(" | ") : "temiz");
      if (log.length) bad++;
      await context.close();
    }
    await browser.close();
  }
  await server?.close();
  console.log(bad ? `${bad} sorun` : "sorun yok");
  process.exitCode = bad ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
