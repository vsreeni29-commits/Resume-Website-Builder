# Static edition (GitHub Pages)

A second build target of the same codebase: a **local-only** CompactCV that
runs entirely in the visitor's browser, hostable on any static host —
including free GitHub Pages — and wrappable as an Android TWA.

## How it works

- Every screen calls the same `api()` client. With `NEXT_PUBLIC_STATIC_MODE=1`
  the call is served by `src/lib/local/local-api.ts` — a localStorage-backed
  implementation of the same REST surface — instead of the network.
- All analysis already lives in pure isomorphic modules (layout engine,
  quality checks, JD matching, preflight, rewrite rules), so it simply runs
  in the browser.
- Dynamic server routes are replaced by static-safe query-param routes:
  `/resumes/[id]` → `/builder?id=…`, `/print/resume/[id]` → `/print-view?id=…`
  (the `resumeHref`/`printHref` helpers in `src/lib/nav.ts` pick per edition).
- PDF export: the Export dialog runs the same preflight, then opens the print
  view where the browser's **Save as PDF** (the same Chromium print engine the
  server edition drives headlessly) produces a selectable-text PDF.
- `scripts/build-static.mjs` temporarily sets aside the server-only route
  groups (`src/app/api`, `src/app/print`, `src/app/resumes`), builds with
  `output: "export"` + `basePath`, restores them, and drops `.nojekyll`.

## Trade-offs vs. the full edition

| | Full edition | Static edition |
| --- | --- | --- |
| Accounts / multi-device sync | ✔ | ✖ — one browser profile per device |
| Data location | PostgreSQL | localStorage (`compactcv:v1`), ~5 MB budget |
| Backup | JSON export/import | same JSON export/import (Settings) |
| PDF | one-click server render | print view + browser Save-as-PDF |
| Sharing/versioning | server versions | versions stored locally |
| Privacy | server-side controls | nothing ever leaves the device |

Clearing browser site data deletes everything — export a JSON backup from
Settings periodically.

## Deploying to GitHub Pages

1. Merge to `main` (the workflow triggers on pushes to `main`, or run it
   manually via *Actions → Deploy static edition to GitHub Pages*).
2. Repo **Settings → Pages → Source: “GitHub Actions”** (one-time).
3. The workflow (`.github/workflows/deploy-pages.yml`) computes the base path
   from the repo name automatically and publishes `out/`.
4. Your URL: `https://<user>.github.io/<repo>/`.

Local build: `npm run build:static -- --base-path /Resume-Website-Builder`
then serve `out/` with any static file server.

## APK from the Pages URL

Follow `docs/ANDROID-TWA.md` with `https://<user>.github.io/<repo>/manifest.webmanifest`.
One caveat specific to project pages: Digital Asset Links must live at the
**origin root** — `https://<user>.github.io/.well-known/assetlinks.json` — which
belongs to your `<user>.github.io` repository, not this one. Options:

- create a `<user>.github.io` repo containing just
  `.well-known/assetlinks.json` (content per the TWA guide), or
- skip verification and accept a small URL bar inside the app (fine for
  personal use).
