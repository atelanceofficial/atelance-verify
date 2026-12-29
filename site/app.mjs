/*
 * The page as a whole: what is open, what is being read and what comes next.
 *
 * Every way of opening something ends in receive(). Work that is running never destroys a report
 * that is already on the screen: it is only dimmed, and an error or a cancel brings it back.
 *
 * A report keeps the value it was judged by, and only what somebody does in that report changes it.
 * The page keeps one more: the newest value somebody has given that still waits for a file.
 */
import { addFiles, fileOf, leaders, namesOne, pairWithList, readLink, sameName } from "./checksum.mjs?v=36480407";
import { exampleFile, exampleInvoice, exampleList, exampleVersions } from "./demo-file.mjs?v=ef000ff8";
import { algorithmsFor, decidedBy, expectation, fromLink, fromLists, judgeRow, lineOf, rowPool, sought } from "./expect.mjs?v=273302d6";
import { startHero } from "./hero.mjs?v=b6f97bb1";
import { leftOut, listOf, order, plan, separateLists, takeFiles, takeTransfer, textOf } from "./intake.mjs?v=214f6005";
import { compare, compareSets, digests, hashBytes, inspect, legacy, release, sha256 } from "./reader.mjs?v=b4d49a61";
import { mountSeal, tally } from "./report.mjs?v=3bfe6a4a";
import { changesReport } from "./report-changes.mjs?v=b5bc67c4";
import { fileReport, whyText } from "./report-file.mjs?v=e86e008e";
import { listReport } from "./report-list.mjs?v=f27bf0bf";
import { versionsReport } from "./report-versions.mjs?v=27367b32";
import { isChecksumText } from "./saved-report.mjs?v=4e42492e";
import { scriptAddress } from "./trusted.mjs?v=e1aad62b";
import { $, button, bytes, copies, count, duration, el, factsLine, fill, fmt, gap, icon, lang, lookUp, onEntry, pair, percent, say, sentence, sentences, size, t, tell, transition, visible, whole } from "./ui.mjs?v=6735d729";

const E = VerifyEngine, root = document.documentElement;
const panel = $("review-result"), bench = $("review"), field = $("expectation");
const tabs = {
  verify: { button: $("mode-single"), tray: $("single-panel"), report: null },
  compare: { button: $("mode-files"), tray: $("files-panel"), report: null },
  git: { button: $("mode-git"), tray: $("git-panel"), report: null },
};
const EXAMPLES = ["verify", "compare", "error", "list", "fields", "git"];
const MiB = 1024 * 1024;
let tab = "verify", job = null;

// ---- places: the start page, the empty workspace, a report ----
const working = () => root.dataset.view === "work";
const face = () => (working() ? tabs[tab].report : null);
function draw() {
  const report = face();
  for (const [name, { button: control, tray }] of Object.entries(tabs)) {
    control.setAttribute("aria-pressed", String(name === tab));
    tray.hidden = name !== tab;
  }
  $("review-controls").hidden = Boolean(report);
  // The headline of the start page is gone while somebody works.
  $("review-title").setAttribute("aria-level", working() ? "1" : "2");
  panel.hidden = !report;
  panel.toggleAttribute("data-match", Boolean(report?.matched));
  if (!report) panel.replaceChildren();
  else if (panel.firstChild !== report.node) panel.replaceChildren(report.node);
}
const shelf = new Map();
// The history of a tab can still hold numbers from before a reload. They must not lead to new reports.
let serial = Date.now();
/** Keeps the last reports for the back button. Older ones give their pictures and files back. */
function shelve(report) {
  if (report.id) return;
  report.id = ++serial;
  shelf.set(report.id, report);
  const kept = new Set(Object.values(tabs).flatMap((one) => [one.report, one.last]));
  for (const [id, old] of shelf) {
    if (shelf.size <= 12) break;
    if (old === report || kept.has(old) || [...shelf.values()].some(({ parent }) => parent?.report === old)) continue;
    old.dispose();
    shelf.delete(id);
  }
}
/** The address of a report, or of the empty page. It names an example, or carries the link whose value is in view. */
function address(report = null) {
  const url = new URL(location.href), value = report ? report.expected : expected;
  url.searchParams.delete("example");
  if (report?.example) url.searchParams.set("example", report.example);
  url.hash = !report?.example && value?.source === "link" ? value.hash : "";
  return url;
}
const place = () => ({ view: root.dataset.view, tab, report: face()?.id || 0 });
/** Every report, and the start page, knows how far somebody had read and which button had the focus. */
const front = {}, reading = () => face() || (working() ? {} : front);
const remember = () => Object.assign(reading(), { y: scrollY, spot: document.activeElement });
/** Call it before anything changes: the place that is left has to be there when somebody comes back. */
function travel(state, url, replace = false) {
  if (!replace) remember();
  history.scrollRestoration = "manual";
  // The browser has made some entries itself, for links to a part of the page. They say nothing about the place.
  if (!replace) history.replaceState({ ...history.state, ...place(), y: scrollY }, "");
  if (!replace || url.href !== location.href || state !== history.state) history[replace ? "replaceState" : "pushState"](state, "", url);
  translateLinks(url);
}
/** The other languages open the same example and the same verification link. arrive.js may have put one of them beside the first buttons. */
function translateLinks({ search, hash }) {
  for (const link of document.querySelectorAll(".language-menu a, .hero .actions a")) link.href = link.pathname + search + hash;
}
let arriving = true;
const at = (change) => Promise.resolve(change());
/** note: what the line above the report says, as for message(). */
function open(report, name, { example = report.example || "", note = [] } = {}) {
  report.example = example;
  shelve(report);
  travel({ view: "work", tab: name, report: report.id, from: face()?.id || 0 }, address(report));
  // A page that is opened with a report has nothing to change from.
  const show = arriving && root.dataset.view === "work" ? at : transition;
  arriving = false;
  return show(() => {
    tabs[name].report = tabs[name].last = report;
    tab = name;
    root.dataset.view = "work";
    message(...note);
    draw();
    scrollTo({ top: 0, behavior: "instant" });
  }).then(() => $("result-title")?.focus({ preventScroll: true }));
}
/** Somebody who has gone on to another tab since then is told that the report is ready, not pulled away. */
function present(report, name, begun, options) {
  if (tab === begun || tab === name) return open(report, name, options);
  put(report, name);
  announce(report, name);
}
/** A report nobody sees yet. */
function put(report, name) {
  tabs[name].last = report;
  shelve(report);
}
const announce = (report, name) => message(t.messages.ready, { action: button(t.report.open, { id: "open-report", onclick: () => open(report, name) }) });
/** Back to where a report was opened from. By now, something else may lie between the two. */
const back = ({ report, tab: name }) => (history.state?.from === report.id ? history.back() : open(report, name));
/** The empty workspace, with a way back to the report it replaces. */
function another(name, focus) {
  retire();
  travel({ view: "work", tab: name, report: 0 }, address(), working() && tab === name && !face());
  tabs[name].report = null;
  tab = name;
  root.dataset.view = "work";
  message();
  // What was wrong with a text belongs to the check that is over now.
  refuse(git);
  texts.forEach(measure);
  draw();
  scrollTo({ top: 0, behavior: "instant" });
  (focus.focus ? focus : $(focus)).focus({ preventScroll: true });
}
function choose(name) {
  const { report } = tabs[name];
  if (working()) travel({ view: "work", tab: name, report: report?.id || 0 }, address(report));
  tab = name;
  message();
  draw();
  if (tabs[tab].last && !face()) message("", { action: button(t.report.back, { id: "previous-report", onclick: () => open(tabs[tab].last, tab) }) });
}
function home(note = [], replace = false) {
  retire();
  travel({ view: "home", tab }, address(), replace);
  transition(() => {
    root.dataset.view = "home";
    message(...note);
    draw();
    scrollTo({ top: 0, behavior: "instant" });
  });
}
addEventListener("popstate", ({ state }) => {
  // A link to a part of the start page has no place of its own.
  if (!state?.view && !working()) return;
  if (job?.kind !== "list") job?.cancel();
  // The browser's own buttons leave a place without travel().
  remember();
  const { view = "home", tab: name = tab, report = 0 } = state || {};
  tab = name;
  tabs[tab].report = shelf.get(report) || null;
  if (tabs[tab].report) tabs[tab].last = tabs[tab].report;
  root.dataset.view = view;
  message();
  if (!face()) retire();
  if (!working()) follow();
  draw();
  const { y = state?.y ?? 0, spot } = reading();
  scrollTo({ top: y, behavior: "instant" });
  // The row that was opened has the focus again, so the next one is a key away.
  if (face() ? panel.contains(spot) : spot?.isConnected) spot.focus({ preventScroll: true });
  regain();
});
/** Gives the focus to the title if the button that had it is gone. Otherwise the keyboard would start again at the top of the page. */
function regain() {
  const { activeElement: spot } = document;
  if (spot === document.body || !spot?.getClientRects().length) $("result-title")?.focus({ preventScroll: true });
}

