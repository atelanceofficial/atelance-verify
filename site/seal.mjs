/*
 * The seal of a file: its SHA-256 digest as an engine-turned medallion.
 *
 * plan(hash)     turns 64 hexadecimal digits into the settings of a virtual rose engine.
 * svg(hash)      draws the same engraving as fine lines, for download.
 * picture(hash)  is that drawing as an element, for print and for browsers without WebGL.
 *
 * The seal is a picture of the digest. It is never the comparison: two files match only when
 * all 64 digits match.
 */
const TAU = Math.PI * 2;
const HASH = /^[0-9a-f]{64}$/;
// Light that comes back through the enamel. No reds or ambers: those mean trouble elsewhere.
// beside lists the tones an inner plate may take, so two enamels always suit each other.
export const TONES = [
  { name: "emerald", light: [0.016, 0.285, 0.175], line: "#17795a", beside: [0, 0, 1, 4] },
  { name: "petrol", light: [0.028, 0.25, 0.27], line: "#12757a", beside: [1, 0, 3, 4] },
  { name: "peacock", light: [0.034, 0.205, 0.345], line: "#1b6a99", beside: [2, 3, 1, 6] },
  { name: "cobalt", light: [0.044, 0.115, 0.4], line: "#2653a8", beside: [3, 2, 5, 4] },
  { name: "graphite", light: [0.13, 0.145, 0.15], line: "#53656a", beside: [4, 0, 3, 5] },
  { name: "aubergine", light: [0.185, 0.082, 0.245], line: "#74459f", beside: [5, 3, 4, 2] },
  { name: "oyster", light: [0.4, 0.44, 0.4], line: "#7a7f74", beside: [6, 0, 2, 4] },
  { name: "sage", light: [0.195, 0.32, 0.225], line: "#4b7c62", beside: [7, 0, 4, 1] },
];
export const STYLES = ["soleil", "barleycorn", "lace", "basket", "scales"];
const OUTER = [18, 20, 24, 28, 30, 32, 36, 40, 42, 44, 48, 54, 56, 60, 64, 72];
const INNER = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24];
// The maker's mark, the bezel and the ring of digits never change. Everything between them does.
export const V = "M45 91C13 102 10 78 32 52C53 28 76 17 78 41C81 79 51 172 89 172C126 172 181 33 248 5C221 -1 165 64 130 114C102 151 95 160 97 131C100 89 119 12 78 12C39 12 -34 127 45 91Z";
export const HALLMARK = 0.112, RING = 0.84, WIRE = 0.007;
// One groove is this wide when the radius is 1, at every size, so a file keeps its face from 32 to 1600 pixels.
export const GROOVE = 0.014;

// Every digit reaches every setting, so digests that differ in one digit look unrelated.
function source(hash) {
  let a = 0x346e, b = 0xbb67ae85 | 0, c = 0x3c6ef372, d = 0xa54ff53a | 0;
  const round = (word) => {
    a = Math.imul(a ^ word, 0x9e3779b1);
    a ^= a >>> 15;
    b = Math.imul(b + a, 0x85ebca77 | 0);
    b ^= b >>> 13;
    c = Math.imul(c ^ b, 0xc2b2ae3d | 0);
    c ^= c >>> 16;
    d = (d + c) | 0;
    a ^= d;
  };
  for (let i = 0; i < 64; i += 8) round(parseInt(hash.slice(i, i + 8), 16) | 0);
  for (let i = 0; i < 4; i++) round(i);
  return () => {
    round(0x9e3779b9 | 0);
    return (d ^ (d >>> 14)) >>> 0;
  };
}

export function plan(hash) {
  if (!HASH.test(hash)) throw new TypeError("SHA-256 expected");
  const next = source(hash);
  const pick = (list) => list[next() % list.length];
  const range = (from, to) => from + ((next() % 4096) / 4095) * (to - from);
  const band = (petals, styles, r0, r1) => {
    // fine petals would blur a barleycorn into a plain disc
    const style = pick(styles), n = pick(style === 1 ? petals.slice(0, 7) : petals);
    return { style, n, wave: next() % 4, swell: range(0, 1), turn: range(-1, 1), density: range(0.9, 1.12), r0, r1 };
  };
  const tone = next() % TONES.length, centre = pick(TONES[tone].beside), split = range(0.42, 0.6), spin = range(0, TAU);
  const outer = band(OUTER, [0, 0, 1, 2, 3, 4, 4], split, RING - 0.005);
  // two different cuts always meet at the wire
  const inner = band(INNER, [0, 1, 2, 2, 2, 4].filter((style) => style !== outer.style), HALLMARK, split - WIRE);
  return { hash, tone, centre, split, spin, outer, inner };
}

