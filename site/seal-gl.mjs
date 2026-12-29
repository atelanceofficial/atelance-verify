/*
 * Draws a seal in WebGL2: facets cut by an engine-turning lathe, seen through translucent enamel
 * under a soft light that follows the pointer. One shared context serves every seal on the page and
 * copies each finished picture to an ordinary 2D canvas. Nothing is drawn while nothing changes.
 *
 * A plate without a digest is blank. Its 64 marks light up as a file is read, one for each digit
 * that is about to be cut.
 */
import { TONES, HALLMARK, RING, WIRE, GROOVE, V, plan, cut, picture } from "./seal.mjs?v=c6fca518";
const TAU = Math.PI * 2;
const VERTEX = `#version 300 es
void main() {
  vec2 v = vec2(gl_VertexID << 1 & 2, gl_VertexID & 2);
  gl_Position = vec4(v * 2. - 1., 0., 1.);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
out vec4 pixel;
uniform vec2 uSize;        // device pixels
uniform int uGrid;         // samples along one side of a pixel
uniform float uCut;        // how far the lathe has cut inwards, 0 to 1
uniform float uSweep;      // share of the circle that already shows the new digest
uniform float uRead;       // blank plate: share of the file that has been read
uniform float uRing;       // inner radius of the ring of digits
uniform float uDigits;     // ring: 0 empty, 1 digits, 2 marks as long as their digit is high
uniform mat3 uLamp[3];     // key light, warm lamp, window: two edges and the direction of each
uniform uvec4 uHash[4];    // 256 bits of the new digest, then of the previous one
uniform vec4 uBand[8];     // per digest: outer (r0, r1, lines, petals), (style, wave, sway, twist), then inner
uniform vec4 uTrim[2];     // spin, inner and outer edge of the wire, 1 for a blank plate
uniform vec3 uTone[4];     // absorption of the enamel, per digest: outer, inner
uniform sampler2D uGlyphs, uMark;
uniform float uGlyphLod, uMarkLod;
const float TAU = 6.28318530718;
const vec3 GOLD = vec3(.965, .765, .485);
float px, foot;            // size of a pixel and of one sample when the radius is 1

// value and slope of the wave that rocks the lathe's headstock
vec2 rosette(float x, float kind) {
  if (kind < .5) return vec2(sin(x), cos(x));
  if (kind < 2.5) {
    float s = sin(x * .5), up = kind < 1.5 ? 1. : -1.;
    return up * vec2(1.9 * abs(s) - 1.15, .95 * cos(x * .5) * sign(s));
  }
  return vec2(.86 * sin(x) + .34 * sin(2. * x + .6), .86 * cos(x) + .68 * cos(2. * x + .6));
}
// One family of grooves. Returns the groove coordinate and its slope along the radius and around it;
// lean is an extra tilt of the plate, for the raised patterns.
vec3 grooves(float r, float th, vec4 z, vec4 s, float side, out vec2 lean) {
  float depth = z.y - z.x, q = (r - z.x) / depth, n = z.w;
  lean = vec2(0.);
  if (s.x < 2.5) {                       // soleil, barleycorn, lace: waves that turn with the radius
    bool lace = s.x > 1.5;
    float twist = lace ? side * s.w : s.w, sway = s.x > .5 && !lace ? side * s.z : s.z;
    vec2 w = rosette(n * th + twist * q, s.y);
    return vec3(q * z.z + sway * w.x, (z.z + sway * w.y * twist) / depth, sway * w.y * n / r);
  }
  if (s.x < 3.5) {                       // basket: plaits that alternate direction
    vec2 cell = vec2(n * th / TAU, q * s.y), at = fract(cell) - .5;
    lean = vec2(at.y, at.x) * .55;
    bool rings = mod(floor(cell.x) + floor(cell.y), 2.) < .5;
    return rings ? vec3(q * z.z, z.z / depth, 0.) : vec3(s.z * th / TAU, 0., s.z / TAU / r);
  }
  // scales: arcs that overlap like a peacock's feathers, conformal so they stay round
  float k = 4. * n / TAU, v = log(r / z.x) * k + .35, u = th * k;
  float row = ceil(v - 2.), d = 9.;
  vec2 e = vec2(0.);
  for (int i = 0; i < 3; i++) {
    float shift = mod(row, 2.) * 2.;
    e = vec2(mod(u + shift + 2., 4.) - 2., v - row);
    d = length(e);
    if (d < 2.) break;
    row += 1.;
  }
  lean = vec2(e.y, e.x) * .11;
  vec2 g = e / max(d, 1e-4) * s.z * .5 * k / r;
  return vec3(d * .5 * s.z, g.y, g.x);
}
// A V-shaped cut, averaged over one sample in closed form: no flicker however fine the grooves are.
// part(b) - part(a) is the length of [a, b] on the face that spans from lo to hi in every groove.
float part(float x, float lo, float hi) { return floor(x) * (hi - lo) + clamp(fract(x) - lo, 0., hi - lo); }
float hollow(float x) {
  float u = fract(x);
  return floor(x) * .5 + (u < .5 ? u * u : 2. * u - u * u - .5);
}
struct Cut { vec2 dir, lean; vec3 share; float depth, wide, id; };
Cut carve(float r, float th, vec4 z, vec4 s, float side) {
  Cut c;
  vec3 f = grooves(r, th, z, s, side, c.lean);
  float slope = length(f.yz);
  c.wide = clamp(slope * foot, 1e-3, 8.);
  float a = f.x - .5 * c.wide, b = f.x + .5 * c.wide;
  c.dir = f.yz / max(slope, 1e-6);
  c.share.x = (part(b, .03, .47) - part(a, .03, .47)) / c.wide;
  c.share.y = (part(b, .53, .97) - part(a, .53, .97)) / c.wide;
  c.share.z = 1. - c.share.x - c.share.y;
  c.depth = (hollow(b) - hollow(a)) / c.wide;
  c.id = mix(fract(floor(f.x) * .618034), .5, smoothstep(.4, 1., c.wide));
  return c;
}
vec3 mirror(vec3 N) { return reflect(vec3(0., 0., -1.), N); }
float lamp(vec3 R, mat3 m, vec2 size, float soft) {
  vec3 q = R * m;
  if (q.z <= 0.) return 0.;
  vec2 e = smoothstep(size + soft, size - soft, abs(q.xy) / q.z);
  return e.x * e.y;
}
// the room as the cut plate sees it: dark, one large soft light, a warm lamp opposite, a thin cool window
vec3 room(vec3 R, float rough) {
  vec3 c = mix(vec3(.003, .006, .005), vec3(.040, .055, .052), smoothstep(-.5, 1., R.y));
  c += vec3(1., .965, .90) * 1.75 * lamp(R, uLamp[0], vec2(.34, .26), .14 + rough);
  c += vec3(1., .93, .82) * .42 * lamp(R, uLamp[0], vec2(.80, .66), .60 + rough);
  c += vec3(1., .74, .44) * .70 * lamp(R, uLamp[1], vec2(.24, .32), .24 + rough);
  c += vec3(.55, .84, 1.) * .32 * lamp(R, uLamp[2], vec2(.08, .7), .12 + rough);
  return c + vec3(.036, .060, .053) * smoothstep(.7, 1., R.z);
}
// the same room as polished gold sees it: a jeweller's light tent without a trace of green
vec3 tent(vec3 R, float rough) {
  vec3 c = mix(vec3(.030, .024, .018), vec3(.150, .138, .120), smoothstep(-.6, 1., R.y));
  c += vec3(1., .965, .91) * 1.18 * lamp(R, uLamp[0], vec2(.34, .26), .22 + rough);
  c += vec3(1., .94, .85) * .34 * lamp(R, uLamp[0], vec2(.85, .70), .60 + rough);
  c += vec3(1., .80, .56) * .46 * lamp(R, uLamp[1], vec2(.24, .32), .30 + rough);
  return c + vec3(.30, .275, .235) * smoothstep(.35, 1., R.z);
}
vec3 gold(vec3 N, float rough, float shade) {
  float rim = pow(1. - clamp(N.z, 0., 1.), 4.);
  return tent(mirror(N), rough) * mix(GOLD, vec3(1., .96, .88), rim * .5) * shade + GOLD * GOLD * .022;
}
vec3 wire(vec2 out2, float x) { return gold(normalize(vec3(out2 * x * .95, .75)), .04, 1.); }

// light that comes back through the enamel from both faces of a groove and from its softened ridge
vec3 facets(Cut c, vec2 p, vec2 out2, vec2 around, vec3 tone) {
  vec2 base = p * .1 + (out2 * c.lean.x + around * c.lean.y) * .47, d = (out2 * c.dir.x + around * c.dir.y) * .47;
  vec3 l = room(mirror(normalize(vec3(base - d, 1.))), .05) * c.share.x + room(mirror(normalize(vec3(base + d, 1.))), .05) * c.share.y;
  if (c.share.z > .004) l += room(mirror(normalize(vec3(base, 1.))), .05) * c.share.z;
  return l * exp(-tone * 1.75 * (.60 + 1.05 * c.depth)) * (.93 + .14 * c.id);
}
vec3 engraving(vec2 p, float r, float th, vec2 out2, vec2 around, vec4 z, vec4 s, vec3 tone) {
  Cut a = carve(r, th, z, s, 1.);
  vec3 l = facets(a, p, out2, around, tone);
  if (s.x > .5 && s.x < 2.5) {           // two passes of the tool: the deeper one wins
    Cut b = carve(r, th, z, s, -1.);
    l = mix(facets(b, p, out2, around, tone), l, clamp(.5 + (a.depth - b.depth) / (a.wide + b.wide), 0., 1.));
  }
  return l;
}

vec4 seal(vec2 p) {
  float r = length(p), alpha = smoothstep(1., 1. - px * 1.25, r);
  if (alpha <= 0.) return vec4(0.);
  float th = atan(p.x, p.y), turn = fract(th / TAU + 1.);
  vec2 out2 = p / max(r, 1e-5), around = vec2(out2.y, -out2.x);
  if (r > .9445) {
    // bezel: one polished lip, a hairline groove, a narrow chamfer
    vec3 c;
    if (r > .9655) {
      float x = (r - .98275) / .01725;
      c = gold(normalize(vec3(out2 * x * 1.12, sqrt(max(0., 1. - x * x * .82)) + .10)), .05, mix(.55, 1., smoothstep(-1., -.62, x)));
    } else if (r > .9615) c = GOLD * GOLD * .010;
    else c = gold(normalize(vec3(-out2 * .58, 1.)), .05, mix(.62, .96, smoothstep(-1., -.3, (r - .953) / .0085)));
    return vec4(c, 1.) * alpha;
  }
  // which plate this point shows: the new one spreads around the circle and from the rim inwards
  bool rim = r > uRing;
  float front = 1. - uCut * 1.04;
  int k = turn < (rim ? min(uSweep, uCut * 1.1) : uSweep) && (rim || r > front) ? 0 : 1;
  vec4 trim = uTrim[k];
  bool blank = trim.w > .5, inside = r < trim.y;
  vec3 tone = uTone[k * 2 + (inside ? 1 : 0)];
  float line = max(.0034, px * .62);
  if (abs(r - uRing - .003) < line) return vec4(wire(out2, (r - uRing - .003) / line), 1.);
  if (r > trim.y && r < trim.z) return vec4(wire(out2, (r - (trim.y + trim.z) * .5) / ((trim.z - trim.y) * .5)), 1.);
  if (abs(r - ${HALLMARK}) < line * 1.25) return vec4(wire(out2, (r - ${HALLMARK}) / (line * 1.25)), 1.);

  vec3 col, ink = vec3(0.);
  float drawn = 0.;
  if (rim || blank || r < ${HALLMARK}) {
    // plain enamel, dark enough for the digits on every tone
    vec3 s = room(mirror(normalize(vec3(p * .1, 1.))), .05);
    col = exp(-tone * 2.7) * (.055 + s) + exp(-tone * 3.6) * .05;
    col *= min(1., .034 / max(dot(col, vec3(.2126, .7152, .0722)), 1e-4));
    vec2 key = normalize(uLamp[0][2].xy);
    if (rim) {
      float s = turn * 64., id = floor(s), across = (fract(s) - .5) * TAU / 64. * r, high = r - uRing;
      int i = int(id);
      uint word = uHash[k * 2 + (i >> 5)][(i >> 3) & 3], digit = (word >> uint(28 - 4 * (i & 7))) & 15u;
      ink = GOLD * mix(.50, .96, smoothstep(-1., 1., dot(out2, key)));
      if (blank || uDigits > 1.5) {
        float tall = blank ? .022 : mix(.012, .064, (float(digit) + .5) / 16.), half_ = max(.0085, px * .55);
        drawn = smoothstep(half_ + px * .5, half_ - px * .5, abs(across)) * smoothstep(px, 0., high - .022 - tall) * smoothstep(-px, 0., high - .022);
        if (uDigits < .5) drawn = 0.;
        if (blank) drawn *= id < uRead * 64. ? 1. : .30;
      } else if (uDigits > .5) {
        vec2 g = vec2(across / .064 + .5, (high - .022) / .064);
        if (g.x > 0. && g.x < 1. && g.y > 0. && g.y < 1.) drawn = textureLod(uGlyphs, vec2((float(digit) + g.x) / 16., g.y), uGlyphLod).r;
        // a lozenge where reading starts, a point after every eighth digit
        vec2 q = vec2((fract(turn * 8. + .5) - .5) * TAU / 8. * r, high - .053);
        float mark = turn > .96 || turn < .04 ? abs(q.x) * 1.35 + abs(q.y) * .62 - .0088 : length(q) - .0036;
        drawn = max(drawn, smoothstep(px * .6, -px * .6, mark));
      }
    } else if (r < ${HALLMARK}) {
      // the maker's V in raised gold. It never varies.
      vec2 g = p / ${HALLMARK} * .60 + .5, e = vec2(.006, 0.);
      drawn = textureLod(uMark, g, uMarkLod).r;
      vec2 slope = vec2(textureLod(uMark, g - e.xy, uMarkLod).g - textureLod(uMark, g + e.xy, uMarkLod).g,
        textureLod(uMark, g - e.yx, uMarkLod).g - textureLod(uMark, g + e.yx, uMarkLod).g);
      ink = gold(normalize(vec3(slope * 2.2 + p * .5, 1.)), .06, 1.) * 1.35;
    }
  } else {
    int b = k * 4 + (inside ? 2 : 0);
    col = engraving(p, r, th + trim.x, out2, around, uBand[b], uBand[b + 1], tone) * vec3(.97, .96, .93);
    col += exp(-tone * 2.1) * .04 * (1. + p.y * .16);
  }
  // the glass over the plate: a broad veil with one crisp horizon, as on a domed crystal
  vec2 key = normalize(uLamp[0][2].xy);
  float veil = smoothstep(-.35, 1.05, dot(p, key)), horizon = smoothstep(.006, -.006, length(p - key * 1.42) - 1.22);
  col += vec3(.92, 1., .97) * (.003 + .012 * veil + .015 * horizon * veil);
  col = mix(col, ink, drawn);
  // the light on the tool while it cuts, and on the line between two digests
  if (uCut > .001 && uCut < .999 && !rim) col += vec3(1., .86, .6) * (exp(-abs(r - front) * 240.) * .9 + exp(-abs(r - front) * 34.) * .10);
  if (uSweep > .001 && uSweep < .999) col += vec3(1., .86, .6) * exp(-abs(turn - uSweep) * TAU * r * 110.) * .75;
  // the shadow of the rim, and of the ring's edge
  col *= mix(1., .36, smoothstep(.900, .9445, r));
  col *= 1. - .22 * smoothstep(.012, 0., abs(r - uRing - .003));
  return vec4(col, 1.);
}
vec3 film(vec3 c) {
  c *= 1.16;
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(c, l * vec3(1.02, 1., .94), smoothstep(.35, 1.6, l) * .55);
  return clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
}
void main() {
  px = 2. / uSize.y;
  foot = px / float(uGrid);
  vec4 sum = vec4(0.);
  for (int i = 0; i < uGrid * uGrid; i++) {
    vec2 j = (vec2(i % uGrid, i / uGrid) + .5) / float(uGrid) - .5;
    sum += seal((gl_FragCoord.xy + j) / uSize * 2. - 1.);
  }
  sum /= float(uGrid * uGrid);
  vec3 c = pow(film(sum.rgb / max(sum.a, 1e-4)), vec3(1. / 2.2));
  pixel = vec4(c * sum.a, sum.a);
}`;

