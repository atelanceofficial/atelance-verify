const { chromium, webkit, devices } = require("playwright");
const S = "https://verify.atelance.com";
(async () => {
  for (const [ad, motor, secenek] of [["chromium masaustu", chromium, { viewport: { width: 1440, height: 900 } }], ["webkit iPhone", webkit, devices["iPhone 13"]]]) {
    const t = await motor.launch(); 
    for (const yol of ["/", "/tr/", "/de/", "/es/", "/fr/", "/ar/", "/zh/"]) {
      const c = await t.newContext(secenek), p = await c.newPage(), hata = [];
      p.on("console", (m) => m.type() === "error" && hata.push(m.text().slice(0, 160)));
      p.on("pageerror", (e) => hata.push("PAGE " + String(e).slice(0, 160)));
      p.on("response", (r) => r.status() >= 400 && hata.push(r.status() + " " + r.url()));
      const b = Date.now();
      try {
        await p.goto(S + yol, { waitUntil: "load" }); await p.waitForTimeout(1500);
        const d = await p.evaluate(() => ({ surum: /2\.0\.0/.test(document.body.innerText), dugme: [...document.querySelectorAll("button")].length, tasma: document.documentElement.scrollWidth - innerWidth, font: [...document.fonts].filter((f) => f.status === "loaded").length }));
        console.log(ad, yol, JSON.stringify(d), Date.now() - b, "ms", hata.length ? hata : "hata yok");
        if (yol === "/tr/") {
          for (const o of ["verify", "compare"]) {
            await p.goto(S + yol + "?example=" + o); await p.waitForTimeout(6000);
            console.log("  ornek", o, "=>", JSON.stringify((await p.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 420)));
          }
          await p.goto(S + yol + "?example=verify"); await p.waitForTimeout(4000);
          const v = await p.locator("input[type=text], textarea, input:not([type])").evaluateAll((l) => l.map((x) => x.id + ":" + x.value.length));
          console.log("  alanlar", v);
          await p.goto(S + yol); 
          await p.locator("input[type=file]").first().setInputFiles({ name: "deneme.txt", mimeType: "text/plain", buffer: Buffer.from("abc") });
          await p.waitForTimeout(3000);
          const m = await p.locator("main").innerText();
          console.log("  kendi dosyam abc sha256 dogru:", /ba7816bf/i.test(m.replace(/\s+/g, "")), JSON.stringify(m.replace(/\s+/g, " ").slice(0, 200)));
        }
      } catch (e) { console.log(ad, yol, "BASARISIZ", String(e).slice(0, 300), hata); }
      await c.close();
    }
    await t.close();
  }
})();
