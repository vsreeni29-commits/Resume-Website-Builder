import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { badRequest, parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { consumeVerificationToken } from "@/lib/auth/session";
import { audit } from "@/lib/audit";

export const POST = withApi(async (req) => {
  rateLimit(req, "auth");
  const { token } = await parseJson(req, z.object({ token: z.string().min(10).max(200) }));
  const userId = await consumeVerificationToken(token, "email_verify");
  if (!userId) throw badRequest("This verification link is invalid or has expired.");
  await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  await audit(userId, "auth.email_verified", { type: "user", id: userId });
  return NextResponse.json({ ok: true });
});
