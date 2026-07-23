import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ApiError, parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { audit } from "@/lib/audit";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(128),
});

export const POST = withApi(async (req) => {
  rateLimit(req, "auth");
  const { email, password } = await parseJson(req, loginSchema);

  const user = await prisma.user.findUnique({ where: { email } });
  const invalid = new ApiError(401, "invalid_credentials", "Incorrect email or password.");
  if (!user || !user.passwordHash) throw invalid;
  if (!(await verifyPassword(password, user.passwordHash))) throw invalid;

  await createSession(user.id);
  await audit(user.id, "auth.login", { type: "user", id: user.id });
  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      isGuest: user.isGuest,
      emailVerified: Boolean(user.emailVerifiedAt),
    },
  });
});
