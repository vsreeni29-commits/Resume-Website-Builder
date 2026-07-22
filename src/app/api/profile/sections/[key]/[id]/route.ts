import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, conflict, notFound, parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { ensureProfile, sectionDelegate } from "@/lib/profile/service";
import { isProfileSectionKey, SECTION_REGISTRY } from "@/lib/sections/registry";
import { audit } from "@/lib/audit";
import type { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ key: string; id: string }> };

const patchSchema = z.object({
  data: z.unknown().optional(),
  hidden: z.boolean().optional(),
  version: z.number().int().min(1),
});

export const PATCH = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const { key, id } = await ctx.params;
  if (!isProfileSectionKey(key)) throw badRequest(`Unknown section "${key}".`);
  const body = await parseJson(req, patchSchema);

  const profile = await ensureProfile(user.id);
  const delegate = sectionDelegate(key);
  const existing = await delegate.findFirst({ where: { id, profileId: profile.id } });
  if (!existing) throw notFound("Item");

  const data =
    body.data !== undefined ? SECTION_REGISTRY[key].schema.parse(body.data) : undefined;

  const result = await delegate.updateMany({
    where: { id, profileId: profile.id, version: body.version },
    data: {
      ...(data !== undefined ? { data: data as Prisma.InputJsonValue } : {}),
      ...(body.hidden !== undefined ? { hidden: body.hidden } : {}),
      version: { increment: 1 },
    },
  });
  if (result.count === 0) {
    throw conflict("This item changed in another tab. Reload to get the latest version.");
  }
  const item = await delegate.findFirst({ where: { id, profileId: profile.id } });
  await audit(user.id, "profile.item_updated", { type: key, id });
  return NextResponse.json({ item });
});

export const DELETE = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const { key, id } = await ctx.params;
  if (!isProfileSectionKey(key)) throw badRequest(`Unknown section "${key}".`);
  const profile = await ensureProfile(user.id);
  const delegate = sectionDelegate(key);
  const existing = await delegate.findFirst({ where: { id, profileId: profile.id } });
  if (!existing) throw notFound("Item");
  await delegate.delete({ where: { id } });
  await audit(user.id, "profile.item_deleted", { type: key, id });
  return NextResponse.json({ ok: true });
});
