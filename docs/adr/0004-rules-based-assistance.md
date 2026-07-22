# ADR-0004: Rules-based analysis first; AI behind a replaceable interface

**Status**: accepted

## Context
The brief requires quality checks, JD tailoring and rewrite suggestions that
(1) work without AI, (2) never fabricate skills/metrics, (3) are explainable,
and (4) leave the user in control (side-by-side diff, explicit accept/reject).

## Decision
All shipped analysis is deterministic and rules-based:
- Quality: ~20 checks, each carrying the exact score deduction it causes, so
  every category score is reproducible from its factor list (tested).
- JD analysis: dictionary + zone-based extraction (required vs. preferred),
  profile matching that only ever cites the user's own content as evidence,
  and "genuine gap" honesty when none exists.
- Rewriting: `SuggestionProvider` interface; the shipped `rulesBasedProvider`
  removes weak openers/filler/first-person and *asks* for truthful metrics
  rather than inventing them. An LLM provider can be registered behind the
  same interface later; the accept/reject UI contract lives in the caller.

## Consequences
- Zero external dependencies or per-request cost; fully unit-testable.
- Suggestions are conservative — a deliberate trade-off favouring trust.
- The provider seam is the single Phase-3 integration point for an LLM.
