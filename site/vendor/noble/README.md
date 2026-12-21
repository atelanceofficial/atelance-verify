# Incremental SHA-256

`sha256.mjs` contains the tree-shaken SHA-256 and hexadecimal encoder from [@noble/hashes 2.5.1](https://www.npmjs.com/package/@noble/hashes/v/2.5.1). Keep the upstream MIT license in `LICENSE.txt`.

The browser loads this module locally through `file-stream.mjs` for files larger than 64 MiB. Web Crypto handles smaller files. Neither path needs a network service or a production build step.

To reproduce the module, run the following in an empty temporary project with npm.

```sh
npm init -y
npm install --ignore-scripts --save-exact @noble/hashes@2.5.1 esbuild@0.28.2
printf '%s\n' 'export { sha256 } from "@noble/hashes/sha2.js";' 'export { bytesToHex } from "@noble/hashes/utils.js";' > sha256-entry.mjs
./node_modules/.bin/esbuild sha256-entry.mjs --bundle --minify --format=esm --platform=browser --target=es2022 --outfile=sha256.mjs --banner:js='/*! @noble/hashes 2.5.1 | MIT | Paul Miller | see LICENSE.txt */'
cp node_modules/@noble/hashes/LICENSE LICENSE.txt
```

Copy only `sha256.mjs` and `LICENSE.txt` here. From the repository root run `node --test tests/file-stream.test.mjs` and the browser suite in [SITE_DEPLOYMENT.md](../../../SITE_DEPLOYMENT.md) to check interoperability with Node and the site's content security policy.
