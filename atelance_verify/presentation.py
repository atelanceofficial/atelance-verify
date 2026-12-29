"""The HTML report: one file that works offline, without scripts and without anything to load.

It looks like verify.atelance.com because both use the same words, colours and typefaces. Ticking a
finding and filtering the files work with style rules alone. Everything that comes from the repository
is escaped.
"""

from html import escape
import re

from . import typefaces
from .messages import MESSAGES, count, number

CONFLICTS = {"DD", "AU", "UD", "UA", "DU", "AA", "UU"}
FIRST = {"conflict", "test_removed"}
LAST = {"test_changed", "untracked"}
# A finding shows this many files at once. More of them stay folded until somebody asks.
OPEN = 8

MARK = (
    "M45 91C13 102 10 78 32 52C53 28 76 17 78 41C81 79 51 172 89 172C126 172 181 33 248 5C221 -1 165 64 130 114"
    "C102 151 95 160 97 131C100 89 119 12 78 12C39 12 -34 127 45 91Z"
)

CSS = """
@font-face { font-family: Display; font-weight: 300; src: url(data:font/woff2;base64,%(DISPLAY)s) format("woff2"); }
@font-face { font-family: Display; font-weight: 300; font-style: italic; src: url(data:font/woff2;base64,%(ITALIC)s) format("woff2"); }
@font-face { font-family: Text; font-weight: 400 500; src: url(data:font/woff2;base64,%(TEXT)s) format("woff2"); }

:root {
  color-scheme: dark light;
  --ground: #090b0a; --line: #262b28; --ctl: #6b736d; --ink: #ede6da; --soft: #bdbeb4; --dim: #8f948b;
  --gold: #dcc79d; --added: #8adbb0; --removed: #f0a392; --warn: #e9b25c;
}
@media (prefers-color-scheme: light) {
  :root {
    --ground: #f7f3ea; --line: #d8cfbd; --ctl: #877f6f; --ink: #1c1a16; --soft: #3f3b33; --dim: #665f52;
    --gold: #7b5e2b; --added: #155c3c; --removed: #9c3520; --warn: #7d5606;
  }
}
*, ::before, ::after { box-sizing: border-box; }
* { margin: 0; }
html { background: var(--ground); -webkit-text-size-adjust: 100%%; text-size-adjust: 100%%; }
body { width: min(100%% - 2 * clamp(20px, 6.667vw, 96px), 1200px); margin-inline: auto; color: var(--ink); font: 400 18px/1.6 Text, system-ui, sans-serif; font-synthesis: none; -webkit-font-smoothing: antialiased; overflow-wrap: break-word; }
h1, h2 { font-family: Display, Georgia, serif; font-weight: 300; text-wrap: balance; }
h1 { font-size: clamp(40px, 6.4vw, 84px); line-height: 1.04; letter-spacing: -.02em; }
h2 { font-size: clamp(34px, 3.9vw, 52px); line-height: 1.08; letter-spacing: -.012em; }
h3 { font-size: 20px; font-weight: 500; line-height: 1.35; }
em { display: block; color: var(--gold); }
p { max-width: 38em; color: var(--soft); text-wrap: pretty; }
ul { padding: 0; list-style: none; }
code { font: 400 15px/1.6 ui-monospace, "SFMono-Regular", Consolas, monospace; font-variant-ligatures: none; overflow-wrap: anywhere; white-space: break-spaces; }
bdi { unicode-bidi: isolate; }
:focus-visible, :has(> .sr:focus-visible) { outline: 2px solid var(--gold); outline-offset: 5px; border-radius: 2px; }
.sr { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%%); white-space: nowrap; }
.dim { color: var(--dim); }

header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 24px; padding: 28px 0; border-bottom: 1px solid var(--line); }
.brand { display: flex; align-items: center; gap: 12px; font: 300 26px/1 Display, Georgia, serif; color: var(--ink); }
.brand svg { width: 38px; height: 27px; fill: var(--gold); }
header .dim { font-size: 16px; }
.example { width: max-content; max-width: 100%%; margin-top: 32px; padding: 2px 12px; border: 1px solid var(--gold); border-radius: 2px; font-size: 16px; color: var(--gold); }

.opening { padding: clamp(48px, 8vw, 104px) 0 clamp(56px, 7vw, 96px); }
.opening > p { margin-top: 28px; }
.facts { display: grid; grid-template-columns: repeat(4, auto); justify-content: start; gap: 0 clamp(32px, 6vw, 88px); margin-top: clamp(40px, 5vw, 64px); }
.facts dt { font-size: 16px; color: var(--dim); }
.facts dd { font-size: 20px; }

section { padding: clamp(48px, 6vw, 80px) 0; border-top: 1px solid var(--line); }
.head { display: grid; gap: 8px; margin-bottom: 36px; }

/* The number comes after the ticks it counts, and is then moved up beside the heading. */
#review { display: grid; counter-reset: seen; }
#review > * { grid-column: 1; }
#review > .head { grid-row: 1; }
#review > .seen { grid-row: 1; justify-self: end; margin-top: calc(clamp(34px, 3.9vw, 52px) * .84 - 23px); font-variant-numeric: tabular-nums; }
.seen::after { content: counter(seen) " / " attr(data-of); color: var(--ink); }
.finding { display: grid; grid-template-columns: 44px minmax(0, 5fr) minmax(0, 6fr); gap: 0 24px; padding: 26px 0; border-top: 1px solid var(--line); }
.finding input { appearance: none; width: 24px; height: 24px; margin: 2px 0 0; border: 1px solid var(--ctl); border-radius: 2px; cursor: pointer; }
.finding input:hover { border-color: var(--gold); }
.finding input::before { content: ""; display: block; width: 100%%; height: 100%%; background: var(--ground); clip-path: polygon(21%% 51%%, 29%% 43%%, 42%% 56%%, 71%% 26%%, 79%% 34%%, 42%% 72%%); }
.finding input:checked { counter-increment: seen; background: var(--gold); border-color: var(--gold); }
.finding label { display: block; min-height: 44px; cursor: pointer; }
.finding label small { display: block; margin-bottom: 2px; font-size: 16px; color: var(--dim); }
.finding[data-order="0"] small { color: var(--removed); }
.finding[data-order="1"] small { color: var(--warn); }
.finding :is(h3, label small) { transition: color .15s; }
.finding:has(:checked) :is(h3, label small) { color: var(--dim); }
.finding ul { margin-top: 10px; }
.finding li { padding: 2px 0; }
summary { display: flex; align-items: center; width: max-content; max-width: 100%%; min-height: 44px; cursor: pointer; font-weight: 500; text-decoration: underline 1px var(--ctl); text-underline-offset: 6px; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary:hover { text-decoration-color: var(--gold); }

.chips { display: flex; flex-wrap: wrap; gap: 0 28px; margin-bottom: 12px; padding: 0; border: 0; }
.chips label { padding: 7px 0 8px; color: var(--dim); text-decoration: underline 1px transparent; text-underline-offset: 8px; cursor: pointer; }
.chips label:hover { color: var(--soft); }
.chips label:has(:checked) { color: var(--ink); text-decoration-color: var(--gold); }
.chips bdi { font-size: 16px; font-variant-numeric: tabular-nums; }
%(FILTERS)s
table { width: 100%%; border-collapse: collapse; }
th { padding: 0 0 10px; font-size: 16px; font-weight: 400; text-align: start; color: var(--dim); }
td { padding: 15px 0; border-top: 1px solid var(--line); vertical-align: baseline; }
td + td, th + th { padding-inline-start: 24px; }
th + th, td + td { width: 1%%; white-space: nowrap; }
td small { display: block; font-size: 15px; line-height: 1.4; color: var(--dim); }
[data-kind="added"] .state { color: var(--added); }
:is([data-kind="removed"], [data-kind="conflict"]) .state { color: var(--removed); }
#files details { margin-top: 20px; }
#files details p { margin-top: 4px; }
.codes dl, .codes dl div { display: flex; flex-wrap: wrap; gap: 4px 28px; }
.codes dl div { gap: 10px; }
.codes dt { color: var(--gold); }

footer { display: grid; gap: 4px; padding: 32px 0 56px; border-top: 1px solid var(--line); font-size: 16px; }
footer p { color: var(--dim); }

@media screen and (max-width: 860px) {
  .facts { grid-template-columns: auto auto; justify-content: space-between; gap: 20px 32px; }
  .finding { grid-template-columns: 36px minmax(0, 1fr); gap: 0 12px; }
  .finding > div { grid-column: 2; margin-top: 8px; }
  #review > .head { margin-bottom: 12px; }
  #review > .seen { grid-row: 2; justify-self: start; margin: 0 0 24px; }
  th:nth-child(2), td:nth-child(2), .codes { display: none; }
  td + td, th + th { white-space: normal; width: 34%%; padding-inline-start: 16px; }
}
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
@media (forced-colors: active) {
  .finding input { appearance: auto; }
  .finding input::before { content: none; }
  .brand svg { fill: CanvasText; }
  .chips label { text-decoration: none; }
  .chips label:has(:checked) { text-decoration: underline 3px CanvasText; }
}
@media print {
  @page { margin: 16mm 15mm; }
  :root {
    color-scheme: light;
    --ground: #fff; --line: #d9d3c5; --ctl: #877f6f; --ink: #1c1a16; --soft: #3f3b33; --dim: #665f52;
    --gold: #7b5e2b; --added: #155c3c; --removed: #9c3520; --warn: #7d5606;
  }
  body { width: auto; font-size: 10.5pt; line-height: 1.5; }
  h1 { font-size: 30pt; } h2 { font-size: 21pt; } h3 { font-size: 12pt; }
  code, small, .dim, .facts dt, header .dim, .finding label small, td small, th, footer { font-size: 9pt; }
  .facts { gap: 0 12mm; }
  .facts dd { font-size: 12pt; }
  header { padding: 0 0 5mm; }
  .opening { padding: 9mm 0; }
  .opening > p, .facts { margin-top: 5mm; }
  section { padding: 8mm 0; }
  .head { margin-bottom: 4mm; }
  .finding { grid-template-columns: 8mm minmax(0, 5fr) minmax(0, 6fr); gap: 0 4mm; padding: 4mm 0; }
  .finding input { width: 5mm; height: 5mm; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  td { padding: 1.8mm 0; }
  footer { padding: 5mm 0 0; }
  .finding:not(:has(details)), tr { break-inside: avoid; }
  h2, .head { break-after: avoid; }
  /* A printed list is always complete, whatever is filtered or folded on the screen. */
  .chips { display: none; }
  #files tbody tr { display: table-row !important; }
  ::details-content { display: block; content-visibility: visible; }
  summary { min-height: 0; text-decoration: none; }
  @supports not selector(::details-content) { .codes { display: none; } }
}
"""


