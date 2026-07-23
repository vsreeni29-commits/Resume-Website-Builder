import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { destroySession, requireUser } from "@/lib/auth/session";

/**
 * Permanently deletes the account and all data (cascading deletes cover
 * profile, sections, resumes, versions, sessions and audit events).
 */
export const DELETE = withApi(async (req) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  await destroySession();
  await prisma.user.delete({ where: { id: user.id } });
  return NextResponse.json({ ok: true });
});