const REST = [-0.5, 0.62, 0.6];
// a plate before it is cut: black enamel
const PLAIN = [0.028, 0.035, 0.034];
let gl, surface, uniforms, ready;
// what the card was last asked for, whether something was asked since, and until when the page has its thread to itself
let order = null, asked = false, rest = 0;
function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}
function texture(unit, width, height, paint) {
  const sheet = document.createElement("canvas"), g = sheet.getContext("2d");
  sheet.width = width;
  sheet.height = height;
  g.fillRect(0, 0, width, height);
  g.fillStyle = "#fff";
  paint(g);
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
async function build() {
  const program = gl.createProgram(), parallel = gl.getExtension("KHR_parallel_shader_compile");
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  // let the driver compile beside the page, not in front of it
  while (parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await new Promise((done) => setTimeout(done, 16));
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
  gl.useProgram(program);
  uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name.replace("[0]", "")] = gl.getUniformLocation(program, name);
  }
  texture(0, 1024, 64, (g) => {
    g.textAlign = "center";
    g.font = '500 60px Jost, Futura, "Century Gothic", sans-serif';
    Array.from("0123456789ABCDEF", (digit, i) => g.fillText(digit, i * 64 + 32, 54));
  });
  // the V: its outline in red, and in green a slope that rises towards it
  texture(1, 512, 512, (g) => {
    const path = new Path2D(V);
    g.translate(256, 256);
    g.scale(1.5, 1.5);
    g.translate(-130, -90);
    g.lineJoin = g.lineCap = "round";
    g.globalCompositeOperation = "lighten";
    for (let i = 1; i <= 16; i++) {
      g.strokeStyle = `rgb(0 ${i * 15} 0)`;
      g.lineWidth = 17 - i;
      g.stroke(path);
    }
    g.fillStyle = g.strokeStyle = "#ff0";
    g.lineWidth = 1;
    g.fill(path);
    g.strokeStyle = "#f00";
    g.lineWidth = 8;
    g.stroke(path);
  });
  gl.uniform1i(uniforms.uGlyphs, 0);
  gl.uniform1i(uniforms.uMark, 1);
  gl.enable(gl.SCISSOR_TEST);
  gl.clearColor(0, 0, 0, 0);
  return true;
}
/** Whether the card has carried out its orders in time. No pixel is read for that: tools against tracking would warn of it. */
async function settled(limit) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), begun = performance.now();
  gl.flush();
  do {
    await new Promise((done) => setTimeout(done, 1));
    if (gl.isContextLost()) return false;
    if (gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) return true;
  } while (performance.now() - begun < limit);
  return false;
}
/**
 * Whether seals can be drawn without holding up the page. A processor that stands in for the card needs a second or more
 * for each, and browsers do not always say so. Some never answer at all, which the first question finds out. The first
 * drawing also readies the program. One quick drawing after it is enough, because a page that is still loading answers late.
 */
