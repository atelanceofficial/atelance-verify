/* One file: its seal, its digest, the verdict on an expected value, and what the content says about itself. */
import { means, writeLink } from "./checksum.mjs?v=36480407";
import { decidedBy, judge } from "./expect.mjs?v=273302d6";
import { excerpt } from "./reader.mjs?v=b4d49a61";
import { against, digestBlock, due, facts, heading, keeper, letterhead, note, record, saveMenu, tally } from "./report.mjs?v=a2973dd1";
import { written } from "./saved-report.mjs?v=4e42492e";
import { arrange, aside, both, button, bytes, copies, count, dots, either, el, fill, fmt, icon, isolate, lookUp, onEntry, pair, percent, rtl, sentence, sentences, size, t, tell, vector, visible, whole } from "./ui.mjs?v=6735d729";

const f = t.file, c = t.check;
const TYPES = ["object", "array", "string", "number", "boolean", "null"];
const position = ({ line, column }) => fill(f.position, { line: fmt(line), column: fmt(column) });

/** The same facts in words, for the screen, the text report and version comparisons. */
export function describe(file) {
  const pdf = file.format === "PDF", status = file.pdf_status, error = file.json_error, page = /^(?:Windows-|GB)/.test(file.format);
  const assumed = page ? fill(f.assumed, { encoding: file.format }) : "";
  const coverage = status === "ok" && file.pages_with_text < file.pages
    ? fill(f.coverage, { n: fmt(file.pages_with_text), total: fmt(file.pages) }) : "";
  return {
    format: file.format === "unknown" ? f.unknown : page || /^UTF-/.test(file.format) ? fill(f.text, { encoding: file.format }) : file.format,
    lines: file.lines === null || file.lines === undefined ? f.pdf[status]?.[0] || f.noLines : (pdf ? "≈ " : "") + fmt(file.lines),
    json: f.jsonStates[file.json] || f.jsonStates.not_json,
    detail: file.json_type ? f.types[TYPES.indexOf(file.json_type)] : error ? position(error) : "",
    pages: pdf && file.pages ? pair(f.pages, fmt(file.pages)) : "",
    coverage, assumed,
    note: sentences(assumed, file.json === "size_limit" ? f.largeText
      : status === "ok" ? sentences(f.pdf.ok, coverage)
      : status === "limit" && file.streamed ? f.largePdf
      : status ? f.pdf[status][1] : ""),
  };
}
/** A large text isn't read as JSON. That deserves a line of its own only if its name says it is JSON. */
const isJson = ({ json, name }) => Boolean(json) && json !== "not_json" && (json !== "size_limit" || /\.json$/i.test(name));
export function lineSummary(file) {
  if (file.lines === null || file.lines === undefined) return "";
  const info = describe(file), lines = pair(f.lines, info.lines);
  return isJson(file) ? dots(lines, pair(f.json, info.json), info.detail) : lines;
}
function findingsOf({ findings, json_error: error }) {
  return findings.map((id) => {
    const [title, step] = f.findings[id];
    return { id, title, next_step: (id === "json" && error && f.hints[error.code]) || step };
  });
}

// ---- lines per page ----
// The summary samples long documents evenly. The opened list and the printed chart show every page.
function preview(data) {
  const n = Math.min(data.length, 28), peak = Math.max(1, ...data);
  return vector("svg", { viewBox: `0 0 ${n * 6} 24`, width: n * 6, height: 24, "aria-hidden": "true", class: "page-preview" },
    ...Array.from({ length: n }, (_, i) => {
      const height = Math.max(1, Math.round((data[n === 1 ? 0 : Math.round((i * (data.length - 1)) / (n - 1))] * 24) / peak));
      return vector("rect", { x: 6 * i, y: 24 - height, width: 3, height });
    }));
}
function chart(data) {
  const inset = 44, step = (654 - inset * 2) / data.length, peak = Math.max(1, ...data);
  const stride = data.length <= 8 ? 1 : Math.ceil(78 / step), labels = 1 + Math.floor((data.length - 1) / stride);
  const x = (i) => inset + ((rtl ? data.length - 1 - i : i) + 0.5) * step, top = (i) => 85 - (data[i] * 63) / peak;
  const drawing = vector("svg", { viewBox: "0 0 654 111", "aria-hidden": "true" },
    vector("path", { d: data.map((_, i) => `M${x(i).toFixed(2)} 85V${top(i).toFixed(2)}`).join(""), stroke: "#8c6f35", "stroke-width": Math.min(37, step * 0.76) }),
    vector("path", { d: "M1 85.5H653", stroke: "#a39d90" }));
  for (let n = 0; n < labels; n++) {
    const i = labels === 1 ? 0 : Math.round((n * (data.length - 1)) / (labels - 1));
    drawing.append(vector("text", { x: x(i), y: 104 }, fill(f.page, { n: fmt(i + 1) })), vector("text", { x: x(i), y: top(i) - 6 }, fmt(data[i])));
  }
  return el("figure.print-chart", el("figcaption", f.perPage), drawing);
}
function pages(data) {
  const list = el("ol", { tabindex: "0", "aria-label": f.perPage }), peak = Math.max(1, ...data);
  const box = el("details.distribution", el("summary", el("span", f.perPage), preview(data), icon("down")), list);
  box.addEventListener("toggle", () => {
    if (!box.open || list.childElementCount) return;
    list.append(...data.map((value, i) => el("li", el("span", fill(f.page, { n: fmt(i + 1) })), el("span.bar", el("i", { style: { width: `${(100 * value) / peak}%` } })), el("bdi", fmt(value)))));
  });
  return box;
}

