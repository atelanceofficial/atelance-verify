"use strict";
/*
 * Keeps one complete, unmodified copy of the site on this device, so that it opens without a connection.
 *
 * The worker cannot send anything anywhere either. Its policy says connect-src 'none': the copy arrives as a
 * single script while the worker is being installed, and pages come through navigation preload, which is a
 * request the browser makes itself. src/offline.mjs fills in the four values below.
 */
const KIT = "/offline/kit-55d0fb7a.js";
const PAGES = new Set(["/","/tr/","/de/","/fr/","/es/","/zh/","/ar/"]);
const FILES = new Set([
  "/align.mjs?v=4f78e06a",
  "/amounts.mjs?v=4ddd5260",
  "/app.mjs?v=0fec9f5e",
  "/arrive.js?v=326b104b",
  "/blank.avif?v=5dc3e6e9",
  "/byte-map.mjs?v=ced8b391",
  "/checksum.mjs?v=36480407",
  "/compare-versions.mjs?v=ab2554bb",
  "/demo-file.mjs?v=ef000ff8",
  "/expect.mjs?v=273302d6",
  "/favicon-32.png?v=b858069a",
  "/file-stream.mjs?v=7a981cbd",
  "/fonts/amiri.woff2?v=fc0abae0",
  "/fonts/cormorant-garamond-ext.woff2?v=4652545f",
  "/fonts/cormorant-garamond-italic.woff2?v=9e05eb58",
  "/fonts/cormorant-garamond.woff2?v=afe8623e",
  "/fonts/ibm-plex-mono-ext.woff2?v=551db3bf",
  "/fonts/ibm-plex-mono.woff2?v=b398bb9a",
  "/fonts/jost-ext.woff2?v=e71b30cb",
  "/fonts/jost.woff2?v=41d4c5d5",
  "/fonts/noto-serif-sc.woff2?v=cf93c1ae",
  "/fonts/vazirmatn.woff2?v=d666f486",
  "/hero.mjs?v=b6f97bb1",
  "/icon.svg?v=266ee492",
  "/icons.mjs?v=15604eb3",
  "/intake.mjs?v=214f6005",
  "/office.mjs?v=caef97b3",
  "/pdf-layout.mjs?v=1cb03f60",
  "/pdf-lines.mjs?v=df023f8d",
  "/pdf-worker.mjs?v=5904aafc",
  "/reader.mjs?v=b4d49a61",
  "/refusal.mjs?v=21515d80",
  "/report-changes.mjs?v=b5bc67c4",
  "/report-file.mjs?v=e86e008e",
  "/report-list.mjs?v=f27bf0bf",
  "/report-versions.mjs?v=27367b32",
  "/report.mjs?v=3bfe6a4a",
  "/review-engine.js?v=cd01d4e2",
  "/saved-report.mjs?v=4e42492e",
  "/seal-720.avif?v=07d0ac15",
  "/seal-gl.mjs?v=1516ca4d",
  "/seal.avif?v=ff83f62e",
  "/seal.mjs?v=c6fca518",
  "/signature.svg?v=a3ac8463",
  "/style.css?v=207ea298",
  "/symbols.mjs?v=3446a288",
  "/text-worker.js?v=4fa2be8f",
  "/trusted.mjs?v=e1aad62b",
  "/ui.mjs?v=6735d729",
  "/vendor/noble/hashes.mjs?v=5bfdb005",
  "/vendor/pdfjs/maps/cns1.mjs?v=71acad64",
  "/vendor/pdfjs/maps/gb1.mjs?v=852cc4a8",
  "/vendor/pdfjs/maps/japan1.mjs?v=4c5ad08d",
  "/vendor/pdfjs/maps/korea1.mjs?v=6770d73f",
  "/vendor/pdfjs/pdf.min.mjs?v=522ad2c8",
  "/vendor/pdfjs/pdf.worker.min.mjs?v=b4c8353d",
  "/with-resolvers.mjs?v=0c9d2d2f"
]);
const LEFT_OUT = /\.(?:webp|jpg|webmanifest)$|\/apple-touch-icon\.png$/;
const CACHE = `verify-${KIT.slice(-11, -3)}`;

const check = (address) => {
  if (address !== KIT) throw new TypeError(`Refused ${address}`);
  return address;
};
const policy = self.trustedTypes?.createPolicy("verify", { createScriptURL: check }) || { createScriptURL: check };
const bytes = (text) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

async function copy() {
  importScripts(policy.createScriptURL(KIT));
  const { headers, files } = self.KIT;
  self.KIT = undefined;
  const cache = await caches.open(CACHE);
  await Promise.all(files.map(([address, type, encoded, body]) =>
    cache.put(address, new Response(encoded ? bytes(body) : body, { headers: { ...headers, "Content-Type": type } }))));
}
self.addEventListener("install", (event) => event.waitUntil(copy()));

// A new version waits until the last page of the old one is closed, so a page never mixes files of both.
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith("verify-") && name !== CACHE) await caches.delete(name);
  await self.registration.navigationPreload?.enable();
  await self.clients.claim();
})()));

const saved = (address) => caches.match(address, { cacheName: CACHE });
let copying;
/** If the cache was emptied, the copy is made again. The browser keeps the script with this worker, so that needs no connection. */
async function own(address) {
  const file = await saved(address);
  if (file) return file;
  copying ??= copy().catch(() => {}).finally(() => (copying = undefined));
  await copying;
  return saved(address);
}

self.addEventListener("fetch", (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    // The newest page comes first. The copy opens without a connection, after four seconds of silence, or when the server fails.
    if (!self.registration.navigationPreload || !PAGES.has(url.pathname)) return;
    // If the request fails, Firefox hands over a response of the type "error". Other browsers refuse the promise.
    const newest = Promise.resolve(event.preloadResponse).then((page) => (page?.type === "error" ? null : page), () => null), silence = new Promise((done) => setTimeout(done, 4000));
    event.respondWith(Promise.race([newest, silence]).then(async (page) => (page?.status < 500 && page) || (await own(url.pathname)) || (await newest) || Response.error()));
    return;
  }
  // The address of a file carries the first digits of its SHA-256, so a saved file is always the right one.
  // A page of the next version can already be open. Its files are in the copy that is waiting for its turn.
  // Without room for a copy the browser is sent to the site itself, under an address this worker leaves alone.
  const address = url.pathname + url.search;
  if (!/^\?v=[0-9a-f]{8}$/.test(url.search) || LEFT_OUT.test(url.pathname)) return;
  event.respondWith((FILES.has(address) ? own(address) : caches.match(address)).then((file) => file || Response.redirect(`${url.href}&live`)));
});