// ---- the line between the tabs and the work ----
/** text: a sentence, or its parts */
function message(text = "", { error = false, action = null, focus = false } = {}) {
  const box = $("review-message");
  // The last spoken sentence was about something else by now, and a screen reader could still come across it.
  say("");
  box.replaceChildren(...[text && el("span", error && icon("alert"), el("span", text)), action].filter(Boolean));
  box.toggleAttribute("data-error", error);
  if (focus) box.focus({ preventScroll: true });
  if (!error) return;
  // The button that was pressed can be far below this line, above all on a phone.
  const { top, bottom } = box.getBoundingClientRect();
  if (top < 0 || bottom > innerHeight) box.scrollIntoView({ block: "center" });
}
// While something is read, this line stays in view above a long report. Off its place, it needs an edge of its own.
const status = $("progress").parentElement;
new IntersectionObserver(([{ boundingClientRect: { top } }]) => status.toggleAttribute("data-off", top < 3), { rootMargin: "-3px 0px 0px", threshold: 1 }).observe(status);
const problem = (text, options) => message([].concat(text, face() ? [gap, t.messages.kept] : []), { error: true, ...options });
const busy = () => message(t.messages.busy, { error: true, focus: true });

/** One piece of work at a time. A new one ends the last one, but not a list that is being checked: then this is null. */
function begin({ kind = "read", name = "" } = {}) {
  if (job?.kind === "list") return busy() ?? null;
  job?.stop.abort(Error("replaced"));
  const stop = new AbortController(), origin = document.activeElement, box = $("progress"), bar = box.querySelector("progress"), line = $("progress-text");
  let began = performance.now(), label = name, share = null, note = "", spoken = false;
  const paint = () => {
    const spent = (performance.now() - began) / 1000, left = share > 3 ? (spent / share) * (100 - share) : 0;
    const facts = factsLine(share === null ? "" : percent(share / 100), note, spent > 1.5 && left > 2 ? fill(t.progress.left, { time: duration(left) }) : "");
    line.replaceChildren(el("span", label ? sentence(t.progress.reading, { name: visible(label) }) : t.progress.opening), ...(facts.length ? [" ", el("span.pace", facts)] : []));
    if (share === null) bar.removeAttribute("value");
    else bar.value = share;
  };
  const reveal = setTimeout(() => {
    message();
    paint();
    box.hidden = false;
    bench.setAttribute("aria-busy", "true");
    // long reads are worth a word, short ones are over before it could be spoken
    setTimeout(() => {
      if (job !== run || spoken) return;
      spoken = true;
      say(line.textContent);
    }, 1200);
    // A report opens at the top of the page. So the line comes to the reader, instead of the page running down to it and back.
    const { top, bottom } = box.getBoundingClientRect();
    box.toggleAttribute("data-afar", !working() && (top < 0 || bottom > innerHeight));
  }, 180);
  const run = {
    kind, stop, signal: stop.signal,
    current: () => job === run,
    /** A new file starts a new estimate. */
    file(next) {
      if (next === label) return;
      label = next;
      began = performance.now();
      share = null;
      note = "";
      if (!box.hidden) paint();
    },
    progress(next) {
      share = next;
      if (!face()) plate.read(share / 100);
      if (!box.hidden && job === run) paint();
    },
    page(n, total) {
      note = fill(t.progress.page, { n: fmt(n), total: fmt(total) });
      if (!box.hidden && job === run) paint();
    },
    done() {
      clearTimeout(reveal);
      if (job !== run) return;
      job = null;
      box.hidden = true;
      bench.removeAttribute("aria-busy");
      plate.read(0);
    },
    cancel: () => stop.abort(new DOMException("Cancelled", "AbortError")),
    /** Puts the page back as it was. Only a person's own cancel gets a word of its own. */
    fail(error, text, retry) {
      const mine = job === run;
      run.done();
      if (!mine) return;
      if (stop.signal.aborted) problem(t.messages.cancelled, { error: false });
      else {
        const lost = error?.lost && fill(t.messages.unreadable, { name: visible(error.lost) });
        if (!text && !lost) console.error(error);
        problem(lost || text || t.messages.versions, retry && { action: button(t.messages.retry, { id: "retry", onclick: retry }) });
      }
      if (origin?.isConnected && origin !== document.body) origin.focus({ preventScroll: true });
      else $("review-message").focus({ preventScroll: true });
    },
  };
  $("cancel").firstChild.textContent = kind === "list" ? t.list.stop : cancelLabel;
  $("cancel").onclick = run.cancel;
  return (job = run);
}
const cancelLabel = $("cancel").textContent;

// ---- what the next file should be ----
/** The newest value somebody has given, or null. given counts how often it was changed, greeted is the link the page asks about. */
let expected = null, given = 0, greeted = null;
const plate = mountSeal($("blank"), null, { follow: true });
const half = tally({ follow: true });
half.box.hidden = true;
$("blank").after(half.box);
const held = el("div.held", { hidden: true });
field.after(held);

/** What stands in the start field, and the half of a seal beside it. from: the field somebody is typing in, which is left alone. */
function expect(next, from = null) {
  expected = next && next.kind !== "empty" ? next : null;
  const { source, kind, files, values, algorithm, hex, signed, lists, saved } = expected || {}, list = source === "list";
  if (from !== field) field.value = !expected || list ? "" : expected.text;
  field.hidden = list;
  held.hidden = !list;
  if (list) held.replaceChildren(icon("list"), el("bdi", { translate: "no" }, visible(expected.listName)), button(t.expect.asFile, { id: "open-list", onclick: () => {
    give(null);
    if (lists.length > 1) openList({ files: lists.map((file) => ({ path: file.name, file })) });
    else openSingle(lists[0]);
  } }));
  $("clear-expectation").hidden = !expected;
  document.querySelector('label[for="expectation"]').textContent = whole(expected ? t.check.label : t.check.field);
  const note = !expected ? t.expect.help : kind === "invalid" ? (list && expected.damaged.length ? t.expect.damaged : whyText(expected.why))
    : files > 1 || (list && files && !saved) ? count(t.expect.list, files)
    : values > 1 ? count(t.expect.several, values)
    : fill(t.expect.ready, { algorithm });
  tell($("expectation-note"), whole(sentences(note, signed && t.expect.signed)));
  $("expectation-note").dataset.state = kind === "invalid" ? "invalid" : "";
  field.setAttribute("aria-invalid", String(kind === "invalid"));
  // Only a SHA-256 value has a seal, so only it can show its half before the file is there.
  const known = kind === "value" && algorithm === "SHA-256" && hex;
  half.box.hidden = !known;
  $("blank").hidden = Boolean(known);
  half.set(known ? { state: "waiting", expected: known, label: t.expect.slot } : { state: "waiting" });
  // The question of a link goes with its value.
  if (greeted && source !== "link") greet(null);
}
/** Somebody has given a value for the next file, or has taken it back. */
function give(next, from) {
  given++;
  expect(next, from);
  travel(history.state, address(face()), true);
}
/** What somebody has just typed may still be unread in the field. It counts for the file they choose now. */
function catchUp() {
  if (!face() && !field.hidden && field.value !== (expected?.text ?? "")) give(expectation(field.value), field);
}
/** A list for one file, or a copy of a report, without any value that can be used. Once a report has said so, there is nothing left to do with it. */
const spent = (value) => value?.source === "list" && Boolean(value.tried) && !value.entries.length && value.files < 2;
/** A value that has matched has done its work as well. The next file starts without it. */
function retire() {
  if (expected?.used || spent(expected)) expect(null);
}
/**
 * The question for the next file: that of the open report until it has matched, otherwise the newest value.
 * parent: the list whose row the open report shows.
 */
