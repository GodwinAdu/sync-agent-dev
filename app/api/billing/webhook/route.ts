import { verifyWebhookSignature } from "@/lib/billing/paystack";
import { connectPlatformDB } from "@/lib/db/platform";
import Project from "@/lib/models/project";

export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get("x-paystack-signature") || "";

  if (!verifyWebhookSignature(body, signature)) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(body);
  await connectPlatformDB();

  switch (event.event) {
    case "subscription.create": {
      const { customer, subscription_code, email_token, plan, metadata } = event.data;
      if (!metadata?.projectId) break;

      const project = await Project.findById(metadata.projectId);
      if (!project) break;

      project.plan = planFromPaystackCode(plan.plan_code);
      project.paystackCustomerCode = customer.customer_code;
      project.subscriptionCode = subscription_code;
      project.subscriptionEmailToken = email_token;
      project.subscriptionStatus = "active";
      await project.save();
      break;
    }

    case "charge.success": {
      const { metadata } = event.data;
      if (!metadata?.projectId || !metadata?.plan) break;

      await Project.findByIdAndUpdate(metadata.projectId, {
        plan: metadata.plan,
        subscriptionStatus: "active",
      });
      break;
    }

    case "subscription.not_renew":
    case "subscription.disable": {
      const { subscription_code } = event.data;
      await Project.findOneAndUpdate(
        { subscriptionCode: subscription_code },
        { plan: "free", subscriptionCode: null, subscriptionEmailToken: null, subscriptionStatus: "cancelled" }
      );
      break;
    }
  }

  return Response.json({ received: true });
}

function planFromPaystackCode(code: string): "starter" | "pro" | "enterprise" {
  if (code.includes("starter")) return "starter";
  if (code.includes("pro")) return "pro";
  if (code.includes("enterprise")) return "enterprise";
  return "starter";
}
