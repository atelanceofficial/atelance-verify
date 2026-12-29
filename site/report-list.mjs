/* Many files at once: their digests, checked against published lists or searched for a value if there is one. */
import { WEAK, writeChecksums } from "./checksum.mjs?v=36480407";
import { rowPool } from "./expect.mjs?v=273302d6";
import { hashBytes } from "./reader.mjs?v=b4d49a61";
import { against, chips, digestBlock, due, heading, keeper, letterhead, note, omitted, pager, record, saveMenu, tally } from "./report.mjs?v=a2973dd1";
import { reportRow, written } from "./saved-report.mjs?v=4e42492e";
import { aside, both, button, code, count, el, fill, fmt, icon, isolate, pair, save, sentence, sentences, size, t, visible, whole } from "./ui.mjs?v=6735d729";

const l = t.list;
const SYMBOL = { match: "check", mismatch: "differs", damaged: "alert", missing: "alert", unreadable: "alert", not_listed: "info", waiting: "" };
// what needs attention comes first, what the list does not mention comes last
const ORDER = ["mismatch", "damaged", "unreadable", "missing", "waiting", "match", "not_listed"];
const FOUND = ["match", "waiting", "unreadable", "mismatch"];
const PROBLEMS = ["mismatch", "missing", "unreadable", "damaged"];
/** The lines a list is saved with, in an order that is the same in every language: the same files always have the same seal. */
const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
const text = (lines) => writeChecksums(lines.sort(byPath));

/**
 * rows: [{ path, file, expected, damaged, state, known, algorithm, wanted, any, read }], filled in by the caller while it reads.
 *   list    { name, signed, files: [{ name, sha256 }] } of the lists they are checked against, or null
 *   folder  the list describes a whole folder, so files that are not there count as missing
 *   find    () => [{ algorithm, hex }]: values that are looked for among the files, or null
 */
