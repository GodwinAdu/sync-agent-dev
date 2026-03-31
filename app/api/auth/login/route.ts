import bcrypt from "bcryptjs";
import { connectPlatformDB } from "@/lib/db/platform";
import User from "@/lib/models/user";
import { setAuthCookie } from "@/lib/auth/session";

export async function POST(request: Request) {
  const { email, password } = await request.json();

  if (!email || !password) {
    return Response.json({ error: "Email and password are required" }, { status: 400 });
  }

  await connectPlatformDB();

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return Response.json({ error: "Invalid email or password" }, { status: 401 });
  }

  await setAuthCookie(user._id.toString());

  return Response.json({ success: true, user: { id: user._id, name: user.name, email: user.email } });
}