def kind_of(status):
    """What a two-letter Git status means, whichever of its two columns says so."""
    if status == "??":
        return "untracked"
    if status in CONFLICTS:
        return "conflict"
    letter = status[1] if status[1] == "D" or status[0] == " " else status[0]
    return {"A": "added", "D": "removed"}.get(letter, "changed")


def note_of(change, m):
    """What stands behind the kind of a change: whether it is staged, and whether it is certain."""
    status = change["status"]
    staged = "" if status[0] == " " or kind_of(status) in ("untracked", "conflict") else m["staged"][status[1] != " "]
    return ", ".join(filter(None, (staged, change.get("filtered") and m["uncertain"])))


def order_of(finding):
    """0 needs a look first, 1 comes next, 2 is good to know."""
    return 0 if finding in FIRST else 2 if finding in LAST else 1


def files_in(changes):
    """A file that is deleted for Git but still in the folder has two rows. It counts once."""
    return len({change["path"] for change in changes})


def totals(changes):
    """How many files are staged, and how many have something in the working folder."""
    usual = [c["status"] for c in changes if c["status"] not in CONFLICTS]
    return sum(s != "??" and s[0] != " " for s in usual), sum(s == "??" or s[1] != " " for s in usual)


def facts_of(report):
    """The labels and values at the head of a report. A scope says nothing about the changes it leaves out."""
    language, mode = report["language"], report["review_mode"]
    m, (staged, working) = MESSAGES[language], totals(report["changes"])
    values = (m["scopes"][mode][0], number(staged, language), number(working, language), number(len(report["findings"]), language))
    return [row for i, row in enumerate(zip(m["facts"], values)) if i != {"staged": 2, "working": 1}.get(mode)]