async function quick() {
  const plate = { hash: "0".repeat(64), grid: 2 }, answers = (await settled(1000)) && paint(16, plate) && (await settled(4000));
  for (const end = performance.now() + 1500; answers && performance.now() < end; await new Promise(requestAnimationFrame)) {
    const begun = performance.now();
    if (paint(256, plate) && (await settled(400)) && performance.now() - begun < 30) return true;
  }
  // From here on every seal is a picture or a line drawing.
  uniforms = null;
  return false;
}
/*
 * Programs that stand in for a graphics card. Chrome on a computer without one no longer refuses the context, and compiling
 * the seal there blocks its graphics process for so long that the next page doesn't open. So the name has to be asked first.
 * Firefox gives it as RENDERER, the others only through the extension.
 */
const STAND_IN = /swiftshader|llvmpipe|softpipe|software|basic render/i;
function standIn() {
  const name = String(gl.getParameter(gl.RENDERER));
  if (STAND_IN.test(name)) return true;
  const told = /^webkit webgl$/i.test(name) && gl.getExtension("WEBGL_debug_renderer_info");
  return Boolean(told) && STAND_IN.test(gl.getParameter(told.UNMASKED_RENDERER_WEBGL));
}
// Where the browser itself speaks of software rendering, that counts as no WebGL at all. With options, somebody has decided.
export function start(options) {
  return (ready ||= (async () => {
    surface = document.createElement("canvas");
    surface.width = surface.height = 1;
    gl = surface.getContext("webgl2", { antialias: false, depth: false, failIfMajorPerformanceCaveat: true, ...options });
    if (!gl || (!options && standIn())) return false;
    const prepare = async () => (await build()) && (Boolean(options) || quick());
    surface.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      // What was compiled is gone with the card. Until it is there again, nothing can be drawn.
      uniforms = order = null;
    });
    surface.addEventListener("webglcontextrestored", async () => (await prepare()) && seals.forEach((seal) => seal.refresh()));
    try {
      await document.fonts.load("500 60px Jost", "0123456789ABCDEF");
    } catch { /* the fallback font has the same digits */ }
    return prepare();
  })());
}

