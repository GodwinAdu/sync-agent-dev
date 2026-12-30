import { signResetToken } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import User from "@/lib/models/user";
import { sendMail } from "@/lib/email/mailer";
import { passwordResetEmail } from "@/lib/email/templates";

export async function POST(request: Request) {
  const { email } = await request.json();
  if (!email || typeof email !== "string") return Response.json({ error: "Email is required" }, { status: 400 });

  await connectPlatformDB();
  const user = await User.findOne({ email: email.toLowerCase() });

  // Always return success to prevent email enumeration
  if (!user) return Response.json({ success: true });

  const token = signResetToken(user);
  const tpl = passwordResetEmail(user.name, token);
  await sendMail(user.email, tpl.subject, tpl.html).catch(() => {});

  return Response.json({ success: true });
}
