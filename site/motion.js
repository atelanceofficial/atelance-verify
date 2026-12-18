// Atelance Verify • navigation & decorative motion. No file data enters this scene.
(() => {
  const menu = document.querySelector(".menu");
  const links = document.querySelector(".nav-links");
  const language = document.querySelector(".language");
  function toggleMenu(open) {
    links.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
  }
  document.addEventListener("click", (event) => {
    toggleMenu(menu.contains(event.target) && !links.classList.contains("open"));
    if (!language.contains(event.target)) language.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (language.open) language.querySelector("summary").focus();
    if (links.classList.contains("open")) menu.focus();
    language.open = false;
    toggleMenu(false);
  });

  // The SVG remains legible without animation or JavaScript. Reuse the same
  // artwork in an SVG mask so each pen stroke reveals the original outlines.
  const art = document.querySelector(".art");
  const button = document.getElementById("motion");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (!Element.prototype.animate || !window.IntersectionObserver || !reduced.addEventListener) return;

  // Each pen movement reveals one outline in signature.svg. A pen
  // crossing the f or the tail of the y cannot reveal a later stroke.
  // Values are outline id, centerline, width, duration and preceding lift.
  const strokes = [
    ["cap", "M46 91C1 110 1 64 45 31C132-34 63 165 94 165C121 165 201 4 248 5", 22, 630, 0],
    [
      "join",
      "M110 155C144 160 190 129 191 113C192 98 165 112 156 134C139 176 196 154 219 112C229 94 217 99 216 109C215 120 224 117 237 108C256 95 218 148 233 148C239 148 254 134 263 122",
      16,
      425,
      66,
    ],
    [
      "stem",
      "M275 102C268 103 243 156 266 142C297 123 368 22 337 49C305 77 272 178 277 178C284 178 315 118 342 110",
      16,
      416,
      22,
    ],
    [
      "tail",
      "M348 102C337 115 319 169 360 120C384 91 384 97 370 126C349 170 305 235 284 209C268 190 338 158 458 146",
      18,
      435,
      14,
    ],
    ["cross", "M286 109C308 97 363 87 444 82", 6, 160, 60],
    ["dot", "M278 88Q280 78 288 77", 13, 74, 65],
  ];

  function svg(name, attrs) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  let visible = false;
  let paused = false;
  let animations = [];

  function update() {
    const action = !animations.length ? "replay" : paused ? "resume" : "pause";
    button.dataset.action = action;
    button.title = button.dataset[action];
    button.setAttribute("aria-label", button.title);
    document.documentElement.classList.toggle("paused", paused);
    for (const animation of animations) {
      // play() would rewind the letters already written before a pause.
      if (animation.playState === "finished") continue;
      if (paused || document.hidden || !visible) animation.pause();
      else animation.play();
    }
  }

  function finish() {
    for (const animation of animations) animation.cancel();
    animations = [];
    art.querySelector(".trace")?.remove();
    paused = false;
    update();
  }

  function write() {
    const trace = svg("svg", { class: "trace", viewBox: "0 0 464 228" });
    const source = art.querySelector("img").src;
    const pigment = svg("linearGradient", {
      id: "ink",
      gradientUnits: "userSpaceOnUse",
      x1: 32,
      y1: 30,
      x2: 124,
      y2: 254,
    });
    for (const [offset, color] of [
      [0, "#ddf5df"],
      [0.54, "#a7e9c1"],
      [1, "#6ac399"],
    ]) {
      pigment.append(svg("stop", { offset, "stop-color": color }));
    }
    const defs = svg("defs", {});
    defs.append(pigment);
    trace.append(defs);
    art.append(trace);
    let delay = 0;
    for (const [id, d, width, duration, lift] of strokes) {
      const mask = svg("mask", {
        id: "pen-" + id,
        maskUnits: "userSpaceOnUse",
        x: 0,
        y: 0,
        width: 464,
        height: 228,
      });
      const path = svg("path", {
        d,
        stroke: "#fff",
        "stroke-width": width,
        "stroke-linecap": "round",
        pathLength: 100,
        "stroke-dasharray": "100 100",
      });
      mask.append(path);
      defs.append(mask);
      trace.append(svg("use", { href: source + "#" + id, mask: "url(#pen-" + id + ")", fill: "url(#ink)" }));
      delay += lift;
      const animation = path.animate(
        { strokeDashoffset: [100, 0] },
        { delay, duration, fill: "both", easing: "cubic-bezier(.32,.06,.48,1)" },
      );
      animations.push(animation);
      delay += duration;
    }
    animations[animations.length - 1].onfinish = finish;
    update();
  }

  button.addEventListener("click", () => {
    if (!animations.length) return write();
    paused = !paused;
    update();
  });
  reduced.addEventListener("change", () => {
    if (reduced.matches) finish();
  });
  document.addEventListener("visibilitychange", update);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(art);

  button.hidden = false;
  if (reduced.matches) update();
  else write();
})();
