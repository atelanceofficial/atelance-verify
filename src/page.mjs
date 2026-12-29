/* The page. Copy comes from src/content, icons from site/icons.mjs, and every value is escaped by html``. */
import { paths } from "../site/icons.mjs";
import { escape, html, raw, rich } from "./html.mjs";
import { samples } from "./samples.mjs";

const icon = (name) => html`<svg class="icon i-${name}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const MARK = "M45 91C13 102 10 78 32 52C53 28 76 17 78 41C81 79 51 172 89 172C126 172 181 33 248 5C221 -1 165 64 130 114C102 151 95 160 97 131C100 89 119 12 78 12C39 12 -34 127 45 91Z";
const mark = html`<svg class="mark" viewBox="0 0 252 179" aria-hidden="true"><path d="${MARK}"/></svg>`;
const GIT = ["git", "-c core.quotePath=false", "status", "--porcelain=v1", "--no-renames", "--untracked-files=all"];
const REVIEW = ["python", "-m atelance_verify", '--repo "/path/to/project"', "--format html", "--output review.html"];
/** The letters of a Git status, with the words the report uses for them. */
const codes = ({ versions: { kinds }, changes }) => [["M", kinds.changed], ["A", kinds.added], ["D", kinds.removed], ["U", changes.kinds.conflict[0]], ["??", changes.kinds.untracked[0]]];
// A command may break between its options, never inside one.
const shell = (parts) => parts.map((part, i) => html`${i ? " " : ""}<span>${part}</span>`);
// JSON inside a script element: "<" must never close it.
const data = (value) => raw(JSON.stringify(value).replace(/</g, "\\u003c"));
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
const short = (hex) => `${hex.slice(0, 8)} … ${hex.slice(-8)}`;
const groups = (hex) => hex.match(/.{8}/g);

const looks = (site, locale) => html`    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=0">
    <link rel="icon" type="image/svg+xml" href="/icon.svg?v=0">
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=0">
    <link rel="manifest" href="${locale.path}manifest.webmanifest">
${(locale.fonts || site.fonts).map((name) => html`    <link rel="preload" as="font" type="font/woff2" href="/fonts/${name}.woff2?v=0" crossorigin>
`)}    <link rel="stylesheet" href="/style.css?v=0">
`;
export const brand = (locale) => html`<a class="brand" href="${locale.path}" dir="ltr">${mark}<span>Atelance Verify</span></a>`;
/** What a shared link shows. src/cards.mjs draws these pictures; the English one keeps the address it always had. */
export const picture = ({ code }) => `/og-verify${code === "en" ? "" : `-${code}`}.jpg`;
const foot = ({ site, t }) => html`    <footer class="foot">
      <div class="w">
        <p>${t.footer.text.replace("{version}", site.version)}</p>
        <nav aria-label="${t.footer.links}">
          <a href="${site.parent}">Atelance</a>
          <a href="${site.repository}">GitHub</a>
          <a href="${site.repository}/issues">${t.footer.feedback}</a>
          <a href="${site.repository}/blob/main/SECURITY.md">${t.footer.security}</a>
        </nav>
      </div>
    </footer>
`;

/** Shown for an address that does not exist. It needs no script. */
export const missing = ({ site, locale, t }) => html`<!doctype html>
<html lang="${locale.tag}" dir="${locale.dir}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${t.missing.meta}</title>
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="#090b0a">
    <meta name="color-scheme" content="dark">
${looks(site, locale)}  </head>
  <body>
    <header class="top w">
      ${brand(locale)}
    </header>
    <main class="hero missing w g">
      <div class="hero-copy">
        <h1>${rich(t.missing.title)}</h1>
        <p class="lead">${t.missing.text}</p>
        <div class="actions"><a class="button" href="${locale.path}">${t.missing.home}</a></div>
      </div>
      <div class="stage">
        <div class="seal">
          <picture aria-hidden="true">
            <source type="image/avif" srcset="/blank.avif?v=0">
            <img src="/blank.webp?v=0" width="800" height="800" alt="">
          </picture>
        </div>
      </div>
    </main>
