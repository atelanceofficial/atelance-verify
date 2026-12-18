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
  const canvas = hero.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const shield = hero.querySelector(".art img");
  const motion = document.getElementById("motion");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const rtl = document.dir === "rtl";
  let width,
    height,
    x,
    y,
    size,
    small,
    frame,
    previous = 0,
    time = 0;
  let paused = reduced.matches,
    visible = false,
    targetX = 0,
    targetY = 0,
    shiftX = 0,
    shiftY = 0;
  const tau = 2 * Math.PI;
  const stars = Array.from({ length: 220 }, () => [Math.random(), Math.random(), Math.random()]);
  const glow = document.createElement("canvas");
  glow.width = glow.height = 64;
  const gc = glow.getContext("2d");
  const gradient = gc.createRadialGradient(32, 32, 0, 32, 32, 32);
  ["#ffffff", "#acdfff", "#5396ff99", "#377cff36", "#427bff00"].forEach((color, i) =>
    gradient.addColorStop([0, 0.064, 0.16, 0.46, 1][i], color),
  );
  gc.fillStyle = gradient;
  gc.fillRect(0, 0, 64, 64);
  function light(cx, cy, r) {
    ctx.drawImage(glow, cx - r, cy - r, r * 2, r * 2);
  }
  function orbit(radius, ratio, angle, speed, offset) {
    ctx.save();
    ctx.translate(x + shiftX * 6, y + shiftY * 4);
    ctx.rotate(angle);
    ctx.scale(radius, radius * ratio);
    const phase = time * speed + offset;
    const line = ctx.createLinearGradient(-1, 0, 1, 0);
    line.addColorStop(0, "#6097ff99");
    line.addColorStop(0.48, "#558cff18");
    line.addColorStop(1, "#8998ff80");
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.2 / radius;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, tau);
    ctx.stroke();
    for (let i = 0; i < 22; i++) {
      const t = phase - i * 0.019 * Math.sign(speed);
      ctx.beginPath();
      ctx.arc(0, 0, 1, t - 0.012, t + 0.012);
      ctx.strokeStyle = "rgba(132,202,255," + 0.78 * (1 - i / 22) + ")";
      ctx.lineWidth = 2 / radius;
      ctx.stroke();
    }
    const a = radius * Math.cos(phase),
      b = radius * ratio * Math.sin(phase);
    ctx.scale(1 / radius, 1 / (radius * ratio));
    light(a, b, size * 0.068);
    light(a, b, size * 0.11);
    ctx.restore();
  }
  // A parametric ribbon of samples, drawn in rows to avoid a DOM node per particle.
  function wave() {
    const step = small ? 4 : 6;
    const start = Math.max(-size * 3.1, -x);
    const finish = Math.min(width - x, size * 3.1);
    ctx.save();
    ctx.translate(x, y);
    const fade = ctx.createLinearGradient(start, 0, size * 1.5, 0);
    for (const [at, color] of [
      [0, "#255cfe00"],
      [0.25, "#286bff40"],
      [0.44, "#3c94ff"],
      [0.7, "#436aff"],
      [0.94, "#798aff"],
      [1, "#558bff"],
    ])
      fade.addColorStop(at, color);
    ctx.fillStyle = fade;
    ctx.strokeStyle = fade;
    ctx.lineWidth = 0.65;
    for (let row = 0; row < 42; row++) {
      const v = row / 42,
        phase = time * 0.38 + v * 1.7;
      const r = 0.8 + Math.sin(v * Math.PI) * 0.76;
      const line = new Path2D();
      ctx.globalAlpha = 0.15 + 0.7 * Math.pow(Math.sin(v * Math.PI), 2);
      ctx.beginPath();
      for (let i = start; i <= finish + step; i += step) {
        const px = i + Math.sin(v * 2 + time * 0.4) * size * 0.09;
        const u = px / size;
        const z = 0.19 * Math.sin(u * 3 + phase) + 0.08 * Math.cos(u * 5 - v * 2 + time * 0.38);
        const cy = size * (0.16 + v * 0.62 + z - 0.27 * u - 0.16 * Math.cos(u * 2.2 + v * 3 + time * 0.34));
        ctx.rect(px, cy, r, r);
        if (row % 3 === 1) line.lineTo(px, cy);
      }
      ctx.fill();
      if (row % 3 === 1) {
        ctx.globalAlpha *= 0.38;
        ctx.stroke(line);
      }
    }
    ctx.restore();
  }
  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#a2d4ff";
    for (const [u, v, s] of stars) {
      const px = x + (u - 0.5) * size * 4.6;
      const py = y + (v - 0.5) * size * 1.9;
      ctx.globalAlpha = (0.3 + 0.27 * Math.cos(s * 120 + time * 1.2)) * Math.min(1, u * 3);
      if (s > 0.94) light(px, py, 8);
      else ctx.fillRect(px, py, 0.6 + s * 1.2, 0.6 + s * 1.2);
    }
    ctx.globalAlpha = 1;
    wave();
    orbit(size * 0.89, 0.42, -0.43, 0.29, 3.85);
    orbit(size * 0.78, 0.54, 0.53, -0.22, 6.18);
    orbit(size * 0.98, 0.61, -0.18, -0.16, 2.49);
    shield.style.transform =
      "perspective(800px) translate(" +
      shiftX * 11 +
      "px," +
      (Math.sin(time * 1.3) * size * 0.018 + shiftY * 9) +
      "px) rotateY(" +
      shiftX * 9 +
      "deg) rotateX(" +
      -shiftY * 8 +
      "deg)";
  }
  function measure() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const density = Math.min(1.75, devicePixelRatio || 1);
    canvas.width = Math.ceil(width * density);
    canvas.height = Math.ceil(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    const box = shield.parentElement.getBoundingClientRect();
    x = (rtl ? width - box.right : box.left) + box.width / 2;
    y = box.top - canvas.getBoundingClientRect().top + box.height / 2;
    size = box.width;
    small = width <= 640;
    draw();
  }
  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now - previous < 1000 / 32) return;
    time += Math.min(60, now - previous) / 1000;
    previous = now;
    shiftX += (targetX - shiftX) * 0.09;
    shiftY += (targetY - shiftY) * 0.09;
    draw();
  }
  function sync() {
    cancelAnimationFrame(frame);
    motion.setAttribute("aria-pressed", String(paused));
    document.documentElement.classList.toggle("paused", paused);
    if (!paused && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  hero.addEventListener("pointermove", (event) => {
    if (paused || event.pointerType !== "mouse") return;
    targetX = (event.clientX / width) * 2 - 1;
    targetY = ((event.clientY - hero.getBoundingClientRect().top) / hero.clientHeight) * 2 - 1;
  });
  hero.addEventListener("pointerleave", () => {
    targetX = targetY = 0;
  });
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
  new ResizeObserver(measure).observe(hero);
  measure();
  sync();
})();
