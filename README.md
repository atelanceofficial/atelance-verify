# Atelance Verify

**Know what changed before you commit.**

AI coding assistants can make changes faster than people can review them. Atelance Verify turns uncommitted Git changes into a plain-language review brief, with file paths and concrete next steps. It works with changes made by any coding tool or person. No API key, account, model, or runtime Python package is required.

**Early preview · Apache 2.0 · English / Türkçe**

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

If your computer uses `python3` or `py` instead of `python`, substitute that command. For a visual report in your browser:

```sh
python -m atelance_verify --repo "/path/to/project" --format html > review.html
```

Open `review.html`. For Turkish output, append `--lang tr`. Keep output files outside the project being reviewed so that reports do not become untracked changes themselves. In Windows PowerShell 5.1, use `cmd` for the redirection or a UTF-8-aware output command.

For optional local installation, from this directory run `python -m pip install .` (may require internet access to fetch build tools). The command `atelance-verify` will then be available wherever your Python scripts are on PATH. This release is not published to PyPI.

## Example

A changed source file and deleted test may produce a finding such as:

```text
[test_removed] A test path was deleted
  - tests/test_checkout.py
  Check whether coverage was intentionally removed or moved.
```

The paths are evidence from Git status, not AI-generated guesses.

## Automation

Use `--format json` for integrations. Exit codes: `0` on a completed review; `1` when `--fail-on-findings` is enabled and at least one finding exists; `2` on an input or Git error. Findings are advisory, not proof of defects. No automatic blocking is enabled by default.

Run the included tests with `python -m unittest discover -s tests -v`.

## Scope and privacy

This preview reviews **uncommitted path metadata only**, not source contents or committed diffs. File type and test detection are heuristics; it cannot identify who wrote a change, prove a regression, find every security issue or verify test success. Ignored files and nested submodule contents are outside scope; renames are reported as deletion/addition. Reports contain repository paths, which can be sensitive. Share only after review.

The tool has no network calls or telemetry of its own and does not intentionally modify the reviewed project. Git is an external executable; use only trusted local repositories and a trusted Git installation because Git behavior can depend on repository configuration (including filters). This is not a sandbox. It has not received an independent security audit.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md). Issues and reproducible examples are welcome. Please do not submit private code or credentials.

Built by **Atelance**. Independent of SearchUnveil. Licensed under [Apache 2.0](LICENSE).
