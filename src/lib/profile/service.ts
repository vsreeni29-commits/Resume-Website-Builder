import { prisma } from "@/lib/db";
import { contactSchema, summaryDefaultsSchema } from "@/lib/schemas/profile";
import type { FullProfile } from "@/lib/engine/types";
import { PROFILE_SECTION_KEYS, SECTION_REGISTRY, type ProfileSectionKey, type SectionItemRow } from "@/lib/sections/registry";
import type { MasterProfile, Prisma } from "@prisma/client";

/** Minimal CRUD surface shared by every section table (uniform row shape). */
export interface SectionDelegate {
  findMany(args: { where: { profileId: string }; orderBy: { sortOrder: "asc" } }): Promise<SectionItemRow[]>;
  findFirst(args: { where: { id: string; profileId: string } }): Promise<SectionItemRow | null>;
  create(args: { data: { profileId: string; sortOrder: number; hidden?: boolean; data: Prisma.InputJsonValue } }): Promise<SectionItemRow>;
  update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<SectionItemRow>;
  updateMany(args: { where: { id: string; profileId: string; version?: number }; data: Record<string, unknown> }): Promise<{ count: number }>;
  delete(args: { where: { id: string } }): Promise<SectionItemRow>;
  count(args: { where: { profileId: string } }): Promise<number>;
}

export function sectionDelegate(key: ProfileSectionKey): SectionDelegate {
  const model = SECTION_REGISTRY[key].model;
  return (prisma as unknown as Record<string, SectionDelegate>)[model]!;
}

export async function ensureProfile(userId: string): Promise<MasterProfile> {
  const existing = await prisma.masterProfile.findUnique({ where: { userId } });
  if (existing) return existing;
  return prisma.masterProfile.create({
    data: { userId, contact: {}, summary: {} },
  });
}

/** Loads the complete master profile with every section, ordered. */
export async function getFullProfile(userId: string): Promise<FullProfile> {
  const profile = await ensureProfile(userId);
  const sections = {} as FullProfile["sections"];
  await Promise.all(
    PROFILE_SECTION_KEYS.map(async (key) => {
      sections[key] = await sectionDelegate(key).findMany({
        where: { profileId: profile.id },
        orderBy: { sortOrder: "asc" },
      });
    }),
  );
  return {
    id: profile.id,
    version: profile.version,
    contact: contactSchema.parse(profile.contact ?? {}),
    summary: summaryDefaultsSchema.parse(profile.summary ?? {}),
    sections,
  };
}

/** Simple completion score for the dashboard/profile editor. */
export function completionScore(profile: FullProfile): { score: number; hints: string[] } {
  const hints: string[] = [];
  let earned = 0;
  const total = 6;
  if (profile.contact.fullName && profile.contact.email) earned += 1;
  else hints.push("Add your name and email");
  if (profile.summary.summary || profile.sections.summaryVariants.length > 0) earned += 1;
  else hints.push("Write a professional summary");
  if (profile.sections.experience.length > 0) earned += 1;
  else hints.push("Add work experience");
  if (profile.sections.education.length > 0) earned += 1;
  else hints.push("Add education");
  if (profile.sections.skills.some((s) => ((s.data as { skills?: unknown[] }).skills ?? []).length > 0)) earned += 1;
  else hints.push("Add skills");
  if (profile.sections.projects.length > 0 || profile.sections.certifications.length > 0) earned += 1;
  else hints.push("Add a project or certification");
  return { score: Math.round((earned / total) * 100), hints };
}
