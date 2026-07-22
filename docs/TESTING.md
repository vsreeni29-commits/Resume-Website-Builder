# Testing strategy

## Layers

| Layer | Tool | Location | Needs |
| --- | --- | --- | --- |
| Unit (engine, quality, JD, schemas, filenames, dates) | Vitest | `tests/unit` | nothing |
| Component (UI kit accessibility & behaviour) | Vitest + Testing Library (jsdom) | `tests/component` | nothing |
| Integration (persistence, ownership, concurrency, cascade) | Vitest + Prisma | `tests/integration` | PostgreSQL (`compactcv_test`) |
| End-to-end (register → build → analyse → version → PDF) | Playwright | `tests/e2e` | PostgreSQL + Chromium |

`tests/integration/global-setup.ts` applies migrations to the test database
and self-skips (with a warning) when PostgreSQL is unreachable; CI always
provides it. E2e boots the dev server itself (`playwright.config.ts`).

## What the suites guarantee

**Unit** — date parsing/formatting/gap detection; filename sanitisation;
deterministic line counting; pagination break rules (heading keep-with-next,
no orphaned/widowed bullets, nothing ever dropped, over-tall blocks placed,
sidebar overflow); overflow resolution order + 9.5pt floor + margin clamps;
compose semantics (hidden items, per-resume exclusion/order, overrides that
never mutate master data, private-field exclusion, date styles, stable ids);
relevance scoring + duplicate detection; quality checks with score↔factor
consistency; JD extraction (required vs. preferred zones, seniority, years)
and matching that never fabricates evidence; schema clamps (safe URLs,
template ids, theme limits, password policy).

**Integration** — profile creation/loading; IDOR-safe ownership (404 for
foreign user); optimistic concurrency (second writer with a stale version
loses, count=0); version snapshot restore; duplication copying
selections/overrides; account-deletion cascade.

**E2e** — the full journey: register → onboarding wizard → builder; live
preview with page badges; section reordering via accessible buttons; template
switch reflected in the document; JD paste + analysis; version save, rename,
confirm-restore; export preflight; **real PDF download asserted to start with
`%PDF-` and carry the `FirstName_LastName_Role_Resume.pdf` name** (proves
server-side Chromium rendering, not a screenshot).

## PDF/visual regression (extension point)

The print route is deterministic per font environment, so golden-file visual
regression (A4/Letter, 1–2 pages, long names/URLs, special characters,
page-break edge cases) can be added with Playwright screenshot snapshots of
`/print/resume/[id]` and `pdftotext`-based extraction-order checks. Not yet
wired into CI; the deterministic pagination unit tests cover the break-rule
edge cases in the meantime.

## Running

```bash
npm test                  # unit + component + integration (skips DB suite without PG)
npm run test:unit
npm run test:integration  # TEST_DATABASE_URL=postgresql://…/compactcv_test
npx playwright test       # e2e (CHROMIUM_PATH=/path/to/chromium to reuse a system browser)
```
