/* A folder, a set of files or a Git status: which paths changed, and what is worth a second look. */
import { natural } from "./intake.mjs?v=214f6005";
import { chips, heading, letterhead, note, omitted, pager, record, saveMenu, search } from "./report.mjs?v=213d48bc";
import { button, copies, count, dots, el, fill, fold, icon, isolate, pair, path, sentence, t, tell, visible } from "./ui.mjs?v=6735d729";

const E = VerifyEngine, c = t.changes;
const SCHEMA = { git: 1, files: "verify-files-1", folder: "verify-folder-1" };
const CONFLICT = /^(?:DD|AU|UD|UA|DU|AA|UU)$/;
const KINDS = ["conflict", "changed", "added", "removed", "renamed", "moved", "untracked"];
const last = (path) => path.slice(path.lastIndexOf("/") + 1);
/** What a two-letter status means, whichever of its two columns says so. */
function kindOf({ path, from, status }) {
  if (from) return last(from) === last(path) ? "moved" : "renamed";
  if (status === "??") return "untracked";
  if (CONFLICT.test(status)) return "conflict";
  const [index, tree] = status, letter = tree === "D" || index === " " ? tree : index;
  return { A: "added", D: "removed" }[letter] || "changed";
}
const word = (kind) => t.versions.kinds[kind] || c.kinds[kind][0];
const filter = (kind) => t.versions.filters[kind] || c.kinds[kind][1];

/**
 * source: "git", "files" or "folder". Only the last two know the files themselves, so only their rows
 * can be opened: a changed file as a comparison, a new or deleted one by itself.
 * mode: which half of a Git status this is, if it isn't all of it. told: the ids of the suggestions that came with it.
 */
