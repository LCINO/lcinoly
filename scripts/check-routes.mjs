#!/usr/bin/env node
// Scans src/routes for potential duplicate/conflicting route paths.
// Maps filenames to route IDs following TanStack Router conventions:
//   - dots become slashes
//   - `index` segment becomes the parent path (leaf)
//   - underscore-prefixed segments (layouts) are kept in the route ID
// Exits non-zero on conflict, printing conflicting files.

import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = new URL("../src/routes/", import.meta.url).pathname;

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const s = statSync(full);
    if (s.isDirectory()) out.push(...walk(full));
    else if (/\.(tsx?|jsx?)$/.test(entry) && !entry.endsWith(".test.tsx") && !entry.endsWith(".test.ts")) {
      out.push(full);
    }
  }
  return out;
}

function fileToRouteId(file) {
  const rel = relative(ROOT, file).replace(/\\/g, "/").replace(/\.(tsx?|jsx?)$/, "");
  if (rel === "__root") return null;
  if (rel.startsWith("__tests__/") || rel.startsWith("api/")) return null;
  // Combine folder + dot segments
  const segments = rel.split("/").flatMap((p) => p.split("."));
  const cleaned = [];
  for (const seg of segments) {
    if (seg === "index") continue;
    cleaned.push(seg);
  }
  return "/" + cleaned.join("/");
}

const files = walk(ROOT);
const map = new Map();
for (const f of files) {
  const id = fileToRouteId(f);
  if (id == null) continue;
  const rel = relative(ROOT, f);
  if (!map.has(id)) map.set(id, []);
  map.get(id).push(rel);
}

let conflicts = 0;
for (const [id, arr] of map) {
  if (arr.length > 1) {
    conflicts++;
    console.error(`\n[route-check] Duplicate route path "${id}":`);
    for (const a of arr) console.error(`  - src/routes/${a}`);
  }
}

if (conflicts > 0) {
  console.error(`\n[route-check] Failed: ${conflicts} conflicting route path(s).`);
  process.exit(1);
}
console.log(`[route-check] OK — ${map.size} unique route paths.`);
