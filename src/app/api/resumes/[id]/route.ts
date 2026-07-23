import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { conflict, parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { getFullProfile } from "@/lib/profile/service";
import { getOwnedResume, toResumeConfig } from "@/lib/resume/service";
import { resumeUpdateSchema } from "@/lib/schemas/resume";
import { audit } from "@/lib/audit";
import type { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ id: string }> };

/** Returns the resume config plus the full profile — everything the builder needs. */
export const GET = withApi(async (_req, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const resume = await getOwnedResume(user.id, id);
  const profile = await getFullProfile(user.id);
  return NextResponse.json({ resume: toResumeConfig(resume), profile });
});

export const PATCH = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const { id } = await ctx.params;
  await getOwnedResume(user.id, id);
  const body = await parseJson(req, resumeUpdateSchema);
  const { version, ...changes } = body;

  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(changes)) {
    if (v !== undefined) data[k] = v as Prisma.InputJsonValue;
  }

  const result = await prisma.resume.updateMany({
    where: { id, userId: user.id, version },
    data: { ...data, version: { increment: 1 } },
  });
  if (result.count === 0) {
    throw conflict("This resume changed in another tab. Reload to get the latest version.");
  }
  const fresh = await getOwnedResume(user.id, id);
  await audit(user.id, "resume.updated", { type: "resume", id });
  return NextResponse.json({ resume: toResumeConfig(fresh) });
});

export const DELETE = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const { id } = await ctx.params;
  await getOwnedResume(user.id, id);
  await prisma.resume.delete({ where: { id } });
  await audit(user.id, "resume.deleted", { type: "resume", id });
  return NextResponse.json({ ok: true });
});
