# Atelance Verify

**Know what changed before you commit.**

AI coding assistants can make changes faster than people can review them. Atelance Verify turns uncommitted Git changes into a plain-language review brief, with file paths and concrete next steps. It works with changes made by any coding tool or person. No API key, account, model, or runtime Python package is required.

**v0.2.0 · Early preview · Apache 2.0 · English / Türkçe**

## Browser tool v1.5.0

[Open Verify](https://verify.atelance.com/#review) in English, Turkish, German, French, Spanish, Simplified Chinese or Arabic. The static site processes selected files in your browser. It loads its own scripts, workers, artwork and fonts from the same origin. No file bytes, hashes or report data are uploaded.

Use **Choose a file** to inspect a document directly. Dismissing the picker leaves an open report intact. Use **Try an example** to compare two PDF quotes or JSON documents, inspect a PDF, check valid or invalid JSON, or review Git changes. The file examples are generated locally and inspected by the same readers as selected files. Example exports include `example: true`. A link such as `/tr/?example=pdf` opens the example report directly. Supported examples are `compare`, `fields`, `pdf`, `json`, `error` and `git`.

### One file

Drop or select any file your browser can read, including files with an unfamiliar extension or no extension. Verify checks the leading bytes for known formats and common extension mismatches. Every file gets a size and a SHA-256 fingerprint. Copy it or compare it with a trusted 64-digit hexadecimal digest. Matching bytes do not establish safety.

- **Binary files** — Common image, video, audio, document and archive signatures are recognized. A container signature such as ZIP can cover multiple document formats. Unrecognized binary data still gets a report. Verify never executes files or extracts archives.
- **Large files** — Above 64 MiB, Verify reads 2 MiB slices and displays progress. Cancel at any time. Fingerprinting and line counts for supported text continue to work. PDF extraction, JSON validation and conflict detection are available up to 64 MiB. Browser and device limits apply.

- **Text** — Verify counts lines in UTF-8 and byte-order-marked UTF-16LE/BE. CRLF, CR and LF each end a line. A final terminator adds no extra row. An empty file has zero lines. Text that contains binary control characters may be classified as binary.
- **JSON** — A syntax check recognizes objects, arrays, strings, numbers, booleans and null regardless of extension. Invalid `.json` files receive a finding. When the text is readable, the report includes a one-based line and column and a suggested fix. A separate status indicates the nesting limit of 4,096 levels. Other files with no JSON value are labeled as non-JSON. This is a syntax check only.
- **PDF** — The report estimates lines of embedded text by grouping nonempty runs with similar baselines and orientations on each page. Expand the distribution to see each page. Adjacent columns can be grouped together. Images require OCR, which Verify does not run. Missing text layers, password protection, read errors and limits are reported explicitly. Extraction stops at 1,000 pages, 100,000 text items per page or 25 seconds of processing. Incomplete totals are withheld. Large text checks run in a worker with a 20-second time limit. You can cancel a single-file inspection.
- **Reports** — Use the printer button on a single-file report to print it or save a PDF in supported browsers. The print layout omits comparison inputs and includes an overview of line counts by page for readable PDFs. TXT and JSON include the name, measurements, SHA-256 and findings. JSON uses schema `verify-single-2`. `file.lines` is null when no meaningful count is available. PDF results can include `pdf_status`, `pages`, `page_lines`, `pages_with_text` and `lines_approximate`. The JSON check uses `file.json` with values `valid`, `invalid`, `not_json`, `depth_limit` or `size_limit`, plus `json_type` or `json_error` when available. A large file has `streamed: true`. Streamed text has `json: "size_limit"`, and streamed PDFs have `pdf_status: "limit"`. Extracted text and JSON values stay out of exports.

### Compare two versions

Try [two PDF quotes](https://verify.atelance.com/?example=compare) or [two JSON documents](https://verify.atelance.com/?example=fields). These links contain only the name of a built-in example. The app generates the files locally. It never turns a private comparison into a link.

Choose one file per side, even if their names differ. Alternatively, open a single file and choose **Compare with another file**, or choose **Paste text** to compare two snippets. Swap sides, search the visible differences, filter by change type and page through ten edits at a time.

- **PDF** compares embedded text in estimated reading order. Each change shows the page and approximate line. Multi-column layouts can combine text. Whitespace is normalized and matching text can move between pages. Images, fonts and other visual changes are outside this comparison. Incomplete coverage is identified. A locked or image-only PDF falls back to fingerprints.
- **JSON** compares paths, ignores object key order and formatting whitespace, and preserves array positions and the original number tokens. A replaced subtree counts as one change. Duplicate keys, depth over 64, over 20,000 nodes or excessive path data use a line comparison. Pasted text shows the line count and syntax feedback for JSON.
- **Text** aligns lines and highlights changed words. File comparisons distinguish line endings. Pasted line endings follow browser normalization. Additional signed differences are shown for matching amounts with the same supported currency, unambiguous ISO or English/Turkish dates, and ordinary numeric JSON fields. Annotations are estimates for review. Check the original documents before relying on them.
- **Limits** — A pair accepts any two readable files. Pasted snippets are limited to 1 MiB each. Detailed comparisons allow up to 1 MiB per text file, 64 MiB per PDF, 1,048,576 extracted UTF-16 code units including a separator per PDF run, 5,000 lines or edits per side, and 4 million alignment cells after matching edges. Larger comparisons show fingerprints. Matching extracted text can coexist with different file bytes.
- **Privacy** — TXT, JSON and print summaries include file names, sizes, measurements, fingerprints and counts across all filters. No excerpts, JSON paths, search terms or calculated changes are included. JSON uses schema `verify-pair-1`. Review file names before sharing.

### Compare file sets or review Git status

- Compare two sets of files by name, or compare paths in two folders. Duplicate names on one side are rejected. Equal-size files are compared by SHA-256. Folders exclude `.git` and `node_modules` and require browser support for directory selection. Empty directories, permissions and Git history are outside the comparison. ZIP files are treated as individual files.
- Expand a modified path to view added and removed lines in UTF-8 text files up to 256 KiB and 1,000 lines each. Previews preserve line endings and stay out of exports.
- Paste Git porcelain v1 status from `git -c core.quotePath=false status --porcelain=v1 --no-renames --untracked-files=all`, select a UTF-8 NUL-separated status file, or use a Verify CLI JSON report. For paths that require quoting, use NUL-separated status or CLI JSON. Git input is supplied by the user and is not independently authenticated.
- Filter by status, search by path and page through 100 rows at a time. TXT and JSON downloads include every path regardless of filters. Check names and paths before sharing a report. Batch comparisons allow 10,000 paths and 512 MiB combined. Git status input is limited to 8 MiB and 10,000 paths.

The Verify signature is drawn once. Use the adjacent control to pause, resume or replay the pen strokes. The animation pauses offscreen. Visitors who prefer reduced motion see the complete signature immediately and can play it on demand.

Browser reports are advisory. Verify does not scan for malware, execute files or run tests. The CLI remains v0.2.0 with English and Turkish reports.

## What it does

- Highlights deleted or changed tests, source changes without detected test changes, dependency changes, sensitive-looking paths and Git conflicts.
- Distinguishes staged and unstaged changes, and includes non-ignored untracked paths.
- Produces readable terminal output, machine-readable JSON or a self-contained HTML report, with English and Turkish explanations.
- Explicitly reports that tests have not been run. A lack of findings is not proof of correctness.

## Try it

Install [Python 3.10+](https://www.python.org/downloads/) and [Git](https://git-scm.com/downloads). Download or clone this repository, then open a terminal in its folder. Replace `/path/to/project` with the path to a trusted Git project on your computer:

```sh
python -m atelance_verify --repo "/path/to/project"
```

If your computer uses `python3` or `py` instead of `python`, substitute that command. For a visual report in your browser (saved as a new file; existing files are never overwritten):

```sh
python -m atelance_verify --repo "/path/to/project" --format html --output review.html
```

Open `review.html`. For Turkish output, append `--lang tr`. Keep output files outside the project being reviewed so that reports do not become untracked changes themselves.

For optional local installation, from this directory run `python -m pip install .` (may require internet access to fetch build tools). The command `atelance-verify` will then be available wherever your Python scripts are on PATH. This release is not published to PyPI.

## Review your way

- `--scope all` (default): all uncommitted changes.
- `--scope staged`: only changes prepared for the next commit.
- `--scope working`: only working-copy changes and new paths.

Conflicts appear in every scope. The HTML report includes a prioritized review checklist, expandable evidence, automatic light/dark appearance and a print layout. Its checkboxes are temporary marks, not verification results. Counts for staged and working paths may overlap; unresolved conflicts are excluded from both counts. No scripts or external assets are required.

[Preview the sample HTML report](examples/review-en.html) (fictional data; download the file and open it in your browser).

## Example

A changed source file and deleted test may produce a finding such as:

```text
[test_removed] A test path was deleted
  - tests/test_checkout.py
  Check whether coverage was intentionally removed or moved.
```

The paths are evidence from Git status, not AI-generated guesses.

## Automation

Use `--format json` for integrations. Exit codes: `0` on a completed review; `1` when `--fail-on-findings` is enabled and at least one finding exists; `2` on an input, Git or output error. JSON adds a `review_mode` field; existing fields remain. Findings are advisory, not proof of defects. No automatic blocking is enabled by default.

Run the CLI tests with `python -m unittest discover -s tests -v` and the browser engine tests with `node tests/browser-engine.test.cjs` (Node 20+). See [site checks](SITE_DEPLOYMENT.md) for the optional browser suite.

## Scope and privacy

This preview reviews **uncommitted path metadata only**, not source contents or committed diffs. File type and test detection are heuristics; it cannot identify who wrote a change, prove a regression, find every security issue or verify test success. Ignored files and nested submodule contents are outside scope; renames are reported as deletion/addition. Reports contain repository paths, which can be sensitive. Share only after review.

The tool has no network calls or telemetry of its own and does not intentionally modify the reviewed project. Git is an external executable; use only trusted local repositories and a trusted Git installation because Git behavior can depend on repository configuration (including filters). This is not a sandbox. It has not received an independent security audit.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md). Issues and reproducible examples are welcome. Please do not submit private code or credentials.

Built by **Atelance**. Independent of SearchUnveil. Licensed under [Apache 2.0](LICENSE).
