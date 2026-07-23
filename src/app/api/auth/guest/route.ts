import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { createSession } from "@/lib/auth/session";
import { ensureProfile } from "@/lib/profile/service";
import { audit } from "@/lib/audit";

/**
 * Guest/demo mode: creates an ephemeral account (7-day session) so every
 * feature works without registration. Guests can later convert by signing up.
 */
export const POST = withApi(async (req) => {
  rateLimit(req, "auth");
  const suffix = randomBytes(8).toString("hex");
  const user = await prisma.user.create({
    data: { name: "Guest", email: `guest-${suffix}@guest.compactcv.local`, isGuest: true },
  });
  await ensureProfile(user.id);
  await createSession(user.id, true);
  await audit(user.id, "auth.guest_created", { type: "user", id: user.id });
  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, isGuest: true, emailVerified: false },
  });
});
