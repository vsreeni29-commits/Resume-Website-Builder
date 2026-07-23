# CompactCV — Product Requirements Document

## Vision

CompactCV separates *what you've done* from *how you present it*:

1. **Master Career Profile** — the permanent source of truth for every career fact:
   contact details, summaries, experience, projects, education, skills,
   certifications and thirteen further section types. Nothing here is ever
   deleted or rewritten to make a resume fit.
2. **Resume Variants** — role-specific presentations of that profile. Each resume
   selects which items appear, orders them, optionally rewords them
   (per-resume overrides) and styles them (template + theme). Immutable
   versions keep every exported state recoverable.

## Non-negotiable product rules (enforced in code)

| Rule | Enforcement |
| --- | --- |
| Never display every profile detail on every resume | selection model defaults are sensible; sections with no items are omitted |
| Never fabricate content | no generative features; the rules-based rewriter only trims/reorders the user's own words and never invents numbers |
| Never silently remove content when fitting | `fitResume` only tightens spacing; everything else is a *suggestion* surfaced in the Overflow panel |
| Body text ≥ 9.5pt | `resolveMetrics` clamps to `MIN_BODY_PT`; theme schema forbids unsafe scales |
| Explain overflow | Overflow panel lists applied adjustments, suggestions and an honest "needs N pages" verdict |
| Preview ≈ PDF | both render the same `ResumeDocument` component with identical page geometry; pagination uses canvas text measurement in both |
| ATS beats decoration | templates use semantic headings, linear DOM order, no skill bars/icons; quality checks flag risky choices |
| Reversible automation | density tightening is reported and revertible; restores save a safety version first |
| Works without AI | all analysis (quality, JD matching, rewriting) is deterministic and rules-based; an LLM provider is a replaceable interface |

## Target users

Freshers, 1–5y professionals, senior ICs, architects, managers/executives,
freelancers, career changers/breakers, academics, and international users
(A4/US Letter, region-aware sensitive fields, date styles).

## Primary user journey

Landing → sign up / sign in / guest → guided onboarding wizard (basics →
target → summary → first experience → skills) → first resume created →
builder with live preview → optional JD analysis with accept/reject
recommendations → automatic fitting with explainable overflow → quality/ATS
checks → preflight → PDF download → duplicate/rename/archive/version later.

## Success criteria

See §23 of the original brief ("Definition of Done") — tracked in README
"Feature checklist". Lint, typecheck, unit/component/integration tests,
production build and Playwright e2e (including a real PDF download asserted
to contain live text) all pass in CI.

## Out of scope for Phase 1–2 (clean extension points instead)

- LLM-backed rewriting (`SuggestionProvider` interface, rules provider ships)
- PDF/DOCX import parsing (JSON/section import ships; parser is a stub point)
- Public share links, collaboration, template marketplace
- Email delivery (verification/reset tokens are generated and stored; SMTP is
  an infrastructure extension point)
