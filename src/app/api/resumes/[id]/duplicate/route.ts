import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { getOwnedResume, toResumeConfig } from "@/lib/resume/service";
import { audit } from "@/lib/audit";
import type { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ id: string }> };

export const POST = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const { id } = await ctx.params;
  const source = await getOwnedResume(user.id, id);
  const copy = await prisma.resume.create({
    data: {
      userId: source.userId,
      profileId: source.profileId,
      name: `${source.name} (copy)`,
      targetRole: source.targetRole,
      region: source.region,
      templateId: source.templateId,
      pageSize: source.pageSize,
      density: source.density,
      pageLimit: source.pageLimit,
      sections: source.sections as Prisma.InputJsonValue,
      selections: source.selections as Prisma.InputJsonValue,
      overrides: source.overrides as Prisma.InputJsonValue,
      theme: source.theme as Prisma.InputJsonValue,
    },
  });
  await audit(user.id, "resume.duplicated", { type: "resume", id: copy.id }, { sourceId: id });
  return NextResponse.json({ resume: toResumeConfig(copy) }, { status: 201 });
});
