/* Runs before the first paint, so nobody sees a headline that is replaced a moment later. */
"use strict";
(() => {
  const root = document.documentElement;
  // Digests need a secure page. Addresses typed without https still arrive over plain HTTP.
  if (location.protocol === "http:" && location.hostname === "verify.atelance.com") {
    location.replace("https:" + location.href.slice(5));
    return;
  }
  root.dataset.script = "";
  // If a script is missing or the browser is too old for it, the page says so, as it does without JavaScript.
  addEventListener("load", () => {
    if (!("ready" in root.dataset)) delete root.dataset.script;
  });
  // A verification link asks a question of its own: is it the same file? readLink() in checksum.mjs knows the same links.
  root.toggleAttribute("data-arrived", /^#(?:[^#]*&)?sha256=/i.test(location.hash));
  // A shared example opens in the workspace, not above it.
  root.dataset.view = /[?&]example=/.test(location.search) && !root.hasAttribute("data-arrived") ? "work" : "home";
  // Whose browser speaks another language of this page finds it, in its own name, beside the first buttons. Nobody is sent there.
  new MutationObserver((_, watch) => {
    const examples = document.getElementById("try-example"), links = Array.from(document.querySelectorAll(".language-menu a"));
    if (!examples) return;
    watch.disconnect();
    const own = navigator.languages.map((code) => links.find((link) => link.lang.slice(0, 2) === code.slice(0, 2).toLowerCase())).find(Boolean);
    if (!own || own.hasAttribute("aria-current")) return;
    const link = own.cloneNode(true);
    link.className = "quiet";
    link.href = own.pathname + location.search + location.hash;
    examples.after(link);
  }).observe(root, { childList: true, subtree: true });
})();
