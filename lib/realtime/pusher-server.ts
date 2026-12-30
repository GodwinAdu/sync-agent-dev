/**
 * Interface for Pusher trigger operations.
 * Allows dependency injection for testing.
 */
export interface IPusherService {
  trigger(channel: string, event: string, data: Record<string, any>): Promise<void>;
}

/**
 * Lazily-initialized Pusher instance.
 * Only loads the `pusher` package when actually called, avoiding import errors
 * in environments where the package isn't installed (e.g., tests using DI).
 */
let _pusherInstance: any = null;

function getPusherInstance() {
  if (!_pusherInstance) {
    // Dynamic require to avoid top-level import failure when package is missing
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Pusher = require("pusher");
    _pusherInstance = new Pusher({
      appId: process.env.PUSHER_APP_ID || "",
      key: process.env.NEXT_PUBLIC_PUSHER_KEY || "",
      secret: process.env.PUSHER_SECRET || "",
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "us2",
      useTLS: true,
    });
  }
  return _pusherInstance;
}

/**
 * Default Pusher service implementation using the real Pusher SDK.
 * Server-side only — used by the Handoff Engine, Live Inbox API routes, and Channel Router.
 *
 * Requires environment variables:
 * - PUSHER_APP_ID
 * - NEXT_PUBLIC_PUSHER_KEY
 * - PUSHER_SECRET
 * - NEXT_PUBLIC_PUSHER_CLUSTER
 */
export const pusherService: IPusherService = {
  async trigger(channel: string, event: string, data: Record<string, any>): Promise<void> {
    const pusher = getPusherInstance();
    await pusher.trigger(channel, event, data);
  },
};

/** Sign a browser's request to listen to a private or presence channel. */
export function authorizeChannel(socketId: string, channel: string, member?: { user_id: string; user_info?: any }) {
  return getPusherInstance().authorizeChannel(socketId, channel, member);
}
