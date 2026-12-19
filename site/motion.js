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
  const image = art.querySelector("img");
  const button = document.getElementById("motion");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (!Element.prototype.animate || !window.IntersectionObserver || !reduced.addEventListener) return;

  // Keep the pen lifts separate from the masks. In particular the return
  // strokes on the V and y cross fresh ink without revealing it in advance.
  // Outline id, pen path, nib width, duration (ms), lift (ms), velocity curve.
  const strokes = [
    [
      "cap",
      "M84 93C-12 169 -10 87 94 42C181 4 74 202 114 196C138 192 235 9 308 7",
      18,
      556,
      0,
      ".28,.09,.57,.92",
    ],
    ["loop", "M307 7C346 6 320 28 294 43C263 62 219 75 191 75", 5, 136, 0, ".35,.13,.49,.91"],
    ["oval", "M133 177C166 168 219 124 210 116Q205 112 196 119", 10, 109, 60, ".31,.16,.51,.81"],
    [
      "shoulder",
      "M196 119C179 130 148 192 199 156C231 134 252 94 240 106C226 120 241 130 258 115C282 94 233 171 260 157C273 150 287 114 302 102",
      15,
      271,
      0,
      ".29,.22,.6,.72",
    ],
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

  function svg(name, attrs) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  let visible = false;
  let paused = false;
  let ready = false;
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
      if (!ready || paused || document.hidden || !visible) animation.pause();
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
    ready = false;
    const width = image.getAttribute("width");
    const height = image.getAttribute("height");
    const trace = svg("svg", { class: "trace", viewBox: "0 0 " + width + " " + height });
    const pigment = svg("linearGradient", {
      id: "ink",
      gradientUnits: "userSpaceOnUse",
      x1: 54,
      y1: 24,
      x2: 171,
      y2: 310,
    });
    for (const [offset, color] of [
      [0, "#e2f8df"],
      [0.54, "#a9eac8"],
      [1, "#6ac89d"],
    ]) {
      pigment.append(svg("stop", { offset, "stop-color": color }));
    }
    const defs = svg("defs", {});
    defs.append(pigment);
    trace.append(defs);
    art.prepend(trace);
    let delay = 0;
    for (const [id, d, nib, duration, lift, curve] of strokes) {
      const mask = svg("mask", {
        id: "pen-" + id,
        maskUnits: "userSpaceOnUse",
        x: 0,
        y: 0,
        width,
        height,
      });
      const path = svg("path", {
        d,
        fill: "none",
        stroke: "#fff",
        "stroke-width": nib,
        "stroke-linecap": "round",
        pathLength: 100,
        "stroke-dasharray": "100 110",
      });
      mask.append(path);
      defs.append(mask);
      trace.append(svg("use", { href: image.src + "#" + id, mask: "url(#pen-" + id + ")", fill: "url(#ink)" }));
      delay += lift;
      const animation = path.animate(
        { strokeDashoffset: [101, 0] },
        { delay, duration, fill: "both", easing: "cubic-bezier(" + curve + ")" },
      );
      animations.push(animation);
      delay += duration;
    }
    animations[animations.length - 1].onfinish = finish;
    update();

    // The external <use> references can load later than the <img>. Hold
    // the pen at the start until the outlines are available to paint.
    const first = trace.querySelector("use");
    const deadline = performance.now() + 1500;
    function start() {
      if (!trace.isConnected) return;
      if (first.getBBox().width) {
        ready = true;
        update();
      } else if (performance.now() > deadline) finish();
      else requestAnimationFrame(start);
    }
    requestAnimationFrame(start);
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

  // A late script must not erase a signature the visitor can already see.
  const playOnLoad = !reduced.matches && (!image.complete || getComputedStyle(image).opacity === "0");
  button.hidden = false;
  if (playOnLoad) write();
  else update();
})();
