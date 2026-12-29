/* The parts every report is made of: seals, digests, long lists and the menu that saves them. */
import { picture, svg } from "./seal.mjs?v=c6fca518";
import { aside, both, button, calm, copies, digits, el, fill, fmt, icon, isolate, lang, latin, menu, pair, safeName, save, saveJson, saveText, t, tell, today, version, visible } from "./ui.mjs?v=6735d729";

let renderer = null;
const drawing = () => (renderer ||= import("./seal-gl.mjs?v=49fe431e"));

/** Puts a living seal into a box. It is a picture for the eye; everything it says is also written out as text. */
export function mountSeal(box, hash = null, options = {}) {
  let seal = null, gone = false, wanted = hash, share = 0;
  drawing().then(({ mount }) => {
    if (gone) return;
    seal = mount(box, wanted, options);
    if (share) seal.read(share);
  });
  return {
    show(next, animate) {
      wanted = next;
      seal?.show(next, animate);
    },
    read(next) {
      share = next;
      seal?.read(next);
    },
    remove() {
      gone = true;
      seal?.remove();
    },
  };
}
/** Paper gets a line drawing, because nobody prints a black disc. */
export const printed = (hash) => el("div.print-seal", { "aria-hidden": "true" }, picture(hash));

/**
 * One seal in two halves, like a tally stick: the expected value on one side, the file on the other.
 *   blank     nothing has been read yet
 *   whole     a file by itself, or one that matches
 *   waiting   the expected half beside an empty one
 *   mismatch  two halves that do not meet; without an expected half its place stays empty
 */
export function tally(options = {}) {
  const left = el("div.half.expected"), right = el("div.half.actual"), slot = el("div.slot");
  const box = el("div.tally", { "aria-hidden": "true" }, left, right, slot), seals = new Map();
  const paper = el("div.print-seal", { "aria-hidden": "true" }), drawn = {};
  let shown = "";
  // undefined: nothing there, null: a blank plate
  const put = (host, hash, extra) => {
    const seal = seals.get(host);
    if (hash === undefined) {
      seal?.remove();
      seals.delete(host);
    } else if (seal) seal.show(hash);
    else seals.set(host, mountSeal(host, hash, { ...options, ...extra }));
  };
  const close = () => {
    if (shown !== "match") return;
    box.dataset.state = shown = "whole";
    put(left, undefined);
  };
  right.addEventListener("animationend", ({ target }) => target === right && close());
  // the same halves as line drawings; a drawing is kept as long as its value stays the same
  const line = (side, hash) => {
    if (!hash) return null;
    if (drawn[side]?.hash !== hash) drawn[side] = { hash, node: el(`div.half.${side}`, picture(hash)) };
    return drawn[side].node;
  };
  return {
    box,
    paper,
    /** expected and actual are SHA-256 values, or null where the value has no seal of its own. */
    set({ state, expected = null, actual = null, label = "" }) {
      const next = state === "match" && calm() ? "whole" : state;
      if (next === "match" && shown === "whole" && seals.get(right) && box.dataset.closed === actual) return;
      slot.textContent = label;
      slot.hidden = next !== "waiting" && !(next === "mismatch" && !expected);
      box.dataset.empty = slot.hidden ? "" : next === "waiting" ? "actual" : "expected";
      box.toggleAttribute("data-first", !seals.has(right));
      put(left, next === "waiting" || next === "mismatch" || next === "match" ? expected ?? undefined : undefined, { engrave: false });
      put(right, next === "waiting" ? undefined : next === "blank" ? null : actual);
      box.dataset.closed = state === "match" ? actual : "";
      box.dataset.state = shown = next;
      const split = state === "waiting" || state === "mismatch";
      paper.dataset.state = split ? state : "whole";
      paper.dataset.empty = box.dataset.empty;
      paper.replaceChildren(...[split && line("expected", expected), state !== "waiting" && line("actual", actual), box.dataset.empty && slot.cloneNode(true)].filter(Boolean));
    },
    read: (share) => seals.get(right)?.read(share),
    remove() {
      for (const seal of seals.values()) seal.remove();
      seals.clear();
    },
  };
}

/** A digest in groups of eight with its own copy button. */
export function digestBlock(label, hex, { id, copyId, name = label, other } = {}) {
  const value = digits(hex, { id, other });
  const control = copies(button(t.copy, { id: copyId, "aria-label": pair(name, t.copy) }), () => hex, { fallback: () => value });
  return el("div.digest", el("div.digest-head", el("h3", label), control), value);
}

/** On paper only: "Expected checksum (SHA-256): …", once for each value that would have been right. The screen has no room for all of them. */
export const due = (algorithm, values, label = t.check.label) => values.map((hex) => el("span.print-due", pair(aside(label, algorithm), ""), el("code", { dir: "ltr" }, hex)));

/** Definition list: [term, value, note, class] */
export function facts(rows) {
  return rows.length > 0 && el("dl.facts", rows.map(([term, value, note, name]) =>
    el(`div${name ? `.measure-${name}` : ""}`, el("dt", term), el("dd", el("span", value), note && el("small", note)))));
}

export const verdict = (symbol, ...text) => el("h2", { id: "result-title", tabindex: "-1" }, icon(symbol), el("span", text));
export const note = (...text) => el("p.notice", text);
/** The list a file was checked against. A pasted one has no name. */
export const against = (name) => (name ? fill(t.list.against, { name: visible(name) }) : t.list.pasted);
/** "Left out: .git, node_modules and system files." names: what a folder has that the page doesn't read */
export function omitted(names) {
  const folders = [".git", "node_modules"].filter((name) => names.includes(name)), others = names.some((name) => name && !folders.includes(name));
  return folders.length || others ? fill(t.leftOut, { names: both([...folders.map(isolate), ...(others ? [t.system] : [])]) }) : "";
}

