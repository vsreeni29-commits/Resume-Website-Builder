import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { badRequest, parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { hashPassword, passwordSchema } from "@/lib/auth/password";
import { createSession, createVerificationToken } from "@/lib/auth/session";
import { ensureProfile } from "@/lib/profile/service";
import { audit } from "@/lib/audit";

const registerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  password: passwordSchema,
});

export const POST = withApi(async (req) => {
  rateLimit(req, "auth");
  const { name, email, password } = await parseJson(req, registerSchema);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw badRequest("An account with this email already exists. Try signing in.");

  const user = await prisma.user.create({
    data: { name, email, passwordHash: await hashPassword(password) },
  });
  await ensureProfile(user.id);
  await createSession(user.id);

  // Email delivery is an infrastructure extension point; in development the
  // verification link is surfaced in the response for manual use.
  const token = await createVerificationToken(user.id, "email_verify");
  await audit(user.id, "auth.register", { type: "user", id: user.id });

  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, isGuest: false, emailVerified: false },
    devVerificationToken: process.env.NODE_ENV === "production" ? undefined : token,
  });
});