function question(name = tab) {
  const report = working() ? tabs[name].report : null;
  if (report?.kind === "single" && report.expected && !report.matched && !spent(report.expected)) return { own: report.expected, parent: report.parent };
  return { own: expected?.used ? null : expected, parent: null };
}
/** What a value is good for: "list" for several files, "value" for one, null if nothing in it can be used. "MISMATCH lib.zip: A" is good for no file with another name, so it is no value for all of them. */
const purpose = (value) => (!value || !(value.entries.length || (value.source === "list" && value.damaged.length)) ? null
  : value.kind === "list" || (value.source === "list" && value.files) || value.entries.some(({ doubt }) => doubt) ? "list" : "value");
/**
 * What somebody has brought counts more than a list that only lies beside the files: a tampered download can
 * come with a list that fits it. A value that has been tried only counts for another file of the same name,
 * a list as long as it names one of the files and no list check has used it.
 */
function comesFirst(value, files) {
  const what = value?.entries.length ? purpose(value) : null;
  if (!what) return false;
  if (what === "list") return value.tried !== "" && namesOne(value, files.map(({ path }) => path));
  return value.tried === undefined || (files.length === 1 && sameName(files[0].path, value.tried));
}
/** A value or a list for what is already open: the file of a report, or the files of a list. */
function apply(next) {
  const report = face();
  give(next);
  if (report.kind === "list") return recheck(report, next);
  report.update(next);
  message();
  $("result-title").focus({ preventScroll: true });
  lookUp($("result-title"));
}
/** A value that arrives without a field: pasted anywhere, or typed where a word belongs. */
function bring(next) {
  const report = face();
  if (job?.kind === "list") return busy();
  // The file that is being read at the moment is judged by it as well.
  if (report && !job) return purpose(next) ? apply(next) : problem(whyText(next.why), { focus: true });
  give(next);
  if (working()) return;
  bench.scrollIntoView({ block: "start" });
  $("choose-file").focus({ preventScroll: true });
}
onEntry(field, (text) => text !== (expected?.text ?? "") && give(expectation(text), field));
$("clear-expectation").addEventListener("click", () => {
  give(null);
  field.focus({ preventScroll: true });
});

// ---- one file ----
/**
 * own: what this file should be. Without it, the question of the page counts. parent: { report, tab, row }, where it
 * was opened from. begun, here and below: the tab where somebody has asked for this.
 */
async function openSingle(file, { example = "", pasted = false, own, parent = null, note = [], begun = tab } = {}) {
  const before = given, run = begin({ name: file.name });
  if (!run) return;
  if (own === undefined) ({ own, parent } = question());
  try {
    const { facts, known } = await inspect(file, { algorithms: algorithmsFor(own, file.name), signal: run.signal, onProgress: run.progress, onPage: run.page });
    // What somebody has given, changed or removed in the meantime counts.
    catchUp();
    const changed = given !== before, from = changed ? null : parent;
    const report = fileReport({ file, facts, known, example, pasted, expected: changed ? expected : own }, {
      digestsOf: (algorithms, options) => digests(file, algorithms, options),
      expect(text) {
        if (text === (report.expected?.text ?? "")) return;
        const next = expectation(text);
        report.update(next);
        give(next);
        // What was wrong with an earlier text says nothing about this one.
        message();
      },
      forget() {
        const same = report.expected === expected;
        report.update(null);
        if (same) give(null);
        else travel(history.state, address(report), true);
        message();
        $("expected").focus({ preventScroll: true });
      },
      onCompare: () => pick({}, ([other]) => openPair(...order(file, other), { decided: true })),
      onAnother: () => another("verify", "choose-file"),
      onAgain: () => pick({}, ([next]) => openSingle(next, { own: report.expected, parent: from })),
      onOtherList: () => pick({}, chooseList),
      onBack: from && (() => back(from)),
      onShare: example && (() => address(report).href),
    });
    report.parent = from;
    run.done();
    await present(report, "verify", begun, { example, note });
    if (from?.row) await renew(from, file, known);
    return report;
  } catch (error) {
    run.fail(error, fill(t.messages.unreadable, { name: visible(file.name) }), () => openSingle(file, { example, pasted, own, parent, note }));
  }
}
/** Another list for what is open, or a word about what is wrong with it. */
async function chooseList([file]) {
  const list = await listOf(file, legacy).catch(() => null), next = list && fromLists([list]);
  if (purpose(next)) return apply(next);
  problem(next ? whyText(next.why || {}) : fill(t.messages.unreadable, { name: visible(file.name) }), { focus: true });
}
/** A picker of its own keeps the files that are already chosen elsewhere on the page. */
let picker = null;
function pick({ multiple = false }, use) {
  // Safari forgets a picker nothing refers to.
  picker = el("input", { type: "file", multiple });
  picker.addEventListener("change", ({ target }) => target.files.length && use(Array.from(target.files)));
  picker.click();
}

// ---- two versions ----
/** kind: what a new comparison starts with afterwards, as in setMode(). An example leaves that as it is. */
async function openPair(before, after, { example = "", decided = false, parent = null, note = [], begun = tab, kind = example ? mode : "files" } = {}) {
  const run = begin({ name: before.name }), names = [before, after];
  if (!run) return;
  try {
    const data = await compare(before, after, {
      signal: run.signal,
      onProgress(share, side) {
        if (names[side]) run.file(names[side].name);
        run.progress(share);
      },
      onPage(n, total, side) {
        if (names[side]) run.file(names[side].name);
        run.page(n, total);
      },
    });
    const report = versionsReport(data, {
      example, decided, files: [before, after],
      onAnother: () => anotherPair(kind),
      onSwap: () => openPair(after, before, { example, parent, kind }),
      onBack: parent && (() => back(parent)),
      onList: () => openList({ files: [before, after].map((file) => ({ path: file.name, file })) }),
      onShare: example && (() => address(report).href),
    });
    report.parent = parent;
    run.done();
    await present(report, "compare", begun, { example, note });
  } catch (error) {
    run.fail(error, t.messages.versions, () => openPair(before, after, { example, decided, parent, note, kind }));
  }
}
/** Two sets of files or two folders: which paths changed. Every row can then be opened by itself. */
async function openSets(before, after, mode, { skipped = [], begun = tab } = {}) {
  // Without this file, the comparison would call it deleted or new.
  const lost = [...before.files, ...after.files].find(({ file }) => !file);
  if (lost) return problem(fill(t.messages.unreadable, { name: visible(lost.path) }), { focus: true });
  const run = begin({ name: mode === "folder" ? `${before.name}, ${after.name}` : after.files[0].file.name });
  if (!run) return;
  try {
    const total = after.files.length + before.files.length;
    const data = await compareSets(before.files, after.files, mode, { signal: run.signal, onFile: (done) => run.progress(Math.min(99, (done / total) * 100)) });
    const find = (side, path) => side.files.find((entry) => entry.path === path)?.file;
    const report = changesReport(data.changes, mode, {
      excluded: skipped,
      onOpen({ path, from = path }) {
        const [old, now] = [find(before, from), find(after, path)], parent = { report, tab: "compare" };
        if (old && now) openPair(old, now, { parent });
        else openSingle(old || now, { own: null, parent });
      },
      onAnother: () => anotherPair(mode === "folder" ? "folders" : "files"),
    });
    run.done();
    await present(report, "compare", begun);
  } catch (error) {
    const reason = { limit: "foldersLimit", invalid: mode === "folder" ? "folders" : "duplicate" }[error?.message] || "unreadableAny";
    run.fail(error, t.messages[reason], () => openSets(before, after, mode, { skipped }));
  }
}

