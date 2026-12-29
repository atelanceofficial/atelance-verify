#!/usr/bin/env node
/*
 * Draws the picture that a shared link shows: one per language, from the words, the fonts and the seal of the site.
 * For the languages with a user guide it also takes pictures of two example reports.
 *
 *   node src/cards.mjs            all languages
 *   node src/cards.mjs tr de      only these
 *
 * It needs Playwright with Chromium, like the browser test. Run it when a headline or a report changes:
 * src/cards.json remembers the words in every picture. The build stops when a headline has changed,
 * the browser test when a report has.
 */
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { html, raw, rich } from "./html.mjs";
import { brand, picture } from "./page.mjs";

const require = createRequire(import.meta.url), { chromium } = require("playwright"), { serve } = require("../tests/site-server.cjs");
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), json = async (path) => JSON.parse(await readFile(file(path), "utf8"));
const WIDTH = 1200, HEIGHT = 630;
/** The largest size of a headline, and the width it may take without touching the seal. */
const LARGEST = { zh: 88, ar: 112 }, ROOM = 545;

/** The user guides show these two reports, down to the end of the part named here. */
const GUIDES = ["en", "tr"], REPORTS = { verify: ".digest", compare: ".differences" }, PAGE = 1240, SHOWN = 1640, EDGE = 44;

const STYLE = `
  body { position: relative; min-width: 0; width: ${WIDTH}px; height: ${HEIGHT}px; min-height: 0; overflow: hidden; }
  .brand, h1, .address { position: absolute; left: 72px; margin: 0; }
  .seal { position: absolute; top: 55px; right: 48px; width: 520px; height: 520px; }
  [dir="rtl"] :is(.brand, h1, .address) { left: auto; right: 72px; }
  [dir="rtl"] .seal { right: auto; left: 48px; }
  .brand { top: 60px; gap: 15px; min-height: 0; font-size: 33px; }
  .mark { width: 53px; height: 38px; }
  h1 { bottom: 120px; width: max-content; line-height: 1.02; }
  :lang(ar) h1 { bottom: 114px; line-height: 1.3; }
  .address { bottom: 62px; font-size: 25px; line-height: 1; color: var(--soft); }
`;

const card = ({ site, locale, t }) => html`<!doctype html>
<html lang="${locale.tag}" dir="${locale.dir}">
  <head><meta charset="utf-8"><link rel="stylesheet" href="/style.css"><style>${raw(STYLE)}</style></head>
  <body>
    <img class="seal" src="/seal.avif" alt="">
    ${brand(locale)}
    <h1>${rich(t.hero.title)}</h1>
    <p class="address" dir="ltr">${new URL(site.origin).host}</p>
  </body>
</html>`;

const site = await json("site.json"), wanted = process.argv.slice(2);
const locales = await Promise.all(site.locales.filter(({ code }) => !wanted.length || wanted.includes(code)).map(async (locale) => ({ ...locale, copy: await json(`content/${locale.code}.json`) })));
const words = await json("cards.json").catch(() => ({})), pages = new Map(locales.map((locale) => [`/card/${locale.code}`, String(card({ site, locale, t: locale.copy }))]));
const { base, close } = await serve({
  extra({ url }, response) {
    if (!pages.has(url)) return false;
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(pages.get(url));
    return true;
  },
});
const browser = await chromium.launch();
/** Everything is drawn at twice its size and then reduced, so that hairlines stay even. */
const reduce = async (page, shot, width, height, quality) => Buffer.from(await page.evaluate(async ({ shot, width, height, quality }) => {
  const drawn = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob(), { resizeWidth: width, resizeHeight: height, resizeQuality: "high" });
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d").drawImage(drawn, 0, 0);
  return canvas.toDataURL("image/jpeg", quality).split(",")[1];
}, { shot: shot.toString("base64"), width, height, quality }), "base64");
const kilobytes = (data) => `${(data.length / 1024).toFixed(0)} KB`;
try {
  await Promise.all(locales.map(async (locale) => {
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2 });
    await page.goto(`${base}/card/${locale.code}`);
    const size = await page.evaluate(async ([largest, room]) => {
      await document.fonts.ready;
      await document.querySelector(".seal").decode();
      const title = document.querySelector("h1");
      let size = largest + 1;
      do title.style.fontSize = `${--size}px`; while (title.offsetWidth > room);
      return size;
    }, [LARGEST[locale.code] || 100, ROOM]);
    const data = await reduce(page, await page.screenshot(), WIDTH, HEIGHT, 0.9);
    await writeFile(file(`../site${picture(locale)}`), data);
    words[locale.code] = locale.copy.hero.title;
    console.log(`${picture(locale)}  ${kilobytes(data)}, headline at ${size} px`);
    await page.close();
  }));
  const canvas = await browser.newPage();
  await Promise.all(locales.filter(({ code }) => GUIDES.includes(code)).flatMap((locale) => Object.entries(REPORTS).map(async ([name, end]) => {
    const page = await browser.newPage({ viewport: { width: PAGE, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
    // A picture has time. With a card that answers at once and a clock that runs slowly, every computer is quick enough for WebGL.
    await page.addInitScript(() => {
      const now = performance.now.bind(performance);
      performance.now = () => now() / 100;
      WebGL2RenderingContext.prototype.getSyncParameter = () => WebGL2RenderingContext.SIGNALED;
    });
    await page.goto(`${base}${locale.path}?example=${name}`);
    const [top, bottom, text] = await page.waitForSelector(`.report ${end}`).then((last) => last.evaluate(async (node) => {
      await document.fonts.ready;
      const report = document.querySelector(".report-body"), seals = report.querySelectorAll(".seal, .tally");
      // the digits around a seal are no words
      for (const seal of seals) seal.hidden = true;
      const text = report.innerText;
      for (const seal of seals) seal.hidden = false;
      // whatever comes after the last part would be cut in half by the edge of the picture
      for (let one = node; one !== report; one = one.parentElement) for (let next = one; (next = next.nextElementSibling); ) if (!next.matches(".side")) next.style.visibility = "hidden";
      return [report.getBoundingClientRect().top + scrollY, node.getBoundingClientRect().bottom + scrollY, text];
    }));
    await page.waitForFunction(() => {
      const places = [...document.querySelectorAll(".report-body :is(.version .seal, .half.actual)")].filter((place) => place.checkVisibility());
      return places.length > 0 && places.every((place) => place.dataset.seal === "live");
    });
    await page.waitForTimeout(1500); // until the seals are drawn in full
    const height = Math.round(bottom - top + 2 * EDGE), shot = await page.screenshot({ fullPage: true, clip: { x: 0, y: Math.round(top - EDGE), width: PAGE, height } });
    const data = await reduce(canvas, shot, SHOWN, Math.round((height * SHOWN) / PAGE), 0.88), to = `examples/${name}-${locale.code}.jpg`;
    await writeFile(file(`../${to}`), data);
    words[`${name}-${locale.code}`] = createHash("sha256").update(text).digest("hex");
    console.log(`${to}  ${kilobytes(data)}, ${SHOWN} x ${Math.round((height * SHOWN) / PAGE)}`);
    await page.close();
  })));
  await writeFile(file("cards.json"), `${JSON.stringify(Object.fromEntries(Object.entries(words).sort(([a], [b]) => (a < b ? -1 : 1))), null, 2)}\n`);
} finally {
  await browser.close();
  await close();
}
