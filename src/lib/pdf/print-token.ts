import { SignJWT, jwtVerify } from "jose";

const secret = () => {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET must be set (32+ chars).");
  return new TextEncoder().encode(value);
};

/**
 * Short-lived signed URL token that lets the server-side Chromium instance
 * open the private print route for exactly one resume, for two minutes.
 */
export async function createPrintToken(resumeId: string, userId: string): Promise<string> {
  return new SignJWT({ resumeId, userId })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience("print")
    .setExpirationTime("2m")
    .setIssuedAt()
    .sign(secret());
}

export async function verifyPrintToken(
  token: string,
): Promise<{ resumeId: string; userId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: "print" });
    if (typeof payload.resumeId !== "string" || typeof payload.userId !== "string") return null;
    return { resumeId: payload.resumeId, userId: payload.userId };
  } catch {
    return null;
  }
}