// ---- many files ----
/**
 * list: the files are checked against it. find: a value that is looked for among them. Without either, the
 * report is a new list. files: [{ path, file, known }], known if their digests have been computed before.
 */
async function openList({ files, dirs = [], skipped = [] }, { list = null, find = null, example = "", note = [], begun = tab } = {}) {
  const run = begin({ kind: "list", name: files[0]?.path });
  if (!run) return;
  try {
    const folder = dirs.length > 0, value = list || find, settled = find ? { each: true } : {}, all = pairWithList(list || NOTHING, files, { folder }), rows = rowsOf(all);
    const report = listReport(rows, {
      example, folder, skipped: [...skipped, ...all.map(({ path, file }) => (file ? "" : leftOut(path)))],
      list: list && { name: decidedBy(list, rows.map(({ expected: entries }) => entries || [])), signed: list.signed, files: await namedDigests(list) },
      find: find && (() => sought(find.entries, settled)),
      onOpen: (row) => openSingle(row.file, {
        parent: { report, tab: "verify", row },
        own: list ? lineOf(list, { ...row, expected: row.expected && rowPool(row.expected, report.settled) }) : find ? { ...find, used: false, open: [] } : null,
      }),
      onResume() {
        pairUp(report);
        return read(report);
      },
      onAgain: () => pick({ multiple: true }, (chosen) => refill(report, chosen.map((file) => ({ path: file.name, file })))),
      onOtherList: () => pick({}, chooseList),
      onAnother: () => another("verify", "choose-file"),
      onCompare: () => openPair(...order(...rows.map(({ file }) => file)), { decided: true }),
    });
    Object.assign(report, { expected: value, looks: Boolean(find), settled, skipped });
    if (value) value.tried = "";
    if (tab === begun || tab === "verify") await open(report, "verify", { example });
    else put(report, "verify");
    await read(report, { run, note });
  } catch (error) {
    run.fail(error, t.messages.unreadableAny);
  }
}
/** The lists as a record names them. A pasted one has no name, and its digest is that of the text. */
const namedDigests = async ({ lists, text }) => (lists
  ? Promise.all(lists.map(async (file) => ({ name: file.name, sha256: await sha256(file).catch(() => null) })))
  : [{ name: null, sha256: await hashBytes(new TextEncoder().encode(text)) }]);
const NOTHING = { entries: [] }, listIn = ({ expected: value, looks }) => (looks || !value ? NOTHING : value);
/** The rows of a list report. from: the file as it was chosen, { path, file, known, place, step, added, wrong }. A file the page leaves out is not missing. */
const rowsOf = (pairs) => pairs.filter(({ path, file }) => file || !leftOut(path)).map(({ file: from, ...pair }) => ({
  ...pair, from, file: from?.file || null, known: from?.known || {}, state: !from ? "missing" : from.file ? "waiting" : "unreadable", algorithm: "", wanted: "",
}));
/** The files of a list report as they were chosen, with what the page knows about them. It doesn't read them again. */
const filesOf = ({ rows }) => rows.filter(({ from }) => from).map(({ from, known }) => ({ ...from, known }));
/** Pairs files with the list of a report. All its rows are judged anew. */
function pairUp(report, files = filesOf(report)) {
  const next = rowsOf(pairWithList(listIn(report), files, { folder: report.folder }));
  report.rows.length = 0;
  for (const row of next) report.rows.push(row);
}
/** The files of a list report with another list or value. In a folder, a single file stands where the last list had a place for it. */
function recheck(report, value) {
  const files = filesOf(report).map(({ path, place, file, known }) => ({ path: (report.folder && place) || path, file, known }));
  return openList({ files, dirs: report.folder ? [""] : [], skipped: report.skipped }, { [purpose(value) === "value" ? "find" : "list"]: value });
}
/** Adds files to a list report. instead: the row a new download was chosen for */
function add(report, files, instead = null) {
  const step = (report.step = (report.step || 0) + 1), old = new Map(report.rows.map((row) => [row, { ...row, file: row.from && { ...row.from, known: row.known } }]));
  pairUp(report, addFiles(listIn(report), [...old.values()], files.map((file) => ({ ...file, step })), { folder: report.folder, instead: old.get(instead) }));
}
/** New downloads for a list */
function refill(report, files) {
  const run = begin({ kind: "list", name: files[0].path });
  if (!run) return;
  add(report, files);
  return read(report, { run });
}
/** A row was opened by itself and got a new download. from: { report, row } */
async function renew(from, file, known) {
  const { report } = from, row = report.rows.find((one) => one.file === from.row.file) || from.row, run = row.file !== file && begin({ kind: "list", name: file.name });
  if (!run) return;
  // Somebody has picked the file of another line. It belongs there, and this row stays as it is.
  const { line = row.line } = pairWithList(listIn(report), [{ path: file.name, file }], { folder: report.folder, loose: true }).find((one) => one.file);
  const strayed = line !== row.line && !(row.expected && judgeRow(row.expected, known).state === "match");
  if (strayed) add(report, [{ path: file.name, file, known }]);
  // The opened report has judged it by the line of this row, whatever the new download is called.
  else add(report, [{ path: sameName(row.from.path, file.name) ? row.from.path : file.name, file, known, ...(row.line !== undefined && { place: (!row.several && row.renamed) || row.path }) }], row);
  await read(report, { run, quiet: true });
  from.row = report.rows.find((one) => one.file === (strayed ? row.file : file)) || row;
}

