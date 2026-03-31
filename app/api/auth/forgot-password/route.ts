import jwt from "jsonwebtoken";
import { connectPlatformDB } from "@/lib/db/platform";
import User from "@/lib/models/user";
import { sendMail } from "@/lib/email/mailer";
import { passwordResetEmail } from "@/lib/email/templates";

const JWT_SECRET = process.env.JWT_SECRET!;

export async function POST(request: Request) {
  const { email } = await request.json();
  if (!email) return Response.json({ error: "Email is required" }, { status: 400 });

  await connectPlatformDB();
  const user = await User.findOne({ email: email.toLowerCase() });

  // Always return success to prevent email enumeration
  if (!user) return Response.json({ success: true });

  const token = jwt.sign({ sub: user._id.toString(), purpose: "reset" }, JWT_SECRET, { expiresIn: "1h" });
  const tpl = passwordResetEmail(user.name, token);
  await sendMail(user.email, tpl.subject, tpl.html).catch(() => {});

  return Response.json({ success: true });
}
