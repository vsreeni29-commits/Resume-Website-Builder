import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withApi } from "@/lib/api/errors";
import { requireUser } from "@/lib/auth/session";
import { getFullProfile } from "@/lib/profile/service";
import { toResumeConfig } from "@/lib/resume/service";
import { audit } from "@/lib/audit";

/** Full personal-data export (GDPR-style): profile, resumes, versions, JDs. */
export const GET = withApi(async () => {
  const user = await requireUser();
  const profile = await getFullProfile(user.id);
  const resumes = await prisma.resume.findMany({ where: { userId: user.id } });
  const versions = await prisma.resumeVersion.findMany({
    where: { resume: { userId: user.id } },
  });
  const jobDescriptions = await prisma.jobDescription.findMany({
    where: { resume: { userId: user.id } },
  });
  await audit(user.id, "account.data_exported", { type: "user", id: user.id });

  const payload = {
    exportedAt: new Date().toISOString(),
    format: "compactcv/v1",
    account: { name: user.name, email: user.email, createdAt: user.createdAt },
    profile,
    resumes: resumes.map(toResumeConfig),
    versions,
    jobDescriptions,
  };
  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="compactcv-export.json"`,
      "Cache-Control": "no-store",
    },
  });
});
