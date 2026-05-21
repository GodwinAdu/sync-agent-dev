import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { LiveInbox } from "./_components/live-inbox";

export default async function InboxPage({ params }: { params: Promise<{ projectId: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const { projectId } = await params;

  return (
    <LiveInbox
      projectId={projectId}
      user={{ id: (user as any)._id.toString(), name: user.name, email: user.email }}
    />
  );
}
