# CompactCV

An intelligent, ATS-friendly resume builder built on one idea: **your career
history is permanent; each resume is a presentation of it.**

- A **Master Career Profile** stores every career detail once — contact info,
  summaries, experience (with structured achievement bullets), projects,
  education, categorised skills, certifications and eleven more section types.
  Nothing is ever silently deleted to make a resume fit.
- **Resume Variants** select, reorder and (optionally) reword that content per
  target role, with their own template, theme, page size and length target.
  Immutable versions keep every state recoverable.

## Feature highlights

- **Guided onboarding wizard** and a full **Master Profile editor** — add, edit,
  duplicate, hide, remove and reorder every item (drag-and-drop *and*
  keyboard/button alternatives), with autosave, visible save status, search
  across profile content and a completion score.
- **Resume builder** with live, deterministic **page-accurate preview** (zoom,
  fit-to-width, actual size, print-margin guides, page count, overflow
  highlighting), per-resume item selection/ordering, wording **overrides that
  never touch the master data** (with one-click "restore master wording"),
  undo/redo and debounced autosave with conflict recovery.
- **Four professional templates** — ATS Classic, Modern Compact (controlled
  two-column), Technical Specialist, Executive — all semantic, linear-reading-
  order, printer-friendly, A4 + US Letter. Controlled customisation only:
  accent colour, font family from an approved list, clamped font/margin/line
  scales, date & bullet styles, header arrangement.
- **Honest automatic fitting**: a pure layout engine tightens spacing within
  safe limits (body text never below 9.5pt), never hides content, and explains
  exactly what prevents a fit with reversible suggestions — including the
  honest verdict that your page target is unrealistic.
- **Explainable quality & ATS checks**: five scores (completeness, readability,
  impact, ATS, relevance) where every point deducted is listed with its cause.
  No claims of guaranteed selection.
- **Job-description tailoring**: paste a JD → strong matches, partial matches,
  missing keywords *with any supporting evidence from your own profile*, and
  genuine gaps. CompactCV never suggests claiming a skill you don't have.
- **Rules-based rewrite suggestions** shown side-by-side with explicit
  accept/reject — an LLM can be plugged in behind the same interface later.
- **True-text PDF export**: server-side Chromium renders the same component as
  the preview; selectable text, embedded font subsets, working links, correct
  metadata, preflight checks and `FirstName_LastName_Role_Resume.pdf` naming.
- **Versions**: immutable snapshots (settings + composed content), restore with
  an automatic safety snapshot first.
- **Data rights**: guest mode, full JSON export, preview-then-commit JSON
  import, and hard account deletion. Resumes are private by default.

## Architecture (short version)

Next.js 15 App Router monolith (UI + JSON API + print route) · PostgreSQL +
Prisma · Tailwind + a small accessible UI kit · TanStack Query ·
react-hook-form + Zod (validation on both sides) · dnd-kit ·
playwright-core + pdf-lib for PDF. The layout engine
(`src/lib/engine`: compose → measure → paginate → fit) is pure and
unit-tested; text measurement is injected (canvas in browsers, calibrated
table in tests). Full details: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md),
[`docs/COMPOSITION-ENGINE.md`](docs/COMPOSITION-ENGINE.md),
[`docs/DATA-MODEL.md`](docs/DATA-MODEL.md), [`docs/API.md`](docs/API.md),
[`docs/PDF-STRATEGY.md`](docs/PDF-STRATEGY.md),
[`docs/SECURITY.md`](docs/SECURITY.md), [`docs/TESTING.md`](docs/TESTING.md),
ADRs in [`docs/adr/`](docs/adr/).

## Local setup

Prerequisites: **Node 20+**, **PostgreSQL 16** (or Docker), and a Chromium
binary for PDF export (see below).

```bash
git clone <repo> && cd Resume-Website-Builder
npm install                        # runs prisma generate

cp .env.example .env               # then edit values (see below)

# Database (either a local PG or docker compose up db)
createdb compactcv                 # plus compactcv_test if you'll run integration tests
npm run db:migrate                 # prisma migrate deploy
npm run db:seed                    # demo account: demo@compactcv.dev / DemoPassword123

npm run dev                        # http://localhost:3000
```

