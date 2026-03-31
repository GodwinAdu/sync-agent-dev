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
    return jwt.verify(token, JWT_SECRET!) as { sub: string };
  } catch {
    return null;
  }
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
