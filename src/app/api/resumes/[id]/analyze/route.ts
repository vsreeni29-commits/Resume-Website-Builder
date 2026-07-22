import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { getFullProfile } from "@/lib/profile/service";
import { getOwnedResume } from "@/lib/resume/service";
import { extractJobDescription } from "@/lib/jd/extract";
import { matchProfileToJd } from "@/lib/jd/match";
import { audit } from "@/lib/audit";
import type { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ id: string }> };

const analyzeSchema = z.object({
  title: z.string().trim().max(200).default(""),
  text: z.string().trim().min(50, "Paste the full job description (at least 50 characters).").max(30_000),
});

/** Parses a pasted job description and compares it with the verified profile. */
export const POST = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "analyze");
  const { id } = await ctx.params;
  await getOwnedResume(user.id, id);
  const { title, text } = await parseJson(req, analyzeSchema);

  const extraction = extractJobDescription(text);
  const profile = await getFullProfile(user.id);
  const match = matchProfileToJd(profile, extraction);
  const analysis = { extraction, match, analyzedAt: new Date().toISOString() };

  const jd = await prisma.jobDescription.create({
    data: {
      resumeId: id,
      title: title || extraction.jobTitle,
      rawText: text,
      analysis: analysis as unknown as Prisma.InputJsonValue,
    },
  });
  // Metadata carries only ids/counts — never JD content (PII/log policy).
  await audit(user.id, "resume.jd_analyzed", { type: "jobDescription", id: jd.id }, {
    keywords: extraction.keywords.length,
    coverage: match.coveragePercent,
  });
  return NextResponse.json({ id: jd.id, title: jd.title, analysis });
});

export const GET = withApi(async (_req, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  await getOwnedResume(user.id, id);
  const latest = await prisma.jobDescription.findFirst({
    where: { resumeId: id },
    orderBy: { createdAt: "desc" },
  });
  if (!latest) return NextResponse.json({ analysis: null });
  return NextResponse.json({ id: latest.id, title: latest.title, analysis: latest.analysis });
});