${foot({ site, t })}  </body>
</html>
`;

/** modules: the addresses app.mjs needs before it can start, so the browser can fetch them all at once. */
export async function page({ site, locale, t, modules = [] }) {
  const url = site.origin + locale.path, repository = site.repository, show = await samples(t.app, locale.code);
  // What search engines and assistants may say about the tool, in the words of the page
  const about = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Atelance Verify", url, description: t.meta.description, inLanguage: locale.tag, softwareVersion: site.version,
    applicationCategory: "UtilitiesApplication", operatingSystem: "Any", isAccessibleForFree: true,
    license: "https://www.apache.org/licenses/LICENSE-2.0", offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
    image: site.origin + picture(locale), sameAs: repository, publisher: { "@type": "Organization", name: "Atelance", url: site.parent },
  };
  const links = {
    readme: repository + (locale.code === "tr" ? `/blob/main/README.tr.md#${encodeURIComponent("komut-satırı")}` : "#command-line"),
    security: `${repository}/blob/main/SECURITY.md`,
    source: `${repository}/tree/main/site`,
    start: "#start",
  };
  const gap = locale.code === "zh" ? "" : " "; // what stands between two sentences
  const cli = locale.code === "tr" ? "tr" : "en"; // the languages the command-line tool speaks
  const number = new Intl.NumberFormat(locale.numbers || locale.tag);
  const copy = (text, values) => rich(values ? fill(text, values) : text, links);
  const tab = (id, panel, label, pressed) => html`
            <button type="button" id="mode-${id}" aria-pressed="${pressed}" aria-controls="${panel}">${label}</button>`;
  const place = (id, label, attributes = "multiple") => html`
                <div class="slot" data-slot="${id}">
                  <button type="button" class="slot-pick">
                    <span class="ring" aria-hidden="true"><span class="seal"></span>${icon("plus")}</span>
                    <span class="slot-name" id="${id}-name">${label}</span>
                    <span class="slot-hint"><span class="can-drop">${t.bench.pick}</span><span class="no-drop">${t.bench.tap}</span></span>
                  </button>
                  <input type="file" id="${id}" ${raw(attributes)} hidden>
                  <button type="button" class="quiet slot-clear" aria-describedby="${id}-name" hidden>${t.bench.remove}</button>
                </div>`;
  const words = (parts, Tag) => parts.map(({ text, mark: changed }) => (changed ? raw(`<${Tag}>${escape(text)}</${Tag}>`) : text));
  // The digits that differ between the two sheets, marked in the text of the sheet itself
  const sheet = (version, side) => html`
          <article class="sheet ${side}" lang="${locale.tag}">
            <h3>${show.invoice.title}</h3>
            <dl>
              <div class="fee"><dt>${show.invoice.fee[0]}</dt><dd>${version.fee.map(([text, changed]) => (changed ? html`<b>${text}</b>` : text))}</dd></div>
${show.invoice.rows.map(([term, value]) => html`              <div><dt>${term}</dt><dd>${value}</dd></div>
`)}            </dl>
            <p class="mono"><bdi>${version.name}</bdi><br><span dir="ltr">${short(version.sha256)}</span></p>
            <div class="seal" data-digest="${version.sha256}" aria-hidden="true"></div>
          </article>`;

  return html`<!doctype html>
<html lang="${locale.tag}" dir="${locale.dir}" data-version="${site.version}">
  <head>
    <meta charset="utf-8">
    <script src="/arrive.js?v=0"></script>
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${t.meta.title}</title>
    <meta name="description" content="${t.meta.description}">
    <meta name="theme-color" content="#090b0a">
    <meta name="color-scheme" content="dark">
    <link rel="canonical" href="${url}">
${[...site.locales.map((l) => [l.tag, l.path]), ["x-default", "/"]].map(([tag, path]) => html`    <link rel="alternate" hreflang="${tag}" href="${site.origin}${path}">
`)}    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Atelance Verify">
    <meta property="og:title" content="${t.meta.title}">
    <meta property="og:description" content="${t.meta.description}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${site.origin}${picture(locale)}?v=0">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${t.meta.image}">
    <meta name="twitter:card" content="summary_large_image">
${looks(site, locale)}${modules.map((address) => html`    <link rel="modulepreload" href="${address}">
`)}    <script defer src="/review-engine.js?v=0"></script>
    <script type="module" src="/app.mjs?v=0"></script>
    <script type="application/ld+json">${data(about)}</script>
  </head>
  <body>
    <a class="skip" href="#main">${t.nav.skip}</a>
    <header class="top w">
      ${brand(locale)}
      <button type="button" class="menu" aria-label="${t.nav.menu}" aria-controls="links" aria-expanded="false">${icon("menu")}${icon("close")}</button>
      <nav class="nav-links" id="links" aria-label="${t.nav.menu}">
        <a href="#features">${t.nav.features}</a>
        <a href="#privacy">${t.nav.privacy}</a>
        <a href="#start">${t.nav.start}</a>
        <a href="${repository}">GitHub</a>
      </nav>
      <details class="language">
        <summary aria-label="${fill(t.app.pair, { label: t.nav.language, value: `${locale.name} (${locale.code.toUpperCase()})` })}"><bdi data-code="${locale.code.toUpperCase()}">${locale.name}</bdi>${icon("down")}</summary>
        <div class="language-menu">
${site.locales.map((l) => html`          <a href="${l.path}" lang="${l.tag}" hreflang="${l.tag}" dir="${l.dir}"${l === locale ? raw(' aria-current="page"') : ""}>${l.name}${l === locale ? icon("check") : ""}</a>
`)}        </div>
      </details>
    </header>

    <main id="main" tabindex="-1">
      <section class="hero w g">
        <div class="hero-copy">
          <div class="usual">
            <h1>${copy(t.hero.title)}</h1>
            <p class="lead">${t.hero.lead.split(/(?<=[.。]\s*)(?=\S)/).map((sentence) => html`<span>${copy(sentence)}</span>`)}</p>
          </div>
          <div class="arrival">
            <h1>${copy(t.link.title)}</h1>
            <p class="lead" id="link-text">${copy(t.link.unnamed)}</p>
          </div>
          <div class="actions">
            <button type="button" class="button" id="open-file">${t.hero.choose}</button>
            <button type="button" class="quiet usual" id="try-example">${t.hero.examples}</button>
          </div>
          <p class="fine usual">${t.hero.free}</p>
          <p class="fine arrival">${copy(t.link.trust)}</p>
        </div>
        <div class="stage" dir="ltr">
          <div class="seal" id="hero-seal">
            <picture aria-hidden="true">
              <source type="image/avif" srcset="/seal-720.avif?v=0 720w, /seal.avif?v=0 1200w" sizes="(min-width: 900px) 40vw, 360px">
              <img src="/seal.webp?v=0" width="960" height="960" alt="" fetchpriority="high">
            </picture>
          </div>
          <div class="sign">
            <div class="art" aria-hidden="true"><img src="/signature.svg?v=0" width="568" height="264" alt=""></div>
            <p class="mono" id="hero-digest" aria-hidden="true">${groups(show.word).map((group, i) => html`<span>${group}</span>${i === 3 ? raw("<br>") : " "}`)}</p>
            <div class="caption" dir="${locale.dir}">
              <button type="button" id="motion" hidden data-replay="${t.hero.replay}" data-pause="${t.hero.pause}" data-resume="${t.hero.resume}">${icon("pause")}${icon("play")}${icon("replay")}</button>
              <label class="word"><span class="sr">${t.hero.word}</span><input type="text" id="seal-word" placeholder="${t.hero.word}" maxlength="256" dir="auto" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
            </div>
            <p class="sr" id="word-digest" role="status"></p>
          </div>
        </div>
      </section>

      <section class="bench" id="review" tabindex="-1" aria-labelledby="review-title">
        <div class="w">
          <h2 class="sr" id="review-title">${t.bench.title}</h2>
          <div class="tabs" role="group" aria-label="${t.bench.title}">${tab("single", "single-panel", t.bench.tabs.verify, "true")}${tab("files", "files-panel", t.bench.tabs.compare, "false")}${tab("git", "git-panel", t.bench.tabs.git, "false")}
          </div>
          <div class="status">
            <div id="review-message" role="status" tabindex="-1"></div>
            <div id="progress" hidden>
              <p id="progress-text"></p>
              <button type="button" class="quiet" id="cancel">${t.bench.cancel}</button>
              <progress max="100" aria-labelledby="progress-text"></progress>
            </div>
          </div>
          <p class="note no-start">${copy(t.bench.script)}</p>
          <div id="review-controls">
            <div class="tray g" id="single-panel">
              <label class="plate" id="plate" for="single-file" aria-hidden="true">
                <span class="seal" id="blank" aria-hidden="true">
                  <picture>
                    <source type="image/avif" srcset="/blank.avif?v=0">
                    <img src="/blank.webp?v=0" width="800" height="800" alt="" loading="lazy">
                  </picture>
                </span>
              </label>
              <div class="act">
                <h3 class="h2">${copy(t.bench.verify.title)}</h3>
                <p>${t.bench.verify.text}</p>
                <div class="actions">
                  <button type="button" class="button" id="choose-file">${t.hero.choose}</button>
                  <button type="button" class="quiet" id="choose-folder">${t.bench.verify.folder}</button>
                  <span class="fine can-drop">${t.bench.verify.drop}</span>
                </div>
                <input type="file" id="single-file" multiple hidden>
                <input type="file" id="single-folder" webkitdirectory multiple hidden>
                <div class="field">
                  <label for="expectation">${t.app.check.field}</label>
                  <div class="entry">
                    <textarea id="expectation" rows="1" wrap="off" dir="ltr" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-describedby="expectation-note"></textarea>
                    <button type="button" class="clear" id="clear-expectation" aria-label="${t.app.check.forget}" hidden>${icon("close")}</button>
                  </div>
                  <output id="expectation-note" for="expectation">${t.app.expect.help}</output>
                </div>
              </div>
            </div>

            <div class="tray" id="files-panel" hidden>
              <div class="tray-head">
                <h3 class="h2">${copy(t.bench.compare.title)}</h3>
                <div class="switch" role="group" aria-label="${t.bench.compare.source}">
                  <button type="button" id="version-files" aria-pressed="true" aria-controls="version-slots">${t.bench.compare.files}</button>
                  <button type="button" id="mode-folder" aria-pressed="false" aria-controls="folder-slots">${t.bench.compare.folders}</button>
                  <button type="button" id="version-paste" aria-pressed="false" aria-controls="version-editor">${t.bench.compare.text}</button>
                </div>
              </div>
              <div class="pair" id="version-slots">${place("files-old", t.bench.compare.before)}
                <button type="button" class="swap" id="version-swap" aria-label="${t.bench.compare.swap}" title="${t.bench.compare.swap}">${icon("versions")}</button>${place("files-new", t.bench.compare.after)}
              </div>
              <div class="pair" id="folder-slots" hidden>${place("folder-old", t.bench.compare.beforeFolder, "webkitdirectory multiple")}
                <button type="button" class="swap" id="folder-swap" aria-label="${t.bench.compare.swap}" title="${t.bench.compare.swap}">${icon("versions")}</button>${place("folder-new", t.bench.compare.afterFolder, "webkitdirectory multiple")}
              </div>
              <div class="pair texts" id="version-editor" hidden>
${[["old", t.bench.compare.before], ["new", t.bench.compare.after]].map(([side, label]) => html`                <div class="field">
                  <label for="text-${side}">${label}</label>
                  <textarea id="text-${side}" rows="10" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-describedby="text-${side}-metrics"></textarea>
                  <output id="text-${side}-metrics" for="text-${side}" aria-live="off"></output>
                </div>
