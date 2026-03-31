const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100";

const wrapper = (content: string) => `
<div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:40px 20px">
  <div style="margin-bottom:32px">
    <span style="display:inline-block;width:32px;height:32px;background:linear-gradient(135deg,#10b981,#0d9488);border-radius:8px;color:#fff;font-weight:700;font-size:14px;line-height:32px;text-align:center">S</span>
    <span style="font-weight:700;font-size:18px;margin-left:8px;vertical-align:middle">SyncAgent</span>
  </div>
  ${content}
  <div style="margin-top:40px;padding-top:20px;border-top:1px solid #e5e7eb;font-size:12px;color:#9ca3af">
    © ${new Date().getFullYear()} SyncAgent. All rights reserved.
  </div>
</div>`;

export function welcomeEmail(name: string) {
  return {
    subject: "Welcome to SyncAgent 🚀",
    html: wrapper(`
      <h2 style="font-size:22px;margin:0 0 12px">Welcome, ${name}!</h2>
      <p style="color:#6b7280;line-height:1.6;margin:0 0 24px">
        Your account is ready. You can now create projects, generate API keys, and embed an AI agent into any app.
      </p>
      <a href="${BASE_URL}/dashboard" style="display:inline-block;padding:12px 24px;background:linear-gradient(135deg,#10b981,#0d9488);color:#fff;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px">
        Go to Dashboard
      </a>
      <p style="color:#6b7280;line-height:1.6;margin:24px 0 0;font-size:14px">
        Need help getting started? Check out our <a href="${BASE_URL}/docs" style="color:#10b981">documentation</a>.
      </p>
    `),
  };
}

export function passwordResetEmail(name: string, token: string) {
  const link = `${BASE_URL}/auth/reset-password?token=${token}`;
  return {
    subject: "Reset your password — SyncAgent",
    html: wrapper(`
      <h2 style="font-size:22px;margin:0 0 12px">Reset your password</h2>
      <p style="color:#6b7280;line-height:1.6;margin:0 0 24px">
        Hi ${name}, we received a request to reset your password. Click the button below to choose a new one. This link expires in 1 hour.
      </p>
      <a href="${link}" style="display:inline-block;padding:12px 24px;background:linear-gradient(135deg,#10b981,#0d9488);color:#fff;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px">
        Reset Password
      </a>
      <p style="color:#9ca3af;font-size:13px;margin:24px 0 0;line-height:1.5">
        If you didn't request this, you can safely ignore this email. Your password won't change.
      </p>
    `),
  };
}

export function contactFormEmail(data: { firstName: string; lastName: string; email: string; subject: string; message: string }) {
  return {
    subject: `[Contact] ${data.subject} — from ${data.firstName} ${data.lastName}`,
    html: wrapper(`
      <h2 style="font-size:22px;margin:0 0 16px">New contact form submission</h2>
      <table style="width:100%;font-size:14px;border-collapse:collapse">
        <tr><td style="padding:8px 0;color:#9ca3af;width:100px">Name</td><td style="padding:8px 0">${data.firstName} ${data.lastName}</td></tr>
        <tr><td style="padding:8px 0;color:#9ca3af">Email</td><td style="padding:8px 0"><a href="mailto:${data.email}" style="color:#10b981">${data.email}</a></td></tr>
        <tr><td style="padding:8px 0;color:#9ca3af">Subject</td><td style="padding:8px 0">${data.subject}</td></tr>
      </table>
      <div style="margin-top:16px;padding:16px;background:#f9fafb;border-radius:10px;font-size:14px;line-height:1.6;color:#374151;white-space:pre-wrap">${data.message}</div>
    `),
  };
}
