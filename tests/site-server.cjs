/*
 * Serves site/ the way Cloudflare does, as far as the tests depend on it: index files, 404s, entity tags
 * and the rules of site/_headers ("*" in a path, "! Name" to drop a header, repeated names are joined).
 */
const crypto = require("node:crypto"), fs = require("node:fs"), http = require("node:http"), path = require("node:path");
const SITE = path.join(__dirname, "..", "site");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8", ".xml": "application/xml", ".webmanifest": "application/manifest+json",
};

/** The rules of a _headers file as [{ test, set: [[name, value]], drop: [name] }]. */
function rules(text) {
  const found = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    if (/^\S/.test(line)) found.push({ path: line.trim(), test: new RegExp(`^${line.trim().split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("(.*)")}$`), set: [], drop: [] });
    else if (line.trim().startsWith("!")) found.at(-1).drop.push(line.trim().slice(1).trim().toLowerCase());
    else found.at(-1).set.push([line.slice(0, line.indexOf(":")).trim().toLowerCase(), line.slice(line.indexOf(":") + 1).trim()]);
  }
  return found;
}
function headersFor(list, pathname, start = {}) {
  const headers = { ...start }, own = new Set();
  for (const { test, set, drop } of list) {
    if (!test.test(pathname)) continue;
    for (const name of drop) {
      delete headers[name];
      own.delete(name);
    }
    for (const [name, value] of set) {
      headers[name] = own.has(name) ? `${headers[name]}, ${value}` : value;
      own.add(name);
    }
  }
  return headers;
}

/** log receives every request. extra answers a path before the files do: (request, response) => true when it did. */
async function serve({ port = 0, log = () => {}, extra = () => false } = {}) {
  const list = rules(fs.readFileSync(path.join(SITE, "_headers"), "utf8")), sockets = new Set();
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, "http://site");
    log(request.method, request.url, request.headers);
    if (extra(request, response)) return;
    let name = path.join(SITE, decodeURIComponent(url.pathname));
    if (fs.existsSync(name) && fs.statSync(name).isDirectory()) name = path.join(name, "index.html");
    if (!name.startsWith(SITE) || path.basename(name) === "_headers" || !fs.existsSync(name)) {
      // the nearest 404.html on the way up
      const [, folder] = url.pathname.match(/^\/(\w\w)\//) || [], page = [folder, ""].filter((part) => part !== undefined).map((part) => path.join(SITE, part, "404.html")).find((file) => fs.existsSync(file));
      response.writeHead(404, headersFor(list, url.pathname, { "content-type": TYPES[".html"] }));
      return response.end(page && fs.readFileSync(page));
    }
    const body = fs.readFileSync(name), etag = `"${crypto.createHash("md5").update(body).digest("hex")}"`;
    const headers = headersFor(list, url.pathname, { "cache-control": "public, max-age=0, must-revalidate", etag, "content-type": TYPES[path.extname(name)] || "application/octet-stream" });
    if (request.headers["if-none-match"] === etag) {
      response.writeHead(304, headers);
      return response.end();
    }
    response.writeHead(200, headers);
    response.end(request.method === "HEAD" ? undefined : body);
  });
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => {
      server.close(resolve);
      for (const socket of sockets) socket.destroy();
    }),
  };
}
module.exports = { serve, rules, headersFor, SITE };
