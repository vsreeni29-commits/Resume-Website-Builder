import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ApiError, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { getFullProfile } from "@/lib/profile/service";
import { getOwnedResume, toResumeConfig } from "@/lib/resume/service";
import { runPreflight } from "@/lib/pdf/preflight";
import { renderPdf } from "@/lib/pdf/render";
import { createPrintToken } from "@/lib/pdf/print-token";
import { buildResumeFilename } from "@/lib/engine/filename";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export const maxDuration = 60;

/**
 * Server-side PDF export: preflight → headless-Chromium render of the private
 * print route → metadata post-processing → download response. An ExportJob
 * row records the outcome for observability without storing any content.
 */
export const POST = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "export");
  const { id } = await ctx.params;
  const resumeRow = await getOwnedResume(user.id, id);
  const resume = toResumeConfig(resumeRow);
  const profile = await getFullProfile(user.id);

  const preflight = runPreflight(profile, resume);
  if (!preflight.ok) {
    throw new ApiError(422, "preflight_failed", "The resume is not ready to export.", preflight.issues);
  }

  const fileName = buildResumeFilename(profile.contact.fullName, resume.targetRole);
  const job = await prisma.exportJob.create({
    data: { userId: user.id, resumeId: id, status: "pending", fileName },
  });

  try {
    const token = await createPrintToken(id, user.id);
    const base = process.env.APP_URL || new URL(req.url).origin;
    const { bytes, pageCount } = await renderPdf({
      url: `${base}/print/resume/${id}?token=${encodeURIComponent(token)}`,
      pageSize: resume.pageSize,
      title: `${profile.contact.fullName} — ${resume.targetRole || "Resume"}`,
      author: profile.contact.fullName || "CompactCV user",
    });
    await prisma.exportJob.update({
      where: { id: job.id },
      data: { status: "completed", pageCount, completedAt: new Date() },
    });
    await audit(user.id, "resume.exported", { type: "resume", id }, { pageCount });

    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    await prisma.exportJob.update({
      where: { id: job.id },
      data: {
        status: "failed",
        error: err instanceof Error ? err.message.slice(0, 500) : "unknown",
        completedAt: new Date(),
      },
    });
    console.error("[export] PDF generation failed:", err);
    throw new ApiError(
      500,
      "export_failed",
      "PDF generation failed. Check that the PDF runtime (Chromium) is available — see README → PDF runtime requirements.",
    );
  }
});
