# Verify website deployment

Static multilingual product website in `site/`. No build or backend required.

## Cloudflare Pages
Create a Pages project by importing the existing GitHub repository. Use production branch `main`, no framework, no build command, and build output directory `site` (repository root remains unchanged). For new Git-connected projects Cloudflare also offers Workers Builds; Pages supports this static deployment. Alternatively use Direct Upload of the contents of `site/` (separate project; cannot switch to Git integration later).

Deploy and verify the assigned pages.dev address first. In the Pages project's Custom domains tab, add `verify.atelance.com`. If the atelance.com zone is on the same Cloudflare account, Cloudflare can create the necessary DNS record automatically. Review conflicts before changing any records. Do not modify existing apex or www records. Wait for the custom domain and TLS to become active; then test all seven languages, source download, and sample reports. Redirecting the default pages.dev hostname is optional.

The website serves browser tool v1.2.0 and describes CLI v0.2.0. It is not a hosted code analysis service. The GitHub ZIP is the current source branch, not a signed installer or tagged release. No analytics, tracking, external scripts or external fonts. Inter is served locally under the SIL Open Font License in `site/inter-LICENSE.txt`. Keep the same-origin font and script rules and the network restrictions in `site/_headers`.


## Local checks

From the project root, serve `site` with `python3 -m http.server 3000 --bind 127.0.0.1 --directory site`. Use localhost or HTTPS for Web Crypto and clipboard access.

For the optional end-to-end suite, make Playwright and Chromium available in the test environment, then run `node tests/browser-smoke.cjs` in a second terminal. Set `CHROMIUM_PATH` to use a system Chromium. The suite applies the production content security policy to local documents and exercises all seven locales with synthetic files. Production has no Node dependency.