// ---- long lists ----
/**
 * Shows a long list in pages, so that ten thousand rows stay quick. draw(start, end, moved) fills it.
 * Paper has no "next" button and no filter, so a printed list is complete: all(true) lifts a filter,
 * all(false) sets it again. Lists that are not printed set paper to false.
 */
export function pager(step, draw, { paper = true, all = () => {} } = {}) {
  let page = 0, total = 0;
  const position = el("output", { id: "matches" });
  const turn = (by) => {
    page += by;
    update(true);
  };
  const back = button(t.previous, { onclick: () => turn(-1) }), forward = button(t.next, { onclick: () => turn(1) });
  const node = el("div.pages", back, position, forward);
  function update(moved) {
    const start = page * step, end = Math.min(total, start + step);
    tell(position, latin(`${fmt(total ? start + 1 : 0)}–${fmt(end)} / ${fmt(total)}`));
    node.hidden = total <= step;
    back.disabled = !page;
    forward.disabled = end >= total;
    draw(start, end, moved);
  }
  if (paper) {
    node.addEventListener("beforeprint", () => {
      all(true);
      if (total > step) draw(0, total);
    });
    node.addEventListener("afterprint", () => {
      all(false);
      update(false);
    });
  }
  return {
    node,
    /** A new selection starts at its first page; a list that only grew stays where it was. */
    set(n, keep = false) {
      total = n;
      page = keep ? Math.min(page, Math.max(0, Math.ceil(n / step) - 1)) : 0;
      update(false);
    },
  };
}
for (const type of ["beforeprint", "afterprint"]) {
  addEventListener(type, () => document.querySelectorAll(".pages").forEach((node) => node.dispatchEvent(new Event(type))));
}
/** options: [{ id, label, n }]. The chosen one is pressed; a second list of counts can be given later. */
export function chips(options, pick) {
  let chosen = options[0].id;
  const nodes = options.map(({ id, label, n }) => {
    const chip = button(label, { look: "chip", "data-kind": id, onclick: () => {
      chosen = id;
      mark();
      pick(id);
    } });
    chip.append(" ", el("bdi", fmt(n)));
    return chip;
  });
  const mark = () => nodes.forEach((chip, i) => chip.setAttribute("aria-pressed", String(options[i].id === chosen)));
  mark();
  return el("div.chips", { role: "group", "aria-label": t.show }, nodes);
}
export const search = (label, change, attributes) =>
  el("label.search", icon("search"), el("input", { type: "search", placeholder: label, "aria-label": label, autocomplete: "off", spellcheck: "false", maxlength: "256", oninput: ({ target }) => change(target.value.trim()), ...attributes }));

// ---- records ----
/** What a saved report starts with, whatever it is about. */
export const record = (schema, source, example) => ({
  schema_version: schema, version, language: lang, created_at: new Date().toISOString(), source, example: Boolean(example),
});
export const heading = (title, example) => ["Atelance Verify", ...(title ? [title] : []), ...(example ? [t.examples.label] : []), fill(t.report.created, { date: today(new Date()) }), ""];
/** The head of a printed report. The screen has the page's own header instead. */
export function letterhead() {
  const mark = document.querySelector(".brand .mark")?.cloneNode(true);
  return el("div.print-head", el("span.print-brand", mark, "Atelance Verify"), el("span", fill(t.report.created, { date: today(new Date()) })));
}

const saveSeal = (hash, name) => save(svg(hash, { label: fill(t.report.sealOf, { name: visible(name) }) }), "image/svg+xml", `${safeName(name)}.verify-seal.svg`);
async function savePicture(hash, name) {
  const box = document.createElement("div"), seal = (await drawing()).mount(box, hash), image = await seal.snapshot(1600);
  seal.remove();
  if (image) save(image, "image/png", `${safeName(name)}.verify-seal.png`);
  // without WebGL the line drawing is the picture
  else saveSeal(hash, name);
}

/** One menu holds every way to keep a report. first: extra items that belong at the top. */
export function saveMenu(report, { first = [], quiet = false } = {}) {
  const item = (label, attributes) => el("button", { type: "button", ...attributes }, label);
  const box = menu(t.report.save, [
    first.map(({ label, ...rest }) => item(label, rest)),
    item(t.report.txt, { id: "save-readable-report", onclick: () => saveText(report.text(), report.name) }),
    item(t.report.json, { id: "save-report", onclick: () => saveJson(report.json(), report.name) }),
    item(t.report.print, { id: "print-report", onclick: () => print() }),
    report.hash && [
      item(t.report.svg, { id: "save-seal-svg", onclick: () => saveSeal(report.hash, report.name) }),
      item(t.report.png, { id: "save-seal-png", onclick: () => savePicture(report.hash, report.name) }),
    ],
  ]);
  if (quiet) box.firstElementChild.className = "quiet";
  return box;
}

/** Seals live as long as their report. Reports that are no longer needed give their pictures back. */
export function keeper() {
  const seals = [];
  return {
    keep(seal) {
      seals.push(seal);
      return seal;
    },
    dispose() {
      while (seals.length) seals.pop().remove();
    },
  };
}