`)}              </div>
              <div class="tray-foot">
                <p class="can-wait"><span id="kinds">${t.bench.compare.kinds}${gap}</span>${t.bench.compare.hint}</p>
                <div class="actions" id="text-actions" hidden>
                  <button type="button" class="button" id="run-text">${t.bench.compare.run}</button>
                  <button type="button" class="quiet" id="clear-text">${t.bench.clear}</button>
                  <button type="button" class="quiet" id="text-swap">${t.bench.compare.swap}</button>
                </div>
                <button type="button" class="quiet" id="version-sample">${t.bench.compare.sample}</button>
              </div>
            </div>

            <div class="tray g" id="git-panel" hidden>
              <div class="git-copy">
                <h3 class="h2">${copy(t.bench.git.title)}</h3>
                <p>${t.bench.git.text}</p>
                <div class="command" dir="ltr">
                  <pre tabindex="0"><code id="git-status-command" translate="no">${shell(GIT)}</code></pre>
                  <button type="button" class="quiet" id="copy-git-command" dir="auto">${t.bench.copyCommand}</button>
                </div>
              </div>
              <div class="git-input">
                <div class="field">
                  <label for="git-input">${t.bench.git.input}</label>
                  <textarea id="git-input" dir="ltr" rows="9" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-describedby="git-note"></textarea>
                  <output id="git-note" for="git-input" aria-live="off"></output>
                </div>
                <div class="actions">
                  <button type="button" class="button" id="run-git">${t.bench.git.run}</button>
                  <button type="button" class="quiet" id="git-source-file">${t.bench.git.open}</button>
                  <button type="button" class="quiet" id="clear-git">${t.bench.clear}</button>
                  <input type="file" id="git-file" hidden>
                </div>
                <details class="help">
                  <summary>${t.bench.git.codes}${icon("down")}</summary>
                  <dl class="codes">${codes(t.app).map(([letters, meaning]) => html`<div><dt><code dir="ltr" translate="no">${letters}</code></dt><dd>${meaning}</dd></div>`)}</dl>
                  <p>${copy(t.bench.git.codesText)}</p>
                </details>
              </div>
            </div>
          </div>
          <section class="report" id="review-result" hidden aria-labelledby="result-title"></section>
        </div>
      </section>

      <section class="exhibit w g sec" id="change" aria-labelledby="change-title">
        <div class="exhibit-copy">
          <h2 id="change-title">${copy(t.change.title)}</h2>
          <p>${copy(t.change.text, { n: number.format(show.different), total: number.format(64) })}</p>
          <button type="button" class="quiet" data-example="digit">${t.change.open}</button>
          <p class="fine">${copy(t.change.note)}</p>
        </div>${sheet(show.before, "before")}${sheet(show.after, "after")}
      </section>

      <section class="rows w" id="features" aria-labelledby="features-title">
        <h2 id="features-title">${copy(t.features.title)}</h2>
        <article class="row g">
          <h3>${t.features.verify.title}</h3>
          <div class="says"><p>${copy(t.features.verify.text)}</p><button type="button" class="quiet" data-example="verify">${t.features.verify.open}</button></div>
          <div class="specimen">
            <code class="digits" dir="ltr" translate="no"><span>${groups(show.pdf).map((group) => html`<span>${group}</span> `)}</span></code>
            <p>${copy(t.features.verify.sample, { n: number.format(64) })}</p>
          </div>
        </article>
        <article class="row g">
          <h3>${t.features.compare.title}</h3>
          <div class="says"><p>${copy(t.features.compare.text)}</p><button type="button" class="quiet" data-example="compare">${t.features.compare.open}</button></div>
          <div class="specimen change-lines">
            <p class="was">${words(show.lines[0], "del")}</p>
            <p class="is">${words(show.lines[1], "ins")}</p>
            <p class="delta"><bdi dir="ltr">${show.delta}</bdi></p>
          </div>
        </article>
        <article class="row g">
          <h3>${t.features.inspect.title}</h3>
          <div class="says"><p>${copy(t.features.inspect.text)}</p><button type="button" class="quiet" data-example="error">${t.features.inspect.open}</button></div>
          <div class="specimen">
            <pre class="source" dir="ltr" translate="no">${show.json.lines.map(([line, text]) => (line === show.json.line
              ? html`<span class="wrong"><i>${line}</i>${text.slice(0, show.json.column - 1)}<mark>${text[show.json.column - 1]}</mark>${text.slice(show.json.column)}</span>`
              : html`<span><i>${line}</i>${text}</span>`))}</pre>
            <p>${fill(t.app.file.fix, { place: fill(t.app.file.position, { line: number.format(show.json.line), column: number.format(show.json.column) }), hint: t.app.file.hints[show.json.code] })}</p>
          </div>
        </article>
        <article class="row g">
          <h3>${t.features.list.title}</h3>
          <div class="says"><p>${copy(t.features.list.text)}</p><button type="button" class="quiet" data-example="list">${t.features.list.open}</button></div>
          <div class="specimen">
            <div class="slip">
              <ul>
${show.list.rows.map(([name, state]) => html`                <li data-state="${state}"><bdi class="mono">${name}</bdi><span>${icon(state === "match" ? "check" : "differs")}${t.app.list.states[state]}</span></li>
`)}              </ul>
              <p class="mono">SHA256SUMS<br><span dir="ltr">${short(show.list.sha256)}</span></p>
              <div class="seal" data-digest="${show.list.sha256}" aria-hidden="true"></div>
            </div>
          </div>
        </article>
      </section>

      <section class="privacy" id="privacy" aria-labelledby="privacy-title">
        <div class="w g">
          <h2 id="privacy-title">${copy(t.privacy.title)}</h2>
          <p class="why">${copy(t.privacy.text)}${gap}<span id="offline" hidden>${t.privacy.offline}</span></p>
          <p class="rule" dir="ltr" translate="no"><i>Content-Security-Policy:</i><br><span>connect-src 'none';</span> <span>form-action 'none'</span></p>
          <div class="ledger">
            <h3>${t.privacy.kept.title}</h3>
            <ul>
${t.privacy.kept.items.map((item) => html`              <li>${copy(item)}</li>
`)}            </ul>
          </div>
          <div class="ledger">
            <h3>${t.privacy.left.title}</h3>
            <ul>
${t.privacy.left.items.map((item) => html`              <li>${copy(item)}</li>
`)}            </ul>
          </div>
          <p class="closing">${copy(t.privacy.closing)}</p>
        </div>
      </section>

      <section class="cli w g sec" id="start" aria-labelledby="start-title">
        <div class="cli-copy">
          <h2 id="start-title">${copy(t.start.title)}</h2>
          <p>${copy(t.start.text)}</p>
        </div>
        <ol class="steps">
          <li>
            <h3>${t.start.install.title}</h3>
            <p>${t.start.install.text}</p>
            <p class="step-links"><a href="https://www.python.org/downloads/">Python</a> <a href="https://git-scm.com/downloads">Git</a></p>
          </li>
          <li>
            <h3>${t.start.download.title}</h3>
            <p>${t.start.download.text}</p>
            <p class="step-links"><a href="${repository}/archive/refs/heads/main.zip">${t.start.download.link}</a></p>
          </li>
          <li>
            <h3>${t.start.run.title}</h3>
            <p>${copy(t.start.run.text)}</p>
            <p class="step-links"><a href="/demo-${cli}.html"${cli === locale.code ? "" : raw(` hreflang="${cli}"`)}>${t.start.sample}</a></p>
          </li>
        </ol>
        <div class="terminal">
          <div class="command" dir="ltr">
            <pre tabindex="0"><code translate="no">${shell([...REVIEW, `--lang ${cli}`])}</code></pre>
            <button type="button" class="quiet" id="copy-cli" dir="auto">${t.bench.copyCommand}</button>
          </div>
          <p class="fine">${copy(t.start.note)}</p>
        </div>
      </section>
    </main>

${foot({ site, t })}    <script type="application/json" id="copy">${data(t.app)}</script>
  </body>
</html>
`;
}
