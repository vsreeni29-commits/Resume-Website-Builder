# Data model

## ER overview

```mermaid
erDiagram
    User ||--o{ Session : has
    User ||--o{ VerificationToken : has
    User ||--|| MasterProfile : owns
    User ||--o{ Resume : owns
    User ||--o{ ExportJob : records
    User ||--o{ AuditEvent : records

    MasterProfile ||--o{ SummaryVariant : contains
    MasterProfile ||--o{ WorkExperience : contains
    MasterProfile ||--o{ Project : contains
    MasterProfile ||--o{ Education : contains
    MasterProfile ||--o{ SkillCategory : contains
    MasterProfile ||--o{ Certification : contains
    MasterProfile ||--o{ Award : contains
    MasterProfile ||--o{ Publication : contains
    MasterProfile ||--o{ Patent : contains
    MasterProfile ||--o{ VolunteerExperience : contains
    MasterProfile ||--o{ Language : contains
    MasterProfile ||--o{ Course : contains
    MasterProfile ||--o{ Membership : contains
    MasterProfile ||--o{ CareerBreak : contains
    MasterProfile ||--o{ CustomSection : contains
    MasterProfile ||--o{ Resume : feeds

    Resume ||--o{ ResumeVersion : snapshots
    Resume ||--o{ JobDescription : analyses
    Resume ||--o{ ExportJob : produces
```

## Key decisions

- **Uniform section rows.** Every repeatable profile section table shares one
  physical shape: `id (uuid)`, `profileId`, `sortOrder`, `hidden`, `version`,
  `data (jsonb)`, timestamps. `data` is validated by a section-specific Zod
  schema at the API boundary (`src/lib/schemas/sections.ts`), and the section
  registry (`src/lib/sections/registry.ts`) drives one generic CRUD API and one
  generic editor for all fifteen section types. See ADR-0002.
- **Embedded bullet collections.** `ExperienceAchievement`, `Skill` and
  `CustomSectionItem` live inside their parent row's `data` payload with their
  own stable ids — they are edited, hidden and referenced (selections /
  overrides) atomically with the parent.
- **Resume presentation as JSON columns.** `sections` (ResumeSectionConfiguration),
  `selections` (ResumeItemSelection), `overrides` (ResumeContentOverride) and
  `theme` (ResumeTheme) are JSON columns on `Resume`, guarded by a single
  optimistic-concurrency `version`. Overrides are keyed by stable item id +
  field path, so reordering or re-editing the profile never breaks them.
- **Immutable versions.** `ResumeVersion.snapshot` stores both the resume
  config *and* the fully composed content, so a version remains readable and
  restorable even after the Master Profile changes or items are deleted.
- **Ownership.** Every server operation resolves rows through the session
  user's id (`getOwnedResume`, `profileId` scoping). Missing/foreign rows
  return 404 (never 403) to avoid IDOR probing.
- **Deletion model.** Account deletion cascades through FKs (profiles,
  sections, resumes, versions, sessions, audit). Soft-deletion is intentionally
  not used: recoverability is provided by explicit ResumeVersions and profile
  `hidden` flags, which map to real user intent.

## Concurrency & ordering

- `version Int` on MasterProfile, every section row and Resume; all updates go
  through `updateMany({ where: { …, version } })` and return 409 on conflict.
- `sortOrder Int` everywhere ordering matters; reorder endpoints rewrite the
  full order transactionally from an exact id permutation.
