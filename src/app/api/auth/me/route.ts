import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/errors";
import { getSessionUser } from "@/lib/auth/session";

export const GET = withApi(async () => {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ user: null });
  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      isGuest: user.isGuest,
      emailVerified: Boolean(user.emailVerifiedAt),
    },
  });
});