const bits = (hash) => Array.from({ length: 8 }, (_, i) => (hash ? parseInt(hash.slice(i * 8, i * 8 + 8), 16) : 0));
const absorb = (light) => light.map((v) => -Math.log(v) / 1.55);
function engraving(hash, ring) {
  if (!hash) return { bands: Array(16).fill(1), trim: [0, 0.5 - WIRE, 0.5, 1], tones: [...absorb(PLAIN), ...absorb(PLAIN)] };
  const p = plan(hash);
  const band = (b, r1) => {
    const c = cut(b, r1, GROOVE);
    const how = c.style === 3 ? [3, c.rows, c.rays, 0] : c.style === 4 ? [4, 0, c.arcs, 0] : [c.style, c.wave, c.sway, c.twist];
    return [c.r0, c.r1, c.lines, c.n, ...how];
  };
  return {
    bands: [...band(p.outer, ring - 0.005), ...band(p.inner, p.inner.r1)],
    trim: [p.spin, p.split - WIRE, p.split, 0],
    tones: [...absorb(TONES[p.tone].light), ...absorb(TONES[p.centre].light)],
  };
}
// two edges and the direction of a rectangular light, column by column
function lamps([x, y, z]) {
  const unit = (v) => v.map((n) => n / Math.hypot(...v));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const key = unit([x, y, z]);
  return [key, unit([-key[0], -key[1] * 0.8, key[2]]), unit([key[1], -key[0], 0.6])].flatMap((c) => {
    const u = unit(cross([0, 1, 0.001], c));
    return [...u, ...cross(c, u), ...c];
  });
}
/*
 * Draws one seal, or one horizontal strip of it, into a 2D canvas.
 *   hash, from   the digest and the one it replaces; null is a blank plate
 *   cut, sweep   how much of the new digest is visible, from the rim inwards and around the circle
 *   read         share of the marks that are lit on a blank plate
 *   css          width on the page: small seals carry marks in place of digits, tiny ones nothing
 */
