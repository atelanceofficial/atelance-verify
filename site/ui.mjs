/* What every screen shares: the page's copy, number formats, elements, icons and copy buttons. */
import { paths } from "./icons.mjs?v=15604eb3";

const root = document.documentElement;
export const t = JSON.parse(document.getElementById("copy").textContent);
export const version = root.dataset.version;
/** The language as reports name it: "tr", "zh", … */
export const lang = root.lang.split("-")[0];
// Digits, digests and dates stay in Latin numerals in every language, as they are inside the files.
export const locale = lang === "ar" ? "ar-u-nu-latn" : root.lang;
/** The page is written in British English: "28 December 2026", and "MD5, SHA-1 and BLAKE3" without a comma before "and" */
const british = lang === "en" ? "en-GB" : locale;
export const rtl = root.dir === "rtl";
export const $ = (id) => document.getElementById(id);
/** Text from a file or a file name with its control characters spelled out. */
export const { visible, signs } = VerifyEngine;

// ---- numbers and words ----
const number = new Intl.NumberFormat(locale), plurals = new Intl.PluralRules(locale);
const exact = new Intl.NumberFormat(locale, { style: "unit", unit: "byte", unitDisplay: "long" });
export const fmt = (value) => number.format(value);
export const percent = (share) => new Intl.NumberFormat(locale, { style: "percent" }).format(share);
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (whole, key) => (key in values ? values[key] : whole));
/** "Lines: 12", with the colon and the spaces this language uses. */
export const pair = (label, value) => fill(t.pair, { label, value });
/** A value or a name in a line that is copied or saved. After an Arabic label, "$48,000" and "2027-04 offer.txt" would change their order, because plain text has no markup. The cells of a row stay clean for a spreadsheet. */
export const isolate = (text) => (rtl && !text.includes("\t") ? `\u2068${text}\u2069` : text);
/** "Expected checksum (SHA-256)", in Chinese with the brackets of its own script. */
export const aside = (label, more) => (lang === "zh" ? `${label}（${more}）` : `${label} (${more})`);
// The marks keep the facts in their order where the page runs from right to left.
const DOT = rtl ? "\u200f · \u200f" : " · ";
/** "PDF · 1,4 kB" */
export const dots = (...facts) => facts.flat().filter(Boolean).join(DOT);
/** The same for the screen, as nodes: a line ends after a dot and not inside a short fact like "Lines: 13". */
export const factsLine = (...facts) => {
  const all = dots(...facts);
  return !all ? [] : all.split(DOT).flatMap((fact, i) => [i > 0 && DOT.replace(" ", "\u00a0"), fact.length < 24 ? el("span.fact", fact) : fact]).filter(Boolean);
};
/** The same as items of a ".file-line", which hides the dot at the end of a line. The blanks keep the facts apart if somebody copies the line. */
export const factItems = (...facts) => dots(...facts).split(DOT).flatMap((fact, i) => [i > 0 && " ", el("span", fact)]);
/** What stands between two sentences. Chinese needs no space. */
export const gap = lang === "zh" ? "" : " ";
export const sentences = (...parts) => parts.filter(Boolean).join(gap);
/** Picks the plural form for n and inserts the formatted number as {n}. */
export const count = (forms, n, values) => fill(forms[plurals.select(n)] ?? forms.other, { n: fmt(n), ...values });
/**
 * "MD5 and SHA-1". Chinese lists names with a comma of its own and joins clauses without a word between them.
 * A clause that does not come first starts small: "1 archivo no coincide y falta 1 archivo".
 */
