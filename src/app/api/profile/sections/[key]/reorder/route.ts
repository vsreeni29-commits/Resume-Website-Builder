import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { ensureProfile, sectionDelegate } from "@/lib/profile/service";
import { isProfileSectionKey } from "@/lib/sections/registry";

type Ctx = { params: Promise<{ key: string }> };

const reorderSchema = z.object({ orderedIds: z.array(z.string().uuid()).min(1).max(200) });

/**
 * Persists an explicit order for a section. Items keep their stable ids, so
 * resume references are unaffected by reordering.
 */
export const POST = withApi(async (req, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit(req, "mutate");
  const { key } = await ctx.params;
  if (!isProfileSectionKey(key)) throw badRequest(`Unknown section "${key}".`);
  const { orderedIds } = await parseJson(req, reorderSchema);

  const profile = await ensureProfile(user.id);
  const delegate = sectionDelegate(key);
  const items = await delegate.findMany({ where: { profileId: profile.id }, orderBy: { sortOrder: "asc" } });
  const known = new Set(items.map((i) => i.id));
  if (!orderedIds.every((id) => known.has(id)) || orderedIds.length !== known.size) {
    throw badRequest("orderedIds must contain exactly the current item ids.");
  }
  await Promise.all(
    orderedIds.map((id, index) =>
      delegate.updateMany({ where: { id, profileId: profile.id }, data: { sortOrder: index } }),
    ),
  );
  const reordered = await delegate.findMany({ where: { profileId: profile.id }, orderBy: { sortOrder: "asc" } });
  return NextResponse.json({ items: reordered });
});
