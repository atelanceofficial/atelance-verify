/* The copy of the site for visits without a connection: one script with every file in it, and its worker. */
import { createHash } from "node:crypto";
import { extname } from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".avif": "image/avif", ".woff2": "font/woff2",
};
const TEXT = /^(?:text\/|image\/svg)/;
// Not needed without a connection: the pictures for older browsers, for links and for the home screen.
const LEFT_OUT = /\.(?:webp|jpg|webmanifest)$|\/apple-touch-icon\.png$/;

/** The headers every file is served with. _headers stays the only place where they are written down. */
export function commonHeaders(text) {
  const [, block] = text.match(/^\/\*\r?\n((?:[ \t]+\S.*(?:\r?\n|$))+)/m) || [];
  if (!block) throw new Error("_headers has no section for all files");
  return Object.fromEntries(block.trim().split(/\r?\n/).map((line) => {
    const at = line.indexOf(":");
    return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  }));
}

/**
 * pages: Map of address to finished HTML. addressed(text, from) lists the addresses a file refers to,
 * as [path, stamp]; read(path) gives its bytes. Everything the pages can reach ends up in the kit.
 */
export function offline({ pages, headers, worker, addressed, read }) {
  const files = new Map(), queue = [];
  const visit = (text, from) => {
    for (const [path, stamp] of addressed(text, from)) {
      const address = `${path}?v=${stamp}`;
      if (files.has(address) || LEFT_OUT.test(path)) continue;
      files.set(address, path);
      queue.push(path);
    }
  };
  for (const html of pages.values()) visit(html.toString("utf8"), "/index.html");
  while (queue.length) {
    const path = queue.shift();
    if (TEXT.test(TYPES[extname(path)]) && !path.startsWith("/vendor/")) visit(read(path).toString("utf8"), path);
  }
  const entry = (address, path, data) => {
    const type = TYPES[extname(path)];
    if (!type) throw new Error(`${path} has no type for the offline copy`);
    return TEXT.test(type) ? [address, type, 0, data.toString("utf8")] : [address, type, 1, data.toString("base64")];
  };
  const all = [
    ...[...pages].map(([address, html]) => entry(address, "/index.html", html)),
    ...[...files].sort(([a], [b]) => (a < b ? -1 : 1)).map(([address, path]) => entry(address, path, read(path))),
  ];
  const kit = Buffer.from(`self.KIT=${JSON.stringify({ headers, files: all })};\n`);
  const name = `/offline/kit-${createHash("sha256").update(kit).digest("hex").slice(0, 8)}.js`;
  const values = { kit: name, pages: JSON.stringify([...pages.keys()]), files: JSON.stringify([...files.keys()].sort(), null, 2), leftOut: String(LEFT_OUT) };
  return { name, kit, worker: Buffer.from(worker.replace(/\{(kit|pages|files|leftOut)\}/g, (_, key) => values[key])) };
}