/** Reads what has not been read yet. Stopping keeps every row that is finished. quiet: nobody is waiting for the result. */
async function read(report, { run = begin({ kind: "list" }), note = [], quiet = false } = {}) {
  if (!run) return;
  const { rows, settled, expected: value, looks } = report, values = looks && value.entries;
  const cost = new Map(), sum = (files) => files.reduce((total, row) => total + cost.get(row), 0) || 1, waiting = () => rows.filter(({ state }) => state === "waiting");
  function queue() {
    const files = waiting();
    // A file whose digests are known is not read again.
    for (const row of files) cost.set(row, row.known["SHA-256"] ? 0 : row.file.size);
    return files;
  }
  const first = queue(), all = sum(first);
  let done = 0, phase = "done";
  report.enter("running");
  if (face() === report) regain();

  async function learn(row, algorithms) {
    const missing = [...new Set(["SHA-256", ...algorithms])].filter((name) => !row.known[name]);
    if (missing.length) Object.assign(row.known, await digests(row.file, missing, { signal: run.signal, progress: (share) => run.progress(((done + (cost.get(row) * share) / 100) / all) * 100) }));
  }
  /** Judges a file by its lines on the list, or by the values that are looked for. once: only the likeliest algorithms, because another file may be the one. */
  async function decide(row, once) {
    const entries = values || row.expected;
    let next = rowPool(entries, settled).map(({ algorithms }) => algorithms[0]);
    for (;;) {
      await learn(row, next);
      const verdict = judgeRow(entries, row.known, settled);
      // If two folders on the list have a file of this name, the value says which of them it is.
      if (verdict.state !== "pending") return Object.assign(row, { state: verdict.state, algorithm: verdict.algorithm, wanted: verdict.expected, any: verdict.any }, row.several && verdict.name && verdict.name !== row.path && { renamed: verdict.name });
      if (once) return;
      next = verdict.algorithms;
    }
  }
  /** The values on the list, and the rows of each line */
  function search() {
    const places = new Map(), lines = new Map(), likely = new Set(), others = new Set();
    const put = (entries, line) => rowPool(entries.filter(({ doubt }) => !doubt), settled).forEach((entry) => {
      if (!places.has(entry.hex)) places.set(entry.hex, []);
      places.get(entry.hex).push({ line, entry });
      likely.add(entry.algorithms[0]);
      if (!settled[entry.hex.length]) entry.algorithms.forEach((name) => others.add(name));
    });
    for (const row of rows) {
      if (!row.expected) continue;
      if (lines.has(row.line)) lines.get(row.line).push(row);
      else {
        lines.set(row.line, [row]);
        put(row.expected, row.line);
      }
    }
    // A value without a name can belong to any file, but it has no row.
    const counts = leaders(value.entries);
    for (const entry of value.entries) if (!entry.name && counts(entry)) put([entry]);
    return { places, lines, steps: [[...likely], [...others]] };
  }
  let lost = null;
  /** The lines that turned out to mean a file with another name */
  const claims = new Map();
  /** A file that no line names can still be one of them, under a new name. If it was added later, it replaces those that didn't match before. */
  async function claim(row) {
    const { places, lines, steps } = (lost ||= search());
    const free = ({ line }) => lines.has(line) && !claims.has(line) && lines.get(line).every(({ state, from }) => !from || (row.from.added && from.wrong && state !== "match"));
    for (const algorithms of steps) {
      await learn(row, algorithms);
      for (const [algorithm, hex] of Object.entries(row.known)) {
        const all = (places.get(hex) || []).filter(({ entry }) => entry.algorithms.includes(algorithm)), one = all.find(free) || all[0];
        if (!one) continue;
        if (one.entry.algorithms.length > 1) settled[hex.length] = algorithm;
        if (free(one)) claims.set(one.line, row);
        // Otherwise the file with the published name is here as well, so this one is a copy of it, or its better download.
        return Object.assign(row, { state: "match", algorithm, wanted: hex, renamed: one.entry.name || "" });
      }
    }
    row.state = "not_listed";
  }
  /** Such a file gets the row of its line. The files it replaces are gone. Returns whether there are any. */
  function rename() {
    const gone = new Set(claims.values()), at = new Map();
    let replaced = false;
    for (const [line, { path, from, file, known, renamed, algorithm, wanted }] of claims) {
      const [first, ...others] = lost.lines.get(line);
      replaced ||= Boolean(first.from);
      at.set(first, { path, from, file, known, renamed, algorithm, wanted, state: "match" });
      for (const row of others) gone.add(row);
    }
    const left = rows.filter((row) => !gone.has(row));
    rows.length = 0;
    for (const row of left) rows.push(Object.assign(row, at.get(row)));
    claims.clear();
    lost = null;
    return replaced;
  }
  async function one(row, once) {
    if (values || row.expected) return decide(row, once);
    if (value && !row.damaged) return claim(row);
    await learn(row, []);
    row.state = row.damaged ? "damaged" : "listed";
  }
  async function work(files, once = false) {
    let next = 0;
    const total = sum(files);
    for (const row of files) row.read = false;
    // Small files wait for the disk more than for the processor, large ones the other way round.
    await Promise.all(Array.from({ length: Math.min(4, Math.max(1, Math.floor((256 * MiB * files.length) / total))) }, async () => {
      while (next < files.length) {
        const row = files[next++];
        run.file(row.path);
        try {
          await one(row, once);
        } catch (error) {
          if (run.signal.aborted) throw error;
          row.state = "unreadable";
        }
        row.read = true;
        done += cost.get(row);
        if (cost.get(row)) run.progress(Math.min(100, (done / all) * 100));
        report.settle(row);
      }
    }));
  }
  try {
    if (values) {
      await work(first, true);
      const open = waiting();
      done = 0;
      // A value no file has yet can have been made by one of the rarer algorithms.
      if (rowPool(values, settled).some(({ hex, joined }) => !settled[hex] && !joined)) await work(open);
      // Only now it is known which algorithm made each value, and so what the other files should have had.
      for (const row of rows.filter(({ state }) => state === "waiting" || state === "mismatch")) {
        const { algorithm, expected: wanted, any } = judgeRow(values, row.known, settled, true);
        Object.assign(row, { state: "mismatch", algorithm, wanted, any });
      }
    } else {
      // The files on the list come first. They show which algorithm it uses.
      const named = ({ expected: lines, damaged }) => Boolean(lines || damaged), judge = async (files) => {
        await work(files.filter(named));
        await work(files.filter((row) => !named(row)));
        const replaced = rename();
        for (const { from } of rows) if (from) from.added = from.wrong = false;
        return replaced;
      };
      // Files that are gone leave their lines to others. The rest gets the same answers as if it had been chosen at once.
      if (await judge(first)) {
        pairUp(report);
        await judge(queue());
      }
    }
  } catch {
    phase = "stopped";
    rename();
  }
  run.done();
  if (value && phase === "done" && (values ? rows.some(({ state }) => state === "match") : rows.every(({ state }) => state === "match"))) value.used = true;
  await report.enter(phase);
  if (quiet) return;
  if (face() !== report) return announce(report, "verify");
  if (note.length || $("review-message").textContent === t.messages.busy) message(...note);
  // The headline has counted the files. Only what it says now is worth a word.
  say($("result-title").textContent);
  regain();
}

// ---- one door for everything ----
/**
 * take: (signal) => { files, dirs, skipped }. slot: the place somebody chose for it, if any. against: the file
 * it is compared with. again: the list report it brings new downloads for. fresh: nothing that waits counts.
 */
