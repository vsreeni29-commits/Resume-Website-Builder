import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { ensureProfile, sectionDelegate } from "@/lib/profile/service";
import { PROFILE_SECTION_KEYS, SECTION_REGISTRY, type ProfileSectionKey } from "@/lib/sections/registry";
import { contactSchema, summaryDefaultsSchema } from "@/lib/schemas/profile";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { Prisma } from "@prisma/client";

const importSchema = z.object({
  /** "preview" validates and reports what would be imported; "commit" writes. */
  mode: z.enum(["preview", "commit"]).default("preview"),
  payload: z.object({
    contact: z.unknown().optional(),
    summary: z.unknown().optional(),
    sections: z.record(z.string(), z.array(z.object({ data: z.unknown() }))).optional(),
  }),
});

/**
 * Structured JSON import (matches the account-export shape). Content is
 * validated per-section; the preview mode lets the UI show exactly what will
 * be imported before anything is committed. Parsing is treated as imperfect:
 * invalid entries are reported, never silently assumed correct.
 */
export const POST = withApi(async (req) => {
  const user = await requireUser();
  rateLimit(req, "import");
  const { mode, payload } = await parseJson(req, importSchema);

  const report: {
    contact: boolean;
    summary: boolean;
    sections: Record<string, { valid: number; invalid: { index: number; message: string }[] }>;
  } = { contact: false, summary: false, sections: {} };

  const parsedContact = payload.contact !== undefined ? contactSchema.safeParse(payload.contact) : null;
  const parsedSummary = payload.summary !== undefined ? summaryDefaultsSchema.safeParse(payload.summary) : null;
  if (parsedContact) {
    if (!parsedContact.success) throw badRequest("Contact information failed validation.", parsedContact.error.issues);
    report.contact = true;
  }
  if (parsedSummary) {
    if (!parsedSummary.success) throw badRequest("Summary failed validation.", parsedSummary.error.issues);
    report.summary = true;
  }

  const validItems: Partial<Record<ProfileSectionKey, unknown[]>> = {};
  for (const [key, items] of Object.entries(payload.sections ?? {})) {
    if (!PROFILE_SECTION_KEYS.includes(key as ProfileSectionKey)) continue;
    const sectionKey = key as ProfileSectionKey;
    const schema = SECTION_REGISTRY[sectionKey].schema;
    const valid: unknown[] = [];
    const invalid: { index: number; message: string }[] = [];
    items.forEach((item, index) => {
      const result = schema.safeParse(item.data);
      if (result.success) valid.push(result.data);
      else invalid.push({ index, message: result.error.issues[0]?.message ?? "invalid" });
    });
    report.sections[sectionKey] = { valid: valid.length, invalid };
    validItems[sectionKey] = valid;
  }

  if (mode === "preview") {
    return NextResponse.json({ mode, report });
  }

  const profile = await ensureProfile(user.id);
  if (parsedContact?.success) {
    await prisma.masterProfile.update({ where: { id: profile.id }, data: { contact: parsedContact.data } });
  }
  if (parsedSummary?.success) {
    await prisma.masterProfile.update({ where: { id: profile.id }, data: { summary: parsedSummary.data } });
  }
  for (const [key, items] of Object.entries(validItems)) {
    const delegate = sectionDelegate(key as ProfileSectionKey);
    const base = await delegate.count({ where: { profileId: profile.id } });
    for (let i = 0; i < items.length; i++) {
      await delegate.create({
        data: { profileId: profile.id, sortOrder: base + i, data: items[i] as Prisma.InputJsonValue },
      });
    }
  }
  await audit(user.id, "profile.imported", { type: "masterProfile", id: profile.id }, {
    sections: Object.fromEntries(Object.entries(report.sections).map(([k, v]) => [k, v.valid])),
  });
  return NextResponse.json({ mode, report });
});
