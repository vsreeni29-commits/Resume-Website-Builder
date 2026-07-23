import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { unauthorized } from "@/lib/api/errors";
import type { User } from "@prisma/client";

const SESSION_COOKIE = "ccv_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const GUEST_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export async function createSession(userId: string, isGuest = false): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const ttl = isGuest ? GUEST_TTL_MS : SESSION_TTL_MS;
  await prisma.session.create({
    data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttl) },
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(ttl / 1000),
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  }
  jar.delete(SESSION_COOKIE);
}

/** Resolves the signed-in user from the session cookie; null when signed out. */
export const getSessionUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  return session.user;
});

/** Like getSessionUser but throws a structured 401 for API routes. */
export async function requireUser(): Promise<User> {
  const user = await getSessionUser();
  if (!user) throw unauthorized();
  return user;
}

export async function createVerificationToken(
  userId: string,
  purpose: "email_verify" | "password_reset",
): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await prisma.verificationToken.create({
    data: {
      userId,
      purpose,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
    },
  });
  return token;
}

export async function consumeVerificationToken(
  token: string,
  purpose: "email_verify" | "password_reset",
): Promise<string | null> {
  const record = await prisma.verificationToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!record || record.purpose !== purpose || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    return null;
  }
  await prisma.verificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } });
  return record.userId;
}