export function draw(target, options) {
  const size = target.width, rows = paint(size, options);
  if (!rows) return false;
  asked = true;
  const [y0, y1] = rows, g = target.getContext("2d"), top = size - y1, height = y1 - y0;
  g.clearRect(0, top, size, height);
  g.drawImage(surface, 0, surface.height - y1, size, height, 0, top, size, height);
  return true;
}
/** Draws on the shared surface and returns the first and the last row, counted from below. */
function paint(size, { hash, from = hash, css = size, grid = 4, cut: done = 1, sweep = 1, read = 1, light = REST, strip = [0, 1] }) {
  const tiny = css < 72, ring = tiny ? 0.925 : RING;
  if (!size || !uniforms || gl.isContextLost()) return null;
  if (surface.width < size || surface.height < size) surface.width = surface.height = size;
  const y0 = Math.floor(strip[0] * size), y1 = Math.floor(strip[1] * size);
  const now = engraving(hash, ring), was = from === hash ? now : engraving(from, ring);
  gl.viewport(0, 0, size, size);
  gl.scissor(0, y0, size, y1 - y0);
  gl.uniform2f(uniforms.uSize, size, size);
  gl.uniform1i(uniforms.uGrid, grid);
  gl.uniform1f(uniforms.uCut, done);
  gl.uniform1f(uniforms.uSweep, sweep);
  gl.uniform1f(uniforms.uRead, read);
  gl.uniform1f(uniforms.uRing, ring);
  gl.uniform1f(uniforms.uDigits, tiny ? 0 : css < 312 ? 2 : 1);
  gl.uniformMatrix3fv(uniforms.uLamp, false, new Float32Array(lamps(light)));
  gl.uniform4uiv(uniforms.uHash, new Uint32Array([...bits(hash), ...bits(from)]));
  gl.uniform4fv(uniforms.uBand, new Float32Array([...now.bands, ...was.bands]));
  gl.uniform4fv(uniforms.uTrim, new Float32Array([...now.trim, ...was.trim]));
  gl.uniform3fv(uniforms.uTone, new Float32Array([...now.tones, ...was.tones]));
  const texel = (extent, source) => Math.max(0, Math.log2(source / ((extent * size) / 2)));
  gl.uniform1f(uniforms.uGlyphLod, texel(0.064, 64));
  gl.uniform1f(uniforms.uMarkLod, texel((2 * HALLMARK) / 1.2, 512));
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return [y0, y1];
}

