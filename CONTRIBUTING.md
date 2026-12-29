# Contributing

Bug reports, better translations, more languages and better rules for recognising tests and dependencies are all welcome. Keep a change small and explain what it is for.

1. Fork the repository and work on a branch.
2. Change what you want to change, with a test when the behaviour changes.
3. Run the build and the tests below.
4. Open a pull request with the reason, what you tested and what is still open.

Please don’t include private files, repository data, keys or passwords, not even in screenshots. By contributing you agree that your contribution is licensed under [Apache 2.0](LICENSE).

## What to keep in mind

- **Nothing leaves the device.** No requests, no storage of file contents, no external scripts, fonts or images. The policy in `site/_headers` stays as strict as it is.
- **Nothing private in a saved report.** No text from files, no JSON paths or values, no search terms, no calculated differences. That includes the printed report.
- **Nothing from a repository is run.** The command-line tool starts the Git of the user and nothing else: no filter, no hook, no file watcher, no connection.
- **Nothing is hidden.** Text from a file and every name go through `visible()` before they are shown, so that characters nobody can see appear as codes.
- **No promise the tool can’t keep.** A match shows that a file hasn’t changed. It doesn’t show that the file is safe. Tests that were not run are reported as not run.
- **No new dependency** without a clear benefit. The site has two: PDF.js and a few hash functions, both stored in `site/vendor/` with their licences. The command-line tool has none.
- **Everyone can use it.** Keyboard, screen reader, 320 pixels, reduced motion, high contrast, right to left.

## The website

You need Node.js 22 or newer and no npm packages. Only the share pictures and the browser test also need [Playwright](https://playwright.dev) with Chromium. Install it without adding it to the project:

```sh
npm install --no-save playwright
npx playwright install chromium
```

`site/` holds what visitors get. These files in it are written by the build, so change their source instead:

| File in `site/` | Source |
| --- | --- |
| `index.html`, `404.html`, `manifest.webmanifest` in every language, `sitemap.xml` | `src/page.mjs`, `src/build.mjs`, `src/content/*.json`, `src/site.json` |
| `sw.js`, `offline/` | `src/sw.js`, `src/offline.mjs` |
| `og-verify*.jpg` | `src/cards.mjs` |
| `fonts/` | `src/fonts.py` |
| `demo-*.html` | `src/demo.py` |
| `vendor/pdfjs/maps/` | `src/maps.py` |

Everything else in `site/` is served as it is. It is written by hand, except for the files of other projects in `vendor/`. `src/cards.mjs` and `src/demo.py` also write the pictures and the sample reports in `examples/`, next to `site/`. After a change, run:

```sh
node src/build.mjs
```

It writes the pages, puts the digest of every file into the addresses that refer to it and packs the offline copy. Commit the result. To look at the site with its real headers:

```sh
node -e 'require("./tests/site-server.cjs").serve({ port: 3000 }).then(({ base }) => console.log(base))'
```

### Texts and languages

The words are in `src/content/`, one file per language. `en.json` is the reference: the build stops when a language lacks a key, a placeholder or a plural form. `{n}` is a value, `*words*` are set in italics, `` `code` `` is code and `[words](name)` is a link.

- **A new headline** needs a new share picture, and new words in a result need new pictures in the user guide: `node src/cards.mjs tr`. The build and the browser test tell you when a picture is out of date.
- **New characters in Chinese headings** have to be added to the font: `python src/fonts.py /path/to/fonts zh`. The build tells you which ones are missing, and the top of `src/fonts.py` which packages and font files you need.
- **A new language** needs an entry in `src/site.json`, a file in `src/content/` and a share picture. Pages, menus, the sitemap, the manifest and the offline copy follow from these.

Translate the meaning, not the words. Every sentence has to be clear on first reading, even to a visitor who has never heard of a checksum: short, direct, and with the result first.

The user guide exists twice, in English (`README.md`) and in Turkish (`README.tr.md`). Change both. A test compares their headings, tables, commands and limits.

## The command-line tool

You need Python 3.10 or newer and Git 2.20 or newer. The code is in `atelance_verify/`, its words in `messages.py`. The findings are worded exactly as on the website, and a test compares the two. Two rules exist in both places as well: which names stand for tests, dependencies and secrets, and which characters appear as codes. Change both places. Tests compare them. After you change the report, run:

```sh
python src/demo.py
```

## Tests

The engine, the checksum formats, the comparisons and the seal, in about ten seconds:

```sh
node --test tests/*.test.mjs tests/browser-engine.test.cjs
```

The command-line tool and its report:

```sh
python -m unittest discover -s tests
```

The whole site in a real browser, with the real headers. The test starts its own server. It needs Playwright with Chromium, and `CHROMIUM_PATH` selects another Chromium.

```sh
node tests/browser-smoke.cjs
```

The test has many parts. To run only some of them, give their names or the first letters of their names:

```sh
node tests/browser-smoke.cjs locale-tr print
```

Some mistakes show only in Firefox. Most parts of the test also run in the one on your computer:

```sh
FIREFOX_PATH=/path/to/firefox node tests/browser-smoke.cjs
```

`node src/build.mjs --check` fails when a generated file is out of date. For the sample reports, the tests of the command-line tool do this.
