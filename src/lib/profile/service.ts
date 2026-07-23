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

export { completionScore } from "./completion";
