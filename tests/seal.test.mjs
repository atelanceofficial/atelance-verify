import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import * as seal from "../site/seal.mjs";

const sha = (text) => createHash("sha256").update(text).digest("hex");
const settings = ({ hash, ...plan }) => {
  const flat = [plan.tone, plan.centre, plan.split, plan.spin];
  for (const band of [plan.outer, plan.inner]) flat.push(band.style, band.n, band.wave, band.swell, band.turn, band.density);
  return flat;
};

test("one digest always yields one seal", () => {
  const hash = sha("Verify");
  assert.deepEqual(seal.plan(hash), seal.plan(hash));
  assert.equal(seal.svg(hash), seal.svg(hash));
  // Seals that were saved or printed must keep looking the same after an update.
  const { tone, centre, outer, inner } = seal.plan(hash);
  assert.deepEqual([seal.TONES[tone].name, seal.TONES[centre].name, seal.STYLES[outer.style], outer.n, seal.STYLES[inner.style], inner.n], ["emerald", "graphite", "lace", 20, "scales", 11]);
  assert.equal(sha(seal.svg(hash)), "01e64e82a6ddc79326f491db17e0a0bedee4cd62f97a8a884ebd6ba0678879d7");
});

test("a single changed digit moves at least five settings", () => {
  let least = 99;
  for (let i = 0; i < 4000; i++) {
    const a = sha(`file ${i}`), at = i % 64, digit = "0123456789abcdef"[(parseInt(a[at], 16) + 1 + (i % 15)) % 16];
    const b = a.slice(0, at) + digit + a.slice(at + 1);
    const x = settings(seal.plan(a)), y = settings(seal.plan(b));
    least = Math.min(least, x.filter((value, k) => value !== y[k]).length);
  }
  assert.ok(least >= 5, String(least));
});

test("every setting stays in range and two different cuts meet at the wire", () => {
  const tones = Array(seal.TONES.length).fill(0);
  for (let i = 0; i < 4000; i++) {
    const p = seal.plan(sha(String(i)));
    tones[p.tone]++;
    assert.notEqual(p.outer.style, p.inner.style);
    assert.ok(seal.TONES[p.tone].beside.includes(p.centre));
    assert.ok(p.split >= 0.42 && p.split <= 0.6);
    for (const band of [p.outer, p.inner]) {
      assert.ok(seal.STYLES[band.style] && band.r0 < band.r1 && band.n > 0);
      for (const unit of [0.012, 0.024, 0.05, 0.12]) {
        const c = seal.cut(band, band.r1, unit);
        for (const value of Object.values(c)) assert.ok(Number.isFinite(value));
        assert.ok(c.lines > 0);
      }
    }
  }
  // no tone is a rarity
  assert.ok(Math.min(...tones) > 400 && Math.max(...tones) < 600, tones.join());
});

test("rejects anything but a complete lower-case digest", () => {
  for (const value of ["", "abc", sha("a").toUpperCase(), sha("a") + "0", null, undefined, {}]) assert.throws(() => seal.plan(value), TypeError);
});

test("the drawing carries all 64 digits and is well-formed and inert", () => {
  for (let i = 0; i < 12; i++) {
    const hash = sha(`drawing ${i}`);
    for (const ink of ["paper", "screen"]) {
      const svg = seal.svg(hash, { ink, label: 'a "quoted" <name> & more' });
      const digits = [...svg.matchAll(/<text [^>]*>([0-9A-F])<\/text>/g)].map((m) => m[1]).join("");
      assert.equal(digits.toLowerCase(), hash);
      assert.ok(svg.length < 120_000, String(svg.length));
      assert.doesNotMatch(svg, /NaN|undefined|Infinity|<script|\son\w+=|href|url\(|<name>/i);
      assert.match(svg, /aria-label="a &#34;quoted&#34; &#60;name&#62; &#38; more"/);
      const open = [...svg.matchAll(/<([a-z]+)[\s>]/g)].length, close = [...svg.matchAll(/<\/[a-z]+>/g)].length;
      assert.equal(open, close);
    }
  }
});

test("a blank plate carries no digit and a complete drawing", () => {
  for (const ink of ["paper", "screen"]) {
    const svg = seal.svg(null, { ink });
    assert.doesNotMatch(svg, /<text|NaN|undefined/);
    assert.match(svg, /^<svg [^>]*aria-hidden="true">.*<\/svg>$/);
  }
});

test("the same digest fits every size: only the width of a groove is fixed", () => {
  const { outer } = seal.plan(sha("Verify"));
  assert.deepEqual(seal.cut(outer, outer.r1), seal.cut(outer, outer.r1, seal.GROOVE));
});
