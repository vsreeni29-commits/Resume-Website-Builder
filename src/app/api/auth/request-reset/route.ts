import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { createVerificationToken } from "@/lib/auth/session";

export const POST = withApi(async (req) => {
  rateLimit(req, "auth");
  const { email } = await parseJson(req, z.object({ email: z.string().trim().toLowerCase().email() }));
  const user = await prisma.user.findUnique({ where: { email } });
  // Always respond identically so account existence is not leaked.
  let devResetToken: string | undefined;
  if (user && !user.isGuest) {
    const token = await createVerificationToken(user.id, "password_reset");
    // Email delivery is an infrastructure extension point (see docs/SECURITY.md).
    if (process.env.NODE_ENV !== "production") devResetToken = token;
  }
  return NextResponse.json({ ok: true, devResetToken });
});
