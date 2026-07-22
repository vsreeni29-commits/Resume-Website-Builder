import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { badRequest, notFound, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { ensureProfile, sectionDelegate } from "@/lib/profile/service";
import { isProfileSectionKey } from "@/lib/sections/registry";
import { audit } from "@/lib/audit";
import type { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ key: string; id: string }> };

/** Duplicates an item, regenerating any embedded stable ids (achievements etc.). */
export const POST = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const { key, id } = await ctx.params;
  if (!isProfileSectionKey(key)) throw badRequest(`Unknown section "${key}".`);
  const profile = await ensureProfile(user.id);
  const delegate = sectionDelegate(key);
  const existing = await delegate.findFirst({ where: { id, profileId: profile.id } });
  if (!existing) throw notFound("Item");

  const data = regenerateEmbeddedIds(existing.data as Record<string, unknown>);
  const count = await delegate.count({ where: { profileId: profile.id } });
  const item = await delegate.create({
    data: { profileId: profile.id, sortOrder: count, data: data as Prisma.InputJsonValue },
  });
  await audit(user.id, "profile.item_duplicated", { type: key, id: item.id });
  return NextResponse.json({ item }, { status: 201 });
});

function regenerateEmbeddedIds(value: Record<string, unknown>): Record<string, unknown> {
  const clone = JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(visit);
    } else if (node && typeof node === "object") {
      const obj = node as Record<string, unknown>;
      if (typeof obj.id === "string") obj.id = randomUUID();
      Object.values(obj).forEach(visit);
    }
  };
  visit(clone);
  return clone;
}
