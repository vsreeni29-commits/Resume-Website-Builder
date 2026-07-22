import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { conflict, parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { completionScore, ensureProfile, getFullProfile } from "@/lib/profile/service";
import { contactSchema, summaryDefaultsSchema } from "@/lib/schemas/profile";

export const GET = withApi(async () => {
  const user = await requireUser();
  const profile = await getFullProfile(user.id);
  return NextResponse.json({ profile, completion: completionScore(profile) });
});

const patchSchema = z.object({
  contact: contactSchema.partial().optional(),
  summary: summaryDefaultsSchema.partial().optional(),
  version: z.number().int().min(1),
});

/** Updates contact/summary with optimistic concurrency on the profile version. */
export const PATCH = withApi(async (req) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const body = await parseJson(req, patchSchema);
  const profile = await ensureProfile(user.id);

  const current = await getFullProfile(user.id);
  const nextContact = body.contact ? contactSchema.parse({ ...current.contact, ...body.contact }) : undefined;
  const nextSummary = body.summary ? summaryDefaultsSchema.parse({ ...current.summary, ...body.summary }) : undefined;

  const updated = await prisma.masterProfile.updateMany({
    where: { id: profile.id, version: body.version },
    data: {
      ...(nextContact ? { contact: nextContact } : {}),
      ...(nextSummary ? { summary: nextSummary } : {}),
      version: { increment: 1 },
    },
  });
  if (updated.count === 0) {
    throw conflict("Your profile changed in another tab. Reload to get the latest version.");
  }
  const fresh = await getFullProfile(user.id);
  return NextResponse.json({ profile: fresh, completion: completionScore(fresh) });
});