// ---- a finding, with the lines it is about ----
function finding({ id, title, next_step }, file, error) {
  const place = id === "json" && error, source = el("pre.source", { dir: "ltr", translate: "no", tabindex: "0", hidden: true });
  if (place) excerpt(file, error).then((lines) => {
    // read from the file for the screen only; a saved report never holds any of it
    source.append(...lines.map(({ line, signs, cut, at }) => {
      const show = (from, to) => visible(signs.slice(from, to).join("")), row = el(at < 0 ? "span" : "span.wrong", el("i", fmt(line)), cut[0] && "…");
      if (at < 0) row.append(show());
      else row.append(show(0, at), el("mark", show(at, at + 1) || " "), show(at + 1));
      row.append(cut[1] ? "…" : "");
      return row;
    }));
    source.hidden = !lines.length;
  }).catch(() => {});
  return el("article.finding", el("h3", icon("alert"), el("span", title)), el("p", place ? fill(f.fix, { place: position(error), hint: next_step }) : next_step), place && source);
}

// What the headline says about each verdict, and its sign. Without one, the headline is the name of the file.
const SIGNS = { match: "check", mismatch: "differs", unlisted: "info", damaged: "alert" };

/**
 * handlers: digestsOf(algorithms, { signal, progress }), expect(text), forget(), onCompare, onAnother, onAgain,
 * onOtherList, and for some reports onBack (it was opened from a list) or onShare (it shows an example).
 * expected: what the file should be, or null. The report keeps it, and only update() changes it.
 */
