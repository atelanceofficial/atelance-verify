# Atelance Verify

**Know what changed before you commit.**

AI coding assistants can make changes faster than people can review them. Atelance Verify turns uncommitted Git changes into a plain-language review brief, with file paths and concrete next steps. It works with changes made by any coding tool or person. No API key, account, model, or runtime Python package is required.

**v0.2.0 · Early preview · Apache 2.0 · English / Türkçe**

## Browser tool v1.2.0

- Drop a file or use the file picker. Copy its SHA-256 fingerprint or compare it with a trusted 64-digit hexadecimal digest. Matching a hash does not establish safety.
- Compare files or folders and expand a modified path to preview added and removed lines. The local preview supports readable UTF-8 files up to 256 KiB and 1,000 lines each. It preserves line endings and is excluded from exports.
- Search changed paths, filter by status and page through 100 entries at a time. TXT and JSON downloads include the entire report regardless of filters.
- Motion pauses offscreen and respects reduced-motion preferences. The pause button also works independently.

Single-file mode accepts any file type up to 64 MiB, computes SHA-256, recognizes selected magic-byte signatures, checks extension mismatches, and checks UTF-8 text up to 4 MiB for line count, JSON syntax (for .json), and possible merge markers. It does not unpack archives, validate whole documents, scan malware, run code or infer changes from a single version. All processing is local.

[Open Verify](https://verify.atelance.com/#review) in English, Turkish, German, French, Spanish, Simplified Chinese or Arabic. Compare two sets of individual files (any extension, matched by file name), two selected folders locally or review pasted Git porcelain v1 status (use `git -c core.quotePath=false status --porcelain=v1 --no-renames --untracked-files=all`) or a Verify CLI JSON report. No account, API key, uploads or runtime network requests are needed for analysis. Folder comparison uses SHA-256 for equal-size files, excludes .git and node_modules, and does not compare empty directories, permissions or Git history. File comparison works with ordinary multi-file pickers and Web Crypto. Duplicate names on one side are rejected. Archives such as ZIP are compared as opaque files, not extracted. Folder mode additionally requires folder selection support. Limits: 10,000 paths, 64 MiB per file, 512 MiB combined folder size and 8 MiB input status. A quoted path in textual Git output is rejected; use a UTF-8 NUL-separated status file or CLI JSON instead. Browser reports are advisory and do not run tests or inspect code semantics. Folder reports use a separate JSON schema. Git input is supplied by the user and not independently authenticated. The CLI remains v0.2.0 with English and Turkish reports.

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
