import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { ensureProfile, sectionDelegate } from "@/lib/profile/service";
import { isProfileSectionKey, SECTION_REGISTRY } from "@/lib/sections/registry";
import { audit } from "@/lib/audit";
import type { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ key: string }> };

export const GET = withApi(async (_req, ctx: Ctx) => {
  const user = await requireUser();
  const { key } = await ctx.params;
  if (!isProfileSectionKey(key)) throw badRequest(`Unknown section "${key}".`);
  const profile = await ensureProfile(user.id);
  const items = await sectionDelegate(key).findMany({
    where: { profileId: profile.id },
    orderBy: { sortOrder: "asc" },
  });
  return NextResponse.json({ items });
});

export const POST = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const { key } = await ctx.params;
  if (!isProfileSectionKey(key)) throw badRequest(`Unknown section "${key}".`);
  const def = SECTION_REGISTRY[key];
  const body = await parseJson(req, z.object({ data: z.unknown() }));
  const data = def.schema.parse(body.data ?? {});

  const profile = await ensureProfile(user.id);
  const delegate = sectionDelegate(key);
  const count = await delegate.count({ where: { profileId: profile.id } });
  const item = await delegate.create({
    data: { profileId: profile.id, sortOrder: count, data: data as Prisma.InputJsonValue },
  });
  await audit(user.id, "profile.item_created", { type: key, id: item.id });
  return NextResponse.json({ item }, { status: 201 });
});
