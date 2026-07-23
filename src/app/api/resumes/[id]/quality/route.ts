import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/errors";
import { requireUser } from "@/lib/auth/session";
import { getFullProfile } from "@/lib/profile/service";
import { getOwnedResume, toResumeConfig } from "@/lib/resume/service";
import { composeResume } from "@/lib/engine/compose";
import { fitResume } from "@/lib/engine/fit";
import { approximateMeasurer } from "@/lib/engine/measure";
import { runQualityChecks } from "@/lib/quality/checks";
import { TEMPLATES } from "@/lib/templates/meta";

type Ctx = { params: Promise<{ id: string }> };

/** Runs the explainable quality/ATS checks server-side. */
export const GET = withApi(async (_req, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const resumeRow = await getOwnedResume(user.id, id);
  const profile = await getFullProfile(user.id);
  const resume = toResumeConfig(resumeRow);
  const composed = composeResume(profile, resume);
  const template = TEMPLATES[resume.templateId];
  const fit = fitResume(
    composed,
    {
      pageSize: resume.pageSize,
      density: resume.density,
      pageLimit: resume.pageLimit,
      theme: resume.theme,
      mainColumnFraction: template.mainColumnFraction,
    },
    approximateMeasurer,
    { twoColumn: template.twoColumn, autoTighten: true },
  );
  const report = runQualityChecks(profile, composed, resume, fit);
  return NextResponse.json({ report, pages: fit.layout.totalPages, fits: fit.layout.fitsPageLimit });
});
