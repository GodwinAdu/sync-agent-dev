import { getCurrentUser } from "@/lib/auth/session";
import { canUseInbox } from "@/lib/auth/project-access";
import Conversation from "@/lib/models/conversation";
import { authorizeChannel } from "@/lib/realtime/pusher-server";

/**
 * POST /api/pusher/auth
 *
 * Lets a signed-in team member listen to the live updates of their own projects.
 */
export async function POST(request: Request) {
  const user = (await getCurrentUser()) as any;
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const form = new URLSearchParams(await request.text());
  const socketId = form.get("socket_id") ?? "";
  const channel = form.get("channel_name") ?? "";
  const [, kind, id] = channel.match(/^(private-project|presence-inbox|private-conversation)-([0-9a-f]{24})$/) ?? [];
  if (!kind || !/^\d+\.\d+$/.test(socketId)) return Response.json({ error: "Invalid channel" }, { status: 400 });

  let projectId: unknown = id;
  if (kind === "private-conversation") {
    projectId = ((await Conversation.findById(id).select("projectId").lean()) as any)?.projectId;
  }
  if (!(await canUseInbox(user._id, projectId, "read"))) return Response.json({ error: "Forbidden" }, { status: 403 });

  const member = kind === "presence-inbox" ? { user_id: String(user._id), user_info: { name: user.name } } : undefined;
  return Response.json(authorizeChannel(socketId, channel, member));
}
