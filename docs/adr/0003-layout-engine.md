# ADR-0003: Injectable-measurement layout engine paginating in the client

**Status**: accepted

## Context
The brief demands deterministic layout (no timeout hacks), a live preview
with real page boundaries, hard break rules (no orphaned headings/bullets, a
9.5pt floor, nothing silently hidden), and a PDF that matches the preview.
Options considered: (a) let Chromium paginate free-flowing HTML and accept
preview divergence; (b) measure a hidden DOM render per keystroke; (c) a pure
engine with injected text measurement.

## Decision
Option (c): `compose → flatten(measure) → paginate → fit` as pure functions.
Text measurement is a function parameter — a calibrated character-width table
in Node/tests, a cached canvas measurer in browsers. Both the preview and the
print route run the pipeline client-side with canvas measurement and render
the same page-grouped `ResumeDocument`; the PDF renderer waits on a
deterministic `[data-print-ready]` signal.

## Consequences
- Break rules and the overflow-resolution order are unit-testable without a
  browser; pagination is reproducible.
- Preview and PDF share geometry exactly (same component, same pt-sized page
  containers, one printed page per container).
- Minor estimate drift vs. real glyphs is absorbed by a 1.5% capacity margin;
  font stacks are restricted to metrics-stable system families (documented
  limitation for exotic user fonts).
