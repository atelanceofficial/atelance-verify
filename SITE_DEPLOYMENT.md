# Hosting verify.atelance.com

The website is the folder [`site/`](site), exactly as it is in the repository. There is no build step on the server, no database and no API. The generated files are built before each commit, so visitors get exactly what is in the commit.

| | |
| --- | --- |
| Host | Cloudflare Workers with static assets, set up in [`wrangler.jsonc`](wrangler.jsonc) |
| Production branch | `main` |
| Previews | `npx wrangler preview` puts a branch at an address of its own. The empty `previews` block in `wrangler.jsonc` allows that |
| Build command | None |
| Folder | `site` |
| Headers | [`site/_headers`](site/_headers) |
| Pages that don’t exist | `404.html` from the nearest folder, so the message is in the language of the address |

Any other static host works as well, as long as it sends the same headers, serves `.js` and `.mjs` as JavaScript, and uses HTTPS. Browsers compute checksums only on secure pages.

## Settings in Cloudflare

The page promises that it contains no tracking code and that the browser enforces the rule it shows. Some features of the host change pages on their way to the visitor, so check these for `atelance.com`:

- **Always Use HTTPS: on.** The `Strict-Transport-Security` header helps only from the second visit. Before that, an address typed without `https` can load over plain HTTP. The page then redirects itself, but a redirect from the host is safer.
- **Web Analytics: no automatic setup for this hostname.** The automatic setup writes a script from `static.cloudflareinsights.com` into every page. The site’s policy blocks this script, so it measures nothing. But it leaves an error in the console and contradicts what the page says.
- **Off for this hostname:** Rocket Loader, Email Address Obfuscation, and anything else that rewrites HTML or adds scripts.

## Headers

| Header | What it does here |
| --- | --- |
| `Content-Security-Policy` | Only files from the site itself. No data connections, no forms, no frames, no inline scripts or styles, and script addresses only through the `verify` policy in `trusted.mjs` |
| `Connection-Allowlist` | Limits navigation and prefetching to the pages the site links to. Browsers that don’t know it ignore it |
| `Strict-Transport-Security` | HTTPS for two years |
| `Permissions-Policy` | Takes away the camera, the location, reading the clipboard and everything else the site never uses |
| `Cross-Origin-Opener-Policy`, `X-Frame-Options`, `Referrer-Policy`, `X-Content-Type-Options` | Isolation from other sites, and no addresses passed on to them |

`/demo-*` are the sample reports from the command-line tool. They contain their own styles and fonts, so they have a policy of their own. Search engines are asked to leave them out.

If the site links to a new address, add it to `Connection-Allowlist`. Otherwise the link does nothing in browsers that support the header. `node tests/browser-smoke.cjs security` finds links that are missing there.

## Caching and the offline copy

- Pages and scripts are checked with the server on every visit (`max-age=0, must-revalidate`). A file is referred to with the first digits of its own SHA-256, such as `/style.css?v=1a2b3c4d`, so a page never gets a file of another version from a cache.
- `/fonts/*` is kept for a year. Don’t give `/offline/*` the same rule: if a visitor asks for a new offline copy seconds before it is there, the browser would keep the error page for a year.
- `sw.js` keeps one complete copy of the site in the visitor’s browser. It asks the network first, so a new version arrives with the next ordinary visit. The copy opens only when there is no connection, no answer within four seconds, or an error from the server. A new `sw.js` takes over when the last page of the old one is closed.

To go back to an earlier version, deploy the earlier commit. Visitors get it with their next page view. Version 1.5.0 has no `sw.js`, so add one that removes itself, as described below. Otherwise 2.0 still opens for returning visitors when they have no connection or the server needs more than four seconds.

If the site ever moves to another address, publish an `sw.js` that removes itself (`self.registration.unregister()`) before you switch the old one off. Otherwise returning visitors keep the offline copy.

## Before a release

```sh
node src/build.mjs --check
```

```sh
node --test tests/*.test.mjs tests/browser-engine.test.cjs
```

```sh
node tests/browser-smoke.cjs
```

```sh
python -m unittest discover -s tests
```

[CONTRIBUTING.md](CONTRIBUTING.md) explains what each of them covers and what they need. The version of the website is `version` in `src/site.json`. The version of the command-line tool is in three files: `cli` in `src/site.json`, `atelance_verify/__init__.py` and `pyproject.toml`. Both user guides name the versions too, at the top and in the sample output. After a change, run `python src/demo.py` and `node src/build.mjs`.

Then look at the branch at its preview address. The site works there exactly as it does at verify.atelance.com. Anyone who knows the address can open it.

```sh
npx wrangler preview
```

## After a release

1. The policy arrives: `curl -sI https://verify.atelance.com/` shows `content-security-policy` and `strict-transport-security`.
2. Plain HTTP is redirected: `curl -sI http://verify.atelance.com/` answers with 301 or 308.
3. The host has changed nothing: `curl -s https://verify.atelance.com/ | diff - site/index.html` prints nothing.
4. The [example with a matching file](https://verify.atelance.com/?example=verify) ends with “It matches”, and [the two quotes](https://verify.atelance.com/?example=compare) with “4 differences”.
5. All seven languages open: `/`, `/tr/`, `/de/`, `/fr/`, `/es/`, `/zh/`, `/ar/`.
6. After a reload without a connection the page is still there.
7. When you share a link to the site in a messenger, the preview shows the picture in that language. Messengers may keep showing an old picture for a while.