export function fileReport({ file, facts: data, known, example, pasted, expected: given }, handlers) {
  const { findings: ids, ...fact } = data, info = describe(fact), findings = findingsOf(data), name = visible(file.name);
  const seals = keeper(), seal = seals.keep(tally({ follow: true, engrave: true }));
  const title = el("h2", { id: "result-title", tabindex: "-1" }), line = el("p.file-line"), why = el("div.why");
  const head = el("div.result-head", { id: "match", role: "status" }, title, line, why);
  const values = el("div.values"), actions = el("div.actions"), more = el("p.fine");
  const label = el("label", { for: "expected" }), input = el("textarea", { id: "expected", rows: "1", wrap: "off", dir: "ltr", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", enterkeyhint: "done", "aria-describedby": "expected-note" });
  const clear = el("button.clear", { type: "button", id: "forget-expected", "aria-label": c.forget, hidden: true, onclick: () => handlers.forget() }, icon("close"));
  const output = el("output", { id: "expected-note", for: "expected" });
  let expected = null, verdict = { state: "empty" }, pass = null;
  onEntry(input, handlers.expect);
  // Other checksums are tried while the report is already there. What stays the same then isn't drawn again.
  const drawn = {}, part = (place, key, make) => (drawn[place]?.key === key ? drawn[place] : (drawn[place] = { key, node: make() })).node;

  // The advice to download a file again is of no use for one that is exactly what it should be.
  const remarks = findings.map((found) => finding(found, file, fact.json_error)), idle = ({ id }) => report.matched && (id === "signature" || id === "empty");
  const link = () => writeLink(new URL(location.pathname, location.origin).href, { sha256: fact.sha256, size: fact.size, name: file.name });
  const decided = () => verdict.state === "match" || verdict.state === "mismatch";
  const source = () => (expected.saved ? "report" : expected.source);
  const entryOf = (state) => expected?.entries.find(({ hex }) => hex === state.expected) || {};
  /** Whether a saved report says that the file was like this. If it didn't match at that time, the report says what it should have been, as anybody else would. */
  const was = (state) => Boolean(expected?.saved) && !entryOf(state).wanted;
  /** A value nobody has typed has no typing mistakes, except on a list. */
  const near = (state) => state.near && expected.source !== "link" && !was(state);
  const report = {
    kind: "single", name: file.name, hash: fact.sha256, file,
    get expected() {
      return expected;
    },
    get matched() {
      return verdict.state === "match";
    },
    dispose() {
      pass?.abort();
      seals.dispose();
    },
    json: () => ({
      ...record("verify-single-2", "single", example), test_status: "not_run",
      ...(decided() ? { verification: { algorithm: verdict.algorithm, expected: verdict.expected, ...(verdict.any && { expected_any: verdict.any }), match: report.matched, source: source() } }
        : verdict.state === "unlisted" ? { verification: { match: false, listed: false, source: source() } }
        : verdict.state === "damaged" ? { verification: { match: null, damaged: true, source: source() } } : {}),
      file: fact, findings: findings.map((found) => (idle(found) ? { id: found.id, title: found.title } : found)),
    }),
    text: () => [
      ...heading(f.title, example),
      ...(decided() ? [c[verdict.state], ...(verdict.any || [verdict.expected]).map((hex) => pair(aside(c.label, verdict.algorithm), hex)), ...(verdict.weak ? [fill(c.weak, verdict)] : []), ""]
        : verdict.state === "unlisted" ? [c.unlisted, fill(c.unlistedText, { name }), ""]
        : verdict.state === "damaged" ? [c.damaged, t.expect.damaged, ""] : verdict.state === "invalid" || verdict.state === "failed" ? [c.notCompared, ""] : []),
      pair(f.name, isolate(written(file.name))), pair(f.size, bytes(fact.size)), pair(f.format, info.format),
      ...(fact.pages ? [pair(f.pages, fmt(fact.pages))] : []),
      ...(fact.lines === null && !fact.pdf_status ? [] : [pair(f.lines, info.lines)]),
      ...(isJson(fact) ? [pair(f.json, dots(info.json, info.detail))] : []),
      ...(info.note ? [info.note] : []),
      ...(fact.page_lines?.length && fact.lines ? [pair(f.perPage, dots(fact.page_lines.map(fmt)))] : []),
      // readReport() knows from this label that the file was not what it should have been.
      pair(verdict.state === "mismatch" ? aside(c.actual, "SHA-256") : "SHA-256", fact.sha256),
      ...findings.flatMap((found) => ["", found.title, ...(idle(found) ? [] : [found.next_step])]),
      "", f.notice,
    ],
    /** next: an expectation or null */
    update(next) {
      expected = next && next.kind !== "empty" ? next : null;
      if (expected) expected.tried = file.name;
      clear.hidden = !expected;
      check();
    },
    focusExpected() {
      input.focus();
      input.select();
    },
  };

  /** There is no verdict before every algorithm that could have made the value has been tried. */
  async function check() {
    pass?.abort();
    const { signal } = (pass = new AbortController());
    for (;;) {
      const state = judge(expected, file, known);
      settle(state);
      if (state.state !== "pending") return;
      const share = el("span", { "aria-hidden": "true" });
      say(state.tried.length ? fill(c.trying, { algorithm: either(state.tried), others: both(state.algorithms) }) : fill(c.computing, { algorithm: both(state.algorithms) }), "busy");
      output.append(share);
      try {
        Object.assign(known, await handlers.digestsOf(state.algorithms, { signal, progress: (done) => (share.textContent = ` ${percent(done / 100)}`) }));
      } catch {
        if (!signal.aborted) settle({ state: "failed" });
        return;
      }
    }
  }
  function say(text, state = "") {
    tell(output, whole(text));
    output.dataset.state = state;
  }
  function settle(state) {
    const { activeElement: spot } = document;
    // What stands above the field doesn't move while somebody is still typing, or between no answer and the first. A verdict is always read aloud, everything else only if it is new.
    const typing = document.activeElement === input && [verdict, state].every(({ state: name }) => name === "empty" || name === "invalid"), waits = state.state === "pending";
    const still = typing && state.state === "invalid" || waits && verdict.state === "empty", put = typing || waits ? tell : (place, ...content) => place.replaceChildren(...content);
    verdict = state;
    findings.forEach((found, i) => (remarks[i].querySelector("p").hidden = idle(found)));
    // What is wrong with a chosen file stands above. The field below it is only empty.
    const mistyped = state.state === "invalid" && expected.source !== "list";
    input.setAttribute("aria-invalid", String(mistyped));
    // A value is good for one file. A list still waits for the others.
    if (report.matched && expected.kind === "value") expected.used = true;
    const sign = SIGNS[state.state], bdi = () => el("bdi", { translate: "no" }, name);
    head.dataset.state = state.state;
    head.closest("section")?.toggleAttribute("data-match", report.matched);
    put(title, ...(sign ? [icon(sign), el("span", c[state.state])] : [el("span.sr", `${t.messages.ready} `), bdi()]));
    // The dot between two parts belongs to the page, not to a name that may run the other way.
    put(line, ...[sign && bdi(), info.format, el("bdi", bytes(fact.size))].filter(Boolean).map((part) => el("span", part)));
    const mistake = why.querySelector(".mistake");
    if (!still) put(why, ...reasons(state));
    // Another mistake is explained below the field. The first one would contradict it.
    else if (mistake && state.why && mistake.textContent !== whyText(state.why)) mistake.remove();

    // The field holds what the file is compared with. A list without a value for this file leaves it empty.
    const given = expected?.source === "list" ? state.expected ?? "" : expected?.text ?? "";
    if (document.activeElement !== input || expected?.source !== "typed") input.value = given;
    label.textContent = whole(given ? c.label : c.field);

    const sha = state.algorithm === "SHA-256" || !state.algorithm, wrong = state.state === "mismatch", half = wrong && sha ? state.expected : null;
    arrange(values, [
      wrong && digestBlock(aside(c.label, state.algorithm), state.expected, { id: "wanted", other: known[state.algorithm] }),
      ...due(state.algorithm, (state.any || []).filter((hex) => hex !== state.expected)),
      wrong && !sha && digestBlock(aside(c.actual, state.algorithm), known[state.algorithm], { id: "found", other: state.expected }),
      report.matched && !sha && digestBlock(state.algorithm, state.expected, { id: "found" }),
      part("own", half, () => digestBlock(half ? aside(c.actual, "SHA-256") : "SHA-256", fact.sha256, { id: "fingerprint", copyId: "copy-hash", other: half })),
    ]);
    values.dataset.state = state.state;
    seal.set({ state: report.matched ? "match" : state.state === "mismatch" || state.state === "unlisted" ? "mismatch" : "whole", expected: report.matched ? fact.sha256 : half, actual: fact.sha256 });
    say(mistyped ? whyText(state.why)
      : state.state === "failed" ? fill(t.messages.unreadable, { name })
      : !expected || state.state === "invalid" ? t.expect.help : expected.source === "link" ? c.fromLink
      : sentences(expected.source !== "list" ? "" : decided() && expected.listName ? fill(c.fromList, { name: visible(decidedBy({ listName: expected.listName }, [expected.entries.filter(({ hex }) => hex === state.expected)])) }) : against(expected.listName), expected.signed && t.expect.signed),
      mistyped || state.state === "failed" ? "invalid" : "");
    drawActions(state);
    // An answer can replace the button that has the focus, or take it away. Then its successor gets it, or the answer itself.
    if (spot !== document.activeElement && !spot.isConnected) ([...values.querySelectorAll("button")].find(({ id }) => id && id === spot.id) || title).focus({ preventScroll: true });
    // On a phone, the answer is far above the field.
    if (sign && document.activeElement === input) lookUp(title);
  }
  const sizes = (state) => {
    if (state.size === null) return null;
    // Rounded, two sizes that differ by a few bytes would read the same.
    const show = size(fact.size) === size(state.size) ? bytes : size;
    return el("p", sentences(fill(c.size, { actual: show(fact.size), expected: show(state.size) }), fact.size < state.size && c.short));
  };
  function reasons(state) {
    const p = (...text) => el("p", ...text), several = state.values > 1 && expected.source === "typed" && !expected.saved;
    if (report.matched && was(state) && !state.renamed) return [p(c.unchanged), p(c.trust)];
    if (report.matched) return [
      // Equal MD5 or SHA-1 values are no proof of equal files, so the page doesn't say that they are.
      state.renamed ? p(sentence(c.renamed, { name: visible(state.renamed) })) : p(state.weak ? fill(c.weakMatch, state) : c.matchText),
      state.weak && el("p.weak", fill(c.weak, state)),
      several && !state.renamed && p(count(c.several, state.values)),
      p(c.trust),
    ].filter(Boolean);
    if (state.state === "unlisted") return [p(sentence(c.unlistedText, { name }))];
    if (state.state === "damaged") return [p(t.expect.damaged)];
    if (state.state === "invalid") return [p(c.notCompared), el("p.mistake", whyText(state.why))];
    if (state.state !== "mismatch") return pasted ? [p(f.pasted)] : !expected && !findings.length ? [p(f.alone), el("p.fine", f.later)] : [];
    if (near(state)) return [p(count(c.near, state.off))];
    const { name: meant = "", wanted } = entryOf(state), same = !meant || means(meant, file.name);
    if (was(state)) return [p(same ? c.changed : sentence(c.otherFile, { name: visible(meant) }))];
    if (expected.source === "list" && !wanted) return [p(same ? c.listChanged : sentence(c.listFor, { name: visible(meant) }))];
    if (expected.source === "link") return [
      p(c.linkText), same && sizes(state),
      el("ol.steps", c.linkSteps.slice(same ? 1 : 0).map((step) => el("li", sentence(step, { name: visible(meant) })))),
    ].filter(Boolean);
    return [
      p(several ? count(c.none, state.values) : c.mismatchText),
      sizes(state),
      el("ol.steps", c.steps.map((step) => el("li", step))),
    ].filter(Boolean);
  }
  const firsts = {
    other: () => button(c.other, { look: "button", id: "choose-again", onclick: handlers.onAgain }),
    again: () => button(c.again, { look: "button", id: "choose-again", onclick: handlers.onAgain }),
    repaste: () => button(c.repaste, { look: "button", id: "repaste", onclick: () => report.focusExpected() }),
    otherList: () => button(c.otherList, { look: "button", id: "other-list", onclick: handlers.onOtherList }),
  };
  const saving = saveMenu(report);
  const sharing = handlers.onShare ? copies(button(t.examples.copyLink, { id: "copy-example" }), handlers.onShare) : copies(button(f.link, { id: "copy-link" }), link);
  const comparing = !example && button(f.compare, { id: "compare-with", onclick: handlers.onCompare });
  const leaving = handlers.onBack ? button(t.report.list, { id: "back-to-list", onclick: handlers.onBack }) : button(t.report.another, { id: "new-file", onclick: handlers.onAnother });
  function drawActions(state) {
    const wrong = state.state === "mismatch", given = wrong && (expected.source === "typed" || Boolean(entryOf(state).wanted));
    const first = wrong && !near(state) ? (given && !was(state) ? "again" : "other")
      : given ? "repaste"
      : wrong || state.state === "unlisted" || state.state === "damaged" ? "otherList" : "";
    saving.firstElementChild.className = first ? "quiet" : "button";
    // Nobody should pass on the value of a file that is not what it should be.
    arrange(actions, [first && part("first", first, firsts[first]), saving, (handlers.onShare || !wrong) && sharing, comparing, leaving]);
    // Where the clipboard is closed, the link stands below the buttons to be copied by hand. It goes with its button.
    if (wrong && actions.nextElementSibling?.matches(".by-hand")) actions.nextElementSibling.remove();
    // An empty file or one with passwords is nothing to send, so the page doesn't suggest it.
    more.textContent = handlers.onShare || wrong || findings.length ? "" : whole(f.linkNote);
  }

  const rows = [];
  if (fact.lines !== null || fact.pdf_status) rows.push([f.lines, info.lines, info.note, "lines"]);
  if (fact.pages) rows.push([f.pages, fmt(fact.pages), "", "pages"]);
  if (isJson(fact)) rows.push([f.json, info.json, info.detail, "json"]);
  report.node = el("div.report-body.g", { "data-kind": "single" }, letterhead(),
    el("div.main",
      example && el("p.example-label", t.examples.label),
      head,
      remarks,
      values,
      el("div.field", label, el("div.entry", input, clear), output),
      facts(rows),
      fact.pdf_status === "ok" && [pages(fact.page_lines), chart(fact.page_lines)],
      actions, more),
    el("div.side", seal.box, seal.paper),
    note(f.notice));
  report.update(given);
  return report;
}

export const whyText = (why) => (why.report ? t.expect.report : why.refused ? t.expect.refused : why.algorithm ? fill(t.expect.algorithm, why) : why.digits ? count(t.expect.digits, why.digits) : why.link ? t.expect.broken : t.expect.unknown);
