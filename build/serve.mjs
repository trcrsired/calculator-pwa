#!/usr/bin/env node
// Tiny static server for local PWA testing (including correct wasm MIME type
// and precompressed asset negotiation).  Run `node build/serve.mjs 8140`.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "docs");
const port = Number(process.argv[2] || 8140);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
};

http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  const file = path.join(root, path.normalize(pathname).replace(/^(\.\.[/\\])+/, ""));
  if (!file.startsWith(root)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  let target = file;
  let encoding = "";
  const accept = request.headers["accept-encoding"] || "";
  for (const [name, ext] of [["br", ".br"], ["gzip", ".gz"]]) {
    if (accept.includes(name) && fs.existsSync(file + ext)) {
      target = file + ext;
      encoding = name;
      break;
    }
  }
  if (!fs.existsSync(target)) {
    response.writeHead(404).end("Not found");
    return;
  }
  const original = encoding ? file.slice(0, -encoding.length - 1) : file;
  const headers = { "Content-Type": types[path.extname(original)] || "application/octet-stream" };
  if (encoding) headers["Content-Encoding"] = encoding;
  if (path.basename(file).startsWith("sw.")) headers["Service-Worker-Allowed"] = "/";
  response.writeHead(200, headers);
  fs.createReadStream(target).pipe(response);
}).listen(port, () => console.log(`serving ${root} on http://127.0.0.1:${port}/`));