async function receive(take, { slot = null, pasted = false, against = null, again = null, fresh = false } = {}) {
  retire();
  // Taking files in can last, and somebody can go on to another tab in the meantime.
  const begun = tab, run = begin();
  if (!run) return;
  let found;
  try {
    found = await take(run.signal);
    // A folder belongs into a place for folders, wherever it is dropped, and a file into one for files.
    if (slot && found.dirs.length === 1) slot = slot.replace("files", "folder");
    else if (slot && !found.dirs.length && found.files.length === 1) slot = slot.replace("folder", "files");
    if (!slot) found = await release(separateLists(found, legacy), run.signal);
    if (!run.current()) return;
    run.done();
    catchUp();
  } catch (error) {
    return run.fail(error, error.message === "too-many" ? t.messages.tooMany : t.messages.unreadableAny);
  }
  const { files, dirs, lists = [] } = found, one = files.length === 1 && !dirs.length && !lists.length;
  if (one && !files[0].file) return problem(fill(t.messages.unreadable, { name: visible(files[0].path) }), { focus: true });
  if (against && one) return openPair(...order(against, files[0].file), { decided: true, begun });
  if (again && files.length && !lists.length) return refill(again, files);
  // In the comparison a single file fills the next empty place, and Git output is recognised by its text.
  if (!slot && begun === "compare" && mode === "files" && one) slot = !slots["files-old"].files.length ? "files-old" : "files-new";
  if (!slot && begun === "compare" && mode === "folders" && dirs.length === 1 && !lists.length) slot = !slots["folder-old"].files.length ? "folder-old" : "folder-new";
  if (!slot && begun === "git" && one && files[0].file.size <= E.BYTES && (await openGitFile(files[0].file, true))) return;
  if (slot) return files.length ? fillSlot(slot, found) : problem(t.messages.emptyFolder, { focus: true });

  if (fresh) give(null);
  const { own, parent } = question(begun), brought = lists.length ? fromLists(lists) : null;
  // In the comparison, two files are two versions, whatever is in them.
  const two = files.length ? files : lists;
  if (begun === "compare" && !dirs.length && two.length === 2 && files.length + lists.length === 2) return openPair(...order(two[0].file, two[1].file), { decided: true, begun });
  if (!brought) return proceed(found, own, { parent, pasted, begun });
  // A changed copy of a report gives no value. The page says so, and goes on with what it had before.
  if (!purpose(brought) && (files.length > 1 || (files.length && purpose(own)))) return proceed(found, own, { parent, pasted, begun, note: [whyText(brought.why)] });
  if (!files.length) {
    // Publishers also give the value of a list itself, on their page or as "SHA256SUMS.sha256". After any other file with
    // a value, a second one takes its place. Otherwise a list that names what is open is meant for it.
    const [first, second] = lists.length === 2 ? lists.map((list) => fromLists([list])) : lists.length === 1 ? [own, brought] : [];
    if (first && first.tried === undefined && isValueOf(first, second)) return openListFile(second, first, begun);
    if (first && (lists.length === 2 || first === expected) && isValueOf(second, first)) return openListFile(first, second, begun);
    return !fresh && !dirs.length && concerns(brought) ? apply(brought) : proceed(found, brought, { begun });
  }
  if (!comesFirst(own, files)) return proceed(found, brought, { pasted, brought: true, begun });
  // If a list is left aside, the page says so, and one click uses it after all.
  const use = button(t.messages.useList, { id: "use-list", onclick: () => proceed(found, brought, { pasted, brought: true }) });
  const aside = purpose(own) === "list" ? t.messages.asideList : t.messages.aside;
  return proceed(found, own, { parent, pasted, begun, note: [sentence(aside, { name: visible(brought.listName) }), { action: use }] });
}
/** Whether a value is that of a list itself. A pasted value that stands on the list is that of one of its files. */
function isValueOf(value, list) {
  if (list.lists?.length !== 1 || !purpose(value)) return false;
  const [{ name }] = list.lists;
  if (value.source === "list") return namesOne(value, [name]) || (!value.files && sameName(fileOf(value.listName), name));
  return purpose(value) === "value" && !value.entries.some(({ hex }) => list.entries.some((one) => one.hex === hex));
}
/** Checks a list itself. Only if it is right, it waits for its files. */
async function openListFile(list, own, begun) {
  if (expected === list) give(null);
  const report = await openSingle(list.lists[0], { own, begun });
  if (!report?.matched || !purpose(list)) return;
  give(list);
  if (face() === report) message(count(t.expect.list, list.files));
}
/** Whether a list is meant for what is open: it names the file of the report, or one of its files. A single file can also be known by its value. */
function concerns(list) {
  const report = face();
  if (report?.kind === "single" && list.entries.some(({ hex }) => hex === report.hash)) return true;
  // "checksum.txt" with nothing but a value is meant for the file at hand, like a value that is pasted.
  if (report?.kind === "single" && list.entries.length && !list.files) return true;
  const names = report?.kind === "single" ? [report.name] : report?.kind === "list" ? report.rows.filter(({ file }) => file).map(({ path }) => path) : [];
  return namesOne(list, names);
}
/** value: what the files are held against. brought: it is a list that came with them. */
function proceed(found, value, { brought = false, parent = null, pasted = false, note = [], begun = tab } = {}) {
  const { files, dirs, lists = [] } = found, alone = lists.length > 0 && !files.length;
  // Nothing is missing from a folder that holds only a value without a name.
  switch (alone && !value.files ? "await-files" : plan({ files, dirs, lists: alone ? lists.length : 0, expect: alone ? null : purpose(value) })) {
    case "empty-folder": return problem(t.messages.emptyFolder, { focus: true });
    case "ignore": return;
    case "await-files":
      give(value);
      another("verify", "choose-file");
      // On a phone, the next step stands just below the screen.
      return $("expectation-note").scrollIntoView({ block: "nearest", behavior: "instant" });
    case "single":
    case "single-from-list":
      // The list waits for the other files it names.
      if (brought) give(value);
      return openSingle(files[0].file, { own: value, parent, pasted, note, begun });
    case "compare-files": return openPair(...order(files[0].file, files[1].file), { decided: true, note, begun });
    case "compare-folders": {
      const sides = dirs.map((name) => ({ name, files: files.filter(({ path }) => path === name || path.startsWith(`${name}/`)).map(({ path, file }) => ({ path: path.slice(name.length + 1) || name, file })) }));
      return openSets(...sides, "folder", { ...found, begun });
    }
    // A list that came with its files belongs to this report alone.
    case "check-list":
      if (brought) give(null);
      return openList(found, { list: value, note, begun });
    case "find-value":
      if (brought) give(null);
      return openList(found, { find: value, note, begun });
    default: return openList(found, { note, begun });
  }
}

// ---- the places for two versions ----
let mode = "files";
const empty = () => ({ files: [], name: "", skipped: [] });
const slots = Object.fromEntries(["files-old", "files-new", "folder-old", "folder-new"].map((id) => [id, empty()]));
const boxes = Object.fromEntries(Object.keys(slots).map((id) => {
  const node = document.querySelector(`[data-slot="${id}"]`);
  return [id, { node, pick: node.querySelector(".slot-pick"), name: node.querySelector(".slot-name"), hint: node.querySelector(".slot-hint"), seal: node.querySelector(".seal"), clear: node.querySelector(".slot-clear"), start: node.querySelector(".slot-hint").innerHTML ? [...node.querySelector(".slot-hint").childNodes] : [], live: null }];
}));
function drawSlot(id) {
  const box = boxes[id], { files, name } = slots[id], own = files.length === 1 && !name ? files[0].file : null;
  const total = files.reduce((sum, { file }) => sum + (file?.size || 0), 0);
  box.node.toggleAttribute("data-filled", files.length > 0);
  box.clear.hidden = !files.length;
  box.hint.replaceChildren(...(files.length ? [el("bdi", visible(name || own?.name || count(t.files, files.length))), el("small", factsLine(name && count(t.files, files.length), size(total)))] : box.start));
  box.live?.remove();
  box.live = null;
  // The seal of a chosen file appears at once, so the two can be told apart before anything is compared.
  if (own && own.size <= E.MAXFILE) sha256(own).then((hash) => {
    if (slots[id].files[0]?.file === own && !box.live) box.live = mountSeal(box.seal, hash, { engrave: true });
  }).catch(() => {});
}
function fillSlot(id, { files, dirs = [], skipped = [] }) {
  if (!files.length) return;
  // The empty comparison takes the place of the report that is open, and the back button leads to it.
  if (working() && face()) travel({ view: "work", tab: "compare", report: 0 }, address());
  tabs.compare.report = null;
  tab = "compare";
  setMode(id.startsWith("folder") ? "folders" : "files");
  slots[id] = { files, name: id.startsWith("folder") ? dirs[0] || "" : "", skipped };
  drawSlot(id);
  draw();
  compareSlots();
}
const pairOf = (name) => (name === "folders" ? ["folder-old", "folder-new"] : ["files-old", "files-new"]);
/** A new comparison is about other files. The old ones would meet the first new one at once. Pasted texts wait for their button. */
function anotherPair(kind) {
  setMode(kind);
  if (mode !== "text") for (const id of pairOf(mode)) {
    slots[id] = empty();
    drawSlot(id);
  }
  another("compare", mode === "text" ? "text-old" : boxes[pairOf(mode)[0]].pick);
}
function compareSlots() {
  const [before, after] = pairOf(mode).map((id) => slots[id]);
  if (!before.files.length || !after.files.length) {
    message(before.files.length ? t.compare.after : after.files.length ? t.compare.before : "");
    return;
  }
  const skipped = [...before.skipped, ...after.skipped];
  if (mode === "folders") openSets(before, after, "folder", { skipped });
  else if (before.files.length === 1 && after.files.length === 1) openPair(before.files[0].file, after.files[0].file);
  else openSets(before, after, "files", { skipped });
}
function setMode(name) {
  mode = name;
  for (const [key, id, target] of [["files", "version-files", "version-slots"], ["folders", "mode-folder", "folder-slots"], ["text", "version-paste", "version-editor"]]) {
    $(id).setAttribute("aria-pressed", String(key === mode));
    $(target).hidden = key !== mode;
  }
  $("text-actions").hidden = mode !== "text";
  document.querySelector(".can-wait").hidden = mode === "text";
  $("kinds").hidden = mode !== "files";
}
for (const [id, name] of [["version-files", "files"], ["mode-folder", "folders"], ["version-paste", "text"]]) $(id).addEventListener("click", () => {
  if (name === "folders" && !("webkitdirectory" in HTMLInputElement.prototype)) return message(t.messages.noFolders, { error: true });
  message();
  setMode(name);
  if (name === "text") $("text-old").focus({ preventScroll: true });
});
for (const id of Object.keys(slots)) {
  boxes[id].pick.addEventListener("click", () => $(id).click());
  $(id).addEventListener("change", ({ target }) => {
    const files = Array.from(target.files);
    target.value = "";
    if (files.length) receive(async () => takeFiles(files), { slot: id });
  });
  boxes[id].clear.addEventListener("click", () => {
    slots[id] = empty();
    drawSlot(id);
    message();
    boxes[id].pick.focus({ preventScroll: true });
  });
}
for (const [id, name] of [["version-swap", "files"], ["folder-swap", "folders"]]) $(id).addEventListener("click", () => {
  const [a, b] = pairOf(name);
  [slots[a], slots[b]] = [slots[b], slots[a]];
  drawSlot(a);
  drawSlot(b);
  compareSlots();
});

