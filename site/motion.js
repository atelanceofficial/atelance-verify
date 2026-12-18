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
