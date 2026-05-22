// @vitest-environment jsdom

/**
 * Unit tests for SyncAgentCustomerChat component (Task 5.7)
 *
 * Tests:
 * - Floating mode renders toggle button, inline mode does not
 * - Config validation throws correct errors
 * - Guest form displayed when not identified, chat UI when identified
 * - `externalUserId` skips guest form
 * - `onEscalated` fires exactly once
 * - Rating submission disables controls
 * - `welcomeMessage` prop precedence over API welcome
 *
 * Validates: Requirements 1.2, 1.3, 2.1, 2.4, 4.4, 6.3, 3.9, 8.3
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { SyncAgentCustomerChat } from "./customer-chat";

// ─── Mock useCustomerChat hook ────────────────────────────────────────────────

const mockSendMessage = vi.fn();
const mockRateConversation = vi.fn().mockResolvedValue(undefined);
const mockIdentifyGuest = vi.fn();
const mockReset = vi.fn();

let mockHookReturn = {
  messages: [] as any[],
  conversationId: null as string | null,
  isLoading: false,
  isEscalated: false,
  isResolved: false,
  error: null as Error | null,
  welcomeMessage: null as string | null,
  sendMessage: mockSendMessage,
  rateConversation: mockRateConversation,
  reset: mockReset,
  isIdentified: true,
  guestIdentity: null as any,
  identifyGuest: mockIdentifyGuest,
};

vi.mock("./use-customer-chat", () => ({
  useCustomerChat: (opts: any) => {
    // If externalUserId is provided, force isIdentified to true
    if (opts?.externalUserId) {
      return { ...mockHookReturn, isIdentified: true };
    }
    return mockHookReturn;
  },
}));

// Mock usePusherMessages to avoid Pusher dependency — use stable reference
const mockDisconnect = vi.fn();
vi.mock("./use-pusher-messages", () => ({
  usePusherMessages: () => ({
    isConnected: false,
    disconnect: mockDisconnect,
  }),
}));

// ─── Suppress expected console errors ─────────────────────────────────────────

const originalError = console.error;
beforeEach(() => {
  // Reset mock state
  mockHookReturn = {
    messages: [],
    conversationId: null,
    isLoading: false,
    isEscalated: false,
    isResolved: false,
    error: null,
    welcomeMessage: null,
    sendMessage: mockSendMessage,
    rateConversation: mockRateConversation,
    reset: mockReset,
    isIdentified: true,
    guestIdentity: null,
    identifyGuest: mockIdentifyGuest,
  };
  mockSendMessage.mockClear();
  mockRateConversation.mockClear().mockResolvedValue(undefined);
  mockIdentifyGuest.mockClear();
  mockReset.mockClear();
  localStorage.clear();

  console.error = (...args: any[]) => {
    if (
      typeof args[0] === "string" &&
      (args[0].includes("SyncAgentCustomerChat") ||
        args[0].includes("Error: Uncaught") ||
        args[0].includes("The above error"))
    ) {
      return;
    }
    originalError(...args);
  };
});
afterEach(() => {
  console.error = originalError;
  localStorage.clear();
});

// ─── Test config ──────────────────────────────────────────────────────────────

const validConfig = {
  apiKey: "sk_test_123",
  connectionString: "mongodb://localhost/test",
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("SyncAgentCustomerChat - Main Component (Task 5.7)", () => {
  // ─── Floating mode renders toggle button, inline mode does not ──────────────
  // Validates: Requirements 1.2, 1.3

  describe("Floating vs Inline mode rendering", () => {
    it("floating mode renders a toggle button (aria-label 'Open chat' when closed)", () => {
      render(
        <SyncAgentCustomerChat config={validConfig} mode="floating" />
      );

      const toggleButton = screen.getByLabelText("Open chat");
      expect(toggleButton).toBeDefined();
      expect(toggleButton.getAttribute("aria-expanded")).toBe("false");
    });

    it("floating mode (default) renders a toggle button when no mode specified", () => {
      render(
        <SyncAgentCustomerChat config={validConfig} />
      );

      const toggleButton = screen.getByLabelText("Open chat");
      expect(toggleButton).toBeDefined();
    });

    it("inline mode does NOT render a toggle button", () => {
      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      expect(screen.queryByLabelText("Open chat")).toBeNull();
      expect(screen.queryByLabelText("Close chat")).toBeNull();
    });

    it("inline mode renders the chat panel always visible (no toggle needed)", () => {
      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      // Chat region should be visible immediately
      expect(screen.getByRole("region", { name: "Customer chat" })).toBeDefined();
    });

    it("floating mode hides chat panel when closed (default)", () => {
      render(
        <SyncAgentCustomerChat config={validConfig} mode="floating" defaultOpen={false} />
      );

      // Panel should not be visible when closed
      expect(screen.queryByRole("region", { name: "Customer chat" })).toBeNull();
      // But toggle button should be visible
      expect(screen.getByLabelText("Open chat")).toBeDefined();
    });

    it("floating mode shows chat panel when defaultOpen is true", () => {
      render(
        <SyncAgentCustomerChat config={validConfig} mode="floating" defaultOpen={true} />
      );

      expect(screen.getByRole("region", { name: "Customer chat" })).toBeDefined();
    });

    it("clicking toggle button opens the chat panel in floating mode", () => {
      render(
        <SyncAgentCustomerChat config={validConfig} mode="floating" defaultOpen={false} />
      );

      // Initially closed
      expect(screen.queryByRole("region", { name: "Customer chat" })).toBeNull();

      // Click toggle
      fireEvent.click(screen.getByLabelText("Open chat"));

      // Now open
      expect(screen.getByRole("region", { name: "Customer chat" })).toBeDefined();
      // Toggle button (FAB) should now have aria-expanded="true"
      // There are two "Close chat" buttons (FAB + header close), find the one with aria-expanded
      const closeButtons = screen.getAllByRole("button", { name: "Close chat" });
      const toggleBtn = closeButtons.find(btn => btn.hasAttribute("aria-expanded"));
      expect(toggleBtn).toBeDefined();
      expect(toggleBtn!.getAttribute("aria-expanded")).toBe("true");
    });
  });

  // ─── Config validation throws correct errors ───────────────────────────────
  // Validates: Requirement 8.3

  describe("Config validation errors", () => {
    it("throws when no config, no Provider, and no individual props", () => {
      expect(() => {
        render(<SyncAgentCustomerChat />);
      }).toThrow(
        "SyncAgentCustomerChat: Either provide a `config` prop, wrap in <SyncAgentProvider>, or pass `apiKey` and `connectionString` props"
      );
    });

    it("throws when apiKey is empty string", () => {
      expect(() => {
        render(
          <SyncAgentCustomerChat apiKey="" connectionString="mongodb://localhost" />
        );
      }).toThrow("SyncAgentCustomerChat: apiKey is required and cannot be empty");
    });

    it("throws when connectionString is empty string", () => {
      expect(() => {
        render(
          <SyncAgentCustomerChat apiKey="sk_test_123" connectionString="" />
        );
      }).toThrow(
        "SyncAgentCustomerChat: connectionString is required and cannot be empty"
      );
    });

    it("does not throw when valid config prop is provided", () => {
      expect(() => {
        render(<SyncAgentCustomerChat config={validConfig} mode="inline" />);
      }).not.toThrow();
    });
  });

  // ─── Guest form displayed when not identified, chat UI when identified ──────
  // Validates: Requirements 2.1, 2.4

  describe("Guest form vs Chat UI routing", () => {
    it("displays guest form when isIdentified is false", () => {
      mockHookReturn.isIdentified = false;

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      expect(screen.getByLabelText("Guest identification form")).toBeDefined();
      expect(screen.queryByTestId("customer-chat-ui")).toBeNull();
    });

    it("displays chat UI when isIdentified is true", () => {
      mockHookReturn.isIdentified = true;

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      expect(screen.queryByLabelText("Guest identification form")).toBeNull();
      expect(screen.getByTestId("customer-chat-ui")).toBeDefined();
    });

    it("prevents message sending when guest form is displayed (no MessageInput visible)", () => {
      mockHookReturn.isIdentified = false;

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      // MessageInput should not be rendered when guest form is shown
      expect(screen.queryByLabelText("Type your message")).toBeNull();
    });
  });

  // ─── externalUserId skips guest form ────────────────────────────────────────
  // Validates: Requirement 2.4

  describe("externalUserId skips guest form", () => {
    it("skips guest form and shows chat UI when externalUserId is provided", () => {
      // The mock returns isIdentified: true when externalUserId is provided
      mockHookReturn.isIdentified = false;

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_abc123"
        />
      );

      // Should show chat UI (mock returns isIdentified: true for externalUserId)
      expect(screen.queryByLabelText("Guest identification form")).toBeNull();
      expect(screen.getByTestId("customer-chat-ui")).toBeDefined();
    });

    it("renders chat UI immediately without intermediate state when externalUserId provided", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_xyz"
        />
      );

      // Chat UI should be immediately available
      expect(screen.getByTestId("customer-chat-ui")).toBeDefined();
      expect(screen.getByLabelText("Type your message")).toBeDefined();
    });
  });

  // ─── onEscalated fires exactly once ─────────────────────────────────────────
  // Validates: Requirement 4.4

  describe("onEscalated callback fires exactly once", () => {
    it("fires onEscalated callback when conversation is escalated", async () => {
      const onEscalated = vi.fn();
      mockHookReturn.isEscalated = true;

      await act(async () => {
        render(
          <SyncAgentCustomerChat
            config={validConfig}
            mode="inline"
            onEscalated={onEscalated}
          />
        );
      });

      expect(onEscalated).toHaveBeenCalledTimes(1);
    });

    it("does NOT fire onEscalated when not escalated", async () => {
      const onEscalated = vi.fn();
      mockHookReturn.isEscalated = false;

      await act(async () => {
        render(
          <SyncAgentCustomerChat
            config={validConfig}
            mode="inline"
            onEscalated={onEscalated}
          />
        );
      });

      expect(onEscalated).not.toHaveBeenCalled();
    });

    it("fires onEscalated exactly once even on re-renders (ref guard)", async () => {
      const onEscalated = vi.fn();
      mockHookReturn.isEscalated = true;

      let result: ReturnType<typeof render>;
      await act(async () => {
        result = render(
          <SyncAgentCustomerChat
            config={validConfig}
            mode="inline"
            onEscalated={onEscalated}
          />
        );
      });

      expect(onEscalated).toHaveBeenCalledTimes(1);

      // Re-render multiple times — onEscalated should NOT fire again
      await act(async () => {
        result!.rerender(
          <SyncAgentCustomerChat
            config={validConfig}
            mode="inline"
            onEscalated={onEscalated}
          />
        );
      });

      await act(async () => {
        result!.rerender(
          <SyncAgentCustomerChat
            config={validConfig}
            mode="inline"
            onEscalated={onEscalated}
          />
        );
      });

      // Should still only have been called once due to ref guard
      expect(onEscalated).toHaveBeenCalledTimes(1);
    });
  });

  // ─── Rating submission disables controls ────────────────────────────────────
  // Validates: Requirement 6.3

  describe("Rating submission disables controls", () => {
    it("shows satisfaction rating widget when conversation is resolved", () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      // Rating widget should be visible
      expect(screen.getByLabelText("Rate your experience")).toBeDefined();
    });

    it("hides rating widget after successful submission", async () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      // Rating widget should be visible initially
      expect(screen.getByLabelText("Rate your experience")).toBeDefined();

      // Click a star to submit rating (e.g., 4 stars)
      const stars = screen.getAllByRole("radio");
      await act(async () => {
        fireEvent.click(stars[3]); // 4th star (0-indexed)
      });

      // After submission, the rating widget should be hidden (ratingSubmitted = true)
      await waitFor(() => {
        expect(screen.queryByLabelText("Rate your experience")).toBeNull();
      });
    });

    it("calls rateConversation with the selected rating value", async () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      const stars = screen.getAllByRole("radio");
      await act(async () => {
        fireEvent.click(stars[2]); // 3rd star = rating 3
      });

      expect(mockRateConversation).toHaveBeenCalledWith(3);
    });

    it("does not show rating widget when conversation is not resolved", () => {
      mockHookReturn.isResolved = false;

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      expect(screen.queryByLabelText("Rate your experience")).toBeNull();
    });
  });

  // ─── welcomeMessage prop precedence over API welcome ────────────────────────
  // Validates: Requirement 3.9

  describe("welcomeMessage prop precedence", () => {
    it("displays prop welcomeMessage when provided", () => {
      mockHookReturn.welcomeMessage = null;

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          welcomeMessage="Hello from prop!"
        />
      );

      expect(screen.getByText("Hello from prop!")).toBeDefined();
    });

    it("displays API welcomeMessage when no prop is provided", () => {
      mockHookReturn.welcomeMessage = "Hello from API!";

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      expect(screen.getByText("Hello from API!")).toBeDefined();
    });

    it("prop welcomeMessage takes precedence over API welcomeMessage", () => {
      mockHookReturn.welcomeMessage = "Hello from API!";

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          welcomeMessage="Hello from prop!"
        />
      );

      // Prop message should be displayed
      expect(screen.getByText("Hello from prop!")).toBeDefined();
      // API message should NOT be displayed
      expect(screen.queryByText("Hello from API!")).toBeNull();
    });

    it("displays no welcome message when neither prop nor API provides one", () => {
      mockHookReturn.welcomeMessage = null;

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      // No welcome message element should be present
      expect(screen.queryByLabelText("Welcome message")).toBeNull();
    });
  });
});