export function changesReport(changes, source, { example = false, excluded = [], mode, told = [], onOpen, onAnother, onShare }) {
  const rows = E.validate(changes), isGit = source === "git", only = c.only[mode];
  // Git has an order of its own. Files stand as in a file manager.
  if (!isGit) rows.sort(natural);
  // A file that is both deleted and untracked has two rows.
  const files = new Set(rows.map((row) => row.path)).size;
  // Half of the changes can't tell that the tests or the list of packages stayed the same. The command-line tool has seen all of them.
  const findings = E.analyze(rows, source).filter(({ id }) => !only || !["lock_only", "no_test_change"].includes(id) || told.includes(id)).map(({ id, paths }) => ({ id, paths, title: c.findings[id][0], next_step: c.findings[id][1] }));
  // Git codes keep their column, so an unstaged change is not mistaken for a staged one.
  const letters = (status) => status.replace(/ /g, "·");
  const staged = (row) => {
    if (!isGit || row.status[0] === " " || ["untracked", "conflict"].includes(kindOf(row))) return "";
    return c.staged[row.status[1] === " " ? 0 : 1];
  };
  // The command-line tool can't be sure of a file that goes through a filter of Git.
  const remarks = (row) => [staged(row), row.filtered && c.uncertain].filter(Boolean), unsure = rows.some((row) => row.filtered) && c.filtered;
  // Git is asked not to guess which files were renamed. Until it is added, a file with a new name is untracked.
  // Only its ending says that a new file could be the one that is gone.
  const endings = (kind) => rows.filter((row, i) => kindOf(row) === kind && row.path !== rows[i - 1]?.path && row.path !== rows[i + 1]?.path).map(({ path: own }) => own.split(/[./\\]/).pop());
  const gone = new Set(endings("removed")), added = ["added", "untracked"].find((kind) => endings(kind).some((ending) => gone.has(ending)));
  const renames = isGit && added && fill(c.renames, { removed: word("removed"), added: word(added) });
  // Folders are compared byte by byte. Only the suggestions rest on the paths alone.
  const remark = isGit ? c.noticeGit : findings.length > 0 && c.notice;
  // A folder that was only tidied up holds the same as before.
  const places = rows.length > 0 && rows.every(({ from }) => from) && count(c.places, files);
  // A file that only has another name isn't a different one.
  const found = rows.some(({ from }) => from) ? t.versions.found : c.found;
  const out = omitted(excluded), title = isGit ? (rows.length ? count(c.uncommitted, files) : c.none.git) : places ? c.none.contents : rows.length ? count(found, files) : c.none.files;

  function list() {
    let kind = "", term = "", active = rows;
    const body = el("ol.list", { id: "changed-list", tabindex: "-1", "data-kind": isGit ? "git" : "paths" }), status = el("p.sr", { role: "status" });
    const pages = pager(100, (start, end, moved) => {
      body.replaceChildren(...(active.length ? active.slice(start, end).map((row) => {
        const what = kindOf(row), inner = [
          el("span.name", path(row.path), row.from && el("small", sentence(c.was, { name: path(row.from) }))),
          isGit && el("code", { dir: "ltr", translate: "no" }, letters(row.status)),
          el("span.state", el("span", word(what), remarks(row).map((note) => el("small", note)))),
        ];
        return el("li", { "data-kind": what }, onOpen ? el("button.row", { type: "button", onclick: () => onOpen(row) }, inner) : el("div.row", inner));
      }) : [el("li.empty", t.nothing)]));
      if (!moved) return;
      body.focus({ preventScroll: true });
      box.scrollIntoView({ block: "start", behavior: "instant" });
    }, { all: (whole) => apply(true, whole) });
    const apply = (keep = false, whole = false) => {
      active = whole ? rows : rows.filter((row) => (!kind || kindOf(row) === kind) && (!term || [row.path, row.from || ""].some((own) => fold(visible(own)).includes(term))));
      pages.set(active.length, keep);
      tell(status, active.length ? count(t.files, active.length) : t.nothing);
    };
    const kinds = KINDS.map((id) => ({ id, label: filter(id), n: rows.filter((row) => kindOf(row) === id).length })).filter(({ n }) => n);
    const filters = kinds.length > 1 && chips([{ id: "", label: t.all, n: rows.length }, ...kinds], (id) => {
      kind = id;
      apply();
    });
    if (filters) filters.id = "filters";
    const box = el("div.wide", rows.length > 1 && el("div.toolbar", filters, search(c.search, (value) => {
      term = fold(value);
      apply();
    }, { id: "search" })), body, pages.node, status);
    pages.set(rows.length);
    return box;
  }
  // A large Git import can name thousands of paths, so they are listed only while a finding is open.
  function finding({ title: name, next_step: step, paths }) {
    const items = el("ul"), more = el("details", el("summary", count(t.files, paths.length), icon("down")), items);
    more.addEventListener("toggle", () => items.replaceChildren(...(more.open ? paths.map((one) => el("li", path(one))) : [])));
    return el("article.finding", el("h3", icon("info"), el("span", name)), el("p", step), more);
  }

  const report = {
    kind: "changes", name: "verify-review", dispose() {},
    json: () => ({ ...record(SCHEMA[source], source, example), test_status: "not_run", ...(isGit ? { review_mode: only ? mode : "all" } : { excluded: [...new Set(excluded)] }), changes: rows, findings }),
    text: () => [
      ...heading(c.titles[source], example), title, ...[unsure, only, renames, places].filter(Boolean), ...(out ? [out] : []), "",
      ...rows.flatMap((row) => [
        `${isGit ? `${letters(row.status)}  ` : ""}${pair(dots(word(kindOf(row)), remarks(row)), isolate(visible(row.path)))}`,
        ...(row.from ? [`  ${fill(c.was, { name: isolate(visible(row.from)) })}`] : []),
      ]),
      ...findings.flatMap(({ title: name, next_step: step, paths }) => ["", name, step, ...paths.map((one) => `- ${visible(one)}`)]),
      ...(remark ? ["", remark] : []),
    ],
  };
  report.node = el("div.report-body", { "data-kind": "changes" }, letterhead(),
    example && el("p.example-label", t.examples.label),
    el("div.result-head", el("p.tag", c.titles[source]), el("h2", { id: "result-title", tabindex: "-1" }, title),
      unsure && el("p.why", unsure), only && el("p.why", only), isGit && rows.length > 0 && !findings.length && el("p.why", c.noFindings), renames && el("p.why", renames), places && el("p.why", places), out && el("p.fine", out)),
    el("div.actions", saveMenu(report), onShare && copies(button(t.examples.copyLink, { id: "copy-example" }), onShare), button(t.report.another, { id: "new-comparison", onclick: onAnother })),
    findings.length > 0 && el("section.findings", { "aria-labelledby": "suggestions" }, el("h3.tag", { id: "suggestions" }, c.suggestions), findings.map(finding)),
    rows.length > 0 && list(),
    remark && note(remark));
  return report;
}
