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

  const hero = document.querySelector(".hero");
  const impression = hero.querySelector(".impression");
  const motion = document.getElementById("motion");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // A family of curves fans out behind the two wing tips. Only the short
  // light runs animate, so there is no per-frame path construction.
  function drawWake(svg) {
    const node = (tag, attrs) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
      return el;
    };
    const curves = node("g", { "stroke-width": 0.8, stroke: "#97ffae" });
    const lights = node("g", { "stroke-width": 1.2, stroke: "#c4ffc4" });
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const d = `M-20 ${225 + 340 * t} C268 ${485 - 165 * t} 478 ${490 - 10 * t} 715 ${285 + 80 * t} S888 ${18 + 310 * t} 1110 ${3 + 42 * t}`;
      curves.append(node("path", { d, opacity: 0.16 - 0.11 * t }));
      if (i % 10 === 0) {
        const light = node("path", { d, class: "pulse", pathLength: 100, opacity: 0.55 - i * 0.009 });
        light.style.animationDelay = -0.25 - i * 0.163 + "s";
        lights.append(light);
      }
    }
    svg.append(curves, lights);
  }
  drawWake(hero.querySelector(".wake"));

  let paused = reduced.matches;
  let visible = false;
  let frame;

  function reset() {
    cancelAnimationFrame(frame);
    impression.style.removeProperty("--move-x");
    impression.style.removeProperty("--move-y");
  }
  function sync() {
    motion.setAttribute("aria-pressed", String(paused));
    document.documentElement.classList.toggle("paused", paused);
    hero.classList.toggle("away", !visible || document.hidden);
    if (paused) reset();
  }
  hero.addEventListener("pointermove", (event) => {
    if (paused || !visible || event.pointerType !== "mouse") return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const rect = hero.getBoundingClientRect();
      impression.style.setProperty("--move-x", ((event.clientX - rect.left) / rect.width - 0.5) * 16 + "px");
      impression.style.setProperty("--move-y", ((event.clientY - rect.top) / rect.height - 0.5) * 12 + "px");
    });
  });
  hero.addEventListener("pointerleave", reset);
  motion.addEventListener("click", () => {
    paused = !paused;
    sync();
  });
  reduced.addEventListener("change", () => {
    paused = reduced.matches;
    sync();
  });
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);
  sync();
})();
