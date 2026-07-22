import { z } from "zod";
import {
  importanceLevel,
  longText,
  mediumText,
  monthDate,
  optionalUrl,
  shortText,
  stringList,
  workMode,
} from "./common";

// ---------------------------------------------------------------------------
// Per-section `data` payload schemas. Every repeatable master-profile section
// stores a JSON payload validated by one of these schemas at the API boundary.
// ---------------------------------------------------------------------------

export const achievementSchema = z.object({
  id: z.string().min(1),
  text: z.string().trim().min(1).max(600),
  metric: shortText,
  technologies: stringList,
  tags: stringList,
  importance: importanceLevel,
  hidden: z.boolean().default(false),
});
export type Achievement = z.infer<typeof achievementSchema>;

export const workExperienceDataSchema = z.object({
  employer: shortText,
  employerDescription: mediumText,
  title: shortText,
  employmentType: z
    .enum(["", "full-time", "part-time", "contract", "freelance", "internship", "apprenticeship"])
    .default(""),
  startDate: monthDate,
  endDate: monthDate,
  current: z.boolean().default(false),
  city: shortText,
  country: shortText,
  workMode,
  client: shortText,
  products: stringList,
  teamSize: shortText,
  reporting: shortText,
  summary: longText,
  responsibilities: z.array(z.string().trim().min(1).max(600)).max(30).default([]),
  achievements: z.array(achievementSchema).max(40).default([]),
  technologies: stringList,
  domain: shortText,
  promotions: mediumText,
  links: z.array(z.object({ id: z.string().min(1), label: shortText, url: optionalUrl })).max(10).default([]),
  /** Private field — never rendered on any resume or export. */
  reasonForLeaving: mediumText,
  tags: stringList,
});
export type WorkExperienceData = z.infer<typeof workExperienceDataSchema>;

export const projectDataSchema = z.object({
  name: shortText,
  client: shortText,
  kind: z.enum(["professional", "personal", "academic"]).default("professional"),
  role: shortText,
  startDate: monthDate,
  endDate: monthDate,
  status: z.enum(["", "completed", "ongoing", "paused"]).default(""),
  problem: longText,
  solution: longText,
  architecture: longText,
  contributions: z.array(z.string().trim().min(1).max(600)).max(30).default([]),
  features: stringList,
  technologies: stringList,
  teamSize: shortText,
  challenges: longText,
  outcome: mediumText,
  repoUrl: optionalUrl,
  demoUrl: optionalUrl,
  caseStudyUrl: optionalUrl,
  /** Confidentiality-safe display name shown instead of `name` when set. */
  displayName: shortText,
  experienceId: z.string().default(""),
  tags: stringList,
});
export type ProjectData = z.infer<typeof projectDataSchema>;

export const educationDataSchema = z.object({
  institution: shortText,
  degree: shortText,
  field: shortText,
  specialisation: shortText,
  startYear: monthDate,
  endYear: monthDate,
  grade: shortText,
  location: shortText,
  coursework: stringList,
  thesis: mediumText,
  academicProjects: z.array(z.string().trim().min(1).max(400)).max(20).default([]),
  honours: stringList,
  scholarships: stringList,
  activities: stringList,
});
export type EducationData = z.infer<typeof educationDataSchema>;

export const skillSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  proficiency: z.enum(["", "beginner", "intermediate", "advanced", "expert"]).default(""),
  yearsOfExperience: z.number().int().min(0).max(60).nullable().default(null),
  lastUsed: monthDate,
  evidence: shortText,
  certification: shortText,
  relevance: importanceLevel,
});
export type Skill = z.infer<typeof skillSchema>;

export const skillCategoryDataSchema = z.object({
  name: z.string().trim().min(1).max(100).default("Skills"),
  skills: z.array(skillSchema).max(100).default([]),
});
export type SkillCategoryData = z.infer<typeof skillCategoryDataSchema>;

export const certificationDataSchema = z.object({
  name: shortText,
  issuer: shortText,
  issueDate: monthDate,
  expiryDate: monthDate,
  credentialId: shortText,
  credentialUrl: optionalUrl,
  relatedSkills: stringList,
  status: z.enum(["active", "expired", "in-progress"]).default("active"),
});
export type CertificationData = z.infer<typeof certificationDataSchema>;

export const summaryVariantDataSchema = z.object({
  title: z.string().trim().min(1).max(100).default("Default"),
  headline: shortText,
  summary: longText,
});
export type SummaryVariantData = z.infer<typeof summaryVariantDataSchema>;

export const awardDataSchema = z.object({
  title: shortText,
  issuer: shortText,
  date: monthDate,
  description: mediumText,
});
export type AwardData = z.infer<typeof awardDataSchema>;

export const publicationDataSchema = z.object({
  title: shortText,
  venue: shortText,
  authors: shortText,
  date: monthDate,
  url: optionalUrl,
  description: mediumText,
});
export type PublicationData = z.infer<typeof publicationDataSchema>;

export const patentDataSchema = z.object({
  title: shortText,
  number: shortText,
  status: z.enum(["", "pending", "granted"]).default(""),
  date: monthDate,
  url: optionalUrl,
  description: mediumText,
});
export type PatentData = z.infer<typeof patentDataSchema>;

export const volunteerDataSchema = z.object({
  organization: shortText,
  role: shortText,
  startDate: monthDate,
  endDate: monthDate,
  description: mediumText,
});
export type VolunteerData = z.infer<typeof volunteerDataSchema>;

export const languageDataSchema = z.object({
  name: shortText,
  proficiency: z
    .enum(["", "native", "fluent", "professional", "intermediate", "basic"])
    .default(""),
});
export type LanguageData = z.infer<typeof languageDataSchema>;

export const courseDataSchema = z.object({
  title: shortText,
  provider: shortText,
  date: monthDate,
  url: optionalUrl,
  description: mediumText,
});
export type CourseData = z.infer<typeof courseDataSchema>;

export const membershipDataSchema = z.object({
  organization: shortText,
  role: shortText,
  startDate: monthDate,
  endDate: monthDate,
});
export type MembershipData = z.infer<typeof membershipDataSchema>;

export const careerBreakDataSchema = z.object({
  startDate: monthDate,
  endDate: monthDate,
  reason: shortText,
  description: mediumText,
});
export type CareerBreakData = z.infer<typeof careerBreakDataSchema>;

export const customSectionItemSchema = z.object({
  id: z.string().min(1),
  title: shortText,
  subtitle: shortText,
  date: monthDate,
  description: mediumText,
  url: optionalUrl,
  hidden: z.boolean().default(false),
});
export type CustomSectionItem = z.infer<typeof customSectionItemSchema>;

export const customSectionDataSchema = z.object({
  title: z.string().trim().min(1).max(100).default("Custom section"),
  items: z.array(customSectionItemSchema).max(50).default([]),
});
export type CustomSectionData = z.infer<typeof customSectionDataSchema>;
