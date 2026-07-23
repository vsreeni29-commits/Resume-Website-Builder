import type { z } from "zod";
import {
  awardDataSchema,
  careerBreakDataSchema,
  certificationDataSchema,
  courseDataSchema,
  customSectionDataSchema,
  educationDataSchema,
  languageDataSchema,
  membershipDataSchema,
  patentDataSchema,
  projectDataSchema,
  publicationDataSchema,
  skillCategoryDataSchema,
  summaryVariantDataSchema,
  volunteerDataSchema,
  workExperienceDataSchema,
} from "@/lib/schemas/sections";

/**
 * Registry of every repeatable master-profile section: URL key → Prisma model
 * (camelCase delegate name), Zod payload schema and display metadata. The
 * generic section CRUD API and the profile editor are both driven by this map.
 */
export const SECTION_REGISTRY = {
  summaryVariants: {
    model: "summaryVariant",
    title: "Summary variants",
    itemNoun: "summary variant",
    schema: summaryVariantDataSchema,
  },
  experience: {
    model: "workExperience",
    title: "Work experience",
    itemNoun: "position",
    schema: workExperienceDataSchema,
  },
  projects: { model: "project", title: "Projects", itemNoun: "project", schema: projectDataSchema },
  education: {
    model: "education",
    title: "Education",
    itemNoun: "education entry",
    schema: educationDataSchema,
  },
  skills: {
    model: "skillCategory",
    title: "Skills",
    itemNoun: "skill category",
    schema: skillCategoryDataSchema,
  },
  certifications: {
    model: "certification",
    title: "Certifications & licences",
    itemNoun: "certification",
    schema: certificationDataSchema,
  },
  awards: { model: "award", title: "Awards", itemNoun: "award", schema: awardDataSchema },
  publications: {
    model: "publication",
    title: "Publications",
    itemNoun: "publication",
    schema: publicationDataSchema,
  },
  patents: { model: "patent", title: "Patents", itemNoun: "patent", schema: patentDataSchema },
  volunteering: {
    model: "volunteerExperience",
    title: "Volunteer experience",
    itemNoun: "volunteer role",
    schema: volunteerDataSchema,
  },
  languages: { model: "language", title: "Languages", itemNoun: "language", schema: languageDataSchema },
  courses: { model: "course", title: "Courses & training", itemNoun: "course", schema: courseDataSchema },
  memberships: {
    model: "membership",
    title: "Professional memberships",
    itemNoun: "membership",
    schema: membershipDataSchema,
  },
  careerBreaks: {
    model: "careerBreak",
    title: "Career breaks",
    itemNoun: "career break",
    schema: careerBreakDataSchema,
  },
  custom: {
    model: "customSection",
    title: "Custom sections",
    itemNoun: "custom section",
    schema: customSectionDataSchema,
  },
} as const;

export type ProfileSectionKey = keyof typeof SECTION_REGISTRY;

export const PROFILE_SECTION_KEYS = Object.keys(SECTION_REGISTRY) as ProfileSectionKey[];

export function isProfileSectionKey(key: string): key is ProfileSectionKey {
  return key in SECTION_REGISTRY;
}

export type SectionDataOf<K extends ProfileSectionKey> = z.infer<
  (typeof SECTION_REGISTRY)[K]["schema"]
>;

/** Uniform row shape shared by every section table. */
export interface SectionItemRow<T = unknown> {
  id: string;
  profileId: string;
  sortOrder: number;
  hidden: boolean;
  version: number;
  data: T;
  createdAt: string | Date;
  updatedAt: string | Date;
}