// ---- two pasted texts ----
const texts = ["old", "new"].map((side) => $(`text-${side}`));
const lengthOf = (text) => new TextEncoder().encode(text).length;
/**
 * An error stands under the field it is about. On a phone, the line above the form would be out of sight. No text takes
 * it back. control: what has the focus afterwards, if the error came from there and not from the field.
 */
function refuse(input, text = "", control = input) {
  const note = $(input.getAttribute("aria-describedby"));
  input.setAttribute("aria-invalid", String(Boolean(text) && control === input));
  note.dataset.state = text ? "invalid" : "";
  if (!text) return void (note.textContent = "");
  message();
  note.textContent = whole(text);
  // A field that gets the focus is read out together with its error. Where nothing moves, the error has to be said.
  if (control !== input || document.activeElement === input) say(text);
  control.focus({ preventScroll: true });
  note.scrollIntoView({ block: "nearest" });
}
function measure(node) {
  refuse(node);
  const n = lengthOf(node.value), out = $(`${node.id}-metrics`);
  out.replaceChildren(...(node.value ? factsLine(count(t.compare.lines, E.countLines(node.value)), bytes(n)) : []));
  out.dataset.status = n > MiB ? "limit" : node.value ? "ready" : "empty";
}
/** Refuses a paste that is too large before the browser lays out millions of characters. */
function guard(node, limit, text) {
  node.addEventListener("paste", (event) => {
    const added = event.clipboardData?.getData("text/plain");
    if (!added || node.value.length + added.length <= limit / 4 || lengthOf(node.value.slice(0, node.selectionStart) + added + node.value.slice(node.selectionEnd)) <= limit) return;
    event.preventDefault();
    refuse(node, text);
  });
}
for (const node of texts) {
  guard(node, MiB, t.messages.textLimit);
  node.addEventListener("input", () => {
    measure(node);
    message();
  });
}
$("run-text").addEventListener("click", () => {
  const missing = texts.find((node) => !node.value), long = texts.find((node) => lengthOf(node.value) > MiB);
  if (missing || long) return refuse(missing || long, missing ? t.messages.textEmpty : t.messages.textLimit);
  openPair(...texts.map((node, i) => new File([node.value], `v${i + 1}.txt`, { type: "text/plain" })), { kind: "text" });
});
$("clear-text").addEventListener("click", () => {
  for (const node of texts) {
    node.value = "";
    measure(node);
  }
  message();
  texts[0].focus({ preventScroll: true });
});
$("text-swap").addEventListener("click", () => {
  [texts[0].value, texts[1].value] = [texts[1].value, texts[0].value];
  texts.forEach(measure);
});
$("version-sample").addEventListener("click", () => openExample("compare"));

// ---- Git ----
const git = $("git-input");
/** What is wrong with the Git output stands under its field. While a report covers the field, it stands above the report. */
const gitProblem = (text, control) => (git.getClientRects().length ? refuse(git, text, control) : problem(text));
/** quiet: the text may just as well be something else, so an error stays silent and the caller goes on. control: as in refuse() */
async function openGitText(input, { example = "", quiet = false, control = git } = {}) {
  try {
    // A report of the command-line tool also says which changes it has looked at, and what it has found.
    const changes = E.parse(input), told = input.trimStart().startsWith("{") ? JSON.parse(input) : {}, found = Array.isArray(told.findings) ? told.findings.map((one) => one?.id) : [];
    await open(changesReport(changes, "git", { example: Boolean(example) || told.example === true, mode: told.review_mode, told: found, onAnother: () => another("git", "git-input"), onShare: example && (() => address({ example }).href) }), "git", { example });
    return true;
  } catch (error) {
    if (quiet) return false;
    gitProblem(error.message === "limit" ? t.messages.gitLimit : input.trim() ? t.messages.git : t.messages.gitEmpty, control);
    return false;
  }
}
async function openGitFile(file, quiet = false) {
  const control = $("git-source-file");
  if (file.size > E.BYTES) return gitProblem(t.messages.gitLimit, control);
  const text = await textOf(file, { fatal: true }).catch(() => null);
  // An empty status is an answer too: nothing has changed.
  if (text !== null && !text.trim() && !quiet) return open(changesReport([], "git", { onAnother: () => another("git", "git-input") }), "git");
  return openGitText(text ?? "\0", { quiet, control });
}
guard(git, E.BYTES, t.messages.gitLimit);
git.addEventListener("input", () => refuse(git));
$("run-git").addEventListener("click", () => openGitText(git.value));
$("git-source-file").addEventListener("click", () => $("git-file").click());
$("git-file").addEventListener("change", ({ target }) => {
  const [file] = target.files;
  target.value = "";
  if (file) openGitFile(file);
});
$("clear-git").addEventListener("click", () => {
  git.value = "";
  refuse(git);
  message();
  git.focus({ preventScroll: true });
});

// ---- examples ----
async function openExample(kind) {
  document.querySelector("dialog.examples")?.close();
  if (job?.kind === "list") return busy();
  try {
    if (kind === "compare" || kind === "fields" || kind === "digit") return await openPair(...(kind === "digit" ? exampleInvoice(t.examples.invoice, pair) : exampleVersions(kind, t.examples.quote)), { example: kind });
    if (kind === "git") return await openGitText(" M src/checkout.ts\n D tests/checkout.test.ts\n M package.json\n?? docs/notes.md\n", { example: kind });
    if (kind === "list") {
      const { files, list } = await exampleList(t.examples.list, sha256);
      return await openList({ files: files.map((file) => ({ path: file.name, file })) }, { list: fromLists([await listOf(list)]), example: kind });
    }
    const file = exampleFile(kind === "verify" ? "pdf" : kind, lang);
    return await openSingle(file, { example: kind, own: kind === "verify" ? expectation(await sha256(file)) : null });
  } catch (error) {
    console.error(error);
    problem(t.messages.example);
  }
}
function chooseExample() {
  const box = el("dialog.examples", { "aria-labelledby": "examples-title" },
    el("div.dialog-head", el("h2", { id: "examples-title" }, t.examples.title), el("button.close", { type: "button", "aria-label": t.close, onclick: () => box.close() }, icon("close"))),
    el("ul", EXAMPLES.map((kind) => el("li", el("button", { type: "button", "data-example": kind }, el("strong", t.examples.kinds[kind][0]), el("span", t.examples.kinds[kind][1]))))));
  box.addEventListener("close", () => box.remove());
  // the backdrop belongs to the dialog element, its content does not
  box.addEventListener("click", ({ target }) => target === box && box.close());
  document.body.append(box);
  // Closing gives the focus back to whatever had it, and in Safari a button that was clicked doesn't.
  $("try-example").focus({ preventScroll: true });
  box.showModal();
}
$("try-example").addEventListener("click", chooseExample);
document.addEventListener("click", ({ target }) => {
  const kind = target.closest?.("[data-example]")?.dataset.example;
  if (kind) openExample(kind);
});

// ---- pickers, drops, pastes, "Open with" ----
for (const id of ["open-file", "choose-file"]) $(id).addEventListener("click", () => $("single-file").click());
$("choose-folder").addEventListener("click", () => {
  if ("webkitdirectory" in HTMLInputElement.prototype) $("single-folder").click();
  else message(t.messages.noFolders, { error: true });
});
for (const id of ["single-file", "single-folder"]) $(id).addEventListener("change", ({ target }) => {
  const files = Array.from(target.files);
  target.value = "";
  if (!files.length) return id === "single-folder" && problem(t.messages.emptyFolder);
  if (tab !== "verify") choose("verify");
  receive(async () => takeFiles(files));
});

