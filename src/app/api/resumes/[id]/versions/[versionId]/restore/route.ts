import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { notFound, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { getOwnedResume, toResumeConfig } from "@/lib/resume/service";
import { resumeSettingsSchema } from "@/lib/schemas/resume";
import { audit } from "@/lib/audit";
import type { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ id: string; versionId: string }> };

/**
 * Restores a resume's settings/selections/overrides from an immutable
 * snapshot. A safety version of the current state is saved first, so a
 * restore is itself reversible.
 */
export const POST = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const { id, versionId } = await ctx.params;
  const resume = await getOwnedResume(user.id, id);
  const version = await prisma.resumeVersion.findFirst({ where: { id: versionId, resumeId: id } });
  if (!version) throw notFound("Version");

  const snapshot = version.snapshot as { config?: unknown; composed?: unknown };
  const config = resumeSettingsSchema.partial().parse(snapshot.config ?? {});

  await prisma.resumeVersion.create({
    data: {
      resumeId: id,
      label: `Before restoring "${version.label}"`,
      snapshot: { config: toResumeConfig(resume) } as unknown as Prisma.InputJsonValue,
    },
  });

  await prisma.resume.update({
    where: { id },
    data: {
      name: config.name ?? resume.name,
      targetRole: config.targetRole ?? resume.targetRole,
      templateId: config.templateId ?? resume.templateId,
      pageSize: config.pageSize ?? resume.pageSize,
      density: config.density ?? resume.density,
      pageLimit: config.pageLimit ?? resume.pageLimit,
      sections: (config.sections ?? resume.sections) as Prisma.InputJsonValue,
      selections: (config.selections ?? resume.selections) as Prisma.InputJsonValue,
      overrides: (config.overrides ?? resume.overrides) as Prisma.InputJsonValue,
      theme: (config.theme ?? resume.theme) as Prisma.InputJsonValue,
      version: { increment: 1 },
    },
  });
  const fresh = await getOwnedResume(user.id, id);
  await audit(user.id, "resume.version_restored", { type: "resumeVersion", id: versionId });
  return NextResponse.json({ resume: toResumeConfig(fresh) });
});