def whole(text):
    """A command or a word in quotation marks isn't broken at the end of a line."""
    return re.sub("“.*?”", lambda quoted: quoted[0].replace(" ", "\xa0"), text)


def render(report, visible_path, version, example=False):
    language = report["language"]
    m, e = MESSAGES[language], lambda text: escape(whole(text))
    changes, findings = report["changes"], report["findings"]

    def path(value):
        # Every part of a path runs in its own direction, so no name can move the others around.
        return "<code dir=\"ltr\" translate=\"no\">" + "/<wbr>".join(f"<bdi>{escape(visible_path(part))}</bdi>" for part in value.split("/")) + "</code>"

    def finding(i, one):
        order = order_of(one["id"])
        paths = "".join(f"<li>{path(p)}</li>" for p in one["paths"])
        many = len(one["paths"]) > OPEN
        files = f"<details><summary>{e(count(m['count'], len(one['paths']), language))}</summary><ul>{paths}</ul></details>" if many else f"<ul>{paths}</ul>"
        return (
            f'<article class="finding" data-order="{order}"><input type="checkbox" id="review-{i}">'
            f'<label for="review-{i}"><small>{e(m["order"][order])}</small><h3>{e(one["title"])}</h3></label>'
            f"<div><p>{e(one['next_step'])}</p>{files}</div></article>"
        )

    if findings:
        review = "".join(finding(i, one) for i, one in enumerate(findings))
        review = (
            f'<div class="head"><h2>{e(m["review"])}</h2><p>{e(m["review_hint"])}</p></div>{review}'
            f'<p class="seen dim" data-of="{len(findings)}">{e(m["looked_at"])} </p>'
        )
    else:
        review = f'<div class="head"><h2>{e(m["review"])}</h2><p>{e(m["nothing"])}</p></div>'

    kinds = [kind for kind in m["kinds"] if any(kind_of(c["status"]) == kind for c in changes)]
    chips = ""
    if len(kinds) > 1:
        options = [("all", m["all"], len(changes))]
        options += [(kind, m["kinds"][kind][1], sum(kind_of(c["status"]) == kind for c in changes)) for kind in kinds]
        chips = "".join(
            f'<label><input class="sr" type="radio" name="kind" id="show-{kind}"{" checked" if kind == "all" else ""}>'
            f"{e(label)} <bdi>{number(n, language)}</bdi></label>"
            for kind, label, n in options
        )
        chips = f'<fieldset class="chips"><legend class="sr">{e(m["columns"][2])}</legend>{chips}</fieldset>'

    def row(change):
        status, kind = change["status"], kind_of(change["status"])
        note = note_of(change, m)
        return (
            f'<tr data-kind="{kind}"><td>{path(change["path"])}</td>'
            f'<td><code dir="ltr" translate="no">{e(status.replace(" ", "·"))}</code></td>'
            f'<td><span class="state">{e(m["kinds"][kind][0])}</span>{f"<small>{e(note)}</small>" if note else ""}</td></tr>'
        )

    files = ""
    if changes:
        columns = "".join(f'<th scope="col">{e(name)}</th>' for name in m["columns"])
        meanings = (("M", "changed"), ("A", "added"), ("D", "removed"), ("U", "conflict"), ("??", "untracked"))
        letters = "".join(f'<div><dt><code dir="ltr">{letter}</code></dt><dd>{e(m["kinds"][kind][0])}</dd></div>' for letter, kind in meanings)
        files = (
            f'<section id="files"><div class="head"><h2>{e(m["files"])}</h2></div>{chips}'
            f"<table><thead><tr>{columns}</tr></thead><tbody>{''.join(map(row, changes))}</tbody></table>"
            f'<details class="codes"><summary>{e(m["codes"])}</summary><dl>{letters}</dl><p>{e(m["codes_text"] + m["codes_dot"])}</p></details></section>'
        )

    found = count(m["found"], files_in(changes), language) if changes else m["none_found"][report["review_mode"]]
    facts = "".join(f"<div><dt>{e(label)}</dt><dd>{e(value)}</dd></div>" for label, value in facts_of(report))
    filters = "\n".join(
        f'body:has(#show-{kind}:checked) #files tbody tr:not([data-kind="{kind}"]) {{ display: none; }}' for kind in m["kinds"]
    )
    fonts = {name: getattr(typefaces, name) for name in ("DISPLAY", "ITALIC", "TEXT")}
    return f"""<!doctype html>
<html lang="{language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'">
<title>{e(found)} · Atelance Verify</title>
<style>{CSS % {**fonts, "FILTERS": filters}}</style>
</head>
<body>
<header><p class="brand"><svg viewBox="0 0 252 179" aria-hidden="true"><path d="{MARK}"/></svg>Atelance Verify</p><p class="dim">{e(m["title"])}</p></header>
<main>
{f'<p class="example">{e(m["example"])}</p>' if example else ""}<div class="opening"><h1>{e(found)}. <em>{e(m["untested"])}</em></h1><p>{e(m["unchecked"])}</p>{f'<p>{e(report["filter_notice"])}</p>' if report["filter_notice"] else ""}<dl class="facts">{facts}</dl></div>
<section id="review">{review}</section>
{files}
</main>
<footer><p>{e(report["scope"])}</p><p>{e(m["offline"])}</p><p>Atelance Verify {e(version)}, Apache-2.0</p></footer>
</body>
</html>
"""
