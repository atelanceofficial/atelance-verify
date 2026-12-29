const pw = require("playwright"), { serve } = require("../tests/site-server.cjs");
const strip = process.env.STRIP;
(async () => {
  const server = await serve();
  const runs = [["chromium", {}, null], ["chromium", { args: ["--disable-3d-apis"] }, null], ["chromium", {}, "connection-allowlist"], ["chromium", {}, "sw"], ["chromium", { channel: "chrome" }, null], ["webkit", {}, null]];
  for (const [engine, opts, without] of runs) {
    let browser; try { browser = await pw[engine].launch(opts); } catch (e) { console.log(engine, JSON.stringify(opts), "acilmadi", e.message.slice(0, 100)); continue; }
    const context = await browser.newContext({ serviceWorkers: without === "sw" ? "block" : "allow" }), page = await context.newPage(), open = new Map(), log = [], began = Date.now();
    page.on("request", (r) => open.set(r.url(), r.resourceType())); page.on("requestfinished", (r) => open.delete(r.url()));
    page.on("requestfailed", (r) => { open.delete(r.url()); log.push("FAIL " + r.url().slice(-50) + " " + r.failure()?.errorText); });
    page.on("pageerror", (e) => log.push("PE " + e.message)); page.on("console", (m) => log.push(m.type() + " " + m.text().slice(0, 160)));
    if (without === "connection-allowlist") await page.route("**/*", async (route) => { const r = await route.fetch(), h = r.headers(); delete h["connection-allowlist"]; await route.fulfill({ response: r, headers: h }); });
    const out = [];
    for (const path of ["/", "/tr/"]) {
      const t = Date.now();
      const how = await page.goto(server.base + path, { waitUntil: "load", timeout: 12000 }).then(() => "yuklendi", (e) => "TAKILDI");
      const alive = await Promise.race([page.evaluate(() => ({ s: document.readyState, seal: [...document.querySelectorAll("canvas")].length })).catch((e) => e.message.slice(0, 60)), new Promise((d) => setTimeout(() => d("SAYFA CEVAP VERMIYOR"), 4000))]);
      out.push(`${path} ${how} ${Date.now() - t}ms ${JSON.stringify(alive)}`);
    }
    console.log(`\n${engine} ${browser.version()} ${JSON.stringify(opts)} -${without}`); console.log(out.join("\n")); console.log("bekleyen:", [...open].map(([u, k]) => k + " " + u.slice(-60)).join(", ") || "yok"); console.log([...new Set(log)].slice(0, 12).join("\n"));
    await Promise.race([browser.close(), new Promise((d) => setTimeout(d, 5000))]);
  }
  process.exit(0);
})();
