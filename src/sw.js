"use strict";
/*
 * Keeps one complete, unmodified copy of the site on this device, so that it opens without a connection.
 *
 * The worker cannot send anything anywhere either. Its policy says connect-src 'none': the copy arrives as a
 * single script while the worker is being installed, and pages come through navigation preload, which is a
 * request the browser makes itself. src/offline.mjs fills in the four values below.
 */
const KIT = "{kit}";
const PAGES = new Set({pages});
const FILES = new Set({files});
const LEFT_OUT = {leftOut};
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