// ---- seals on the page ----
const STRIPS = 6;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const calm = () => still.matches || document.documentElement.classList.contains("paused");
const seals = new Set();
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);
let frame = 0, last = 0, pointer = null, moved = false, listening = false;
/*
 * Whether the card has finished the last picture. While it hasn't, a moving seal keeps the one it shows. So a slow device
 * moves the light less often, and every picture is as sharp as the resting one.
 */
function free() {
  return performance.now() >= rest && (!order || gl.getSyncParameter(order, gl.SYNC_STATUS) === gl.SIGNALED);
}
function wake() {
  frame ||= requestAnimationFrame(tick);
}
function tick(now) {
  const dt = last ? Math.min(48, now - last) : 16, look = moved;
  last = now;
  frame = 0;
  moved = asked = false;
  let busy = false;
  const begun = performance.now(), able = free();
  for (const seal of seals) busy = seal.step(now, dt, look, able) || busy;
  if (asked) {
    if (order) gl.deleteSync(order);
    order = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    // Some browsers wait for the card themselves. Then the page gets as much time as the drawing took.
    rest = 2 * performance.now() - begun;
  }
  if (busy) wake();
  else last = 0;
}
function listen() {
  if (listening) return;
  listening = true;
  const look = () => {
    if (calm()) return;
    moved = true;
    wake();
  };
  addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    pointer = [event.clientX, event.clientY];
    look();
  }, { passive: true });
  addEventListener("scroll", look, { passive: true });
}
// Where the key light stands for a seal at this place: with the pointer, or with the scroll position.
function aim(host) {
  const box = host.getBoundingClientRect(), cx = box.left + box.width / 2, cy = box.top + box.height / 2;
  if (!pointer) {
    const t = Math.max(-1, Math.min(1, (cy - innerHeight / 2) / innerHeight)) * 2.2 - 0.68;
    return [Math.sin(t) * 0.8, Math.cos(t) * 0.8, 0.6];
  }
  const x = (pointer[0] - cx) / (box.width * 0.9), y = (cy - pointer[1]) / (box.width * 0.9);
  const far = Math.hypot(x, y) || 1, k = Math.min(1.15, Math.max(0.62, far)) / far;
  return [x * k, y * k, 0.6];
}

