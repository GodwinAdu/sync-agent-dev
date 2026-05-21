import type { GuestIdentity } from "./types";

const STORAGE_KEY = "syncagent_guest_identity";

/**
 * Manages persistence of guest identity data.
 * Uses localStorage when available, falls back to in-memory storage
 * for private browsing or quota-exceeded scenarios.
 */
export class GuestStorageManager {
  private memoryFallback: GuestIdentity | null = null;
  private storageAvailable: boolean;

  constructor() {
    this.storageAvailable = this.checkStorageAvailability();
  }

  /** Check if localStorage is available and writable */
  private checkStorageAvailability(): boolean {
    try {
      const testKey = "__syncagent_storage_test__";
      localStorage.setItem(testKey, "1");
      localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  /** Retrieve stored guest identity, returns null if not found or corrupted */
  get(): GuestIdentity | null {
    if (!this.storageAvailable) {
      return this.memoryFallback;
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }

      const parsed = JSON.parse(raw);

      // Validate required fields
      if (
        typeof parsed.name !== "string" ||
        parsed.name.length === 0 ||
        typeof parsed.email !== "string" ||
        parsed.email.length === 0 ||
        typeof parsed.guestId !== "string" ||
        !parsed.guestId.startsWith("guest_") ||
        (parsed.phone !== null && typeof parsed.phone !== "string")
      ) {
        // Corrupted data — clear and return null
        this.clear();
        return null;
      }

      return {
        name: parsed.name,
        email: parsed.email,
        phone: parsed.phone ?? null,
        guestId: parsed.guestId,
      };
    } catch {
      // Unparseable JSON — clear and return null
      this.clear();
      return null;
    }
  }

  /** Store guest identity, falls back to memory if localStorage unavailable */
  set(identity: GuestIdentity): void {
    if (!this.storageAvailable) {
      this.memoryFallback = identity;
      return;
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(identity));
    } catch {
      // Storage write failed (quota exceeded, etc.) — fall back to memory
      this.memoryFallback = identity;
    }
  }

  /** Clear stored identity from both localStorage and memory fallback */
  clear(): void {
    this.memoryFallback = null;
    if (this.storageAvailable) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Silently ignore removal errors
      }
    }
  }
}
