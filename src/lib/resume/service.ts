import { prisma } from "@/lib/db";
import { notFound } from "@/lib/api/errors";
import type { ResumeConfig } from "@/lib/engine/types";
import {
  DEFAULT_SECTION_ORDER,
  overridesSchema,
  selectionsSchema,
  themeSchema,
  type TemplateId,
  sectionConfigSchema,
} from "@/lib/schemas/resume";
import type { Resume } from "@prisma/client";
import { z } from "zod";

/** Parses a Resume row into the typed config the engine consumes. */
export function toResumeConfig(row: Resume): ResumeConfig {
  return {
    id: row.id,
    name: row.name,
    targetRole: row.targetRole,
    region: row.region,
    templateId: row.templateId as TemplateId,
    pageSize: row.pageSize as ResumeConfig["pageSize"],
    density: row.density as ResumeConfig["density"],
    pageLimit: row.pageLimit,
    sections: z.array(sectionConfigSchema).catch([]).parse(row.sections ?? []),
    selections: selectionsSchema.catch({}).parse(row.selections ?? {}),
    overrides: overridesSchema.catch({}).parse(row.overrides ?? {}),
    theme: themeSchema.parse(row.theme ?? {}),
    version: row.version,
    status: row.status as "active" | "archived",
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Loads a resume, enforcing ownership. Throws 404 (not 403) to avoid IDOR probing. */
export async function getOwnedResume(userId: string, resumeId: string): Promise<Resume> {
  const resume = await prisma.resume.findFirst({ where: { id: resumeId, userId } });
  if (!resume) throw notFound("Resume");
  return resume;
}

export function defaultResumeData(profileId: string, userId: string, name: string, targetRole: string) {
  return {
    userId,
    profileId,
    name,
    targetRole,
    sections: DEFAULT_SECTION_ORDER,
    selections: {},
    overrides: {},
    theme: themeSchema.parse({}),
  };
}
