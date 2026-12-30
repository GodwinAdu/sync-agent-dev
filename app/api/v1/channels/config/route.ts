import { encryptCredentials } from "@/lib/crypto/secrets";
import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { connectPlatformDB } from "@/lib/db/platform";
import Project, { IChannelConfig } from "@/lib/models/project";
import { ChannelManager } from "@/lib/agent/customer/channel-manager";
import { pusherService } from "@/lib/realtime/pusher-server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * Verify the current user has admin/owner access to the project.
 */
async function requireProjectAccess(projectId: string) {
  const user = await getCurrentUser();
  if (!user) return null;

  await connectPlatformDB();
  const uid = (user as any)._id;
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
    $or: [
      { userId: uid },
      { members: { $elemMatch: { userId: uid, role: { $in: ["owner", "admin"] } } } },
    ],
  });

  if (!project) return null;
  return { user, project };
}

/**
 * GET /api/v1/channels/config?projectId=...
 *
 * List all configured channels for a project with their connection status.
 * Also checks for credential expiry and returns notifications.
 *
 * Requirements: 10.6, 10.7
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const projectId = url.searchParams.get("projectId");

  if (!projectId) {
    return Response.json(
      { error: "projectId query parameter is required" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const access = await requireProjectAccess(projectId);
  if (!access) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  const { project } = access;
  const channels: IChannelConfig[] = project.customerAgent?.channels || [];

  // Check for credential expiry
  const channelManager = new ChannelManager();
  const expiryNotifications = channelManager.detectExpiringCredentials(channels, projectId);

  // Return channels with sanitized credentials (don't expose secrets)
  const sanitizedChannels = channels.map((ch: any) => ({
    type: ch.type,
    status: ch.status,
    activatedAt: ch.activatedAt,
    lastError: ch.lastError,
    // Only return credential keys, not values (for security)
    credentialKeys: Object.keys(ch.credentials || {}),
    hasCredentials: Object.keys(ch.credentials || {}).length > 0,
    // Where customers write to, which may have been made up here
    inboundAddress: ch.credentials?.inboundAddress,
  }));

  return Response.json(
    {
      success: true,
      channels: sanitizedChannels,
      expiryNotifications,
    },
    { headers: CORS_HEADERS }
  );
}

/**
 * POST /api/v1/channels/config
 *
 * Add or update a channel configuration with credential validation.
 * Validates credentials within 30 seconds, activates on success.
 *
 * Body:
 *   - projectId (required): The project ID
 *   - channelType (required): "whatsapp" | "email" | "sms" | "slack"
 *   - credentials (required): Channel-specific credential object
 *
 * Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.8
 */
export async function POST(request: NextRequest) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const { projectId, channelType, credentials } = body;

  if (!projectId || !channelType || !credentials) {
    return Response.json(
      { error: "projectId, channelType, and credentials are required" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const validTypes = ["whatsapp", "email", "sms", "slack"];
  if (!validTypes.includes(channelType)) {
    return Response.json(
      { error: `channelType must be one of: ${validTypes.join(", ")}` },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const access = await requireProjectAccess(projectId);
  if (!access) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  const { project } = access;

  // Build the channel config for validation
  const channelConfig: IChannelConfig = {
    type: channelType,
    status: "disconnected",
    credentials,
    activatedAt: null,
    lastError: null,
  };

  // Validate and activate using the Channel Manager
  const channelManager = new ChannelManager();
  const updatedConfig = await channelManager.validateAndActivate(channelConfig);
  updatedConfig.credentials = encryptCredentials(updatedConfig.credentials);

  // Update the project's channels array
  const existingChannels: IChannelConfig[] = project.customerAgent?.channels || [];
  const existingIndex = existingChannels.findIndex((ch: any) => ch.type === channelType);

  if (existingIndex >= 0) {
    existingChannels[existingIndex] = updatedConfig;
  } else {
    existingChannels.push(updatedConfig);
  }

  project.customerAgent.channels = existingChannels;
  await project.save();

  // Publish real-time status update via Pusher
  try {
    await pusherService.trigger(
      `private-project-${projectId}`,
      "channel:status_changed",
      {
        channel: channelType,
        status: updatedConfig.status,
        lastError: updatedConfig.lastError,
      }
    );
  } catch {
    // Non-critical: don't fail the request if Pusher is unavailable
  }

  return Response.json(
    {
      success: updatedConfig.status === "connected",
      channel: {
        type: updatedConfig.type,
        status: updatedConfig.status,
        activatedAt: updatedConfig.activatedAt,
        lastError: updatedConfig.lastError,
        inboundAddress: updatedConfig.credentials.inboundAddress,
      },
    },
    {
      status: updatedConfig.status === "connected" ? 200 : 422,
      headers: CORS_HEADERS,
    }
  );
}

/**
 * DELETE /api/v1/channels/config
 *
 * Disconnect a channel, remove stored credentials, and update status.
 *
 * Body:
 *   - projectId (required): The project ID
 *   - channelType (required): The channel type to disconnect
 *
 * Requirements: 10.9
 */
export async function DELETE(request: NextRequest) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const { projectId, channelType } = body;

  if (!projectId || !channelType) {
    return Response.json(
      { error: "projectId and channelType are required" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const validTypes = ["whatsapp", "email", "sms", "slack"];
  if (!validTypes.includes(channelType)) {
    return Response.json(
      { error: `channelType must be one of: ${validTypes.join(", ")}` },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const access = await requireProjectAccess(projectId);
  if (!access) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  const { project } = access;
  const existingChannels: IChannelConfig[] = project.customerAgent?.channels || [];
  const channelIndex = existingChannels.findIndex((ch: any) => ch.type === channelType);

  if (channelIndex < 0) {
    return Response.json(
      { error: `Channel ${channelType} is not configured` },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  // Disconnect the channel using Channel Manager
  const channelManager = new ChannelManager();
  const disconnectedConfig = channelManager.disconnect(existingChannels[channelIndex]);
  existingChannels[channelIndex] = disconnectedConfig;

  project.customerAgent.channels = existingChannels;
  await project.save();

  // Publish real-time status update via Pusher
  try {
    await pusherService.trigger(
      `private-project-${projectId}`,
      "channel:status_changed",
      {
        channel: channelType,
        status: "disconnected",
      }
    );
  } catch {
    // Non-critical: don't fail the request if Pusher is unavailable
  }

  return Response.json(
    {
      success: true,
      channel: {
        type: disconnectedConfig.type,
        status: disconnectedConfig.status,
      },
    },
    { headers: CORS_HEADERS }
  );
}
