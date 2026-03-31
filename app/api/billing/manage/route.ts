import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { cancelSubscription } from "@/lib/billing/paystack";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) return Response.json({ error: "projectId is required" }, { status: 400 });

  await connectPlatformDB();
  const uid = (user as any)._id;
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [{ userId: uid }, { "members.userId": uid }],
  }).select("plan subscriptionStatus subscriptionCode").lean();

  if (!project) return Response.json({ error: "Project not found" }, { status: 404 });

  return Response.json({
    plan: project.plan,
    subscriptionStatus: project.subscriptionStatus || "none",
    hasSubscription: !!project.subscriptionCode,
  });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { projectId } = await request.json();
  if (!projectId) return Response.json({ error: "projectId is required" }, { status: 400 });

  await connectPlatformDB();
  const uid = (user as any)._id;
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [{ userId: uid }, { members: { $elemMatch: { userId: uid, role: { $in: ["owner", "admin"] } } } }],
  });

  if (!project) return Response.json({ error: "Project not found" }, { status: 404 });
  if (!project.subscriptionCode || !project.subscriptionEmailToken) {
    return Response.json({ error: "No active subscription" }, { status: 400 });
  }

  try {
    await cancelSubscription(project.subscriptionCode, project.subscriptionEmailToken);
    project.plan = "free";
    project.subscriptionCode = null;
    project.subscriptionEmailToken = null;
    project.subscriptionStatus = "cancelled";
    await project.save();
    return Response.json({ success: true, plan: "free" });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
