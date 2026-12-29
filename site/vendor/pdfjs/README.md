# PDF.js

The two minified modules are unmodified files from Mozilla's Apache-2.0 licensed [pdfjs-dist 6.5.438](https://www.npmjs.com/package/pdfjs-dist/v/6.5.438) distribution. See LICENSE.txt.

To refresh, install the pinned package in a temporary directory with npm and copy `legacy/build/pdf.min.mjs`, `legacy/build/pdf.worker.min.mjs` and `LICENSE` (as LICENSE.txt). Keep the client and worker versions identical. No package download or build is needed to serve this site.

`maps/` holds the predefined character maps of the PDF specification, by Adobe under a BSD licence (see `maps/LICENSE.txt`). They are the files from `cmaps/` in the same package, in base64 inside four JavaScript modules. `python3 src/maps.py <folder of the unpacked package>` writes them. The browser loads one of them when a PDF needs it.

Only PDF text extraction uses these local modules. The application supplies bytes, disables renderer workers and font loading, and requests no viewer, scripting sandbox or external resources.
