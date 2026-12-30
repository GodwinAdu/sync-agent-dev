import bcrypt from "bcryptjs";
import { getCurrentUser, clearAuthCookie } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import User from "@/lib/models/user";
import Project from "@/lib/models/project";
import { deleteProjects } from "@/lib/projects/delete-projects";
import { sendMail } from "@/lib/email/mailer";
import { accountDeletedEmail } from "@/lib/email/templates";

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { password } = await request.json();
  if (!password) return Response.json({ error: "Password is required to confirm deletion" }, { status: 400 });

  await connectPlatformDB();
  const dbUser = await User.findById((user as any)._id);
  if (!dbUser) return Response.json({ error: "User not found" }, { status: 404 });

  const valid = await bcrypt.compare(password, dbUser.password);
  if (!valid) return Response.json({ error: "Incorrect password" }, { status: 400 });

  await deleteProjects(dbUser._id);
  await Project.updateMany({ "members.userId": dbUser._id }, { $pull: { members: { userId: dbUser._id } } });

  // Send goodbye email before deleting
  const tpl = accountDeletedEmail(dbUser.name);
  sendMail(dbUser.email, tpl.subject, tpl.html).catch(() => {});

  // Delete the user
  await User.findByIdAndDelete(dbUser._id);

  // Clear session
  await clearAuthCookie();

  return Response.json({ success: true });
}
