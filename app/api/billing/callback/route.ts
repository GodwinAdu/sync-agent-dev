import { verifyTransaction } from "@/lib/billing/paystack";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";
import User from "@/lib/models/user";
import { sendMail } from "@/lib/email/mailer";
import { paymentReceiptEmail } from "@/lib/email/templates";
import { redirect } from "next/navigation";

const PLAN_PRICES: Record<string, string> = {
  starter: "GH₵150.00",
  pro: "GH₵500.00",
  enterprise: "Custom",
};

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

    const project = await Project.findByIdAndUpdate(
      projectId,
      { plan, subscriptionStatus: "active" },
      { new: true }
    ).select("name userId").lean() as any;

    // Send receipt email
    if (project) {
      const owner = await User.findById(project.userId).select("name email").lean() as any;
      if (owner) {
        const tpl = paymentReceiptEmail({
          ownerName: owner.name,
          projectName: project.name,
          plan,
          amount: PLAN_PRICES[plan] || "—",
          reference,
          date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
        });
        sendMail(owner.email, tpl.subject, tpl.html).catch(() => {});
      }
    }

    return redirect("/dashboard?billing=success");
  } catch (e: any) {
    return redirect(`/dashboard?billing=error&reason=${encodeURIComponent(e.message)}`);
  }
}
