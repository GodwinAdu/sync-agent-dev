import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { connectPlatformDB } from "@/lib/db/platform";
import User from "@/lib/models/user";

const JWT_SECRET = process.env.JWT_SECRET!;

export async function POST(request: Request) {
  const { token, password } = await request.json();

  if (!token || !password) {
    return Response.json({ error: "Token and password are required" }, { status: 400 });
  }
  if (password.length < 6) {
    return Response.json({ error: "Password must be at least 6 characters" }, { status: 400 });
  }

  let payload: { sub: string; purpose: string };
  try {
    payload = jwt.verify(token, JWT_SECRET) as any;
    if (payload.purpose !== "reset") throw new Error();
  } catch {
    return Response.json({ error: "Invalid or expired reset link" }, { status: 400 });
  }

  await connectPlatformDB();
  const user = await User.findById(payload.sub);
  if (!user) return Response.json({ error: "User not found" }, { status: 404 });

  user.password = await bcrypt.hash(password, 10);
  await user.save();

  return Response.json({ success: true });
}
