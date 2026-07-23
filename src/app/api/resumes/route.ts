import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { ensureProfile } from "@/lib/profile/service";
import { defaultResumeData, toResumeConfig } from "@/lib/resume/service";
import { TEMPLATE_IDS, pageSizeSchema } from "@/lib/schemas/resume";
import { audit } from "@/lib/audit";

export const GET = withApi(async () => {
  const user = await requireUser();
  const rows = await prisma.resume.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ resumes: rows.map(toResumeConfig) });
});

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  targetRole: z.string().trim().max(120).default(""),
  templateId: z.enum(TEMPLATE_IDS).default("ats-classic"),
  pageSize: pageSizeSchema.default("A4"),
  pageLimit: z.number().int().min(1).max(6).default(1),
  region: z.string().trim().max(60).default("international"),
});

export const POST = withApi(async (req) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const body = await parseJson(req, createSchema);
  const profile = await ensureProfile(user.id);
  const resume = await prisma.resume.create({
    data: {
      ...defaultResumeData(profile.id, user.id, body.name, body.targetRole),
      templateId: body.templateId,
      pageSize: body.pageSize,
      pageLimit: body.pageLimit,
      region: body.region,
    },
  });
  await audit(user.id, "resume.created", { type: "resume", id: resume.id });
  return NextResponse.json({ resume: toResumeConfig(resume) }, { status: 201 });
});