// The value of the wave that rocks the lathe, as in the shader.
function rosette(x, kind) {
  if (kind === 0) return Math.sin(x);
  if (kind === 3) return 0.86 * Math.sin(x) + 0.34 * Math.sin(2 * x + 0.6);
  return (kind === 1 ? 1 : -1) * (1.9 * Math.abs(Math.sin(x / 2)) - 1.15);
}
// The settings of the lathe once the width of a groove is known. unit is that width when the radius is 1.
export function cut(band, r1, unit = GROOVE) {
  const { r0, n, style, wave, swell, turn, density } = band, depth = r1 - r0, middle = (r1 + r0) / 2;
  const amp = ((0.95 + swell * 1.15) * middle) / n, limit = (0.8 * depth) / amp / 1.35;
  const c = { style, wave, r0, r1, n, lines: (depth / unit) * density, sway: 0, twist: turn * Math.min(5.2, limit) };
  c.sway = (amp / depth) * c.lines;
  if (style === 1) c.twist = turn * 0.9;
  if (style === 3) {
    c.n = Math.max(24, n) & ~1;
    c.rows = Math.max(2, Math.round(depth / ((TAU * middle) / c.n)));
    c.lines = Math.max(c.rows, Math.round(c.lines / c.rows) * c.rows);
    c.rays = c.n * Math.max(1, Math.round((TAU * middle) / unit / c.n));
  }
  if (style === 4) {
    c.n = Math.max(r0 < 0.3 ? 9 : 20, n);
    c.arcs = Math.max(2, Math.round((TAU * middle) / c.n / 2 / unit));
  }
  return c;
}
// Every groove of one band as polylines of [radius, angle].
function grooves(c) {
  const out = [], depth = c.r1 - c.r0, turnPoints = Math.max(180, c.n * 8);
  const inside = (r) => r >= c.r0 && r <= c.r1;
  // keeps the parts of a groove that lie inside the band and ends them exactly on its edge
  const add = (points) => {
    let run = [];
    points.forEach((point, i) => {
      const before = points[i - 1], kept = point && inside(point[0]);
      if (before && point && kept !== inside(before[0])) {
        const [r] = kept ? before : point, edge = r > c.r1 ? c.r1 : c.r0, t = (edge - before[0]) / (point[0] - before[0]);
        run.push([edge, before[1] + t * (point[1] - before[1])]);
      }
      if (kept) run.push(point);
      else {
        if (run.length > 1) out.push(run);
        run = [];
      }
    });
    if (run.length > 1) out.push(run);
  };
  if (c.style < 3) {
    const reach = Math.ceil(c.sway * 1.3);
    for (const side of c.style === 0 ? [1] : [1, -1])
      for (let k = -reach; k <= c.lines + reach; k++)
        add(Array.from({ length: turnPoints + 1 }, (_, i) => {
          const th = (i / turnPoints) * TAU, twist = c.style === 2 ? side * c.twist : c.twist, sway = c.style === 1 ? side * c.sway : c.sway;
          let q = (k + 0.5) / c.lines;
          for (let step = 0; step < 14; step++) q = (k + 0.5 - sway * rosette(c.n * th + twist * q, c.wave)) / c.lines;
          return [c.r0 + q * depth, th];
        }));
  } else if (c.style === 3) {
    const wide = TAU / c.n, high = depth / c.rows, rings = c.lines / c.rows, spokes = c.rays / c.n;
    for (let i = 0; i < c.n; i++)
      for (let j = 0; j < c.rows; j++) {
        const th = i * wide, r = c.r0 + j * high;
        if ((i + j) % 2) for (let k = 0; k < spokes; k++) out.push([[r, th + ((k + 0.5) / spokes) * wide], [r + high, th + ((k + 0.5) / spokes) * wide]]);
        else for (let k = 0; k < rings; k++) out.push(Array.from({ length: 5 }, (_, step) => [r + ((k + 0.5) / rings) * high, th + (step / 4) * wide]));
      }
  } else {
    const k = (4 * c.n) / TAU, top = Math.ceil(Math.log(c.r1 / c.r0) * k + 0.35);
    for (let row = -2; row <= top; row++)
      for (let i = 0; i < c.n; i++)
        for (let arc = 1; arc <= c.arcs; arc++) {
          const d = (arc / c.arcs) * 2, centre = i * 4 - (((row % 2) + 2) % 2) * 2;
          add(Array.from({ length: 13 }, (_, step) => {
            const a = -Math.PI / 2 + (step / 12) * Math.PI, x = Math.sin(a) * d, y = Math.cos(a) * d;
            const r = c.r0 * Math.exp((row + y - 0.35) / k);
            // hidden where a scale of the row below lies on top
            const covered = Math.hypot(2 - Math.abs(x), y + 1) < 1.999;
            return covered ? null : [r, (centre + x) / k];
          }));
        }
  }
  return out;
}
const frame = (label, children) => ["svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: "-1000 -1000 2000 2000", fill: "none", ...(label ? { role: "img", "aria-label": label } : { "aria-hidden": "true" }) }, children];
const MARK = "translate(-75 -52)scale(.58)";
// a plate that waits for its digest
function blank(ink, label) {
  const gold = ink === "screen" ? "#d9bd86" : "#8c6f35", circle = (r, width) => ["circle", { r, "stroke-width": width }];
  return frame(label, [
    ...(ink === "screen" ? [["circle", { r: 960, fill: "#111513" }]] : []),
    ["g", { stroke: gold }, [circle(988, 14), circle(958, 5), circle(840, 5), circle(497, 7), circle(112, 6),
      ["circle", { r: 873, "stroke-width": 22, pathLength: 128, "stroke-dasharray": "0.4 1.6", "stroke-dashoffset": 0.2, opacity: 0.6 }]]],
    ["path", { fill: gold, transform: MARK, d: V }],
  ]);
}
// ink: "paper" draws dark lines for print and download, "screen" lays the enamel down first.
function drawing(hash, { ink = "paper", unit = 0.024, label = "" } = {}) {
  if (!hash) return blank(ink, label);
  const p = plan(hash), R = 1000, screen = ink === "screen", tones = [TONES[p.tone], TONES[p.centre]];
  const rgb = (tone, map) => `rgb(${tone.light.map((v) => Math.round(255 * Math.min(1, map(v)))).join()})`;
  const at = (r, th) => [Math.round(Math.sin(th) * r * R), Math.round(-Math.cos(th) * r * R)];
  const path = (band, r1, tone) => ["path", {
    stroke: screen ? rgb(tone, (v) => v * 1.25 + 0.12) : tone.line,
    d: grooves(cut(band, r1, unit)).map((line) => {
      let [x, y] = at(line[0][0], line[0][1] - p.spin), d = `M${x} ${y}l`;
      for (let i = 1; i < line.length; i++) {
        const [u, v] = at(line[i][0], line[i][1] - p.spin);
        d += `${i > 1 && u >= x ? " " : ""}${u - x}${v < y ? "" : " "}${v - y}`;
        [x, y] = [u, v];
      }
      return d;
    }).join(""),
  }];
  const gold = screen ? "#d9bd86" : "#8c6f35", circle = (r, width, more) => ["circle", { r: Math.round(r * R), "stroke-width": width, ...more }];
  const dot = (eighth) => {
    const [x, y] = at(0.894, (eighth / 8) * TAU);
    return eighth ? ["circle", { cx: x, cy: y, r: 5 }] : ["path", { d: `M0 ${y - 16}l8 16l-8 16l-8-16Z` }];
  };
  return frame(label, [
    ...(screen ? [["circle", { r: 960, fill: rgb(tones[0], (v) => v * 0.3) }], ["circle", { r: Math.round(p.split * R), fill: rgb(tones[1], (v) => v * 0.3) }]] : []),
    ["g", { "stroke-width": screen ? 7 : 5, "stroke-linejoin": "round" }, [path(p.outer, RING - 0.008, tones[0]), path(p.inner, p.split - WIRE - 0.004, tones[1])]],
    ["g", { stroke: gold }, [circle(0.988, 14), circle(0.958, 5), circle(RING, 5), circle(HALLMARK, 6), circle(p.split - WIRE / 2, 7)]],
    ["g", { fill: gold }, [["path", { transform: MARK, d: V }], ...Array.from({ length: 8 }, (_, i) => dot(i))]],
    ["g", { fill: screen ? "#ead9b4" : tones[0].line, "text-anchor": "middle", "font-family": "Jost,Futura,'Century Gothic',sans-serif", "font-weight": 500, "font-size": 80 },
      Array.from(hash.toUpperCase(), (digit, i) => ["text", { transform: `rotate(${((i + 0.5) / 64) * 360})`, y: -868 }, digit])],
  ]);
}
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
function markup([tag, attributes, children = ""]) {
  const open = Object.entries(attributes).map(([name, value]) => ` ${name}="${escape(value)}"`).join("");
  return `<${tag}${open}>${Array.isArray(children) ? children.map(markup).join("") : escape(children)}</${tag}>`;
}
function element([tag, attributes, children = ""]) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) if (name !== "xmlns") node.setAttribute(name, value);
  if (Array.isArray(children)) node.append(...children.map(element));
  else node.textContent = children;
  return node;
}
export const svg = (hash, options) => markup(drawing(hash, options));
export const picture = (hash, options) => element(drawing(hash, options));
