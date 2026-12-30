import { createHmac } from "node:crypto";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { connectPlatformDB } from "@/lib/db/platform";
import User, { type IUser } from "@/lib/models/user";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error("JWT_SECRET environment variable is not set");
const COOKIE_NAME = "sa_token";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export function signToken(userId: string) {
  return jwt.sign({ sub: userId }, JWT_SECRET!, { expiresIn: MAX_AGE });
}

export function verifyToken(token: string): { sub: string } | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET!) as { sub: string; purpose?: string };
    // Links sent by email are signed with the same secret, but they aren't sessions
    return payload.purpose ? null : payload;
  } catch {
    return null;
  }
}

/**
 * A password reset link that works once: it carries a fingerprint of the current
 * password, so using it, or changing the password in any other way, ends it.
 */
export function signResetToken(user: { _id: unknown; password: string }): string {
  return jwt.sign({ sub: String(user._id), purpose: "reset", pwd: passwordFingerprint(user.password) }, JWT_SECRET!, { expiresIn: "1h" });
}

export function readResetToken(token: string): { sub: string; pwd: string } | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET!) as any;
    return payload.purpose === "reset" && payload.pwd ? payload : null;
  } catch {
    return null;
  }
}

export function passwordFingerprint(passwordHash: string): string {
  return createHmac("sha256", JWT_SECRET!).update(passwordHash).digest("hex").slice(0, 32);
}

export async function setAuthCookie(userId: string) {
  const token = signToken(userId);
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: MAX_AGE,
    path: "/",
  });
}

export async function clearAuthCookie() {
  (await cookies()).delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<IUser | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  await connectPlatformDB();
  const user = await User.findById(payload.sub).select("-password").lean();
  return user as IUser | null;
}
