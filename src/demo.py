#!/usr/bin/env python3
"""Writes the sample reports of the command-line tool from made-up data.

    python src/demo.py

Run it after every change of the report. tests/test_presentation.py notices when the files are out of date.
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from atelance_verify.cli import html_report, report  # noqa: E402

CHANGES = [
    {"path": path, "status": status}
    for path, status in (
        (".github/workflows/release.yml", " M"),
        ("docs/review-notes.md", "??"),
        ("package-lock.json", "M "),
        ("package.json", "M "),
        ("src/auth/session.ts", " M"),
        ("src/checkout.ts", "MM"),
        ("tests/checkout.test.ts", " D"),
    )
]


def pages():
    """The path of every sample file and what belongs in it. The site and the examples folder show the same ones."""
    for language in ("en", "tr"):
        page = html_report(report(CHANGES, language), example=True)
        yield ROOT / "site" / f"demo-{language}.html", page
        yield ROOT / "examples" / f"review-{language}.html", page


if __name__ == "__main__":
    for file, page in pages():
        file.write_bytes(page.encode("utf-8"))
        print(f"{file.relative_to(ROOT)}  {len(page) / 1024:.0f} KB")
