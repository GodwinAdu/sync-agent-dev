import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getProject } from "@/lib/actions/project-detail.action";
import { ProjectDetail } from "./_components/project-detail";

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const { projectId } = await params;
  const result = await getProject(projectId);
  if (!result.success || !result.project) redirect("/dashboard");

  return (
    <ProjectDetail
      user={{ id: (user as any)._id.toString(), name: user.name, email: user.email }}
      project={result.project}
    />
  );
}
