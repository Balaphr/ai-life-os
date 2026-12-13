// Copies browser-only vendor assets (PDF.js worker) into /public so they can be
// loaded at runtime without bundler interference.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const publicVendor = resolve(root, "public/vendor");

const copies = [
  ["node_modules/pdfjs-dist/build/pdf.worker.min.mjs", "pdf.worker.min.mjs"],
];

mkdirSync(publicVendor, { recursive: true });
for (const [from, to] of copies) {
  const src = resolve(root, from);
  if (!existsSync(src)) {
    console.warn(`[copy-assets] missing ${from}`);
    continue;
  }
  copyFileSync(src, resolve(publicVendor, to));
  console.log(`[copy-assets] copied ${to}`);
}