export const both = (parts, clauses = false) => {
  const list = clauses ? parts.map((part, i) => (i ? part[0].toLocaleLowerCase(lang) + part.slice(1) : part)) : parts;
  return lang === "zh" ? list.join(clauses ? "，" : "、") : new Intl.ListFormat(british, { type: "conjunction" }).format(list);
};
/** "BLAKE3 or SHA3-256" */
export const either = (parts) => new Intl.ListFormat(british, { type: "disjunction" }).format(parts);
/** Intl writes "39字节", but between a number and a Chinese word the sentences of this page have a space. */
const spaced = (text) => text.replace(/(\d)(?=\p{Script=Han})/u, "$1 ");
export const bytes = (n) => spaced(exact.format(n));
const UNITS = ["kilobyte", "megabyte", "gigabyte", "terabyte"];
export function size(n) {
  if (n < 1000) return bytes(n);
  let value = n / 1000, step = 0;
  // 999.96 kB would be printed as 1,000.0 kB
  while (value >= 999.95 && step < 3) value /= 1000, step++;
  // "MB" is read everywhere, but its Arabic short form "م.ب" is a riddle.
  return new Intl.NumberFormat(locale, { style: "unit", unit: UNITS[step], unitDisplay: lang === "ar" ? "long" : "short", maximumFractionDigits: value < 100 ? 1 : 0 }).format(value);
}
export function duration(seconds) {
  const long = seconds >= 90, value = long ? Math.round(seconds / 60) : Math.max(1, Math.round(seconds));
  return spaced(new Intl.NumberFormat(locale, { style: "unit", unit: long ? "minute" : "second", unitDisplay: "long" }).format(value));
}
/** "28 December 2026 at 17:00" */
export const today = (date) => new Intl.DateTimeFormat(british, { dateStyle: "long", timeStyle: "short" }).format(date);
/** Search ignores case, accents, width and the Turkish dot, so "isik" finds "Işık". */
export const fold = (text) => text.normalize("NFKD").replace(/\p{M}+/gu, "").replace(/\u0640/g, "").replace(/[ıİI]/g, "i").toLowerCase().replace(/ß/g, "ss");

// ---- elements ----
/** "SHA-256" and "UTF-8" do not break at their hyphen. Only the screen gets the joiner, reports keep the plain name. */
export const whole = (text) => text.replace(/\b(SHA|UTF|Windows)-(?=\d)/g, "$1-\u2060");
/**
 * el("p.fine", { id: "x", style: { "--n": 2 } }, "text", node). Strings become text nodes, never markup.
 * Styles go through the object model, because the policy of this page forbids style attributes.
 */
export function el(name, ...children) {
  const [tag, ...classes] = name.split(".");
  const node = document.createElement(tag);
  if (classes.length) node.className = classes.join(" ");
  const add = (child) => {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) child.forEach(add);
    else if (child.constructor === Object) {
      for (const [key, value] of Object.entries(child)) {
        if (key === "style") for (const [property, set] of Object.entries(value)) node.style.setProperty(property, set);
        else if (typeof value === "function") node.addEventListener(key.slice(2), value);
        else if (value !== false && value !== null && value !== undefined) node.setAttribute(key, value === true ? "" : value);
      }
    } else node.append(typeof child === "string" && !/^(?:bdi|code)$/.test(tag) ? whole(child) : child);
  };
  children.forEach(add);
  return node;
}
export function vector(tag, attributes, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}
export const icon = (name) => vector("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", class: `icon i-${name}` }, vector("path", { d: paths[name] }));
/** look: "button" is the one filled button of a screen, "quiet" an underlined word, "chip" a filter. */
export function button(label, { symbol, look = "quiet", ...attributes } = {}) {
  return el(`button.${look}`, { type: "button", ...attributes }, symbol && icon(symbol), el("span", label));
}
/** Left to right and never translated: digests, commands. */
export const code = (text, attributes) => el("code", { dir: "ltr", translate: "no", ...attributes }, text);
export const latin = (text) => el("bdi", { dir: "ltr" }, text);
/** A path reads from left to right even when a folder has an Arabic name, and breaks after a slash. */
export function path(text) {
  const node = code("");
  text.split("/").forEach((part, i) => {
    if (i) node.append("/", el("wbr"));
    node.append(el("bdi", visible(part)));
  });
  return node;
}
/** Copy with a name inside. The name is isolated, so its direction cannot disturb the sentence, and no translator touches it. */
export function sentence(text, values) {
  return text.split(/(\{\w+\})/).map((part) => {
    const value = values[/^\{(\w+)\}$/.exec(part)?.[1]];
    return value === undefined ? whole(part) : value instanceof Node ? value : el("bdi", { translate: "no" }, String(value));
  });
}

// ---- a digest in groups of eight ----
const groups = (hex) => hex.match(/.{1,8}/g) || [];
/**
 * Every group stays whole at a line end, and copying by hand yields the digits in one piece.
 * Digits that differ from the other value are marked.
 */
