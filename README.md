<p align="center">
  <a href="https://verify.atelance.com"><img src="site/og-verify.jpg" width="820" alt="Atelance Verify: has your file changed? A round seal in emerald enamel and gold, engraved with the digits of a SHA-256 value."></a>
</p>

# Atelance Verify

**Check that a file hasn’t changed. See what is different between two versions. Know which files to look at before you commit.**

[Türkçe](README.tr.md)

Verify is two small tools. Both work entirely on your own device.

- **[The browser tool](https://verify.atelance.com)** checks files against a published checksum and compares two versions line by line. You can save the result as a report. It is available in English, Turkish, German, French, Spanish, Simplified Chinese and Arabic.
- **[The command-line tool](#command-line)** shows what changed in a Git repository and which files need a closer look before you commit. Its reports are in English or Turkish.

No account, no upload, no tracking code, no AI service. Free and open source under Apache 2.0.

Browser tool 2.0.0 · Command line 0.3.0

## Browser tool

Open [verify.atelance.com](https://verify.atelance.com) and drop a file, several files or a folder anywhere on the page. Or start with an example:

[A file that matches](https://verify.atelance.com/?example=verify) ·
[Two quotes](https://verify.atelance.com/?example=compare) ·
[A broken JSON file](https://verify.atelance.com/?example=error) ·
[A list with three files](https://verify.atelance.com/?example=list) ·
[Two orders as JSON](https://verify.atelance.com/?example=fields) ·
[Changes in Git](https://verify.atelance.com/?example=git)

### Verify a download

Copy the checksum from the publisher’s page and paste it as it is. Verify recognises its type and compares every digit.

<img src="examples/verify-en.jpg" width="820" alt="A result. It says: It matches. Below are the name, type and size of the file and its SHA-256 value, beside them its seal.">

| You can paste | For example |
| --- | --- |
| The digits alone, in upper or lower case, with or without spaces | `EEA2745E 2867A677 …` |
| `sha256sum`, `shasum` and `b3sum` lines | `eea2745e…  setup.exe` |
| BSD and OpenSSL lines | `SHA256 (setup.exe) = eea2745e…` |
| Values with a label | `sha256:eea2745e…` |
| Subresource Integrity | `sha384-oqVuAf…` |
| Output of `certutil`, `Get-FileHash` and `gpg --print-md` (MD5, SHA-1 or SHA-2) | the whole block, as printed |
| Whole lists, signed ones too | `SHA256SUMS`, `SHA256SUMS.asc` |
| Verification links | [see below](#verification-links) |

Verify knows MD5, SHA-1, SHA-224, SHA-256, SHA-384, SHA-512, SHA3-256, SHA3-512, BLAKE2b and BLAKE3.

- **If a value has no label,** its length can fit several types. A value with 64 digits can be SHA-256, SHA3-256 or BLAKE3. Verify tries them all and names the one that matches.
- **If you paste several types of checksum for one file,** SHA-256 decides. If there is none, the strongest of the others decides.
- **MD5 and SHA-1** catch accidental damage, but they can miss a deliberate change. Verify tells you when no stronger checksum was given.
- **The signature** of a signed list is not checked. Verify tells you that too.
- **If only a few digits differ,** Verify marks them. The checksum was probably mistyped, because a different file would differ in almost every digit.
- **If you paste an error message** such as “expected …, got …”, only the expected checksum counts. If the message doesn’t say which one that is, Verify asks you to copy the checksum from the publisher’s page.
- **If you paste a log with a line for each file,** the checksum in a line marked “MISMATCH” or “BAD” doesn’t count. A log in an unusual form can still be misread. To be sure, use the checksum from the publisher’s page.

### Check a whole folder

Drop the whole folder together with its `SHA256SUMS` list. Every file gets a result: it matches, it doesn’t match, it is missing, or it is not on the list. If you drop a few files instead of the whole folder, Verify checks only those and tells you that the rest of the list wasn’t checked.

If the list names a subfolder, such as `docs/plan.pdf`, another file called `plan.pdf` doesn’t count. If the very same file is in another place, it matches, and the result says where it is and what the list calls it.

If you have no list, drop the folder alone and Verify makes one. You can check your files against it later, with Verify or with `sha256sum -c`.

### Check a file again later

Save the report of a file as TXT or JSON. Later, drop the file and its report together. Verify tells you whether the file has changed since the report was saved. A comparison report works the same way for each of its two files.

If the report says that a file didn’t match, Verify goes by the checksum the file should have had. The wrong file still doesn’t match, and the right one does. If a copy of a report is incomplete or has been changed, Verify tells you so and doesn’t guess.

To notice a deliberate change too, keep the report in a different place from the file. Otherwise, the same person could change both.

### Compare two versions

Drop two files of the same kind, or paste two texts.

<img src="examples/compare-en.jpg" width="820" alt="Two quotes with four differences, each with its page and line. The fee is $8,000 higher, and the delivery date is 7 days later.">

- **PDF**: the text, form fields, comments, links and attached files, with the page and the approximate line. Pages in columns are read both column by column and straight across, and you see whichever gives fewer differences. Images, layout and signatures are not compared.
- **Word**: the text, tables, comments, links, footnotes, headers and footers, paragraph by paragraph. Tracked changes count as accepted. Images, formatting and automatic numbers are not compared.
- **Excel**: the cell values, text boxes, comments, links, headers and footers of every sheet. A value that has moved to another column is a difference. Formulas, formatting, images and charts are not compared.
- **PowerPoint**: the text of the slides, the links and the speaker notes. Images, charts, comments and layout are not compared.
- **JSON**: field by field. Field order, white space and escapes such as `\u0061` for `a` don’t count as differences. In arrays, the order counts.
- **Text**: line by line, with the changed words marked. Invisible characters are written as codes. So are Greek and Cyrillic letters if two words would otherwise look the same. Different line endings are reported once, not for every line. If a text isn’t Unicode, Verify assumes the encoding that is usual for the language you chose on the site, and tells you so.
- **Other files**: byte by byte. A map shows where the differences are. Verify also tells you if one copy was cut short, or if something was added at the end.
- **Two folders, or two sets of files**: which files were added, removed and changed. If a file only has a new name or a new place, Verify recognises it by its contents and shows both paths.

Verify reads `.docx`, `.xlsx` and `.pptx` files. It can’t read files with a password or old formats such as `.doc` and `.xls`.

If an amount or a date changed, Verify also shows the difference, such as `+$8,000` or `+7 days`. It does this only when the words around it and the currency are the same on both sides. Verify never guesses: if a number or a date such as 03/04/2027 can be read in two ways that give different results, it shows both values and calculates nothing.

If a paragraph, a table row or an item in a JSON array has only changed its place, Verify shows it as **Moved**, with the old and the new place.

**Copy the differences** copies every difference as text, with its page or line, so that you can paste it into an email. This text contains lines from your files. A saved report doesn’t.

### Review changes in Git

Run `git -c core.quotePath=false status --porcelain=v1 --no-renames --untracked-files=all` in your project and paste everything it prints into the **Git** tab. You see the same suggestions as in a report from the [command-line tool](#command-line). The tab also opens JSON reports from that tool.

### The seal

Verify draws a seal from the digits of every SHA-256 value. The same file always gets the same seal. If a single byte changes, the seal changes.

The seal also shows the result of a check. Its two halves join when the file matches and stay apart when it doesn’t. You can save a seal as SVG or PNG.

A seal is a picture. It is not an electronic signature or an electronic seal. Verify doesn’t judge by the picture: it always compares all the digits.

### Verification links

If you publish files, you can put a link to Verify on your page that already contains the SHA-256 value. Your visitors only have to drop the file.

```text
https://verify.atelance.com/#sha256=<64 digits>&size=<bytes>&name=<file name>
```

`size` and `name` are optional. **Copy a link to check this file** makes the link for you. You find this button below the result. Browsers never send the part after `#` to a server, so the site never learns which file the link is for.

The value comes from whoever made the link, and the page says so. Rely on it only if you found the link on the publisher’s own page.

### Reports

You can save the result as a TXT or JSON report, or print it and save it as PDF. A saved report contains:

- names of files and folders, sizes and types
- SHA-256 values, the checksums you gave, the result and any mistakes found
- the date, and the number of lines, pages and differences

It never contains text from your files, names or values of JSON fields, what you typed into the search box, or calculated differences such as `+$8,000`. Check the file names before you share a report.

| `schema_version` | Report |
| --- | --- |
| `verify-single-2` | One file. If you gave a checksum, it also has the field `verification` |
| `verify-list-1` | Several files, or files against a list |
| `verify-pair-1` | Two versions |
| `verify-files-1`, `verify-folder-1` | Two sets of files, two folders |
| `1` | Changes in Git. The changes and suggestions have the same fields as in `--format json` on the command line |

Reports from the browser tool also contain `version`, `language`, `created_at` and `example`. For the built-in examples, `example` is `true`. If you gave several checksums of the same type and none matched, `expected` holds the closest one and `expected_any` lists them all. If you looked for them among several files, they are all in `values`. `excluded` names the files and folders that a folder check left out.

### Privacy: check it yourself

The site consists of static files, and no code in it sends your files. Your browser also enforces the rules in [`site/_headers`](site/_headers):

- `connect-src 'none'` keeps scripts from opening data connections, for example with fetch or WebSocket. `form-action 'none'` blocks form submissions.
- `default-src 'none'` blocks everything that isn’t explicitly allowed. The site allows only its own scripts, styles, fonts and images. `require-trusted-types-for 'script'` keeps text from becoming code.
- `Connection-Allowlist` limits navigation to the few pages the site links to. It also blocks direct connections to other devices (WebRTC). Not every browser supports it yet.

To check it, open your browser’s network panel and drop a file: you will see no request that sends it. Or disconnect from the internet first. After your first visit, Verify also works offline.

These rules limit the page only. They don’t limit browser extensions or other software on your device.

You can install Verify as an app from your browser’s menu. On a computer, Chrome and Edge then also offer it under “Open with” for common files such as ZIP, EXE, PDF, Word, Excel and JSON.

### Limits

| | Limit |
| --- | --- |
| SHA-256 and other checksums | No limit. Files above 64 MiB are read in slices of 2 MiB, and you can stop at any time |
| Files at once | 10,000. `.git`, `node_modules` and files such as `.DS_Store` are skipped |
| Two folders | 10,000 paths and 512 MiB together |
| PDF | 64 MiB, 1,000 pages, 25 seconds. Scanned pages have no text to count, and there is no OCR |
| Word, Excel and PowerPoint | 64 MiB, also when unpacked |
| JSON | 64 MiB and 4,096 levels. The check covers the syntax, not a schema |
| Comparison line by line | 8 MiB of text and 100,000 lines per version |
| Comparison field by field | 200,000 values and 64 levels, otherwise line by line |
| Search for conflict markers | 64 MiB. In larger texts, Verify only counts the lines |
| Pasted text | 1 MiB per side |
| Git status | 8 MiB and 10,000 paths |

If a file is over a limit, Verify tells you so and still computes its SHA-256 value. It never shows an incomplete total as if it were complete.

Verify is not a virus scanner. It never runs a file, and it doesn’t look inside archives such as ZIP. A match shows that a file has not changed. It doesn’t show that the file is safe.

## Command line

Run this tool before you commit. Its report shows what changed in your Git repository. It starts with what needs a closer look: conflicts, removed tests, files that may contain secrets, changed dependencies and code that changed while no test did. That helps most when an AI tool has changed many files at once.

It needs [Python 3.10 or newer](https://www.python.org/downloads/), [Git 2.20 or newer](https://git-scm.com/downloads) and no other package. [Download the ZIP](https://github.com/atelanceofficial/atelance-verify/archive/refs/heads/main.zip) and unpack it, or clone this repository. Open a terminal in the new folder and run:

```sh
python -m atelance_verify --repo "/path/to/project"
```

```text
Atelance Verify 0.3.0, Git status

3 files aren’t committed yet
No tests were run, and the code was not checked for correctness or security.

  Scope           All changes
  Staged          1
  Not staged yet  2
  Worth a look    2

Worth a look

 1. A test file was removed or renamed
    If you only renamed it, there is nothing to do. Otherwise check whether you still need it.
      tests/checkout.test.ts

 2. A dependency file has changed
    If packages were added, check them and their licences.
      package.json

Changed files

   M  package.json            Changed
  M   src/checkout.ts         Changed, staged
   D  tests/checkout.test.ts  Removed
```

If your terminal doesn’t know `python`, type `python3` or `py` instead. For a report you can read in the browser:

```sh
python -m atelance_verify --repo "/path/to/project" --format html --output review.html
```

[See a sample](https://verify.atelance.com/demo-en.html). The report is a single file. It contains no scripts and loads nothing. You can filter the files, tick off what you have looked at and print the report. The ticks are not saved.

| Option | |
| --- | --- |
| `--repo FOLDER` | The folder of your project. Default: the current folder |
| `--scope all` | Everything that is not committed yet. This is the default |
| `--scope staged` | Only what you staged with `git add`, and conflicts |
| `--scope working` | Only what you haven’t staged yet, including new files and conflicts |
| `--format text`, `json`, `html` | The kind of report. Default: `text`, or `html` or `json` if the file name after `--output` ends that way. In a terminal, text reports are in colour. [`NO_COLOR`](https://no-color.org) turns the colours off |
| `--output FILE` | Writes the report to a new file. The tool never overwrites a file |
| `--lang en`, `tr` | The language of the report. Default: `en` |
| `--fail-on-findings` | Exits with 1 if something is worth a look |
| `--version`, `--help` | Prints the version or this list of options |

| Exit code | |
| --- | --- |
| `0` | The report is complete |
| `1` | With `--fail-on-findings` only: something is worth a look |
| `2` | The options, Git or the output file caused an error |

`python -m pip install .` in this folder also installs the command `atelance-verify`. The package is not on PyPI. Inside the folder of a project you don’t trust, use this command instead of `python -m atelance_verify`. Otherwise Python may run files of that project.

### What it does not do

- **It doesn’t read your files.** It uses only what Git reports: the output of `git status`, and which files go through a filter. It recognises tests, dependencies and files that may contain secrets by their names, so it can miss some and be wrong about others.
- **It doesn’t run your tests.** An empty list of findings doesn’t mean that the code is correct or safe.
- **It doesn’t start programs that a repository brings.** The Git settings of a project can make `git status` start other programs: filters, hooks and file watchers. The tool switches them off, and it never uses a Git that lies inside the project.
- **It doesn’t list everything.** Files that Git ignores and the contents of submodules are left out. A renamed file appears twice: “Removed” under its old name and “Added” under its new one. Until you run `git add`, the new name is “Untracked”.
- **It doesn’t connect to the internet,** sends no usage data and doesn’t change your project.

The tool runs your installed Git with the settings in your Git configuration files. It ignores environment variables such as `GIT_CONFIG_GLOBAL`. It starts no filters at all, not even Git LFS, so a file that goes through a filter can be listed although it hasn’t changed. The report marks such files as “not certain”. In a JSON report, these changes have `"filtered": true`.

Reports contain file paths. Check them before you share a report.

## This repository

| | |
| --- | --- |
| [`site/`](site) | The website, exactly as visitors get it, without a framework or a bundler |
| [`src/`](src) | The source of the pages: one template, one text file per language and a build script without dependencies |
| [`atelance_verify/`](atelance_verify) | The command-line tool |
| [`tests/`](tests) | Tests: the comparison engine, the command-line tool, and the site in a real browser |
| [`examples/`](examples) | Sample reports from the command-line tool and the pictures in this guide |

[CONTRIBUTING.md](CONTRIBUTING.md) explains how to change, build and test Verify. [SITE_DEPLOYMENT.md](SITE_DEPLOYMENT.md) explains the hosting. [SECURITY.md](SECURITY.md) explains how to report a security problem.

Built by [Atelance](https://atelance.com). Licensed under [Apache 2.0](LICENSE). The fonts, PDF.js, the hash functions and the character maps for PDFs keep their own licences, which are stored next to the files.
