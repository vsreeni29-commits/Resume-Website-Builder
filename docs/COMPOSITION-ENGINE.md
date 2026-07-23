# Resume composition & layout engine

Pure, deterministic pipeline in `src/lib/engine`. No DOM or DB dependencies —
text measurement is injected, so the same code runs in tests (character-width
table), the browser preview and the print route (canvas measurement).

## Pipeline

```
FullProfile + ResumeConfig
        │  composeResume()            — selection, ordering, overrides, date formatting
        ▼
ComposedResume (header, summary, sections → uniform ComposedItems)
        │  flattenToBlocks(measure)   — measurable blocks with break constraints
        ▼
LayoutBlock[] (main + sidebar)
        │  paginate()                 — page assignment honouring break rules
        ▼
LayoutResult (pages, overflow, sidebar overflow)
        │  fitResume()                — overflow resolution + suggestions
        ▼
FitResult (layout, effectiveDensity, appliedAdjustments, suggestions)
```

## Inputs

Target role, region, template (incl. two-column flag + main column fraction),
selected/ordered/overridden items, page size (A4 595.28×841.89pt / Letter
612×792pt), page-count target, density (comfortable/compact/ultra), theme
(accent, font family, font scale 0.95–1.1, margin scale 0.75–1.25, line
spacing 1.15–1.6, date style, bullet style, header arrangement).

## Content priority

`scoreExperience` / `scoreProject` (0–100, explainable factors):
keyword match vs. target keywords (35–45%), recency with ~10-year decay
(25%), quantified impact (20–30%), user-marked importance (20%). Used to
rank "prioritise" / "consider excluding" recommendations and JD matching —
never to hide anything automatically. `findDuplicateContent` flags ≥70%
token-overlap bullet pairs.

## Break rules (hard guarantees, unit-tested)

- A section heading is never separated from its first following block.
- An item head keeps ≥1 bullet with it (no orphaned item headings).
- A lone final bullet is never stranded at a page top — its predecessor moves
  with it (no widowed bullets).
- Blocks taller than a page are still placed — content is **never dropped**.
- Body font never resolves below **9.5pt** (`MIN_BODY_PT` clamp).
- A 1.5% capacity safety factor absorbs estimate-vs-render drift.

## Overflow resolution order (`fitResume`)

1–3. Auto-apply progressively tighter safe spacing (comfortable → compact →
ultra), each step reported as a reversible adjustment. Then, if still over:
4. Suggest shortening bullets that wrap to 3+ lines (targets identified).
5. Lower-priority content flows to the next page (pagination — nothing hidden).
6. Suggest excluding specific low-priority overflowing items (one click in the
   Overflow panel; stays in the Master Profile).
7. Report honestly that the selected page count is unrealistic, with the real
   page count and an "accept N-page layout" action.

Sidebar overflow (two-column template) is measured separately and reported
with template-switch guidance.

## Determinism

Same inputs + same measurer ⇒ identical output. The browser measurer is
canvas-based (cached, font-stack keyed), deterministic for a given font
environment. No timeouts anywhere; the print route signals readiness via a
DOM attribute once `document.fonts.ready` resolves and pagination completes.
