import { verifyTransaction } from "@/lib/billing/paystack";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import { redirect } from "next/navigation";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const reference = searchParams.get("reference");
  const plan = searchParams.get("plan") as "starter" | "pro" | "enterprise" | null;

  if (!reference || !plan) {
    return redirect("/dashboard?billing=error&reason=missing_params");
  }

  try {
    const tx = await verifyTransaction(reference);

    if (tx.status !== "success") {
      return redirect("/dashboard?billing=error&reason=payment_failed");
    }

    const projectId = tx.metadata?.projectId;
    if (!projectId) {
      return redirect("/dashboard?billing=error&reason=missing_project");
    }

    await connectPlatformDB();
    await Project.findByIdAndUpdate(projectId, {
      plan,
      subscriptionStatus: "active",
    });

    return redirect("/dashboard?billing=success");
  } catch (e: any) {
    return redirect(`/dashboard?billing=error&reason=${encodeURIComponent(e.message)}`);
  }
}
