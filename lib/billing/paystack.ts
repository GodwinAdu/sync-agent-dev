const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY!;
const BASE = "https://api.paystack.co";

function headers() {
  return {
    Authorization: `Bearer ${PAYSTACK_SECRET}`,
    "Content-Type": "application/json",
  };
}

// Plan amounts in pesewas (GHS × 100)
export const PAYSTACK_PLANS: Record<string, { amount: number; label: string }> = {
  starter:    { amount: 150_00, label: "Starter Plan" },   // GH₵150
  pro:        { amount: 500_00, label: "Pro Plan" },        // GH₵500
  enterprise: { amount: 0,      label: "Enterprise Plan" },
};

export async function initializeTransaction(email: string, plan: string, metadata: Record<string, any>) {
  const paystackPlan = PAYSTACK_PLANS[plan];
  if (!paystackPlan) throw new Error(`Unknown plan: ${plan}`);

  const res = await fetch(`${BASE}/transaction/initialize`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      email,
      amount: paystackPlan.amount,
      currency: "GHS",
      metadata,
      callback_url: `${process.env.NEXT_PUBLIC_APP_URL}/api/billing/callback?plan=${plan}`,
    }),
  });

  const data = await res.json();
  if (!data.status) throw new Error(data.message || "Paystack init failed");
  return data.data as { authorization_url: string; access_code: string; reference: string };
}

export async function verifyTransaction(reference: string) {
  const res = await fetch(`${BASE}/transaction/verify/${reference}`, { headers: headers() });
  const data = await res.json();
  if (!data.status) throw new Error(data.message || "Verification failed");
  return data.data;
}

export async function cancelSubscription(subscriptionCode: string, emailToken: string) {
  const res = await fetch(`${BASE}/subscription/disable`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ code: subscriptionCode, token: emailToken }),
  });
  const data = await res.json();
  if (!data.status) throw new Error(data.message || "Cancel failed");
  return data;
}

export async function getSubscription(subscriptionCode: string) {
  const res = await fetch(`${BASE}/subscription/${subscriptionCode}`, { headers: headers() });
  const data = await res.json();
  if (!data.status) throw new Error(data.message || "Fetch failed");
  return data.data;
}

export function verifyWebhookSignature(body: string, signature: string): boolean {
  const crypto = require("crypto");
  const hash = crypto.createHmac("sha512", PAYSTACK_SECRET).update(body).digest("hex");
  return hash === signature;
}
