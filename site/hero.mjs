/* The start page: a seal that can be tried out, the signature below it and the exhibits further down. */
import { readChecksums } from "./checksum.mjs?v=36480407";
import { hashBytes } from "./reader.mjs?v=b4d49a61";
import { mountSeal, tally } from "./report.mjs?v=3bfe6a4a";
import { $, el, fill, t, vector } from "./ui.mjs?v=6735d729";

/*
 * The signature is a finished drawing. Reusing it behind a mask lets every pen stroke uncover the
 * original outlines, and the page stays legible without animation or JavaScript.
 *
 * Pen lifts are kept apart from the strokes. The return strokes of the V and the y cross fresh ink
 * without uncovering it early. Outline id, pen path, nib width, duration, lift (ms), speed curve.
 */
const STROKES = [
  ["cap", "M84 93C-12 169 -10 87 94 42C181 4 74 202 114 196C138 192 235 9 308 7", 18, 556, 0, ".28,.09,.57,.92"],
  ["loop", "M307 7C346 6 320 28 294 43C263 62 219 75 191 75", 5, 136, 0, ".35,.13,.49,.91"],
  ["oval", "M133 177C166 168 219 124 210 116Q205 112 196 119", 10, 109, 60, ".31,.16,.51,.81"],
  ["shoulder", "M196 119C179 130 148 192 199 156C231 134 252 94 240 106C226 120 241 130 258 115C282 94 233 171 260 157C273 150 287 114 302 102", 15, 271, 0, ".29,.22,.6,.72"],
  ["i", "M302 102C286 117 258 193 320 127", 14, 89, 0, ".27,.15,.63,.61"],
  ["link", "M318 128C371 73 415 6 386 30L373 45", 12, 138, 0, ".3,.35,.59,.9"],
  ["stem", "M374 43C345 85 280 247 316 192", 17, 154, 0, ".3,.15,.55,.86"],
  ["turn", "M316 192C342 156 349 146 327 127C342 127 366 113 392 95", 10, 105, 0, ".32,.22,.7,.64"],
  ["arm", "M393 94C372 116 350 194 417 106L421 101", 14, 125, 0, ".35,.28,.61,.71"],
  ["tail", "M419 103C439 77 436 98 411 146C380 205 275 245 189 251", 17, 247, 0, ".36,.12,.63,.7"],
  ["sweep", "M190 251C84 260 54 241 166 211C279 180 444 155 557 151", 10, 278, 0, ".37,.15,.52,.95"],
  ["cross", "M316 110C351 92 457 71 514 70", 6, 148, 54, ".29,.13,.5,1"],
  ["dot", "M309 84Q312 74 321 70", 12, 75, 71, ".38,.06,.53,1"],
];

/* The colours of signature.svg. An outline that is used on its own leaves the colour of its group behind. */
const INK = [[0, "#fbf6ea"], [.54, "#ede6da"], [1, "#cbbd9f"]];

