import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const CODE = readFileSync(new URL("../site/sw.js", import.meta.url), "utf8"), HOME = "https://verify.test";
const KIT = CODE.match(/const KIT = "([^"]+)"/)[1], FILE = JSON.parse(CODE.match(/const FILES = new Set\((\[[^\]]+\])\)/)[1])[0];

/** The worker as a browser runs it. ask() gives what it answers, or nothing if it leaves the request to the browser. */
async function worker({ room = true, preload = true } = {}) {
  const heard = {}, caches = new Map(), made = [];
  const cache = (name) => {
    if (!caches.has(name)) caches.set(name, new Map());
    return caches.get(name);
  };
  const self = {
    location: { origin: HOME }, clients: { claim: async () => {} },
    registration: { navigationPreload: preload ? { enable: async () => {} } : undefined },
    addEventListener: (name, listener) => (heard[name] = listener),
  };
  let ring = () => {};
  vm.runInNewContext(CODE, {
    self, URL, Response, atob, TypeError,
    setTimeout: (done, ms) => (ring = () => ms === 4000 && done()),
    importScripts(address) {
      made.push(address);
      self.KIT = { headers: { "X-From": "the copy" }, files: [["/", "text/html", 0, "the kept page"], [FILE, "text/css", 1, btoa("the kept file")]] };
    },
    caches: {
      open: async (name) => ({ put: async (address, response) => { if (!room) throw new Error("no room"); cache(name).set(address, response); } }),
      match: async (address, { cacheName } = {}) => (cacheName ? [cache(cacheName)] : [...caches.values()]).map((files) => files.get(address)?.clone()).find(Boolean),
      keys: async () => [...caches.keys()], delete: async (name) => caches.delete(name),
    },
  });
  const run = async (name) => {
    let work;
    heard[name]({ waitUntil: (promise) => (work = promise) });
    await work;
  };
  await run("install").catch(() => {});
  return {
    caches, made, run, silence: () => ring(),
    ask(address, { mode = "no-cors", method = "GET", preloadResponse } = {}) {
      let answer;
      heard.fetch({ request: { method, mode, url: new URL(address, HOME).href }, preloadResponse, respondWith: (response) => (answer = response) });
      return answer;
    },
  };
}
const page = (preloadResponse) => ({ mode: "navigate", preloadResponse });
const refused = () => Promise.reject(new TypeError("no connection"));

test("the newest page comes first, the copy opens without a connection", async () => {
  const { ask } = await worker();
  const live = new Response("the newest page"), moved = { type: "opaqueredirect", status: 0 };
  assert.equal(await ask("/", page(Promise.resolve(live))), live);
  assert.equal(await ask("/", page(Promise.resolve(moved))), moved, "the browser follows a redirect itself");
  // Firefox hands over a response that says "error" where others refuse the promise.
  for (const [name, preloadResponse] of [["refused", refused()], ["error", Promise.resolve(Response.error())], ["nothing", Promise.resolve(undefined)], ["503", Promise.resolve(new Response("", { status: 503 }))]]) {
    const answer = await ask("/?example=verify", page(preloadResponse));
    assert.equal(await answer.text(), "the kept page", name);
    assert.equal(answer.headers.get("X-From"), "the copy");
  }
});

test("a server that is silent for four seconds is not waited for", async () => {
  const { ask, silence } = await worker(), answer = ask("/", page(new Promise(() => {})));
  silence();
  assert.equal(await (await answer).text(), "the kept page");
});

test("without room for a copy the server has the last word", async () => {
  const { ask } = await worker({ room: false }), broken = new Response("", { status: 503 });
  assert.equal(await ask("/", page(Promise.resolve(broken))), broken);
  for (const preloadResponse of [refused(), Promise.resolve(Response.error())]) assert.equal((await ask("/", page(preloadResponse))).type, "error");
  assert.equal((await ask(FILE)).headers.get("Location"), `${HOME}${FILE}&live`, "a file comes from the site itself");
});

test("a copy the browser has thrown away is made again", async () => {
  const { ask, caches, made } = await worker();
  assert.deepEqual(made, [KIT]);
  caches.clear();
  assert.equal(await (await ask("/", page(refused()))).text(), "the kept page");
  assert.equal(await (await ask(FILE)).text(), "the kept file");
  assert.deepEqual(made, [KIT, KIT]);
});

test("everything else is left to the browser", async () => {
  const { ask, caches, run } = await worker();
  for (const [address, options] of [["/unknown", page()], ["/", { mode: "navigate", method: "POST" }], ["https://elsewhere.test/", page()], ["/robots.txt"], ["/og-en.jpg?v=01234567"]]) assert.equal(ask(address, options), undefined, address);
  assert.equal((await worker({ preload: false })).ask("/", page()), undefined, "a browser that can't ask ahead gets the site itself");
  // The next version takes over: its files stay, those of the older one go.
  caches.set("verify-older", new Map()).set("somebody else's", new Map());
  await run("activate");
  assert.deepEqual([...caches.keys()], [`verify-${KIT.slice(-11, -3)}`, "somebody else's"]);
});
