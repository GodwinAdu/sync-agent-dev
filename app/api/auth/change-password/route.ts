import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import User from "@/lib/models/user";
import { sendMail } from "@/lib/email/mailer";
import { passwordChangedEmail } from "@/lib/email/templates";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { currentPassword, newPassword } = await request.json();
  if (!currentPassword || !newPassword) {
    return Response.json({ error: "Both current and new password are required" }, { status: 400 });
  }
  if (newPassword.length < 6) {
    return Response.json({ error: "New password must be at least 6 characters" }, { status: 400 });
  }

  await connectPlatformDB();
  const dbUser = await User.findById((user as any)._id);
  if (!dbUser) return Response.json({ error: "User not found" }, { status: 404 });

  const valid = await bcrypt.compare(currentPassword, dbUser.password);
  if (!valid) return Response.json({ error: "Current password is incorrect" }, { status: 400 });

  dbUser.password = await bcrypt.hash(newPassword, 10);
  await dbUser.save();

  // Notify via email (non-blocking)
  const tpl = passwordChangedEmail(dbUser.name);
  sendMail(dbUser.email, tpl.subject, tpl.html).catch(() => {});

  return Response.json({ success: true });
}
