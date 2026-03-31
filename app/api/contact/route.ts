import { sendMail } from "@/lib/email/mailer";
import { contactFormEmail } from "@/lib/email/templates";

export async function POST(request: Request) {
  const body = await request.json();
  const { firstName, lastName, email, subject, message } = body;

  if (!firstName || !lastName || !email || !subject || !message) {
    return Response.json({ error: "All fields are required" }, { status: 400 });
  }

  try {
    const tpl = contactFormEmail({ firstName, lastName, email, subject, message });
    await sendMail(process.env.SMTP_USER || "support@syncagent.dev", tpl.subject, tpl.html);
    return Response.json({ success: true });
  } catch (e: any) {
    return Response.json({ error: "Failed to send message" }, { status: 500 });
  }
}
