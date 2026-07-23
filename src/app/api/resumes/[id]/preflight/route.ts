import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/errors";
import { requireUser } from "@/lib/auth/session";
import { getFullProfile } from "@/lib/profile/service";
import { getOwnedResume, toResumeConfig } from "@/lib/resume/service";
import { runPreflight } from "@/lib/pdf/preflight";
import { buildResumeFilename } from "@/lib/engine/filename";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withApi(async (_req, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const resumeRow = await getOwnedResume(user.id, id);
  const resume = toResumeConfig(resumeRow);
  const profile = await getFullProfile(user.id);
  const result = runPreflight(profile, resume);
  return NextResponse.json({
    ...result,
    fileName: buildResumeFilename(profile.contact.fullName, resume.targetRole),
  });
});
