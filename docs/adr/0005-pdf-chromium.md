# ADR-0005: Server-side Chromium print route for PDF export

**Status**: accepted

## Context
Requirements: selectable text, embedded fonts, working links, exact page
sizes, preview parity, preflight, consistent output across environments.
Alternatives: client `window.print()` (inconsistent, no control), PDF
libraries composing text primitives (react-pdf/pdfkit — a second layout
implementation that would inevitably diverge from the preview), image
capture (explicitly forbidden).

## Decision
Headless Chromium (`playwright-core`) prints the dedicated
`/print/resume/[id]` route — the same React component and pagination as the
preview — authenticated by a 2-minute signed token. `pdf-lib` post-processes
metadata and page count. Preflight runs before every render and blocks hard
errors. Binary resolution: `CHROMIUM_PATH` env → Playwright's managed
browser; Docker/CI install it explicitly.

## Consequences
- One layout implementation; preview parity by construction.
- Chromium is a real runtime dependency — documented in README, baked into
  the Docker image, exercised in CI e2e (download asserted to be `%PDF-`).
- Rendering is synchronous within the request (~2–4 s); a queue is the
  documented path if export volume grows.
