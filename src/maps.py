"""Writes the character maps of pdfjs-dist as four modules: python3 src/maps.py <folder of the unpacked package>

Text in the standard Chinese, Japanese and Korean fonts of a PDF can only be read with these maps. As modules
they load like any other script of the site, which may open no other connection.
"""
import base64
import sys
from pathlib import Path

package = Path(sys.argv[1])
target = Path(__file__).resolve().parent.parent / "site/vendor/pdfjs/maps"
# The predefined maps of the PDF specification (ISO 32000, table 116) and the four maps from a character collection to Unicode
SETS = {
    "gb1": "GB-EUC-H GB-EUC-V GBpc-EUC-H GBpc-EUC-V GBK-EUC-H GBK-EUC-V GBKp-EUC-H GBKp-EUC-V GBK2K-H GBK2K-V UniGB-UCS2-H UniGB-UCS2-V UniGB-UTF16-H UniGB-UTF16-V Adobe-GB1-UCS2",
    "cns1": "B5pc-H B5pc-V HKscs-B5-H HKscs-B5-V ETen-B5-H ETen-B5-V ETenms-B5-H ETenms-B5-V CNS-EUC-H CNS-EUC-V UniCNS-UCS2-H UniCNS-UCS2-V UniCNS-UTF16-H UniCNS-UTF16-V Adobe-CNS1-UCS2",
    "japan1": "83pv-RKSJ-H 90ms-RKSJ-H 90ms-RKSJ-V 90msp-RKSJ-H 90msp-RKSJ-V 90pv-RKSJ-H 90pv-RKSJ-V Add-RKSJ-H Add-RKSJ-V EUC-H EUC-V Ext-RKSJ-H Ext-RKSJ-V H V UniJIS-UCS2-H UniJIS-UCS2-V UniJIS-UCS2-HW-H UniJIS-UCS2-HW-V UniJIS-UTF16-H UniJIS-UTF16-V UniJIS2004-UTF16-H UniJIS2004-UTF16-V Adobe-Japan1-UCS2",
    "korea1": "KSC-EUC-H KSC-EUC-V KSCms-UHC-H KSCms-UHC-V KSCms-UHC-HW-H KSCms-UHC-HW-V KSCpc-EUC-H KSCpc-EUC-V UniKS-UCS2-H UniKS-UCS2-V UniKS-UTF16-H UniKS-UTF16-V Adobe-Korea1-UCS2",
}
target.mkdir(parents=True, exist_ok=True)
for name, maps in SETS.items():
    rows = [f'  "{own}": "{base64.b64encode((package / "cmaps" / f"{own}.bcmap").read_bytes()).decode()}",' for own in maps.split()]
    text = f"// Character maps by Adobe, from pdfjs-dist 6.5.438, in base64. See LICENSE.txt in this folder.\nexport default {{\n" + "\n".join(rows) + "\n};\n"
    (target / f"{name}.mjs").write_text(text)
    print(name, len(rows), "maps", len(text), "bytes")
licence = (package / "cmaps" / "LICENSE").read_text()
(target / "LICENSE.txt").write_text("\n".join(line.removeprefix("%%Copyright:").strip() if line.startswith("%%Copyright:") else line for line in licence.splitlines()).strip("- \n") + "\n")