/*
 * mount(host, hash, options) keeps a picture of the seal inside host. Without a digest the plate is blank.
 *   follow   the light follows the pointer, or the scroll position on touch screens
 *   engrave  cut the pattern from a blank plate when it first appears
 * Until WebGL has proved quick enough, and where it hasn't, the fine-line drawing takes its place, unless a finished
 * picture of the same digest is already there.
 */
export function mount(host, hash = null, { follow = false, engrave = false } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  canvas.setAttribute("aria-hidden", "true");
  let from = hash, gone = false, visible = false, plain = true, overdue = false, drawn = false, width = 0;
  let light = [...REST], goal = [...REST], motion = null, strip = STRIPS, dirty = true, share = 0, lit = 0;
  const wanted = () => Math.round(Math.min(1280, width * Math.min(devicePixelRatio || 1, 2)));
  const begin = (kind) => {
    motion = calm() ? null : { kind, time: kind === "cut" ? 1100 : 620 };
    if (!motion) from = hash;
  };
  const poster = hash;
  let sketch = null;
  const trace = () => {
    const next = picture(hash, { ink: "screen" });
    if (sketch) sketch.replaceWith(next);
    else host.append(next);
    sketch = next;
    host.dataset.seal = "drawn";
  };
  const stand = () => {
    if (plain && overdue && visible && !sketch && (hash !== poster || !host.querySelector("img, svg"))) trace();
  };
  const late = () => {
    overdue = true;
    stand();
  };
  // The drawing lies above the seal and fades as soon as that is there.
  const fade = (drawing) => {
    if (calm()) drawing.remove();
    else drawing.animate({ opacity: 0 }, { duration: 240, easing: "ease-out" }).onfinish = () => drawing.remove();
  };
  const seal = {
    refresh() {
      dirty = true;
      wake();
    },
    step(now, dt, look, able) {
      if (gone || !visible) return false;
      const size = wanted(), paused = calm();
      if (!size) return false;
      if (paused && motion) motion = null, from = hash, dirty = true;
      if (paused) goal = [...light];
      else if (follow && look) goal = aim(host);
      let moving = false, done = 1, sweep = 1;
      if (motion) {
        motion.begun ??= now;
        const t = Math.min(1, (now - motion.begun) / motion.time);
        if (motion.kind === "cut") done = ease(t);
        else sweep = ease(t);
        motion.far = t > 0.5;
        moving = true;
        if (t >= 1) motion = null, from = hash;
      }
      const pull = 1 - Math.exp(-dt / 110);
      if (Math.hypot(goal[0] - light[0], goal[1] - light[1]) > 0.002) {
        light = light.map((v, i) => v + (goal[i] - v) * pull);
        moving = true;
      }
      if (Math.abs(share - lit) > 0.002 && !hash) {
        lit = paused ? share : lit + (share - lit) * pull;
        moving = true;
      }
      dirty ||= moving || canvas.width !== size;
      if (!able && (dirty || strip < STRIPS)) return true;
      const options = { hash, from, css: width, light, read: lit };
      if (canvas.width !== size) canvas.width = canvas.height = size;
      if (dirty) {
        dirty = false;
        const painted = draw(canvas, { ...options, cut: done, sweep, grid: 2 });
        // The browser can take the graphics card away for a while. The line drawing stands in until it is back.
        if (!painted) sketch || trace();
        else if (sketch || !drawn) {
          if (sketch) fade(sketch);
          sketch = null;
          host.dataset.seal = "live";
        }
        drawn ||= painted;
        strip = 0;
        return true;
      }
      if (strip < STRIPS) {
        draw(canvas, { ...options, grid: 4, strip: [strip / STRIPS, (strip + 1) / STRIPS] });
        strip++;
        return strip < STRIPS;
      }
      return false;
    },
    // changes the digest: a blank plate is cut from the rim inwards, another seal is replaced around the circle
    show(next, animate = true) {
      if (next === hash) return;
      // A turn that is past its middle counts as done. So the seal never falls back to the one before while somebody types.
      from = drawn && (!motion || motion.far) ? hash : from;
      hash = next;
      if (plain || sketch) trace();
      if (animate && drawn && hash) begin(from ? "sweep" : "cut");
      else motion = null, from = hash;
      if (!hash) share = lit = 0;
      dirty = true;
      wake();
    },
    // lights the marks of a blank plate
    read(next) {
      share = Math.max(0, Math.min(1, next));
      wake();
    },
    // a transparent picture of the seal for saving
    async snapshot(size = 1600) {
      if (!hash || !(await start())) return null;
      const sheet = document.createElement("canvas");
      sheet.width = sheet.height = size;
      for (let i = 0; i < 8; i++) {
        if (!draw(sheet, { hash, css: size, strip: [i / 8, (i + 1) / 8] })) return null;
        await new Promise(requestAnimationFrame);
      }
      return new Promise((done) => sheet.toBlob(done, "image/png"));
    },
    remove() {
      gone = true;
      clearTimeout(timer);
      seals.delete(seal);
      sizes.disconnect();
      views.disconnect();
      canvas.remove();
      sketch?.remove();
      delete host.dataset.seal;
    },
  };
  const sizes = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    seal.refresh();
  });
  const views = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    stand();
    if (visible && follow) moved = true;
    if (visible) wake();
  }, { rootMargin: "120px" });
  views.observe(host);
  const timer = setTimeout(late, 250);
  start().then((able) => {
    clearTimeout(timer);
    if (gone) return;
    if (!able) return late();
    plain = false;
    // what somebody already sees isn't taken away to be cut again
    if (engrave && hash && !(sketch && visible)) from = null, begin("cut");
    if (follow) listen(), (moved = true);
    if (sketch) sketch.before(canvas);
    else host.append(canvas);
    seals.add(seal);
    sizes.observe(host);
  });
  return seal;
}
still.addEventListener("change", () => seals.forEach((seal) => seal.refresh()));
// a pause takes effect at once
new MutationObserver(wake).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
