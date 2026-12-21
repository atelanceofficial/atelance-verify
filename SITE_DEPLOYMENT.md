# Verify website deployment

Static multilingual product website in `site/`. No build or backend required.

## Cloudflare Pages
Create a Pages project by importing the existing GitHub repository. Use production branch `main`, no framework, no build command, and build output directory `site` (repository root remains unchanged). For new Git-connected projects Cloudflare also offers Workers Builds; Pages supports this static deployment. Alternatively use Direct Upload of the contents of `site/` (separate project; cannot switch to Git integration later).

Deploy and verify the assigned pages.dev address first. In the Pages project's Custom domains tab, add `verify.atelance.com`. If the atelance.com zone is on the same Cloudflare account, Cloudflare can create the necessary DNS record automatically. Review conflicts before changing any records. Do not modify existing apex or www records. Wait for the custom domain and TLS to become active; then test all seven languages, source download, and sample reports. Redirecting the default pages.dev hostname is optional.

The website serves browser tool v1.5.0 and describes CLI v0.2.0. The GitHub ZIP contains the current source branch. The site does not provide a hosted analysis API. The application bundles its scripts and fonts locally and includes no analytics. Check any hosting-level analytics or injected scripts separately.

## Static files and privacy

- Publish the complete `site/` tree, including the two local PDF.js modules and their Apache-2.0 license under `vendor/pdfjs/`. See the [dependency notes](site/vendor/pdfjs/README.md) for the pinned version and update procedure. Inter and Instrument Serif are served locally under the SIL Open Font License. Keep both font licenses in the output.
- Keep the screen and print wordmarks (`brand.svg`, `brand-light.svg`), symbol (`mark.svg`), signature (`signature.svg`) and icons together. The static signature also supplies the artwork for the pen strokes in `motion.js`. Publish both files together if the lettering changes. The signature image dimensions in each language must match the SVG viewBox because the animation reads those dimensions. The sharing image is `og-verify.jpg` at 1200 × 630. Confirm the preview metadata points to the production domain.
- Serve `.js` and `.mjs` with a JavaScript MIME type. Preserve the script, worker, font and connection restrictions in `site/_headers`. In particular, `worker-src 'self'` allows same-origin workers and `connect-src 'none'` blocks outbound fetches. The PDF reader loads only for a recognized PDF up to 64 MiB. Single-file text analysis uses a classic worker from 512 KiB through 64 MiB. The version comparison module loads on demand.
- Include `file-stream.mjs` and the local [@noble/hashes subset](site/vendor/noble/README.md) with its MIT license. The module worker handles files above 64 MiB in bounded slices. Test with an extensionless file above this threshold. Check that progress appears, cancellation works, and the completed fingerprint matches a local SHA-256 utility.
- Check the site over HTTPS in browsers that support Web Crypto, dynamic imports and module workers. Inspect a text PDF and a JSON file. Network requests should consist solely of static assets from the same site. Verify the page counts, the JSON status and both downloads. Keep the client and worker on the same PDF.js version and invalidate stale asset caches after deployment.
- Deploy `version-report.js` and `compare-versions.mjs` with the other site files. Visit `/tr/?example=compare` and `/tr/?example=fields` after publishing. Each should show two changes, one addition and one removal. Check both the localized interface and privacy of TXT, JSON and printed summaries.
- The PDF reader extracts text without rendering pages. Scans need a text layer to produce line counts. JSON validation checks syntax and root type. See [browser limits](README.md#one-file) for report semantics.

## Local checks

From the project root, serve `site` with `python3 -m http.server 3000 --bind 127.0.0.1 --directory site`. Use localhost or HTTPS for Web Crypto and clipboard access.

Run `node --test tests/browser-engine.test.cjs tests/compare-versions.test.mjs tests/file-stream.test.mjs` to test format detection, incremental reads, parsers and version comparison with Node.js 20 or later.

For the optional end-to-end suite, make Playwright and Chromium available in the test environment, then run `node tests/browser-smoke.cjs` in a second terminal. Set `CHROMIUM_PATH` to use a system Chromium. The suite applies the production content security policy to local documents and scripts. It exercises all seven locales, image loading, motion controls, picker cancellation, print layout, PDF extraction and cancellation, large text, JSON diagnostics, comparisons, downloads and Git imports with synthetic data. Production has no Node dependency.
