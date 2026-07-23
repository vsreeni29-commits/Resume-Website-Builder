import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { verifyPrintToken } from "@/lib/pdf/print-token";
import { getFullProfile } from "@/lib/profile/service";
import { toResumeConfig } from "@/lib/resume/service";
import { PrintClient } from "@/components/resume/PrintClient";

export const dynamic = "force-dynamic";

/**
 * Dedicated print route consumed by the server-side PDF renderer (via a
 * short-lived signed token) and available to the signed-in owner for
 * browser printing. Renders nothing but the paginated document.
 */
export default async function PrintResumePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { id } = await params;
  const { token } = await searchParams;

  let userId: string | null = null;
  if (token) {
    const claims = await verifyPrintToken(token);
    if (claims && claims.resumeId === id) userId = claims.userId;
  }
  if (!userId) {
    const user = await getSessionUser();
    if (user) userId = user.id;
  }
  if (!userId) notFound();

  const resumeRow = await prisma.resume.findFirst({ where: { id, userId } });
  if (!resumeRow) notFound();

  const profile = await getFullProfile(userId);
  const resume = toResumeConfig(resumeRow);

  return <PrintClient profile={profile} resume={resume} />;
}