const overlay = el("div.drop", { hidden: true, "aria-hidden": "true" });
document.body.append(overlay);
let targets = [];
/** The overlay says what a drop will do here and now, one half for each choice. */
/** Two files or two folders at once are the two versions, unless one version is there and waits for the other. */
const bothAtOnce = ({ dataTransfer }) => tab === "compare" && mode !== "text" && dataTransfer.items?.length === 2 && pairOf(mode).filter((id) => slots[id].files.length).length !== 1;
function offer(event) {
  if (bothAtOnce(event)) return [[t.drop.both, {}]];
  const report = face(), what = purpose(question().own), waits = what === "list" ? t.drop.list : what ? t.drop.check : "";
  if (tab === "compare" && mode !== "text") return pairOf(mode).map((slot) => [boxes[slot].name.textContent, { slot }]);
  if (report?.kind === "list" && report.expected && !report.looks) return [[t.drop.list, { again: report }], [t.drop.fresh, { fresh: true }]];
  if (report?.kind === "single" && (report.matched || !what)) return [[waits || t.drop.fresh, {}], [sentence(t.drop.against, { name: visible(report.name) }), { against: report.file }]];
  return [[waits || t.drop.open, {}]];
}
const carriesFiles = (event) => event.dataTransfer?.types.includes("Files");
const under = ({ clientX, clientY }) => targets.find(({ node }) => {
  const box = node.getBoundingClientRect();
  return clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
}) || targets[0];
addEventListener("dragenter", (event) => {
  if (!carriesFiles(event)) return;
  event.preventDefault();
  if (!overlay.hidden) return;
  targets = offer(event).map(([label, options]) => ({ options, node: el("div.drop-half", el("p", label)) }));
  overlay.replaceChildren(...targets.map(({ node }) => node));
  overlay.hidden = false;
});
addEventListener("dragover", (event) => {
  if (!carriesFiles(event)) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
  const aim = under(event);
  for (const target of targets) target.node.toggleAttribute("data-over", target === aim);
});
addEventListener("dragleave", (event) => {
  if (!event.relatedTarget) overlay.hidden = true;
});
addEventListener("drop", (event) => {
  if (!carriesFiles(event)) return;
  event.preventDefault();
  // Some browsers tell how many files there are only now.
  const aim = targets.length && !bothAtOnce(event) ? under(event) : null;
  overlay.hidden = true;
  document.querySelector("dialog[open]")?.close();
  // The browser empties the transfer when this handler returns, so it is taken apart right here.
  receive(takeTransfer(event.dataTransfer), aim?.options);
});
addEventListener("dragend", () => (overlay.hidden = true));

addEventListener("paste", (event) => {
  const { target, clipboardData: data } = event, writing = target.closest?.("input:not([type=file]), textarea"), dialog = document.querySelector("dialog[open]");
  if (!data) return;
  const text = data.getData("text/plain");
  // Word and Excel copy a picture along with the text. Where somebody writes, and for a checksum, the text counts.
  if (writing && text) return;
  if (data.files.length && !(tab === "verify" && isChecksumText(text))) {
    event.preventDefault();
    dialog?.close();
    const [file] = data.files;
    return receive(takeTransfer(data), { pasted: data.files.length === 1 && file.type.startsWith("image/") && file.name === "image.png" });
  }
  if (writing || dialog || !text.trim()) return;
  if (tab === "git") {
    git.value = text.slice(0, E.BYTES);
    return openGitText(git.value);
  }
  if (tab !== "verify") return;
  const next = expectation(text);
  // Text without any value was hardly meant for this page.
  if (purpose(next) || Object.values(next.why || {}).some(Boolean)) bring(next);
});
globalThis.launchQueue?.setConsumer(async ({ files = [] }) => {
  if (files.length) receive(async () => takeFiles(await Promise.all(files.map((handle) => handle.getFile()))));
});

// ---- keyboard, tabs, header ----
const menuButton = document.querySelector(".menu"), links = $("links"), language = document.querySelector(".language");
function toggleMenu(show) {
  links.classList.toggle("open", show);
  menuButton.setAttribute("aria-expanded", String(show));
}
document.addEventListener("click", ({ target }) => toggleMenu(menuButton.contains(target) && !links.classList.contains("open")));
for (const type of ["pointerdown", "focusin"]) document.addEventListener(type, ({ target }) => links.classList.contains("open") && !menuButton.contains(target) && !links.contains(target) && toggleMenu(false));
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
  const box = document.querySelector("details.save-menu[open], details.language[open]");
  if (box) {
    box.open = false;
    box.querySelector("summary").focus();
  } else if (links.classList.contains("open")) {
    toggleMenu(false);
    menuButton.focus();
  } else job?.cancel();
});
language.addEventListener("toggle", () => language.open && toggleMenu(false));
for (const [name, { button: control }] of Object.entries(tabs)) control.addEventListener("click", () => name !== tab && choose(name));
document.addEventListener("click", (event) => {
  const link = event.target.closest?.("a");
  if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.matches(".brand")) {
    event.preventDefault();
    home();
  } else if (working() && link.hash && link.pathname === location.pathname && link.hash !== "#main" && !readLink(link.hash)) {
    // the parts of the start page have to be there before the browser can scroll to one
    travel({ view: "home", tab }, address());
    root.dataset.view = "home";
    message();
    draw();
  }
});
for (const [id, command] of [["copy-cli", document.querySelector("#start .command code")], ["copy-git-command", $("git-status-command")]]) {
  copies($(id), () => command.textContent, { fallback: () => command });
}
// The groups of a digest stand in columns. Without this, a selection would be copied with a line break after each.
document.addEventListener("copy", (event) => {
  const picked = getSelection(), node = picked.rangeCount ? picked.getRangeAt(0).commonAncestorContainer : null;
  if (!(node?.closest ? node : node?.parentElement)?.closest(".digits")) return;
  event.clipboardData.setData("text/plain", picked.toString().replace(/\s/g, ""));
  event.preventDefault();
});

// ---- arriving ----
const start = startHero({
  onChecksum(text) {
    if (tab !== "verify") choose("verify");
    bring(expectation(text));
  },
});
const plainText = [...$("link-text").childNodes];
/** A verification link: the page asks its question, and the value waits for the file. */
function greet(link) {
  greeted = link;
  start.arrive(link);
  root.toggleAttribute("data-arrived", Boolean(link));
  $("link-text").replaceChildren(...(link?.name ? sentence(t.link, { name: visible(link.name) }) : plainText));
}
/** Follows the verification link in the address, if there is one. */
function follow() {
  const link = readLink(location.hash);
  // The value of a link goes when the link goes.
  if (!link && expected?.source === "link") expect(null);
  if (!link) return null;
  tab = "verify";
  if (link.invalid) {
    expect(null);
    greet(null);
    message(t.expect.broken, { error: true });
  } else if (expected?.hash !== location.hash) {
    expect(fromLink(link, location.hash));
    greet(link);
  }
  return link;
}
addEventListener("hashchange", () => {
  translateLinks(location);
  // Going back and forward is the business of popstate. This is a new link in an open page.
  if (history.state?.view) return;
  const link = readLink(location.hash);
  if (!link) return;
  root.dataset.view = "home";
  scrollTo({ top: 0, behavior: "instant" });
  message();
  follow();
  draw();
  history.replaceState(place(), "");
});

setMode("files");
history.replaceState(place(), "");
translateLinks(location);
root.dataset.script = root.dataset.ready = "";
if (!follow()) {
  const kind = new URLSearchParams(location.search).get("example");
  if (kind && [...EXAMPLES, "pdf", "json", "digit"].includes(kind)) openExample(kind);
  else root.dataset.view = "home";
}
draw();
// What somebody has typed or chosen before this script was there, or what the browser has kept over a reload
if (field.value && !expected) expect(expectation(field.value), field);
texts.forEach(measure);
for (const id of ["single-file", "single-folder"]) if ($(id).files.length) $(id).dispatchEvent(new Event("change"));

// Everything is kept for a visit without a connection. The page says so only once it is true.
function keep() {
  try {
    navigator.serviceWorker.register(scriptAddress("/sw.js", location.origin), { updateViaCache: "imports" }).catch(() => {});
    navigator.serviceWorker.ready.then(({ navigationPreload }) => ($("offline").hidden = !navigationPreload));
  } catch {
    // Where storage is blocked, some browsers refuse even the question.
  }
}
if (isSecureContext && !navigator.connection?.saveData) addEventListener("load", keep, { once: true });
