import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { initializeTransaction, PAYSTACK_PLANS } from "@/lib/billing/paystack";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { plan, projectId } = await request.json();
  if (!plan || !PAYSTACK_PLANS[plan]) {
    return Response.json({ error: "Invalid plan" }, { status: 400 });
  }
  if (plan === "free") {
    return Response.json({ error: "Cannot subscribe to free plan" }, { status: 400 });
  }
  if (!projectId) {
    return Response.json({ error: "projectId is required" }, { status: 400 });
  }

  await connectPlatformDB();

  const uid = (user as any)._id;
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [{ userId: uid }, { members: { $elemMatch: { userId: uid, role: { $in: ["owner", "admin"] } } } }],
  });
  if (!project) return Response.json({ error: "Project not found" }, { status: 404 });

  try {
    const data = await initializeTransaction(user.email, plan, {
      projectId: project._id.toString(),
      plan,
    });
    return Response.json({ url: data.authorization_url, reference: data.reference });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