export function digits(hex, { other = "", ...attributes } = {}) {
  let at = 0;
  return code("", { class: "digits", ...attributes }).appendChild(el("span", groups(hex).map((group) => {
    const box = el("span");
    let run = null;
    for (const digit of group) {
      const differs = other && other[at++] !== digit;
      if (differs && !run) box.append(run = el("mark"));
      else if (!differs) run = null;
      if (run) run.textContent += digit;
      else box.append(digit);
    }
    box.normalize();
    return box;
  }))).parentNode;
}

/** A text that is nowhere on the page appears under its button when the clipboard is out of reach. */
function byHand(control, text) {
  const row = control.closest(".actions");
  let line = row.nextElementSibling;
  if (!line?.matches(".by-hand")) row.after(line = el("p.by-hand", { translate: "no" }));
  line.dir = text.includes("\n") ? "auto" : "ltr";
  line.textContent = text;
  return line;
}
// ---- clipboard and downloads ----
/**
 * Writes to the clipboard and confirms on the button itself. If the browser refuses, the text is selected instead.
 * fallback() gives the element that shows the text already, and name() the label of a button that changes it.
 */
export function copies(control, read, { fallback, name } = {}) {
  const label = control.querySelector("span") || control, original = label.textContent;
  let timer;
  control.addEventListener("click", async () => {
    const text = read();
    control.style.minInlineSize = `${control.offsetWidth}px`; // "Copied" is shorter, and the buttons beside it stay where they are
    try {
      await navigator.clipboard.writeText(text);
      label.textContent = t.copied;
      control.dataset.done = "";
    } catch {
      label.textContent = t.copyFailed;
      getSelection().selectAllChildren(fallback ? fallback() : byHand(control, text));
    }
    say(label.textContent);
    clearTimeout(timer);
    timer = setTimeout(() => {
      label.textContent = name ? name() : original;
      control.style.minInlineSize = "";
      delete control.dataset.done;
    }, 2400);
  });
  return control;
}
/** use(text) runs when a one-line field has new text. A paste is complete, typing is not. */
export function onEntry(field, use) {
  let timer = 0, whole = false;
  const toStart = () => (field.scrollLeft = 0);
  const read = () => {
    clearTimeout(timer);
    timer = 0;
    use(field.value);
    if (!whole) return;
    // Firefox moves to the end of what was pasted only when it draws the next picture.
    toStart();
    requestAnimationFrame(toStart);
  };
  field.addEventListener("input", ({ inputType }) => {
    whole = /^(?:insertFromPaste|insertFromDrop|deleteByCut)$/.test(inputType);
    clearTimeout(timer);
    timer = setTimeout(read, whole ? 0 : 350);
  });
  // The field shows one line, so Enter doesn't start another. It says that the value is complete, and on a phone the keyboard goes.
  field.addEventListener("beforeinput", (event) => {
    if (!/^insert(?:LineBreak|Paragraph)$/.test(event.inputType)) return;
    event.preventDefault();
    if (timer) read();
    if (touch.matches) field.blur();
  });
  field.addEventListener("blur", toStart);
}
export function save(content, type, name) {
  const address = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const link = el("a", { href: address, download: name, hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(address), 30000);
}
/** What a saved file is called: the subject's own name without characters some system refuses. */
export const safeName = (name) => [...name.replace(/[\\/:*?"<>|\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "_").replace(/^\.+/, "_")].slice(0, 80).join("") || "verify";
/** Plain text for people: a byte order mark and Windows line ends open correctly everywhere. */
export const saveText = (lines, name) => save(`\uFEFF${lines.join("\r\n")}\r\n`, "text/plain;charset=utf-8", `${safeName(name)}.verify.txt`);
export const saveJson = (value, name) => save(`${JSON.stringify(value, null, 2)}\n`, "application/json", `${safeName(name)}.verify.json`);

// ---- announcements that have no place of their own on the screen ----
const voice = el("p.sr", { role: "status" });
document.body.append(voice);
let speaking = 0;
export function say(text) {
  cancelAnimationFrame(speaking);
  voice.textContent = "";
  speaking = requestAnimationFrame(() => (voice.textContent = text));
}
/** Fills a place that is read aloud whenever it changes. The same words again would be spoken again, after every letter somebody types. */
export function tell(place, ...content) {
  const next = el("div", ...content);
  if (next.textContent !== place.textContent) place.replaceChildren(...next.childNodes);
}

// ---- motion ----
const still = matchMedia("(prefers-reduced-motion: reduce)");
export const calm = () => still.matches || root.classList.contains("paused");
export const touch = matchMedia("(hover: none)");
/** Goes up to a heading that has changed while somebody was looking at something further down. */
export function lookUp(heading) {
  if (heading.getBoundingClientRect().top < (globalThis.visualViewport?.offsetTop ?? 0)) heading.scrollIntoView({ block: "start" });
}
/** The seal that is in view, on the plate or at the top of the start page, turns into the seal of a report, and back. */
const nameSeal = () => (root.dataset.seal = ["plate", "stage"].find((place) => [...document.querySelectorAll(`.${place} > :is(.seal, .tally)`)].some((seal) => {
  const { width, top, bottom } = seal.getBoundingClientRect();
  return width > 0 && bottom > 0 && top < innerHeight;
})) || "");
/** Changes the page. Where the browser has view transitions, the seal moves to its new place, and everything else is there at once. */
export function transition(change) {
  if (!document.startViewTransition || calm() || document.hidden) {
    change();
    return Promise.resolve();
  }
  // The browser would finish a scroll that is still running, in the changed page.
  scrollTo({ top: scrollY, behavior: "instant" });
  nameSeal();
  const running = document.startViewTransition(() => {
    change();
    nameSeal();
  });
  running.ready.catch(() => {});
  running.finished.catch(() => {});
  return running.updateCallbackDone;
}
/** A button that opens a short list of actions. Only one list is open at a time. */
export function menu(label, items, attributes) {
  const list = el("div.menu-list", items), control = el("summary.button", el("span", label), icon("down")), box = el("details.save-menu", attributes, control, list);
  control.addEventListener("click", () => {
    seat(box);
    // Only an open list has a width.
    requestAnimationFrame(reseat);
  });
  list.addEventListener("click", () => {
    box.open = false;
    control.focus({ preventScroll: true });
  });
  return box;
}
/** The list opens to the side that has room for it. On a narrow screen it stands below the whole row of buttons, as near to its own as the row allows. */
function seat(box) {
  const [control, list] = box.children, { top, bottom, left, right } = control.getBoundingClientRect(), need = 44 * list.childElementCount + 26;
  const frame = (getComputedStyle(box).position === "static" ? box.parentElement : box).getBoundingClientRect();
  list.style.setProperty("--lift", `${frame.bottom - top + 8}px`);
  list.style.setProperty("--start", `${Math.max(0, Math.min(document.dir === "rtl" ? frame.right - right : left - frame.left, frame.width - list.offsetWidth))}px`);
  box.toggleAttribute("data-up", innerHeight - bottom < need && top > need);
}
const reseat = () => document.querySelectorAll("details.save-menu[open]").forEach(seat);
addEventListener("resize", reseat);
/** Puts parts into a row and leaves alone what is there already. So an open list stays open, and nobody loses their place. */
export function arrange(row, parts) {
  const wanted = parts.filter(Boolean);
  for (const old of [...row.children]) if (!wanted.includes(old)) old.remove();
  wanted.forEach((part, i) => part === row.children[i] || row.insertBefore(part, row.children[i] || null));
  reseat();
}
// Firefox leaves a row alone as long as a part of it is in the window, and there it can lie under the way to the next page.
document.addEventListener("focusin", ({ target }) => target.matches(".report :is(button.row, summary):focus-visible") && target.scrollIntoView({ block: "nearest", behavior: "instant" }));
// Safari on a phone shows that something is held down only if somebody listens for fingers.
document.addEventListener("touchstart", () => {}, { passive: true });
// A list that stayed open would cover what has the focus now. An iPhone reports no click beside buttons and links, but every touch.
for (const type of ["pointerdown", "click", "focusin"]) document.addEventListener(type, ({ target }) => {
  for (const box of document.querySelectorAll("details.save-menu[open], details.language[open]")) if (!box.contains(target)) box.open = false;
});
