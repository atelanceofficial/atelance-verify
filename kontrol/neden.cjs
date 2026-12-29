const pw = require("playwright"), path = require("path"), { serve } = require("../tests/site-server.cjs");
const [mode, channel] = (process.env.MOD || "duz").split("+");
(async () => {
  const args = mode === "no3d" ? ["--disable-3d-apis"] : mode === "nogpu" ? ["--disable-gpu"] : [];
  const server = await serve();
  const browser = await pw.chromium.launch({ args, ...(channel && { channel }) });
  let stuck = 0;
  for (let n = 0; n < 5; n++) {
    const context = await browser.newContext(), page = await context.newPage(), cdp = await context.newCDPSession(page);
    if (mode === "nogl") await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...r) { return /webgl/.test(k) ? null : g.call(this, k, ...r); }; const o = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (k, ...r) { return /webgl/.test(k) ? null : o.call(this, k, ...r); }; });
    await cdp.send("Debugger.enable").catch(() => {});
    const stack = new Promise((done) => cdp.on("Debugger.paused", (e) => done(e.callFrames.slice(0, 6).map((f) => `${f.functionName || "?"} ${f.url.split("/").pop()}:${f.location.lineNumber + 1}`).join(" < "))));
    const began = Date.now(), how = await page.goto(server.base + "/tr/", { waitUntil: "load", timeout: 10000 }).then(() => "yuklendi", () => "TAKILDI");
    const loaded = Date.now() - began; let worst = 0, dead = how !== "yuklendi", where = "";
    while (!dead && Date.now() - began < 7000) {
      const t = Date.now(), ok = await Promise.race([page.evaluate(() => 1).then(() => true, () => true), new Promise((d) => setTimeout(() => d(false), 6000))]);
      worst = Math.max(worst, Date.now() - t); if (!ok) dead = true; await new Promise((d) => setTimeout(d, 100));
    }
    if (dead) { stuck++; cdp.send("Debugger.pause").catch(() => {}); where = await Promise.race([stack, new Promise((d) => setTimeout(() => d("JS degil, sayfa disinda"), 3000))]); }
    console.log(process.env.MOD, n, how, loaded + "ms", "en uzun bekleme", worst + "ms", dead ? "KILITLI: " + where : "");
    await Promise.race([context.close(), new Promise((d) => setTimeout(d, 3000))]);
  }
  console.log("SONUC", process.env.MOD, browser.version(), `${stuck}/5 kilitlendi`);
  process.exit(0);
})();
