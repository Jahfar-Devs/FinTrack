import { NextResponse } from "next/server";
import { requireAuth, signToken } from "@/server/auth";

export const dynamic = "force-dynamic";

/**
 * Exchanges a still-valid token for a fresh one with the full lifetime, so a
 * user who keeps opening the app is never logged out (sliding session).
 */
export async function POST(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (auth.error) return auth.error;
    return NextResponse.json({ token: signToken(auth.userId) });
  } catch (error) {
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