### Environment variables (`.env.example`)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `AUTH_SECRET` | 32+ char secret signing sessions & print tokens (`openssl rand -hex 32`) |
| `APP_URL` | public base URL (used by the PDF renderer to reach the print route) |
| `CHROMIUM_PATH` | optional path to a Chromium/Chrome binary for PDF export |
| `DISABLE_RATE_LIMIT` | set `1` only for local testing |

### Database commands

```bash
npm run db:migrate       # apply committed migrations (deploy)
npm run db:migrate:dev   # create a new migration during development
npm run db:generate      # regenerate the Prisma client
npm run db:seed          # idempotent demo data (realistic fictional profile + resume)
```

## PDF runtime requirements

PDF export runs headless Chromium on the server. Provide it one of two ways:

1. `npx playwright install --with-deps chromium` (what CI and the Docker image do), or
2. point `CHROMIUM_PATH` at an existing Chromium/Chrome binary.

Without it, the app fully works except `POST /api/resumes/:id/export`, which
returns a structured error pointing here.

## Tests & checks

```bash
npm run lint             # ESLint (next/core-web-vitals + strict TS rules)
npm run typecheck        # tsc --noEmit (app + tests)
npm test                 # Vitest: unit + component + integration*
npx playwright test      # e2e: full journey incl. real PDF download
```

\* integration tests need `compactcv_test` (`TEST_DATABASE_URL` overridable)
and self-skip with a warning if PostgreSQL is unreachable. CI
(`.github/workflows/ci.yml`) runs all of the above against PostgreSQL 16.

## Deployment

**Docker (recommended):**

```bash
AUTH_SECRET=$(openssl rand -hex 32) docker compose up --build
# app on :3000, PostgreSQL on :5432; migrations run on container boot
```

**Any Node host:** `npm ci && npm run build && npm run db:migrate && npm start`
with the env vars above, a managed PostgreSQL, TLS at the edge, and Chromium
available per "PDF runtime requirements".

## Static edition (free GitHub Pages hosting)

The same codebase also builds a **local-only static edition**: your data stays
in the browser (localStorage with JSON backup), analysis runs client-side and
PDFs come from the browser's own Save-as-PDF — no server or database at all.
`npm run build:static` produces `out/`; `.github/workflows/deploy-pages.yml`
publishes it to GitHub Pages (enable Settings → Pages → Source: GitHub
Actions). Details and trade-offs: [`docs/STATIC-EDITION.md`](docs/STATIC-EDITION.md).

## Android app (Trusted Web Activity)

CompactCV is installable as a PWA out of the box (manifest, maskable icons,
offline service worker), and ships TWA support for a real Play-Store APK:
the `/.well-known/assetlinks.json` endpoint (configured via
`ANDROID_PACKAGE_NAME` / `ANDROID_CERT_SHA256`) plus a Bubblewrap config
template in `android/`. The APK is generated **after** the website is deployed
— full step-by-step guide: [`docs/ANDROID-TWA.md`](docs/ANDROID-TWA.md).

## Known limitations

- Preview↔PDF parity relies on metrics-stable system font stacks; exotic
  locally-installed fonts could shift wraps slightly (a 1.5% capacity margin
  absorbs normal drift).
- The Modern Compact sidebar renders on page 1; sidebar overflow is detected
  and reported rather than flowed to page 2.
- Email verification/reset tokens are generated and stored, but SMTP delivery
  is an infrastructure extension point (dev mode surfaces tokens).
- PDF/DOCX *import* is an extension point (JSON import ships); parsing
  uploads requires adding file validation + malware scanning first.
- Rate limiting is in-memory (single instance); swap for Redis when scaling out.
- Golden-file PDF visual regression is documented but not yet wired into CI.

## Roadmap (Phase 3 seams already in place)

LLM-backed `SuggestionProvider` · PDF/DOCX import behind the preview-commit
flow · public share links with explicit opt-in · reviewer comments ·
additional regional formats · export queue for high volume.
