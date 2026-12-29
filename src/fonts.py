#!/usr/bin/env python3
"""Cuts the web fonts in site/fonts, and those inside the command-line report, from the upstream files.

Needed only when a typeface changes or a Chinese heading uses a new character:

    pip install fonttools brotli
    python src/fonts.py /path/to/upstream/files          # all of them
    python src/fonts.py /path/to/upstream/files zh       # only the Chinese headings
    python src/fonts.py /path/to/upstream/files cli      # only the report of the command-line tool

The sources come from https://github.com/google/fonts (folder ofl). All of them are licensed under the
SIL Open Font License; the licence texts are kept next to the fonts. IBM Plex Mono has a reserved name,
so its files are the unchanged ones published by @fontsource/ibm-plex-mono.

The folder must hold these files:

    CormorantGaramond[wght].ttf, CormorantGaramond-Italic[wght].ttf, Jost[wght].ttf   (cli needs only these)
    Amiri-Regular.ttf, Vazirmatn[wght].ttf
    NotoSerifSC[wght].ttf                                                             (zh needs only this one)
"""

import base64
import json
import sys
import tempfile
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / "site" / "fonts"
REPORT = ROOT.parent / "atelance_verify" / "typefaces.py"

TURKISH = [0x11E, 0x11F, 0x130, 0x15E, 0x15F]
LATIN = [
    *range(0x20, 0x7F), *range(0xA0, 0x100), 0x131, 0x152, 0x153, *TURKISH,
    0x2009, 0x202F, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2026, 0x2039, 0x203A,
    0x20AC, 0x20BA, 0x2190, 0x2192, 0x2212, 0x2248,
]
# File names can come from any language with a Latin alphabet.
EXTENDED = [c for c in [*range(0x100, 0x180), 0x18F, 0x192, 0x1A0, 0x1A1, 0x1AF, 0x1B0, *range(0x1CD, 0x1DD),
            *range(0x218, 0x21C), 0x259, *range(0x1E80, 0x1E86), 0x1E9E, *range(0x1EA0, 0x1EFA)] if c not in LATIN]
ARABIC = [0x20, 0x60C, 0x61B, 0x61F, *range(0x621, 0x63B), *range(0x640, 0x653), 0x66A, 0x66B, 0x66C, 0x670, 0x671,
          0x67E, 0x686, 0x698, 0x6A9, 0x6AF, 0x6CC, 0xAB, 0xBB]
LATIN_FEATURES = ["kern", "liga", "tnum", "locl", "ccmp", "mark", "calt", "case"]
ARABIC_FEATURES = ["ccmp", "isol", "init", "medi", "fina", "rlig", "calt", "liga", "mark", "mkmk", "kern", "curs", "locl"]


def lining(font):
    """Makes the full-height figures and currency signs the default ones, so that no style rule can lose them."""
    table = font["GSUB"].table
    for feature in table.FeatureList.FeatureRecord:
        if feature.FeatureTag != "lnum":
            continue
        for index in feature.Feature.LookupListIndex:
            for part in table.LookupList.Lookup[index].SubTable:
                swap = getattr(part, "ExtSubTable", part).mapping
                for cmap in font["cmap"].tables:
                    if cmap.isUnicode():
                        cmap.cmap.update({code: swap[glyph] for code, glyph in cmap.cmap.items() if glyph in swap})
        return


def cut(source, name, codepoints, axes=None, features=(), prepare=None, out=OUT):
    font = TTFont(source, recalcTimestamp=False)  # the same input always gives the same file
    if prepare:
        prepare(font)
    if axes:
        font = instancer.instantiateVariableFont(font, axes)
        with tempfile.NamedTemporaryFile(suffix=".ttf") as file:
            font.save(file.name)
            font = TTFont(file.name, recalcTimestamp=False)
            font.ensureDecompiled()
    options = subset.Options()
    options.layout_features = list(features)
    options.hinting = False
    options.notdef_outline = True
    options.name_IDs = [0, 1, 2, 3, 4, 6, 13, 14]
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=codepoints)
    cutter.subset(font)
    font.flavor = "woff2"
    font.save(out / name)
    covered = set(TTFont(out / name).getBestCmap())
    missing = "".join(chr(c) for c in codepoints if c not in covered and chr(c).strip())
    print(f"{name:32} {(out / name).stat().st_size / 1024:6.1f} KB  {len(covered)} characters{'  missing ' + missing if missing else ''}")
    return covered


