import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { getFullProfile } from "@/lib/profile/service";
import { getOwnedResume, toResumeConfig } from "@/lib/resume/service";
import { composeResume } from "@/lib/engine/compose";
import { audit } from "@/lib/audit";
import type { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withApi(async (_req, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  await getOwnedResume(user.id, id);
  const versions = await prisma.resumeVersion.findMany({
    where: { resumeId: id },
    orderBy: { createdAt: "desc" },
    select: { id: true, label: true, createdAt: true },
  });
  return NextResponse.json({ versions });
});

const createSchema = z.object({ label: z.string().trim().min(1).max(120).default("Manual save") });

/**
 * Saves an immutable version: the resume settings plus the fully composed
 * content at this moment, so the snapshot stays recoverable even after the
 * master profile changes.
 */
export const POST = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const { id } = await ctx.params;
  const resume = await getOwnedResume(user.id, id);
  const { label } = await parseJson(req, createSchema);

  const profile = await getFullProfile(user.id);
  const config = toResumeConfig(resume);
  const composed = composeResume(profile, config);

  const version = await prisma.resumeVersion.create({
    data: {
      resumeId: id,
      label,
      snapshot: { config, composed, profileVersion: profile.version } as unknown as Prisma.InputJsonValue,
    },
  });
  await audit(user.id, "resume.version_created", { type: "resumeVersion", id: version.id });
  return NextResponse.json(
    { version: { id: version.id, label: version.label, createdAt: version.createdAt } },
    { status: 201 },
  );
});
