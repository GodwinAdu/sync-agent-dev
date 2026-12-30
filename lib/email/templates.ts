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

export function passwordChangedEmail(name: string) {
  return {
    subject: "Your password was changed — SyncAgent",
    html: wrapper(`
      <h2 style="font-size:22px;margin:0 0 12px">Password changed</h2>
      <p style="color:#6b7280;line-height:1.6;margin:0 0 24px">
        Hi ${name}, your SyncAgent password was just changed. If you did this, no action is needed.
      </p>
      <p style="color:#6b7280;line-height:1.6;margin:0 0 24px">
        If you didn't change your password, <a href="${BASE_URL}/auth/forgot-password" style="color:#10b981">reset it immediately</a> and contact support.
      </p>
    `),
  };
}

export function weeklyDigestEmail(data: {
  ownerName: string;
  projects: {
    name: string;
    requestsThisWeek: number;
    errorsThisWeek: number;
    avgLatency: number;
  }[];
  totalRequests: number;
  totalErrors: number;
}) {
  const projectRows = data.projects.map((p) => {
    return `
      <tr style="border-bottom:1px solid #e5e7eb">
        <td style="padding:10px 0;font-weight:600">${p.name}</td>
        <td style="padding:10px 0;text-align:center">${p.requestsThisWeek.toLocaleString()}</td>
        <td style="padding:10px 0;text-align:center;color:${p.errorsThisWeek > 0 ? '#ef4444' : '#6b7280'}">${p.errorsThisWeek}</td>
        <td style="padding:10px 0;text-align:center">${p.avgLatency}ms</td>
      </tr>`;
  }).join("");

  return {
    subject: `Weekly digest — ${data.totalRequests.toLocaleString()} requests this week`,
    html: wrapper(`
      <h2 style="font-size:22px;margin:0 0 12px">Your weekly SyncAgent digest</h2>
      <p style="color:#6b7280;line-height:1.6;margin:0 0 24px">
        Hi ${data.ownerName}, here's a summary of your SyncAgent usage this week.
      </p>
      <div style="display:flex;gap:16px;margin-bottom:24px">
        <div style="flex:1;padding:16px;background:#f0fdf4;border-radius:10px;text-align:center">
          <div style="font-size:24px;font-weight:700;color:#10b981">${data.totalRequests.toLocaleString()}</div>
          <div style="font-size:12px;color:#6b7280;margin-top:4px">Requests</div>
        </div>
        <div style="flex:1;padding:16px;background:${data.totalErrors > 0 ? '#fef2f2' : '#f0fdf4'};border-radius:10px;text-align:center">
          <div style="font-size:24px;font-weight:700;color:${data.totalErrors > 0 ? '#ef4444' : '#10b981'}">${data.totalErrors}</div>
          <div style="font-size:12px;color:#6b7280;margin-top:4px">Errors</div>
        </div>
      </div>
      <table style="width:100%;font-size:13px;border-collapse:collapse;margin-bottom:24px">
        <thead>
          <tr style="border-bottom:2px solid #e5e7eb">
            <th style="padding:8px 0;text-align:left;color:#9ca3af;font-size:11px;text-transform:uppercase">Project</th>
            <th style="padding:8px 0;text-align:center;color:#9ca3af;font-size:11px;text-transform:uppercase">Requests</th>
            <th style="padding:8px 0;text-align:center;color:#9ca3af;font-size:11px;text-transform:uppercase">Errors</th>
            <th style="padding:8px 0;text-align:center;color:#9ca3af;font-size:11px;text-transform:uppercase">Latency</th>
          </tr>
        </thead>
        <tbody>${projectRows}</tbody>
      </table>
      <a href="${BASE_URL}/dashboard" style="display:inline-block;padding:12px 24px;background:linear-gradient(135deg,#10b981,#0d9488);color:#fff;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px">
        View Dashboard
      </a>
      <p style="color:#9ca3af;font-size:11px;margin:24px 0 0">
        You're receiving this because weekly digests are enabled. Disable them in your project settings.
      </p>
    `),
  };
}

export function accountDeletedEmail(name: string) {
  return {
    subject: "Your SyncAgent account has been deleted",
    html: wrapper(`
      <h2 style="font-size:22px;margin:0 0 12px">Account deleted</h2>
      <p style="color:#6b7280;line-height:1.6;margin:0 0 24px">
        Hi ${name}, your SyncAgent account and all associated data have been permanently deleted.
      </p>
      <p style="color:#6b7280;line-height:1.6;margin:0">
        If this was a mistake, please contact <a href="mailto:support@syncagent.dev" style="color:#10b981">support@syncagent.dev</a>.
      </p>
    `),
  };
}
