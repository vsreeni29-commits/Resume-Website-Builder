import { z } from "zod";
import { longText, mediumText, optionalUrl, shortText, stringList, workMode } from "./common";

/**
 * ContactInformation. Sensitive fields are optional, region-dependent and
 * excluded from resumes by default; each has an explicit include toggle.
 */
export const contactSchema = z.object({
  fullName: shortText,
  preferredName: shortText,
  headline: shortText,
  email: z.union([z.string().trim().email().max(200), z.literal("")]).default(""),
  phone: shortText,
  altPhone: shortText,
  city: shortText,
  state: shortText,
  country: shortText,
  postalAddress: mediumText,
  includePostalAddress: z.boolean().default(false),
  linkedin: optionalUrl,
  github: optionalUrl,
  portfolio: optionalUrl,
  website: optionalUrl,
  otherLinks: z
    .array(z.object({ id: z.string().min(1), label: shortText, url: optionalUrl }))
    .max(10)
    .default([]),
  photoUrl: optionalUrl,
  includePhoto: z.boolean().default(false),
  nationality: shortText,
  includeNationality: z.boolean().default(false),
  workAuthorization: shortText,
  visaStatus: shortText,
  willingToRelocate: z.boolean().default(false),
  preferredLocations: stringList,
  workMode,
  pronouns: shortText,
  includePronouns: z.boolean().default(false),
  // Region-dependent sensitive fields. Never included unless explicitly opted in.
  dateOfBirth: shortText,
  includeDateOfBirth: z.boolean().default(false),
  maritalStatus: shortText,
  includeMaritalStatus: z.boolean().default(false),
});
export type ContactInfo = z.infer<typeof contactSchema>;

export const summaryDefaultsSchema = z.object({
  headline: shortText,
  summary: longText,
  objective: mediumText,
  valueProposition: mediumText,
  yearsOfExperience: z.number().int().min(0).max(60).nullable().default(null),
  primaryDomain: shortText,
  industryExpertise: stringList,
  targetRoles: stringList,
  targetSeniority: z
    .enum(["", "entry", "mid", "senior", "lead", "manager", "director", "executive"])
    .default(""),
  specialisations: stringList,
});
export type SummaryDefaults = z.infer<typeof summaryDefaultsSchema>;

export const emptyContact = (): ContactInfo => contactSchema.parse({});
export const emptySummary = (): SummaryDefaults => summaryDefaultsSchema.parse({});
