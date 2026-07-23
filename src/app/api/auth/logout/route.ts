import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/errors";
import { destroySession } from "@/lib/auth/session";

export const POST = withApi(async () => {
  await destroySession();
  return NextResponse.json({ ok: true });
});
