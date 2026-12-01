import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";
import { connectDB } from "./db";

// HS256, payload { userId } where userId is the app-level UUID (never the
// Mongo _id). Lifetime comes from JWT_EXPIRES_IN (default 365 days); it used to
// be hard-coded to 7d, which ignored the env setting.
export function getJWTSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || typeof secret !== "string") {
    throw new Error("JWT_SECRET is missing or invalid");
  }
  return secret;
}

const DEFAULT_EXPIRES_IN = "365d";

/**
 * "365d", "12h", "90 days" etc. are passed through. A bare number ("365") is
 * read as days — jsonwebtoken would otherwise treat a unitless string as
 * milliseconds and the token would expire instantly.
 */
export function getTokenExpiry(): string {
  const raw = process.env.JWT_EXPIRES_IN?.trim();
  if (!raw) return DEFAULT_EXPIRES_IN;
  if (/^\d+$/.test(raw)) return `${raw}d`;
  return raw;
}

export function signToken(userId: string): string {
  return jwt.sign({ userId }, getJWTSecret(), {
    expiresIn: getTokenExpiry() as jwt.SignOptions["expiresIn"],
    algorithm: "HS256",
  });
}

export type AuthResult =
  | { userId: string; error?: undefined }
  | { userId?: undefined; error: NextResponse };

/**
 * Mirrors the Express authMiddleware:
 * - missing/malformed Authorization header -> 401 {"message":"Unauthorized"}
 * - verify failure -> 401 {"message":"Invalid token"}
 * Also ensures the DB connection is established before handlers run.
 */
export async function requireAuth(req: Request): Promise<AuthResult> {
  try {
    await connectDB();
  } catch {
    // Mirror the Express catch-all: storage-layer failures surface as
    // 500 {"message":"Server error"} rather than a bare framework 500.
    return {
      error: NextResponse.json({ message: "Server error" }, { status: 500 }),
    };
  }

  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      error: NextResponse.json({ message: "Unauthorized" }, { status: 401 }),
    };
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, getJWTSecret(), {
      algorithms: ["HS256"],
    }) as { userId: string };
    return { userId: decoded.userId };
  } catch {
    return {
      error: NextResponse.json({ message: "Invalid token" }, { status: 401 }),
    };
  }
}