export function listReport(rows, { example, list = null, folder = false, find = null, skipped = [], onOpen, onResume, onAgain, onOtherList, onAnother, onCompare }) {
  const checked = Boolean(list || find), seals = keeper(), seal = seals.keep(tally({ follow: true }));
  // A list of forty files next to three of them says nothing about the other thirty-seven.
  const present = () => rows.filter((row) => folder || row.file || row.state === "unreadable");
  const order = find ? FOUND : ORDER, views = new Map(), name = list?.name || "SHA256SUMS";
  let shown = [], absent = 0, phase = "running", kind = "all", active = [], frame = 0, hash = "";
  function gather() {
    shown = present();
    for (const row of shown) row.state ||= row.file ? "waiting" : "missing";
    absent = rows.length - shown.length;
    active = shown;
    kind = "all";
  }

  const tallies = () => {
    const found = Object.fromEntries(ORDER.map((state) => [state, 0]));
    for (const row of shown) found[row.state] = (found[row.state] || 0) + 1;
    return found;
  };
  /** A value is looked for in two rounds, so a file can have been read although nothing is decided yet. */
  const finished = () => shown.filter(({ state, read }) => state !== "waiting" || (phase === "running" && read)).length;
  const expectedOf = (row) => (row.wanted ? { algorithm: row.algorithm, hex: row.wanted } : row.expected ? rowPool(row.expected).map(({ algorithms, hex }) => ({ algorithm: algorithms[0], hex }))[0] : null);
  /** Every value that would have been right for a file that doesn't match its list */
  const wanted = (row) => (list && row.state === "mismatch" ? row.any || [row.wanted] : []);
  /** What MD5 and SHA-1 can't tell, if they have decided about a file */
  function weakness() {
    const weak = [...new Set(shown.map((row) => row.algorithm))].filter((algorithm) => WEAK.has(algorithm));
    return weak.length ? fill(t.check.weak, { algorithm: both(weak) }) : "";
  }
  /** Up to three files that are only on the list are named, more of them are counted. put: fill() or sentence(). */
  function elsewhere(put) {
    const here = new Set(shown), names = rows.filter((row) => !here.has(row)).map((row) => visible(row.path));
    if (names.length > 3) return count(l.rest, names.length);
    return put(count(l.restNamed, names.length, { names: both(names.map((_, i) => fill(t.quoted, { name: `{${i}}` }))) }), { ...names });
  }
  function outcome() {
    const found = tallies();
    if (phase === "running") return ["", fill(t.progress.files, { n: fmt(finished()), total: fmt(shown.length) })];
    if (phase === "stopped") return ["pause", finished() ? count(l.stopped, finished()) : t.messages.cancelled.replace(/[.。]$/, "")];
    if (find) {
      const hits = shown.filter((row) => row.state === "match");
      return !hits.length ? ["differs", count(l.notFound, shown.length)] : ["check", hits.length > 1 ? count(l.matching, hits.length) : sentence(l.found, { name: visible(hits[0].path) })];
    }
    if (!checked) return found.unreadable ? ["alert", count(l.problems.unreadable, found.unreadable)] : ["", count(l.made, shown.length)];
    const wrong = PROBLEMS.filter((state) => found[state]);
    if (wrong.length) return [found.mismatch ? "differs" : "alert", both(wrong.map((state) => count(l.problems[state], found[state])), true)];
    if (!found.match) return ["info", count(l.problems.not_listed, found.not_listed)];
    return found.not_listed ? ["info", both([count(l.matching, found.match), count(l.problems.not_listed, found.not_listed)], true)] : ["check", count(l.allMatch, found.match)];
  }

  // ---- rows ----
  function line(row) {
    const digest = row.known?.["SHA-256"], symbol = SYMBOL[row.state], right = wanted(row);
    const inner = [
      el("span.name", el("bdi", { translate: "no" }, visible(row.path)), row.file && el("small", size(row.file.size), row.renamed && [" · ", ...sentence(l.renamed, { name: visible(row.renamed) })])),
      code(digest ? `${digest.slice(0, 8)} … ${digest.slice(-8)}` : ""),
      digest && el("span.print-digest", right.length ? [...due("SHA-256", [digest], t.check.actual), ...due(row.algorithm, right)] : el("code", { dir: "ltr" }, digest)),
      (checked || row.state === "unreadable" || row.state === "waiting") && el("span.state", symbol && icon(symbol), el("span", l.states[row.state])),
    ];
    const node = el("li", { "data-state": row.state },
      row.file && digest ? el("button.row", { type: "button", disabled: phase === "running", onclick: () => onOpen(row) }, inner) : el("div.row", inner));
    views.set(row, node);
    return node;
  }
  const body = el("ol.list", { tabindex: "-1", "data-checked": String(checked) });
  const pages = pager(100, (start, end, moved) => {
    views.clear();
    body.replaceChildren(...(active.length ? active.slice(start, end).map(line) : [el("li.empty", t.nothing)]));
    if (!moved) return;
    body.focus({ preventScroll: true });
    body.scrollIntoView({ block: "start", behavior: "instant" });
  }, { all: (whole) => filter(whole ? "all" : kind, true) });
  /** Shows the rows of one kind. For paper the choice is only set aside. */
  function filter(next, paper = false) {
    if (!paper) kind = next;
    active = next === "all" ? shown : shown.filter((row) => row.state === next);
    pages.set(active.length, paper);
  }

  // ---- head, seal, actions ----
  const title = el("h2", { id: "result-title", tabindex: "-1" }), why = el("div.why"), toolbar = el("div.toolbar"), values = el("div.values"), actions = el("div.actions");
  const side = el("div.side", seal.box, seal.paper);
  const report = {
    kind: "list", name, rows, folder,
    get hash() {
      return hash;
    },
    dispose: seals.dispose,
    list: () => text(rows.filter((row) => row.known?.["SHA-256"]).map((row) => ({ path: row.path, sha256: row.known["SHA-256"] }))),
    json() {
      const { waiting, ...found } = tallies(), left = [...new Set(skipped.filter(Boolean))];
      return {
        ...record("verify-list-1", "list", example), test_status: "not_run",
        ...(list && { lists: list.files, signed: list.signed }), ...(find && { values: find() }),
        totals: checked ? { files: shown.length, ...found, ...(waiting && { waiting }), ...(absent && { not_checked: absent }) } : { files: shown.length, unreadable: found.unreadable },
        ...(left.length && { excluded: left }),
        files: shown.map((row) => ({
          path: row.path, size: row.file?.size ?? null, sha256: row.known?.["SHA-256"] || null,
          ...(checked && { status: row.state, algorithm: expectedOf(row)?.algorithm ?? null, expected: expectedOf(row)?.hex ?? null, ...(row.any && !find && { expected_any: row.any }) }),
        })),
      };
    },
    text() {
      // The joiner in "SHA-256" is there for line ends on the screen. A file has no use for it.
      const headline = el("p", outcome()[1]).textContent.replaceAll("\u2060", "");
      return [
        ...heading("", example), headline, ...(list ? [against(list.name)] : []), ...(find?.() || []).map(({ algorithm, hex }) => pair(aside(t.check.label, algorithm), hex)),
        ...[absent && elsewhere(fill), weakness(), omitted(skipped)].filter(Boolean), "",
        ...shown.flatMap((row) => [
          reportRow(checked && pair(l.states[row.state], "").trimEnd(), row.known?.["SHA-256"], isolate(written(row.path))),
          ...wanted(row).map((hex) => pair(aside(t.check.label, row.algorithm), hex)),
        ]),
        "", remark,
      ];
    },
    /** One file is done. Only the row that changed is drawn again. */
    settle(row) {
      const old = views.get(row);
      if (old?.isConnected) old.replaceWith(line(row));
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        if (phase !== "running") return;
        title.textContent = whole(outcome()[1]);
        seal.read(finished() / shown.length);
      });
    },
    /** next: "running", "stopped" or "done" */
    async enter(next) {
      phase = report.node.dataset.phase = next;
      gather();
      if (next === "done") {
        shown.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
        await strike();
      } else {
        hash = "";
        seal.set({ state: "blank" });
      }
      drawHead();
      pages.set(active.length);
    },
  };
  // A value that was looked for has no list, but it has a source.
  const remark = find ? t.check.trust : checked ? l.noticeChecked : l.notice;

  /*
   * One seal for the whole list. For a new list it is the seal of the SHA256SUMS file you can save, so
   * one value vouches for every file. In a check both halves are made from the same lines, once with the
   * published digests and once with those of the files at hand: they meet exactly when all of them match.
   */
  async function strike() {
    const seal256 = async (content) => (content ? hashBytes(new TextEncoder().encode(content)) : null);
    if (find) {
      const hit = shown.find((row) => row.state === "match"), [first] = find();
      hash = hit?.known["SHA-256"] || "";
      seal.set(hit ? { state: "match", expected: hash, actual: hash } : first.algorithm === "SHA-256" ? { state: "waiting", expected: first.hex } : { state: "blank" });
    } else if (!checked) {
      hash = (await seal256(report.list())) || "";
      seal.set(hash ? { state: "whole", actual: hash } : { state: "blank" });
      if (hash) values.replaceChildren(digestBlock(l.own, hash, { id: "fingerprint", copyId: "copy-hash" }), el("p.fine", l.ownText));
    } else {
      const listed = shown.filter((row) => row.expected || row.damaged);
      const [wanted, got] = await Promise.all([
        seal256(text(listed.map((row) => ({ path: row.path, sha256: expectedOf(row)?.hex || "" })))),
        seal256(text(listed.filter((row) => row.known?.[row.algorithm]).map((row) => ({ path: row.path, sha256: row.known[row.algorithm] })))),
      ]);
      hash = got || "";
      seal.set(!wanted ? { state: "blank" } : { state: wanted === got ? "match" : "mismatch", expected: wanted, actual: got });
    }
  }
  function drawHead() {
    const [symbol, headline] = outcome(), found = tallies(), bytes = shown.reduce((sum, row) => sum + (row.file?.size || 0), 0), done = phase === "done";
    title.replaceChildren(...[symbol && icon(symbol), el("span", headline)].filter(Boolean));
    report.matched = done && symbol === "check";
    title.closest("section")?.toggleAttribute("data-match", report.matched);
    why.replaceChildren(...[
      !checked && done && el("p", l.madeText),
      list && found.mismatch > 0 && done && el("p", l.wrong),
      absent > 0 && done && el("p", elsewhere(sentence)),
      found.damaged > 0 && done && el("p", t.expect.damaged),
      weakness() && el("p.weak", weakness()),
      el("p.fine", sentences(list && against(list.name), fill(l.total, { files: count(t.files, shown.length), size: size(bytes) }), omitted(skipped), list?.signed && t.expect.signed)),
    ].filter(Boolean));
    const kinds = ORDER.filter((state) => found[state]);
    toolbar.replaceChildren(...(done && kinds.length > 1
      ? [chips([{ id: "all", label: t.all, n: shown.length }, ...kinds.map((state) => ({ id: state, label: l.states[state], n: found[state] }))], (id) => filter(id))] : []));
    if (phase === "running") return actions.replaceChildren();
    const store = { label: l.save, id: "save-list", onclick: () => save(report.list(), "application/octet-stream", "SHA256SUMS") };
    // After a check that found a problem, a new list would vouch for the wrong file.
    const sound = done && found.match > 0 && found.match + (find ? 0 : found.not_listed) === shown.length;
    const primary = phase === "stopped" ? button(l.resume, { look: "button", id: "resume-list", onclick: onResume })
      : !checked ? button(l.save, { look: "button", id: "save-list", onclick: store.onclick })
      : !list ? null
      : found.mismatch + found.missing + found.unreadable ? button(l.again, { look: "button", id: "choose-again", onclick: onAgain })
      // New downloads don't help if the list is at fault.
      : found.damaged || !found.match ? button(t.check.otherList, { look: "button", id: "other-list", onclick: onOtherList }) : null;
    actions.replaceChildren(...[
      primary, saveMenu(report, { quiet: Boolean(primary), first: checked && sound ? [store] : [] }),
      !checked && done && button(l.earlier, { id: "other-list", onclick: onOtherList }),
      !checked && done && shown.length === 2 && button(l.compare, { id: "compare-both", onclick: onCompare }),
      button(t.report.another, { id: "new-file", onclick: onAnother }),
    ].filter(Boolean));
  }
  report.node = el("div.report-body.g", { "data-kind": "list" }, letterhead(),
    el("div.main", example && el("p.example-label", t.examples.label), el("div.result-head", title, why), values, actions),
    side,
    el("div.wide", toolbar, body, pages.node),
    note(remark));
  report.enter("running");
  return report;
}
