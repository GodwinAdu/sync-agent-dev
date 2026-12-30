"use client";

import PusherClient from "pusher-js";

let pusherInstance: PusherClient | null = null;

/**
 * Get or create a singleton Pusher client instance.
 * Client-side only — used by the Live Inbox and other real-time dashboard components.
 *
 * Returns null when Pusher isn't set up. It only makes updates faster.
 *
 * Environment variables:
 * - NEXT_PUBLIC_PUSHER_KEY
 * - NEXT_PUBLIC_PUSHER_CLUSTER
 */
export function getPusherClient(): PusherClient | null {
  if (!process.env.NEXT_PUBLIC_PUSHER_KEY) return null;
  if (!pusherInstance) {
    pusherInstance = new PusherClient(
      process.env.NEXT_PUBLIC_PUSHER_KEY,
      {
        cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "us2",
        authEndpoint: "/api/pusher/auth",
      }
    );
  }
  return pusherInstance;
}

/**
 * Disconnect and destroy the Pusher client instance.
 * Call this on unmount or when navigating away from real-time pages.
 */
export function disconnectPusher(): void {
  if (pusherInstance) {
    pusherInstance.disconnect();
    pusherInstance = null;
  }
}
