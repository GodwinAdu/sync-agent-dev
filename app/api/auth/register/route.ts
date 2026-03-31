import bcrypt from "bcryptjs";
import { connectPlatformDB } from "@/lib/db/platform";
import User from "@/lib/models/user";
import { setAuthCookie } from "@/lib/auth/session";
import { sendMail } from "@/lib/email/mailer";
import { welcomeEmail } from "@/lib/email/templates";

export async function POST(request: Request) {
  const { name, email, password } = await request.json();

  if (!name || !email || !password) {
    return Response.json({ error: "All fields are required" }, { status: 400 });
  }
  if (password.length < 6) {
    return Response.json({ error: "Password must be at least 6 characters" }, { status: 400 });
  }

  await connectPlatformDB();

  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) {
    return Response.json({ error: "Email already registered" }, { status: 409 });
  }

  const hashed = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email: email.toLowerCase(), password: hashed });

  await setAuthCookie(user._id.toString());

  // Send welcome email (non-blocking)
  const tpl = welcomeEmail(name);
  sendMail(user.email, tpl.subject, tpl.html).catch(() => {});

  return Response.json({ success: true, user: { id: user._id, name: user.name, email: user.email } });
}
