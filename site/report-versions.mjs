/* Two versions side by side: their seals, then every difference that can be shown as text. */
import { mapBytes } from "./byte-map.mjs?v=ced8b391";
import { describe, lineSummary } from "./report-file.mjs?v=e86e008e";
import { chips, digestBlock, facts, heading, keeper, letterhead, mountSeal, note, pager, printed, record, saveMenu, search, verdict } from "./report.mjs?v=3bfe6a4a";
import { written } from "./saved-report.mjs?v=4e42492e";
import { aside, both, bytes, button, copies, count, digits, dots, el, factItems, factsLine, fill, fmt, fold, icon, latin, locale, pair, path, rtl, sentence, signs, size, t, tell, visible, isolate } from "./ui.mjs?v=6735d729";

const v = t.versions;
const SIDES = ["before", "after"];
const GAP = "\u2003"; // between two cells of a table

const total = (counts) => Object.values(counts).reduce((sum, n) => sum + n, 0);
function title({ identical, counts, method }) {
  if (identical) return v.identical;
  if (!counts) return v.different;
  return total(counts) ? count(v.found, total(counts)) : method === "json" ? v.sameData : method === "text" ? v.sameText : v.samePdf;
}
// What a file in another format of the same program has to be saved as
const ENDINGS = { Word: ".docx", Excel: ".xlsx", PowerPoint: ".pptx" };
/** Which file couldn't be read, why, and what to do. If both have the same problem, one sentence speaks of both. */
function unread(files) {
  // A PDF and an Office file are too large in different ways.
  const states = files.map(({ pdf_status: pdf, office_status: office }) => pdf || (office === "limit" ? "large" : office)), [one, two] = files;
  // The reader itself is missing. No file is to blame.
  if (states.includes("unavailable")) return [t.file.pdf.unavailable[1]];
  const say = ({ name, format }, state, both) => fill(v.unread[state][Number(both)], { name: isolate(visible(name)), format, ending: ENDINGS[format] });
  if (states[0] === states[1] && one.format === two.format) return [say(one, states[0], true)];
  return files.map((file, i) => states[i] !== "ok" && (one.name === two.name ? pair(v[SIDES[i]], say(file, states[i], false)) : say(file, states[i], false)));
}
function remarks({ identical, reason, method, counts, before, after, only_line_endings: alone }) {
  const same = !identical && counts && !total(counts), ends = [before, after].map((file) => (file.line_endings?.length ? both(file.line_endings) : ""));
  return [
    identical && v.identicalText,
    ...(reason === "unread" ? unread([before, after]) : reason === "empty" ? [fill(v.reasons.empty, { name: isolate(visible((before.size ? after : before).name)) })] : [reason && v.reasons[reason]]),
    counts?.moved > 0 && counts.moved === total(counts) && v.onlyMoved,
    method === "text" && same && !alone && v.invisible,
    ends[0] && ends[1] && ends[0] !== ends[1] && fill(alone ? v.onlyEndings : v.endings, { before: ends[0], after: ends[1] }),
    before.pages && after.pages && before.pages !== after.pages && fill(v.pages, { before: fmt(before.pages), after: fmt(after.pages) }),
    // Where only bytes were compared, there are no letters that could look wrong.
    method !== "bytes" && (describe(before).assumed || describe(after).assumed),
    v.covers[method],
  ].filter(Boolean);
}