def display_text(copy):
    """Every string that is set in the display face, in one language. src/site.json lists the keys."""
    found = []
    for key in json.loads((ROOT / "site.json").read_text("utf-8"))["display"]:
        node = copy
        for part in key.split("."):
            node = node[part]
        found.append(json.dumps(node, ensure_ascii=False))
    return "".join(found)


def main(folder, only=""):
    source = Path(folder)
    OUT.mkdir(exist_ok=True)
    if only in ("", "cli"):
        report(source)
    if only == "cli":
        return
    if only != "zh":
        western(source)
    chinese = ROOT / "content" / "zh.json"
    if chinese.exists():
        characters = sorted({ord(c) for c in display_text(json.loads(chinese.read_text("utf-8"))) if ord(c) > 0x2E00 or c in "“”‘’…—·"})
        covered = cut(source / "NotoSerifSC[wght].ttf", "noto-serif-sc.woff2", characters, {"wght": 400}, ["kern", "halt", "palt", "locl", "ccmp"])
        (ROOT / "noto-serif-sc.txt").write_text("".join(map(chr, sorted(covered))) + "\n", "utf-8")


def report(source):
    """The report of the command-line tool is a single file, so its fonts travel inside the package as text."""
    letters = [*range(0x20, 0x7F), *map(ord, "çğıöşüÇĞİÖŞÜâîûÂÎÛ·×–—‘’“”…")]
    roman, italic = source / "CormorantGaramond[wght].ttf", source / "CormorantGaramond-Italic[wght].ttf"
    lines = [
        '"""Cut and written by src/fonts.py: do not edit.',
        "",
        "Cormorant Garamond, copyright 2015 the Cormorant Project Authors, github.com/CatharsisFonts/Cormorant",
        "Jost, copyright 2020 The Jost Project Authors, github.com/indestructible-type",
        "",
        "Both are licensed under the SIL Open Font License, version 1.1, openfontlicense.org.",
        "The licence text is in site/fonts/LICENSE.txt, and the fonts name it in their own records.",
        '"""',
    ]
    with tempfile.TemporaryDirectory() as folder:
        for name, file, axes, prepare in (
            ("DISPLAY", roman, {"wght": 300}, lining),
            ("ITALIC", italic, {"wght": 300}, lining),
            ("TEXT", source / "Jost[wght].ttf", {"wght": (400, 500)}, None),
        ):
            cut(file, f"{name}.woff2", letters, axes, LATIN_FEATURES, prepare, Path(folder))
            text = base64.b64encode((Path(folder) / f"{name}.woff2").read_bytes()).decode()
            lines += ["", f"{name} = (", *(f'    "{text[i:i + 112]}"' for i in range(0, len(text), 112)), ")"]
    REPORT.write_text("\n".join(lines) + "\n", "utf-8")


def western(source):
    roman, italic = source / "CormorantGaramond[wght].ttf", source / "CormorantGaramond-Italic[wght].ttf"
    cut(roman, "cormorant-garamond.woff2", LATIN, {"wght": (300, 500)}, LATIN_FEATURES, lining)
    cut(italic, "cormorant-garamond-italic.woff2", LATIN, {"wght": (300, 400)}, LATIN_FEATURES, lining)
    cut(roman, "cormorant-garamond-ext.woff2", EXTENDED, {"wght": (300, 500)}, LATIN_FEATURES)
    cut(source / "Jost[wght].ttf", "jost.woff2", LATIN, {"wght": (400, 500)}, LATIN_FEATURES)
    cut(source / "Jost[wght].ttf", "jost-ext.woff2", EXTENDED, {"wght": (400, 500)}, LATIN_FEATURES)
    cut(source / "Amiri-Regular.ttf", "amiri.woff2", ARABIC, None, ARABIC_FEATURES)
    cut(source / "Vazirmatn[wght].ttf", "vazirmatn.woff2", ARABIC, {"wght": (400, 500)}, ARABIC_FEATURES)


if __name__ == "__main__":
    main(*sys.argv[1:3])
