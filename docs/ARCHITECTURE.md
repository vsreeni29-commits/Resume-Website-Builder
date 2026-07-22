# Architecture

## Stack

- **Next.js 15 (App Router) + React 19 + TypeScript (strict)** — one deployable
  unit for UI and API route handlers.
- **PostgreSQL + Prisma 6** — persistence; migrations in `prisma/migrations`.
- **Tailwind CSS** — design tokens; small hand-rolled accessible UI kit
  (`src/components/ui`) instead of a heavy component library.
- **TanStack Query** — client server-state (profile, resumes, analyses).
- **react-hook-form + Zod** — forms and validation; every API request body is
  Zod-validated server-side.
- **dnd-kit** — drag-and-drop with keyboard sensors; move up/down buttons are
  always present as the accessible alternative.
- **playwright-core + Chromium** — server-side PDF rendering; **pdf-lib** for
  metadata + page-count post-processing.

## Layering (dependency direction →)

```
UI (app/, components/)  →  API routes (app/api/)  →  services (lib/profile, lib/resume)
        ↘                                                    ↘
          lib/engine, lib/quality, lib/jd, lib/ai   →   lib/schemas (Zod, shared types)
                                                             ↘
                                                        lib/db (Prisma)
```

- `lib/engine` (compose → measure → paginate → fit) is **pure and isomorphic**:
  no DB, no DOM requirements (text measurement is injected), fully unit-tested.
- `lib/pdf` renders the dedicated `/print/resume/[id]` route with headless
  Chromium and is independently testable via `renderPdf(url, …)`.
- Profile data, resume selection, layout and PDF concerns never mix: compose
  reads profile+selection, layout reads composed output, PDF reads layout HTML.

## Information architecture / pages

- `/` landing · `/templates` gallery · `/signin` `/signup` auth · `/onboarding` wizard
- `/dashboard` resume cards (name, role, template, updated, page count, actions)
- `/profile` Master Profile editor (left nav, search, per-section editors)
- `/resumes/[id]` builder — desktop: panel column (Content / Design / Job match /
  Quality / Overflow / Versions) + live preview column; mobile: Editor/Preview tabs
- `/print/resume/[id]` print-only document (session or signed-token access)
- `/settings` account, data export/import, deletion
- Error / empty / loading states throughout (`error.tsx`, `not-found.tsx`, skeletons)

## Component hierarchy (builder)

```
ResumeBuilderPage (state: config + undo/redo + autosave)
├── AppHeader
├── Tabs → ContentPanel | DesignPanel | JobMatchPanel | QualityPanel | OverflowPanel | VersionsPanel
├── ResumePreview (zoom/fit modes, page overlays)
│   └── ResumeDocument (shared with print route)
│       └── Block (docHeader | sectionHeading | itemHead | bullet | inlineRow | summary)
├── OverrideDialog (master vs. resume wording, suggestion accept/reject)
└── ExportDialog (preflight report + download)
```

## State & concurrency model

- Server is canonical. Editors hold a local working copy, apply optimistic
  updates, and autosave (800–900 ms debounce) with the row's `version` number.
- Every mutating query is `updateMany(... where version = X) → count`, so a
  concurrent edit yields **409**; clients refetch and tell the user instead of
  silently losing either edit.
- Builder keeps undo/redo stacks (max 100 states) over the whole resume config;
  Ctrl+Z / Ctrl+Shift+Z / Ctrl+E shortcuts.

## Live preview & pagination parity

Deterministic pipeline (no timeouts):
`composeResume` → `flattenToBlocks(measure)` → `paginate` → page-grouped render.

Both the in-app preview and the print route run this pipeline **in the browser
with a canvas text measurer**, so heights reflect real glyph metrics. The PDF
renderer waits for `[data-print-ready="true"]` — a readiness signal set after
fonts resolve and pagination completes — never an arbitrary sleep. Server-side
estimates (dashboard cards, quality endpoint) use a calibrated character-width
table, which is the same code path with a different injected measurer.

## Deployment

Container-ready (`Dockerfile`, `docker-compose.yml`); environment-based config
(`.env.example`); CI (GitHub Actions) runs lint, typecheck, unit+integration
tests, build and Playwright e2e against PostgreSQL 16 services.
