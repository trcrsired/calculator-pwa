#!/usr/bin/env node
// Copy source/ into docs/ and emit .gz/.br copies for static hosts.
// No npm dependencies: the readable source is the shipped source.  Every
// build stamps asset URLs (?v=...) as well as the service-worker cache name,
// so a stale cached app.js/math.js can never survive an upgrade.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "source");
const docs = path.join(root, "docs");
const compressible = new Set([".html", ".js", ".css", ".wasm", ".svg", ".json", ".webmanifest"]);

async function walk(dir) {
  const out = [];
  for (const entry of await fs.promises.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(full));
    else out.push(full);
  }
  return out;
}

const wasm = path.join(source, "calculator.wasm");
if (!fs.existsSync(wasm)) {
  console.error("error: source/calculator.wasm is missing; run build/build-wasm.sh first");
  process.exit(1);
}

await fs.promises.rm(docs, { recursive: true, force: true });
await fs.promises.mkdir(docs, { recursive: true });
const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);

const versionedAssets = [
  "style.css", "app.js", "wasm.js", "math.js", "units.js", "datecalc.js",
  "rational.js", "mulshift.js", "bmi.js", "distilled.js", "language.js", "bigint.js", "dca.js", "calculator.wasm", "manifest.webmanifest",
  "icons/icon.svg",
].map((name) => `./${name}?v=${stamp}`);

for (const file of await walk(source)) {
  const rel = path.relative(source, file);
  const target = path.join(docs, rel);
  await fs.promises.mkdir(path.dirname(target), { recursive: true });
  if (rel === "index.html") {
    const text = await fs.promises.readFile(file, "utf8");
    const stamped = text.replace(
      /((?:src|href)=")((?!https?:)[^"?]+\.(?:js|css|webmanifest|svg))(")/g,
      (_match, before, name, after) => `${before}${name}?v=${stamp}${after}`,
    );
    await fs.promises.writeFile(target, stamped);
  } else if (rel === "sw.js") {
    // Must precede the generic .js branch or the cache version never changes.
    let text = await fs.promises.readFile(file, "utf8");
    text = text.replace(/const VERSION = "[^"]*";/, `const VERSION = "${stamp}";`);
    text = text.replace(
      /const ASSETS = \[[\s\S]*?\];/,
      `const ASSETS = [\n  "./",\n  "./index.html",\n${versionedAssets.map((name) => `  "${name}",`).join("\n")}\n];`,
    );
    await fs.promises.writeFile(target, text);
  } else if (rel.endsWith(".js")) {
    let text = await fs.promises.readFile(file, "utf8");
    // ES module imports inside app.js must be stamped too; otherwise the
    // browser/service worker keeps serving an older cached math.js/wasm.js.
    text = text
      .replace(/(from\s+"\.\/)([^"?]+\.js)(")/g, (_m, before, name, after) => `${before}${name}?v=${stamp}${after}`)
      .replace(/(import\s+"\.\/)([^"?]+\.js)(")/g, (_m, before, name, after) => `${before}${name}?v=${stamp}${after}`);
    if (rel === "app.js") {
      text = text.replace('engine.init("calculator.wasm")', `engine.init("calculator.wasm?v=${stamp}")`);
    }
    await fs.promises.writeFile(target, text);
  } else {
    await fs.promises.copyFile(file, target);
  }
}

let raw = 0, gz = 0, br = 0;
for (const file of await walk(docs)) {
  const stat = await fs.promises.stat(file);
  raw += stat.size;
  if (!compressible.has(path.extname(file))) continue;
  const data = await fs.promises.readFile(file);
  const gzData = zlib.gzipSync(data, { level: 9 });
  const brData = zlib.brotliCompressSync(data, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length,
    },
  });
  await fs.promises.writeFile(`${file}.gz`, gzData);
  await fs.promises.writeFile(`${file}.br`, brData);
  gz += gzData.length;
  br += brData.length;
}

const fmt = (n) => n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`;
console.log(`docs/: ${fmt(raw)} raw, ${fmt(gz)} gzip, ${fmt(br)} brotli`);
