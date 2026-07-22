import { NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, withApi } from "@/lib/api/errors";
import { rateLimit } from "@/lib/api/ratelimit";
import { requireUser } from "@/lib/auth/session";
import { getSuggestionProvider } from "@/lib/ai/provider";

const suggestSchema = z.object({
  text: z.string().trim().min(1).max(600),
  targetRole: z.string().trim().max(120).default(""),
});

/**
 * Returns a rewrite suggestion for one bullet. The caller must show the
 * original and suggestion side by side and require explicit accept/reject —
 * suggestions are never applied automatically.
 */
export const POST = withApi(async (req) => {
  await requireUser();
  rateLimit(req, "analyze");
  const { text, targetRole } = await parseJson(req, suggestSchema);
  const provider = getSuggestionProvider();
  const suggestion = await provider.rewriteBullet(text, { targetRole });
  return NextResponse.json({ provider: provider.name, ...suggestion });
});
