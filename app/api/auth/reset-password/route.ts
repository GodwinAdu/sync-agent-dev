import bcrypt from "bcryptjs";
import { passwordFingerprint, readResetToken } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import User from "@/lib/models/user";

export async function POST(request: Request) {
  const { token, password } = await request.json();

  if (!token || typeof password !== "string" || !password) {
    return Response.json({ error: "Token and password are required" }, { status: 400 });
  }
  if (password.length < 6) {
    return Response.json({ error: "Password must be at least 6 characters" }, { status: 400 });
  }

  const payload = readResetToken(String(token));
  if (payload) await connectPlatformDB();
  const user = payload && (await User.findById(payload.sub));
  if (!user || passwordFingerprint(user.password) !== payload.pwd) {
    return Response.json({ error: "Invalid or expired reset link" }, { status: 400 });
  }

  user.password = await bcrypt.hash(password, 10);
  await user.save();

  return Response.json({ success: true });
}
