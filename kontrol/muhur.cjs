// Gerçek çizim: kaydırırken ve dururken mühür, eski (922b5ec) ve yeni kodla.
const pw = require("playwright"), { serve } = require("../tests/site-server.cjs");
const motor = process.argv[2];
(async () => {
  const s = process.env.BASE ? { base: process.env.BASE, close() {} } : await serve(), t = await pw[motor].launch(motor === "chromium" ? { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } : {});
  const secenek = { ...pw.devices["iPhone 13"] }; delete secenek.defaultBrowserType;
  const p = await (await t.newContext(secenek)).newPage(); p.setDefaultTimeout(400000);
  p.on("pageerror", (e) => console.log("HATA", e.message));
  await p.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype, g = P.getParameter; P.getParameter = function (n) { const v = g.call(this, n); if (n === this.RENDERER) { window.adi = v; return "A card"; } return v; };
    const c = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { const x = c.call(this, k, k === "webgl2" ? { ...o, failIfMajorPerformanceCaveat: false } : o); if (k === "webgl2") window.gl2 = !!x; return x; };
    const f = P.fenceSync, y = P.getSyncParameter; let ilk = 0; // yalnızca açılıştaki hız sınavı geçilsin
    P.getSyncParameter = function (...a) { return ilk < 8 ? (ilk++, this.SIGNALED) : y.apply(this, a); };
    const now = performance.now.bind(performance); window.requestAnimationFrame = (h) => setTimeout(() => h(now()), 33 - (now() % 33));
  });
  await p.goto(s.base + "/tr/"); 
  const son = Date.now(); let canli = false;
  while (Date.now() - son < 240000 && !(canli = await p.evaluate(() => document.querySelector("#hero-seal")?.dataset.seal === "live"))) await p.waitForTimeout(1000);
  console.log(motor, "canli", canli, Math.round((Date.now() - son) / 1000), "sn", JSON.stringify(await p.evaluate(() => [window.gl2, window.adi])));
  if (canli) {
    const r = await p.evaluate(async () => {
      const h = document.querySelector("#hero-seal"), c = h.querySelector("canvas"), bekle = (m) => new Promise((d) => setTimeout(d, m)), en = [], al = () => { const k = document.createElement("canvas"); k.width = k.height = 340; const g = k.getContext("2d"), o = c.width / h.clientWidth; g.fillRect(0, 0, 340, 340); g.drawImage(c, c.width * 0.5, 0, c.width / 3, c.width / 3, 0, 0, 340, 340); return k.toDataURL("image/jpeg", 0.85).split(",")[1]; };
      h.scrollIntoView({ block: "center" }); await bekle(6000); const y = scrollY; let orta;
      const b = performance.now(); for (let i = 0; performance.now() - b < 12000; i++) { scrollTo(0, y + 200 * Math.sin(i / 10)); await bekle(16); if (en.at(-1) !== c.width) en.push(c.width); if (!orta && performance.now() - b > 9000) orta = al(); }
      scrollTo(0, y); await bekle(9000); return { en, tam: h.clientWidth * 2, orta, dur: al() };
    });
    console.log(motor, "genislikler", r.en, "tam", r.tam);
    for (const k of ["orta", "dur"]) for (let i = 0; i < r[k].length; i += 3000) console.log(`IMG ${motor}-${process.argv[3]}-${k} ${r[k].slice(i, i + 3000)}`);
  }
  await t.close(); await s.close();
})().catch((e) => { console.log("OLMADI", String(e).slice(0, 400)); process.exit(0); });
