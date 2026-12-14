# Verify website deployment

Static bilingual product website in `site/`. No build or backend required.

## Cloudflare Pages
Create a Pages project by importing the existing GitHub repository. Use production branch `main`, no framework, no build command, and build output directory `site` (repository root remains unchanged). For new Git-connected projects Cloudflare also offers Workers Builds; Pages supports this static deployment. Alternatively use Direct Upload of the contents of `site/` (separate project; cannot switch to Git integration later).

Deploy and verify the assigned pages.dev address first. In the Pages project's Custom domains tab, add `verify.atelance.com`. If the atelance.com zone is on the same Cloudflare account, Cloudflare can create the necessary DNS record automatically. Review conflicts before changing any records. Do not modify existing apex or www records. Wait for the custom domain and TLS to become active; then test both languages, source download, and sample reports. Redirecting the default pages.dev hostname is optional.

The website describes v0.2.0 and uses illustrative sample reports. It is not a hosted code analysis service. The GitHub ZIP is the current source branch, not a signed installer or tagged release. No analytics, tracking, external scripts or external fonts.
