import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjects } from "@/lib/actions/project.action";
import { DashboardClient } from "./_components/dashboard-client";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const result = await getProjects();

  return (
    <DashboardClient
      user={{ id: (user as any)._id.toString(), name: user.name, email: user.email }}
      initialProjects={result.projects || []}
    />
  );
}
