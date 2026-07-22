import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { badRequest, parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { hashPassword, passwordSchema } from "@/lib/auth/password";
import { consumeVerificationToken } from "@/lib/auth/session";
import { audit } from "@/lib/audit";

export const POST = withApi(async (req) => {
  rateLimit(req, "auth");
  const { token, password } = await parseJson(
    req,
    z.object({ token: z.string().min(10).max(200), password: passwordSchema }),
  );
  const userId = await consumeVerificationToken(token, "password_reset");
  if (!userId) throw badRequest("This reset link is invalid or has expired.");
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password) } });
  // Revoke all existing sessions after a password change.
  await prisma.session.deleteMany({ where: { userId } });
  await audit(userId, "auth.password_reset", { type: "user", id: userId });
  return NextResponse.json({ ok: true });
});