function signature() {
  const art = document.querySelector(".art"), image = art.querySelector("img"), control = $("motion");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false, paused = false, ready = false, animations = [];

  function update() {
    const action = !animations.length ? "replay" : paused ? "resume" : "pause";
    control.dataset.action = action;
    control.title = control.dataset[action];
    control.setAttribute("aria-label", control.title);
    document.documentElement.classList.toggle("paused", paused);
    for (const animation of animations) {
      // play() would rewind the letters already written before a pause
      if (animation.playState === "finished") continue;
      if (!ready || paused || document.hidden || !visible) animation.pause();
      else animation.play();
    }
  }
  function finish() {
    for (const animation of animations) animation.cancel();
    animations = [];
    art.querySelector(".trace")?.remove();
    art.classList.remove("writing");
    paused = false;
    update();
  }
  function write() {
    ready = false;
    const width = image.getAttribute("width"), height = image.getAttribute("height");
    const ink = vector("linearGradient", { id: "ink", gradientUnits: "userSpaceOnUse", x1: 54, y1: 24, x2: 171, y2: 310 }, ...INK.map(([offset, colour]) => vector("stop", { offset, "stop-color": colour })));
    const defs = vector("defs", {}, ink), trace = vector("svg", { class: "trace", viewBox: `0 0 ${width} ${height}`, fill: "url(#ink)" }, defs);
    art.prepend(trace);
    let delay = 0;
    for (const [id, d, nib, duration, lift, curve] of STROKES) {
      const pen = vector("path", { d, fill: "none", stroke: "#fff", "stroke-width": nib, "stroke-linecap": "round", pathLength: 100, "stroke-dasharray": "100 110" });
      defs.append(vector("mask", { id: `pen-${id}`, maskUnits: "userSpaceOnUse", x: 0, y: 0, width, height }, pen));
      trace.append(vector("use", { href: `${image.src}#${id}`, mask: `url(#pen-${id})` }));
      delay += lift;
      animations.push(pen.animate({ strokeDashoffset: [101, 0] }, { delay, duration, fill: "both", easing: `cubic-bezier(${curve})` }));
      delay += duration;
    }
    animations.at(-1).onfinish = finish;
    update();
    // The outlines can load later than the image. The pen waits until there is something to uncover,
    // and a signature that can already be seen stays as it is until then.
    if (!image.complete) art.classList.add("writing");
    const first = trace.querySelector("use"), deadline = performance.now() + 1500;
    const start = () => {
      if (!trace.isConnected) return;
      if (first.getBBox().width) {
        ready = true;
        art.classList.add("writing");
        update();
      } else if (performance.now() > deadline) finish();
      else requestAnimationFrame(start);
    };
    requestAnimationFrame(start);
  }

  control.addEventListener("click", () => {
    if (!animations.length) return write();
    paused = !paused;
    update();
  });
  reduced.addEventListener("change", () => reduced.matches && finish());
  document.addEventListener("visibilitychange", update);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(art);
  control.hidden = false;
  // A late script must not erase a signature the visitor can already see.
  if (!reduced.matches && !image.complete) write();
  else update();
}

/** onChecksum(text) is called when somebody types or pastes a published value where a word belongs. */
export function startHero({ onChecksum }) {
  const stage = document.querySelector(".stage"), input = $("seal-word"), voice = $("word-digest"), printedDigest = $("hero-digest");
  const first = "Verify", own = printedDigest.textContent.replace(/\s/g, "");
  const seal = mountSeal($("hero-seal"), own, { follow: true });
  const half = tally({ follow: true });
  half.box.hidden = true;
  $("hero-seal").after(half.box);

  const print = (hex) => printedDigest.replaceChildren(...hex.match(/.{8}/g).flatMap((group, i) => [el("span", group), i === 3 ? el("br") : " "]));
  let timer = 0, telling = 0, shown = first, digest = own, free = 0, turn = 0, link = null;
  async function commit() {
    timer = 0;
    const text = input.value.normalize("NFC").trim();
    if (readChecksums(text).length) {
      input.value = "";
      onChecksum(text);
      return;
    }
    const word = [...text].slice(0, 64).join("") || first, mine = ++turn;
    if (word === shown) return;
    shown = word;
    free = performance.now() + 500;
    const hex = await hashBytes(new TextEncoder().encode(word));
    if (mine !== turn) return;
    digest = hex;
    if (link) return;
    seal.show(hex);
    print(hex);
    // spoken once the visitor stops typing, not after every letter
    clearTimeout(telling);
    telling = setTimeout(() => (voice.textContent = fill(t.word, { hex: hex.match(/.{8}/g).join(" ") })), 900);
  }
  const queue = () => (timer ||= setTimeout(commit, Math.max(0, free - performance.now())));
  input.addEventListener("input", (event) => event.isComposing || queue());
  input.addEventListener("compositionend", queue);
  // A word that was typed before this script was there
  if (input.value.trim()) queue();

  // A drawing without a digest of its own would be an ornament. These belong to the files beside them.
  for (const box of document.querySelectorAll(".seal[data-digest]")) mountSeal(box, box.dataset.digest, { follow: true, engrave: true });
  if (Element.prototype.animate && globalThis.IntersectionObserver) signature();

  return {
    /** A verification link brings half a seal. The other half is the visitor's file. Without one, the word is back. */
    arrive(next) {
      link = next;
      half.box.hidden = !link;
      $("hero-seal").hidden = Boolean(link);
      if (link) {
        half.set({ state: "waiting", expected: link.sha256, label: t.expect.slot });
        print(link.sha256);
      } else {
        seal.show(digest);
        print(digest);
      }
    },
  };
}
