# PDF rendering strategy

## Requirements → approach

Selectable/searchable text, embedded fonts, working hyperlinks, exact A4/Letter
geometry, preview parity, no screenshots ⇒ **server-side headless Chromium**
(`playwright-core`) printing a dedicated route, post-processed with `pdf-lib`.

## Flow

```
POST /api/resumes/{id}/export
  1. ownership check + rate limit (6/min)
  2. runPreflight()  → 422 with structured issues on hard errors
  3. mint print token (HS256, aud=print, 2-minute expiry, resume+user bound)
  4. Chromium: goto  APP_URL/print/resume/{id}?token=…
       wait for  [data-print-ready="true"]   (fonts loaded + pagination done — no sleeps)
       page.pdf({ format, preferCSSPageSize, printBackground, margin: 0 })
  5. pdf-lib: set Title/Author/Producer metadata, count pages
  6. ExportJob row updated (status, pageCount, error) — no content stored
  7. attachment: FirstName_LastName_TargetRole_Resume.pdf
```

## Preview ↔ PDF parity

The print route renders the **same `ResumeDocument` component** as the live
preview, with identical page-sized containers (CSS `pt` units), identical
canvas-measured pagination and `break-after: page` per page container.
`@page { size: …; margin: 0 }` + `preferCSSPageSize` make Chromium emit one
PDF page per rendered page div. Fonts are metrics-stable system stacks
(Helvetica/Arial/Liberation Sans, Georgia/Liberation Serif); Chromium embeds
used glyphs as subsets.

## Preflight checks (before every export)

Missing name, empty document, empty-but-visible sections, invalid links
(non-http(s)), control characters that break text extraction, overflow vs.
page limit (warning — the PDF includes all pages rather than cutting
content). Hard errors block export with actionable messages.

## Runtime requirements

A Chromium binary, resolved in order: `CHROMIUM_PATH` env → playwright's
managed browser. The Docker image installs it via
`npx playwright install --with-deps chromium`. CI does the same. Target
render time is well under 10 s (measured ~2–4 s per export in e2e).

## Failure handling

Render failures mark the ExportJob `failed` (truncated error, no PII), log
server-side and return a structured 500 pointing at the README's
"PDF runtime requirements" section.
