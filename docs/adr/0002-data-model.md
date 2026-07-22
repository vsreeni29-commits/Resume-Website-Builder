# ADR-0002: Uniform section tables with typed-at-the-edge JSON payloads

**Status**: accepted

## Context
The Master Profile spans 15+ repeatable section types (experience, projects,
education, skills, certifications, awards, publications, patents, volunteer,
languages, courses, memberships, career breaks, custom, summary variants),
each with 5–25 fields, several with embedded bullet collections. Fully
normalised columns would mean ~40 tables and 15 near-identical CRUD surfaces.

## Decision
Every section is its own table (matching the brief's entity list and keeping
per-type FKs/cascades), but with a **uniform physical shape**:
`id uuid / profileId / sortOrder / hidden / version / data jsonb / timestamps`.
`data` is validated by a section-specific Zod schema at the API boundary; a
single registry drives one generic CRUD API, one generic editor, and typed
access everywhere. Embedded collections (achievements, skills, custom items)
live inside `data` with their own stable ids.

Resume presentation state (section config, item selections, wording
overrides, theme) lives in JSON columns on `Resume`, guarded by one
optimistic-concurrency version — a resume is edited as a unit, and a single
version number prevents lost updates across all of it.

## Consequences
- Adding a section type = one Prisma model + one Zod schema + one registry
  entry (+ field spec for the editor). No new endpoints or components.
- No SQL-level queries into section payloads — acceptable: all reads are
  per-profile, and analysis runs in application code.
- ResumeVersion snapshots store config + composed content, so history remains
  readable even if payload schemas evolve (schemas parse with defaults).
