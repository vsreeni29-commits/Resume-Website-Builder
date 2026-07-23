import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { notFound, withApi } from "@/lib/api/errors";
import { requireUser } from "@/lib/auth/session";
import { getOwnedResume } from "@/lib/resume/service";

type Ctx = { params: Promise<{ id: string; versionId: string }> };

export const GET = withApi(async (_req, ctx: Ctx) => {
  const user = await requireUser();
  const { id, versionId } = await ctx.params;
  await getOwnedResume(user.id, id);
  const version = await prisma.resumeVersion.findFirst({ where: { id: versionId, resumeId: id } });
  if (!version) throw notFound("Version");
  return NextResponse.json({ version });
});
