# Hash functions

`hashes.mjs` contains the tree-shaken MD5, SHA-1, SHA-2, SHA-3, BLAKE2b and BLAKE3 functions and the hexadecimal encoder from [@noble/hashes 2.5.1](https://www.npmjs.com/package/@noble/hashes/v/2.5.1). Keep the upstream MIT license in `LICENSE.txt`.

`file-stream.mjs` loads this module from the same origin, inside a worker, in two cases: a file is larger than 64 MiB, or a checksum was pasted that Web Crypto cannot compute. Web Crypto handles everything else. Neither path needs a network service or a production build step.

To reproduce the module, run the following in an empty temporary project with npm.

```sh
npm init -y
npm install --ignore-scripts --save-exact @noble/hashes@2.5.1 esbuild@0.28.2
cat > entry.mjs <<'JS'
import { md5, sha1 } from "@noble/hashes/legacy.js";
import { sha224, sha256, sha384, sha512 } from "@noble/hashes/sha2.js";
import { sha3_256, sha3_512 } from "@noble/hashes/sha3.js";
import { blake2b } from "@noble/hashes/blake2.js";
import { blake3 } from "@noble/hashes/blake3.js";
export { bytesToHex } from "@noble/hashes/utils.js";
export const hashes = { MD5: md5, "SHA-1": sha1, "SHA-224": sha224, "SHA-256": sha256, "SHA-384": sha384, "SHA-512": sha512, "SHA3-256": sha3_256, "SHA3-512": sha3_512, BLAKE2b: blake2b, BLAKE3: blake3 };
JS
./node_modules/.bin/esbuild entry.mjs --bundle --minify --format=esm --platform=browser --target=es2022 --outfile=hashes.mjs --banner:js='/*! @noble/hashes 2.5.1 | MIT | Paul Miller | see LICENSE.txt */'
cp node_modules/@noble/hashes/LICENSE LICENSE.txt
```

Copy only `hashes.mjs` and `LICENSE.txt` here. From the repository root run `node --test tests/file-stream.test.mjs` and the browser suite in [SITE_DEPLOYMENT.md](../../../SITE_DEPLOYMENT.md) to check interoperability with Node and the site's content security policy.
