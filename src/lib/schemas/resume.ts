import { z } from "zod";

export const SECTION_KEYS = [
  "summary",
  "experience",
  "projects",
  "education",
  "skills",
  "certifications",
  "awards",
  "publications",
  "patents",
  "volunteering",
  "languages",
  "courses",
  "memberships",
  "careerBreaks",
  "custom",
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const pageSizeSchema = z.enum(["A4", "LETTER"]);
export type PageSize = z.infer<typeof pageSizeSchema>;

export const densitySchema = z.enum(["comfortable", "compact", "ultra"]);
export type Density = z.infer<typeof densitySchema>;

export const TEMPLATE_IDS = ["ats-classic", "modern-compact", "technical", "executive"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

/** Approved font families. Stacks resolve to widely-available metrics-stable fonts. */
export const FONT_FAMILIES = ["sans", "serif", "mixed"] as const;

export const themeSchema = z.object({
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#1d4ed8"),
  fontFamily: z.enum(FONT_FAMILIES).default("sans"),
  /** Multiplier on the density's base body size; clamped to safe limits. */
  fontScale: z.number().min(0.95).max(1.1).default(1),
  /** Multiplier on base page margins; clamped to safe limits. */
  marginScale: z.number().min(0.75).max(1.25).default(1),
  lineSpacing: z.number().min(1.15).max(1.6).default(1.4),
  dateStyle: z.enum(["MMM YYYY", "MM/YYYY", "YYYY"]).default("MMM YYYY"),
  bulletStyle: z.enum(["disc", "dash"]).default("disc"),
  headerArrangement: z.enum(["left", "center"]).default("left"),
});
export type ResumeTheme = z.infer<typeof themeSchema>;

export const sectionConfigSchema = z.object({
  key: z.enum(SECTION_KEYS),
  visible: z.boolean().default(true),
  sortOrder: z.number().int().min(0),
  customTitle: z.string().trim().max(80).default(""),
});
export type SectionConfig = z.infer<typeof sectionConfigSchema>;

/**
 * Per-item selection. Items default to included (unless hidden on the master
 * profile); explicit exclusions and per-resume ordering are stored here keyed
 * by the item's stable id, so reordering the profile never breaks a resume.
 */
export const itemSelectionSchema = z.object({
  included: z.boolean().default(true),
  sortOrder: z.number().int().nullable().default(null),
});
export const selectionsSchema = z
  .record(z.string(), z.record(z.string(), itemSelectionSchema))
  .default({});
export type Selections = z.infer<typeof selectionsSchema>;

/** Resume-specific wording: { [itemId]: { [fieldPath]: overriddenText } }. */
export const overridesSchema = z
  .record(z.string(), z.record(z.string(), z.string().max(4000)))
  .default({});
export type Overrides = z.infer<typeof overridesSchema>;

export const resumeSettingsSchema = z.object({
  name: z.string().trim().min(1).max(120),
  targetRole: z.string().trim().max(120).default(""),
  region: z.string().trim().max(60).default("international"),
  templateId: z.enum(TEMPLATE_IDS).default("ats-classic"),
  pageSize: pageSizeSchema.default("A4"),
  density: densitySchema.default("comfortable"),
  pageLimit: z.number().int().min(1).max(6).default(1),
  sections: z.array(sectionConfigSchema).default([]),
  selections: selectionsSchema,
  overrides: overridesSchema,
  theme: themeSchema.partial().default({}),
});

export const resumeUpdateSchema = resumeSettingsSchema.partial().extend({
  version: z.number().int().min(1),
  status: z.enum(["active", "archived"]).optional(),
});

export const DEFAULT_SECTION_ORDER: SectionConfig[] = SECTION_KEYS.map((key, i) => ({
  key,
  visible: !["patents", "memberships", "careerBreaks", "custom"].includes(key),
  sortOrder: i,
  customTitle: "",
}));
