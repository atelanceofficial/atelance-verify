/*
 * The only way this site starts a worker.
 *
 * The page's Content Security Policy requires Trusted Types, so a browser that supports them refuses
 * every script address that did not come through this policy, and the policy knows six files.
 */
const ALLOWED = new Set(["/file-stream.mjs", "/text-worker.js", "/pdf-worker.mjs", "/office.mjs", "/compare-versions.mjs", "/sw.js"]);
const check = (address) => {
  const { origin, pathname } = new URL(address);
  if (origin !== location.origin || !ALLOWED.has(pathname)) throw new TypeError(`Refused ${pathname}`);
  return address;
};
const policy = globalThis.trustedTypes?.createPolicy("verify", { createScriptURL: check }) || { createScriptURL: check };

export const scriptAddress = (path, from) => policy.createScriptURL(new URL(path, from).href);
export const startWorker = (path, from, options) => new Worker(scriptAddress(path, from), options);