// ---- the list of differences ----
/** The place of a row. What it has in common with a place that is already named isn't said again. */
const location = (row, { sheet, page } = {}) => (row ? dots(row.sheet && row.sheet !== sheet && visible(row.sheet), row.page && row.page !== page && fill(t.file.page, { n: fmt(row.page) }), row.line && fill(v[row.unit || "line"], { n: fmt(row.line) }), v.notes[row.note]) : "");
/** Where the other version has the same text */
const whereabouts = (twin) => (twin.path ? path(twin.path) : el("bdi", location(twin)));
/** "+8.000 TL" runs from left to right in every language; of "+7 أيام" only the number does. */
function signed(text) {
  const [, number, unit] = /^(\S+)( \p{Script=Arabic}.*)$/u.exec(text) || [];
  return number ? el("bdi.delta", latin(number), unit) : el("bdi.delta", /\d/.test(text) && { dir: "ltr" }, text);
}
// ---- what the eye can't see ----
const code = (letter) => `\\u{${letter.codePointAt(0).toString(16)}}`;
/** Blanks alone would be a line with nothing above it: "\u2423" for a space, a code for any other. */
const blanks = (text) => visible(text.replace(/ /g, "\u2423")).replace(/[^\S\n]/gu, code);
/** Two words that look the same: the letters of other alphabets, loose accents and joiners appear as codes. */
const twins = (text) => visible(text.replace(/ /g, "\u2423")).replace(/[\s\p{M}\p{Cf}\p{Script=Cyrillic}\p{Script=Greek}\u2010\u201a]/gu, code).replace(/[^\0-\x7f]/gu, (letter) => (letter.normalize("NFKC") === letter ? letter : code(letter)));
const spelled = (text, how) => (/^\s+$/u.test(text) ? blanks(text) : how === "twin" ? twins(text) : visible(text));
const coded = (text, shown) => shown !== text && /[\u2423\\]/.test(shown);
/** A value in pieces: { text, mark } from describeEdit(), or a single one if all of it is new, gone, moved or too long to be compared. */
const piecesOf = (own, words, moved) => words || [{ text: own.text, mark: !moved }];
/** Whether to say that the other version has the same text elsewhere. Nobody asks that about a bracket or a rule. */
const hasTwin = ({ twin, before, after }) => twin && /[\p{L}\p{N}]/u.test((before || after).text);
/** Which way the cells of a row run: as its first letter does, or as the page does if it holds nothing but numbers. */
const along = (text) => (/^\P{L}*[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/u.test(text) || (rtl && !/\p{L}/u.test(text)) ? "rtl" : "ltr");
/** The unchanged part of a long line is only shown near the changes, and of a line that has only moved the beginning. */
const NEAR = 120, REACH = 4000;
function around(text, first, last) {
  const long = text.length > 2 * REACH, start = signs(long ? text.slice(0, REACH) : text), end = long ? signs(text.slice(-REACH)) : start;
  if (!long && start.length <= 2 * NEAR) return visible(text);
  if (first && last) return visible(`${start.slice(0, 2 * NEAR).join("").trimEnd()} …`);
  return visible([!first && start.slice(0, NEAR).join(""), "…", !last && end.slice(-NEAR).join("")].filter(Boolean).join(" "));
}
// Nobody reads more of one line, and a browser takes seconds to lay it out. A piece costs a little, however short it is.
const MAX_SHOWN = 20000, PIECE = 20;
const beginning = (text, letters) => (text.length > letters ? signs(text.slice(0, letters)).slice(0, -1).join("") : text);
/** limits: how many letters all the differences of one page may take when their words are compared */
function difference(edit, describeEdit, limits) {
  const { words = null, deltas = [] } = edit.kind === "changed" ? describeEdit(edit, locale, limits) : {}, moved = edit.kind === "moved";
  // Where it stands in the older version and, if that is another place, in the newer one
  const [from, to] = edit.path ? [edit.path, edit.to] : [location(edit.before), location(edit.after)], node = (text) => (edit.path ? path(text) : factsLine(text));
  const elsewhere = from && to && from !== to && node(edit.path ? to : location(edit.after, edit.before));
  const where = el("span", node(from || to), !moved && elsewhere && [el("span.arrow", rtl ? " ← " : " → "), elsewhere]);
  let cut = false;
  const value = (side, index) => {
    const own = edit[side];
    if (!own) return el(`div.value.${side}.absent`, hasTwin(edit) ? sentence(v.elsewhere[side], { place: whereabouts(edit.twin) }) : v.absent[side]);
    if (moved && index) return el(`div.value.${side}.moved`, elsewhere ? sentence(fill(t.pair, { label: v.movedTo }), { value: el("span", elsewhere) }) : v.kinds.moved);
    const line = el("bdi", { translate: "no" }), mark = (text, how) => {
      const node = el(index ? "ins" : "del"), shown = spelled(text, how);
      node.append(shown);
      if (coded(text, shown)) node.dataset.hidden = "";
      return node;
    };
    // The cells of a table stand next to each other, and each of them keeps its own direction.
    let cell = line;
    const write = (text, how) => text.split(GAP).forEach((part, i) => {
      if (i) line.append(GAP, (cell = el("bdi")));
      if (part) cell.append(how ? mark(part, how) : part);
    });
    if (!own.text) line.append(el("small", { translate: "yes" }, v.blank));
    else {
      if (own.text.includes(GAP)) {
        line.dir = along(own.text);
        line.append((cell = el("bdi")));
      }
      const pieces = piecesOf(own, words?.[index], moved);
      let room = MAX_SHOWN;
      for (const [i, { text, mark: how }] of pieces.entries()) {
        const shown = how ? text : around(text, !i, i === pieces.length - 1);
        if (room > 0) write(beginning(shown, room), how);
        if (shown.length > room) {
          write(" …");
          // The same sign stands for skipped text that hasn't changed. Where changes are missing, a sentence says so.
          cut ||= edit.kind === "changed" && pieces.slice(i).some(({ mark: changed }) => changed);
          break;
        }
        room -= shown.length + PIECE;
      }
    }
    return el(`div.value.${side}`, own.text.length > 500 && { tabindex: "0" }, el("span.sr", pair(v[side], "")), line);
  };
  return el("li.edit", { "data-kind": edit.kind },
    el("div.where", where, el("span.sr", ` ${v.kinds[edit.kind]}`), deltas.length > 0 && el("div.deltas", deltas.map(signed))),
    SIDES.map(value), cut && el("p.fine", v.cut));
}

// ---- the same list as plain text ----
// A browser allows a copy only within about five seconds after the click.
const PATIENCE = 2000;
/** For an e-mail or a message: whole lines, with a tab between two cells. It goes to the clipboard and nowhere else. */
function inWords(edits, describeEdit) {
  const until = performance.now() + PATIENCE;
  let codes = false, rest = 0;
  const value = (own, words, moved) => (!own.text ? aside("", v.blank).trim() : piecesOf(own, words, moved).map(({ text, mark: how }) => text.split(GAP).map((part) => {
    const shown = how ? spelled(part, how) : visible(part);
    codes ||= coded(part, shown);
    return shown;
  }).join("\t")).join(""));
  const lines = edits.flatMap((edit, i) => {
    const { before, after, kind, twin } = edit;
    // If time runs out, the last line says from where on something is missing.
    if (kind === "changed" && !rest && performance.now() > until) rest = i + 1;
    const { words, deltas = [] } = kind === "changed" && !rest ? describeEdit(edit, locale) : {};
    const from = location(before), to = location(after);
    // A path runs from left to right in every language, and so does the line that begins with it.
    const place = edit.path ? visible(edit.to ? `${edit.path} \u2192 ${edit.to}` : edit.path) : from && to && from !== to ? `${from} ${rtl ? "\u2190" : "\u2192"} ${location(after, before)}` : from || to;
    // From right to left, a sign before a number would change sides.
    const apart = dots(deltas.map((text) => (rtl ? `\u200e${text}` : text)));
    return ["", `${i + 1}. ${apart ? aside(place, apart) : place}`,
      ...(kind === "changed" ? SIDES.map((side, index) => pair(v[side], isolate(value(edit[side], words?.[index])))) : [pair(v.kinds[kind], isolate(value(before || after, null, kind === "moved")))]),
      ...(hasTwin(edit) ? [fill(v.elsewhere[before ? "after" : "before"], { place: twin.path ? visible(twin.path) : location(twin) })] : [])];
  });
  const notes = [codes && v.hidden, rest && fill(v.rest, { n: fmt(rest) })].filter(Boolean);
  return notes.length ? [...lines, "", ...notes] : lines;
}

/** The list with its filters, and the button that copies what the list shows. head: the first lines of that copy. */
function differences(edits, counts, describeEdit, head) {
  let kind = "all", term = "", typed = "", active = edits;
  const list = el("ol.edits", { tabindex: "-1" }), status = el("p.sr", { role: "status" }), legend = el("p.fine", { hidden: true }, v.hidden);
  const pages = pager(10, (start, end, moved) => {
    const limits = { letters: 2 * 1024 * 1024 };
    list.start = start + 1;
    list.replaceChildren(...(active.length ? active.slice(start, end).map((edit) => difference(edit, describeEdit, limits)) : [el("li.empty", t.nothing)]));
    legend.hidden = !list.querySelector("[data-hidden]");
    if (!moved) return;
    list.focus({ preventScroll: true });
    box.scrollIntoView({ block: "start", behavior: "instant" });
  }, { paper: false });
  const every = () => active.length === edits.length, name = () => (every() ? v.copy : aside(v.copy, fmt(active.length)));
  const chosen = () => pair(dots(kind !== "all" && v.filters[kind], typed && fill(t.quoted, { name: typed })), `${fmt(active.length)} / ${fmt(edits.length)}`);
  const copy = copies(button(v.copy, { id: "copy-differences", look: "button" }), () => [...head, every() ? count(v.found, edits.length) : chosen(), ...inWords(active, describeEdit)].join("\n"), { name });
  const apply = () => {
    active = edits.filter((edit) => (kind === "all" || edit.kind === kind) &&
      (!term || [edit.path, edit.to, edit.before?.text, edit.after?.text].some((text) => text && fold(text).includes(term))));
    pages.set(active.length);
    copy.disabled = !active.length;
    copy.firstElementChild.textContent = name();
    delete copy.dataset.done;
  };
  const kinds = [["all", t.all, edits.length], ...Object.entries(v.filters).map(([id, label]) => [id, label, counts[id]])].map(([id, label, n]) => ({ id, label, n }));
  const box = el("div.differences",
    edits.length > 1 && el("div.toolbar",
      kinds.filter(({ n }) => n).length > 2 && chips(kinds.filter(({ n }) => n), (id) => {
        kind = id;
        apply();
        status.textContent = pair(kinds.find((entry) => entry.id === id).label, fmt(active.length));
      }),
      edits.length > 5 && search(v.search, (value) => {
        term = fold(typed = value);
        apply();
        tell(status, active.length ? count(v.found, active.length) : t.nothing);
      })),
    list, legend, pages.node, status);
  apply();
  return { box, copy };
}

// ---- where the bytes differ, when there is no text to show ----
function describeMap(map, before, after) {
  const w = v.bytes;
  if (map.aligned) return count(w.aligned, map.different, { at: fmt(map.start + 1), offset: `0x${map.start.toString(16).toUpperCase()}` });
  if (!map.added && !map.end && map.start === after.size) return fill(w.cut, { start: size(map.start), removed: size(map.removed) });
  if (!map.removed && !map.end && map.start === before.size) return fill(w.appended, { added: size(map.added) });
  const shared = map.start && map.end ? w.middle : map.start ? w.start : map.end ? w.end : w.apart;
  return fill(shared, { start: size(map.start), end: size(map.end), removed: size(map.removed), added: size(map.added) });
}
// Documents are compressed: one new word changes nearly every byte.
const PACKED = ["mixed", "oneBinary", "unread"];
function byteMap([before, after], signal, reason) {
  const cells = innerWidth > 860 ? 96 : 48;
  const strip = el("div.byte-strip", { "aria-hidden": "true" }), text = el("p", { role: "status" }, v.bytes.busy);
  const box = el("section.byte-map", { hidden: PACKED.includes(reason) }, el("h3", v.bytes.title), strip, text);
  strip.append(...Array.from({ length: cells }, () => el("i")));
  mapBytes(before, after, { cells, signal }).then((map) => {
    // A bar that is red from end to end would say nothing.
    if (box.hidden && !map.aligned && map.start + map.end < Math.min(before.size, after.size) / 100) return box.remove();
    box.hidden = false;
    map.cells.forEach((share, i) => {
      if (!share) return;
      strip.children[i].className = "on";
      strip.children[i].style.setProperty("--share", Math.max(0.18, Math.sqrt(share)).toFixed(3));
    });
    strip.dataset.ready = "";
    text.textContent = describeMap(map, before, after);
  }).catch(() => box.remove());
  return box;
}

/**
 * summary holds names, sizes, digests and counts; edits hold the text and never leave the screen.
 * decided: two files were dropped together, and somebody may have wanted a list of them instead.
 */
export function versionsReport({ summary, edits, describeEdit }, { example, files, decided, onAnother, onSwap, onList, onBack, onShare }) {
  const seals = keeper(), stop = new AbortController(), said = title(summary), counts = summary.counts, notice = counts ? v.notice : v.noticePlain;
  const found = edits.length > 0 && differences(edits, counts, describeEdit, SIDES.map((which) => pair(v[which], isolate(visible(summary[which].name)))));
  const name = [summary.before.name, summary.after.name].map((own) => own.replace(/\.[^.]+$/, "")).join(" - ");
  const side = (which) => {
    const file = summary[which], info = describe(file), box = el("div.seal", { "aria-hidden": "true" });
    seals.keep(mountSeal(box, file.sha256, { follow: true, engrave: true }));
    return el(`figure.version.${which}`, box, printed(file.sha256), el("figcaption",
      el("span.tag", v[which]), el("bdi.name", { translate: "no" }, visible(file.name)),
      el("span.meta.file-line", factItems(info.format, size(file.size), info.pages, lineSummary(file)))),
    el("div.print-digest", el("span.tag", "SHA-256"), digits(file.sha256)));
  };
  const report = {
    kind: "pair", name,
    dispose() {
      stop.abort();
      seals.dispose();
    },
    json: () => ({ ...record("verify-pair-1", "pair", example), comparison: summary }),
    text: () => [
      ...heading("", example), said, "",
      ...SIDES.flatMap((which) => {
        const file = summary[which];
        return [pair(v[which], isolate(written(file.name))), pair(t.file.size, bytes(file.size)), dots(describe(file).pages, lineSummary(file)) || pair(t.file.format, describe(file).format), pair("SHA-256", file.sha256), ""];
      }),
      ...(counts ? [...Object.entries(v.filters).map(([kind, label]) => pair(label, fmt(counts[kind]))), ""] : []),
      ...remarks(summary), notice,
    ],
  };
  report.node = el("div.report-body", { "data-kind": "pair", "data-same": String(summary.identical) },
    letterhead(),
    example && el("p.example-label", t.examples.label),
    el("div.versus", SIDES.map(side)),
    el("div.result-head", verdict(summary.identical ? "equals" : "differs", said),
      remarks(summary).map((text) => el("p.why", text)),
      summary.method === "word" && edits.some(({ before, after }) => (before || after).page) && el("p.why", v.approximate)),
    found && found.box,
    // a printed report says how much has changed and, like a saved one, never what
    counts && el("div.print-facts", facts(Object.entries(v.filters).map(([kind, label]) => [label, fmt(counts[kind])]))),
    !summary.identical && !counts && files && summary.reason !== "empty" && byteMap(files, stop.signal, summary.reason),
    // whoever compares two versions usually wants to tell somebody what has changed
    el("div.actions", found && found.copy, saveMenu(report, { quiet: Boolean(found) }),
      onSwap && button(v.swap, { id: "swap-report", onclick: onSwap }),
      decided && button(v.instead, { id: "list-instead", onclick: onList }),
      onShare && copies(button(t.examples.copyLink, { id: "copy-example" }), onShare),
      onBack ? button(t.report.list, { id: "back-to-list", onclick: onBack }) : button(v.another, { id: "new-comparison", onclick: onAnother })),
    note(notice),
    el("details.digests", { open: !counts && !summary.identical }, el("summary", v.digests, icon("down")),
      el("div", summary.identical
        ? digestBlock("SHA-256", summary.after.sha256)
        : SIDES.map((which) => digestBlock(v[which], summary[which].sha256, { name: `${v[which]}, SHA-256` })))));
  return report;
}
