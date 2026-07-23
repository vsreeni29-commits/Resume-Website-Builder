#!/usr/bin/env node
/**
 * Builds the static, local-only GitHub Pages edition.
 *
 * Server-only route groups (API handlers, the token-authenticated print
 * route, the dynamic /resumes/[id] path) can't exist in a static export, so
 * they are temporarily moved aside for the build and always restored after.
 * The UI covers them via localStorage-backed /builder and /print-view routes
 * (NEXT_PUBLIC_STATIC_MODE=1).
 *
 * Usage:  node scripts/build-static.mjs [--base-path /repo-name]
 * Output: out/  (upload to any static host; workflow: deploy-pages.yml)
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const stash = path.join(root, ".static-excluded");
const EXCLUDED = ["src/app/api", "src/app/print", "src/app/resumes"];

const baseArgIdx = process.argv.indexOf("--base-path");
const basePath = baseArgIdx >= 0 ? process.argv[baseArgIdx + 1] ?? "" : process.env.BASE_PATH ?? "";
if (basePath && !basePath.startsWith("/")) {
  console.error(`--base-path must start with "/" (got "${basePath}")`);
  process.exit(1);
}

const moved = [];
function stashDirs() {
  rmSync(stash, { recursive: true, force: true });
  mkdirSync(stash, { recursive: true });
  for (const rel of EXCLUDED) {
    const from = path.join(root, rel);
    if (!existsSync(from)) continue;
    const to = path.join(stash, rel.replaceAll("/", "__"));
    renameSync(from, to);
    moved.push([from, to]);
  }
}
function restoreDirs() {
  for (const [from, to] of moved) {
    if (existsSync(to)) renameSync(to, from);
  }
  rmSync(stash, { recursive: true, force: true });
}

stashDirs();
try {
  // A stale server-build cache confuses the export; start clean.
  rmSync(path.join(root, ".next"), { recursive: true, force: true });
  execSync("npx next build", {
    stdio: "inherit",
    env: {
      ...process.env,
      STATIC_EXPORT: "1",
      BASE_PATH: basePath,
      NEXT_PUBLIC_STATIC_MODE: "1",
      NEXT_PUBLIC_BASE_PATH: basePath,
    },
  });
  // GitHub Pages runs Jekyll by default, which drops _next/*.
  writeFileSync(path.join(root, "out", ".nojekyll"), "");

  // The manifest is a static file (public/manifest.webmanifest) with root
  // paths; inject the basePath into its internal URLs so PWA/TWA installers
  // resolve icons and start_url correctly under the Pages sub-path.
  if (basePath) {
    const manifestPath = path.join(root, "out", "manifest.webmanifest");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    manifest.id = `${basePath}/`;
    manifest.start_url = `${basePath}/`;
    manifest.scope = `${basePath}/`;
    manifest.icons = manifest.icons.map((icon) => ({ ...icon, src: `${basePath}${icon.src}` }));
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  }
  console.log(`\nStatic edition built to out/ (basePath: "${basePath || "/"}")`);
} finally {
  restoreDirs();
}
