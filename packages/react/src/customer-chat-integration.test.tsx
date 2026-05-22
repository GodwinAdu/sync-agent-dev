// @vitest-environment jsdom

/**
 * Integration tests for SyncAgentCustomerChat - Full Component Lifecycle (Task 7.3)
 *
 * Tests:
 * - Guest → chat → escalation → resolution → rating flow end-to-end
 * - Provider context usage (no config prop)
 * - Server config pattern acceptance
 * - Floating mode open/close toggle
 *
 * Validates: Requirements 11.3, 11.4, 11.5, 8.2
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { SyncAgentCustomerChat } from "./customer-chat";
import { SyncAgentProvider } from "./provider";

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
  isIdentified: false,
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

// Mock usePusherMessages to avoid Pusher dependency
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
    isIdentified: false,
    guestIdentity: null,
    identifyGuest: mockIdentifyGuest,
  };
  mockSendMessage.mockClear();
  mockRateConversation.mockClear().mockResolvedValue(undefined);
  mockIdentifyGuest.mockClear();
  mockReset.mockClear();
  mockDisconnect.mockClear();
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

// ─── Integration Tests ────────────────────────────────────────────────────────

describe("SyncAgentCustomerChat - Integration Tests (Task 7.3)", () => {
  // ─── Full lifecycle: guest → chat → escalation → resolution → rating ────────
  // Validates: Requirements 11.3, 11.4

  describe("Full lifecycle: guest → chat → escalation → resolution → rating", () => {
    it("starts with guest form when user is not identified", () => {
      // Phase 1: Guest form visible when not identified
      mockHookReturn.isIdentified = false;

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      expect(screen.getByLabelText("Guest identification form")).toBeTruthy();
      expect(screen.queryByTestId("customer-chat-ui")).toBeNull();
    });

    it("transitions from guest form to chat UI after identification", () => {
      // Phase 2: After identification, chat UI is shown
      mockHookReturn.isIdentified = true;
      mockHookReturn.guestIdentity = {
        name: "Jane Smith",
        email: "jane@example.com",
        phone: null,
        guestId: "guest_abc123",
      };

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      expect(screen.queryByLabelText("Guest identification form")).toBeNull();
      expect(screen.getByTestId("customer-chat-ui")).toBeTruthy();
      expect(screen.getByLabelText("Type your message")).toBeTruthy();
    });

    it("shows escalation banner and fires onEscalated during escalation phase", async () => {
      const onEscalated = vi.fn();

      // Phase 3: Escalation state
      mockHookReturn.isIdentified = true;
      mockHookReturn.messages = [
        { role: "user", content: "I need help with my order" },
        { role: "assistant", content: "Let me connect you with a human agent." },
      ];
      mockHookReturn.isEscalated = true;
      mockHookReturn.conversationId = "conv_lifecycle_123";

      await act(async () => {
        render(
          <SyncAgentCustomerChat
            config={validConfig}
            mode="inline"
            onEscalated={onEscalated}
          />
        );
      });

      // Escalation banner should be visible (contains "human agent" text in a span)
      const humanAgentElements = screen.getAllByText("human agent");
      expect(humanAgentElements.length).toBeGreaterThan(0);
      // Messages should be displayed
      expect(screen.getByText("I need help with my order")).toBeTruthy();
      expect(screen.getByText("Let me connect you with a human agent.")).toBeTruthy();
      // onEscalated callback should have fired
      expect(onEscalated).toHaveBeenCalledTimes(1);
    });

    it("shows rating widget and fires onResolved after resolution", async () => {
      const onResolved = vi.fn();

      // Phase 4: Resolution state
      mockHookReturn.isIdentified = true;
      mockHookReturn.isEscalated = false;
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_lifecycle_123";
      mockHookReturn.messages = [
        { role: "user", content: "I need help with my order" },
        { role: "assistant", content: "Your issue has been resolved." },
      ];

      await act(async () => {
        render(
          <SyncAgentCustomerChat
            config={validConfig}
            mode="inline"
            onResolved={onResolved}
          />
        );
      });

      // Rating widget should be visible
      expect(screen.getByLabelText("Rate your experience")).toBeTruthy();
      // onResolved callback should have fired
      expect(onResolved).toHaveBeenCalledWith("conv_lifecycle_123");
    });

    it("submits rating and hides widget after successful submission", async () => {
      // Phase 5: Rating submission
      mockHookReturn.isIdentified = true;
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_lifecycle_123";

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      // Rating widget should be visible
      expect(screen.getByLabelText("Rate your experience")).toBeTruthy();

      // Submit rating (5 stars)
      const stars = screen.getAllByRole("radio");
      await act(async () => {
        fireEvent.click(stars[4]); // 5th star = rating 5
      });

      // rateConversation should have been called
      expect(mockRateConversation).toHaveBeenCalledWith(5);

      // Rating widget should be hidden after successful submission
      await waitFor(() => {
        expect(screen.queryByLabelText("Rate your experience")).toBeNull();
      });
    });

    it("delegates all chat state management to useCustomerChat hook", () => {
      // Validates: Requirement 11.3 — component delegates state to the hook
      mockHookReturn.isIdentified = true;
      mockHookReturn.messages = [
        { role: "user", content: "Hello" },
        { role: "assistant", content: "Hi there! How can I help?" },
      ];
      mockHookReturn.conversationId = "conv_delegate_test";

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      // Messages from the hook should be rendered in the chat panel
      expect(screen.getByText("Hello")).toBeTruthy();
      expect(screen.getByText("Hi there! How can I help?")).toBeTruthy();
    });

    it("renders GuestIdentificationForm when not identified (no externalUserId, no stored identity)", () => {
      // Validates: Requirement 11.4
      mockHookReturn.isIdentified = false;

      render(
        <SyncAgentCustomerChat config={validConfig} mode="inline" />
      );

      expect(screen.getByLabelText("Guest identification form")).toBeTruthy();
      // Message input should NOT be accessible
      expect(screen.queryByLabelText("Type your message")).toBeNull();
    });
  });

  // ─── Provider context usage (no config prop) ────────────────────────────────
  // Validates: Requirement 11.5

  describe("Provider context usage (no config prop)", () => {
    it("renders successfully when wrapped in SyncAgentProvider without config prop", () => {
      mockHookReturn.isIdentified = true;

      expect(() => {
        render(
          <SyncAgentProvider config={validConfig}>
            <SyncAgentCustomerChat mode="inline" />
          </SyncAgentProvider>
        );
      }).not.toThrow();

      // Chat UI should be functional
      expect(screen.getByTestId("customer-chat-ui")).toBeTruthy();
    });

    it("obtains client from Provider context and functions without config prop", () => {
      mockHookReturn.isIdentified = true;
      mockHookReturn.messages = [
        { role: "assistant", content: "Welcome! How can I help?" },
      ];

      render(
        <SyncAgentProvider config={validConfig}>
          <SyncAgentCustomerChat mode="inline" />
        </SyncAgentProvider>
      );

      // Should render messages from the hook (which uses the Provider's client)
      expect(screen.getByText("Welcome! How can I help?")).toBeTruthy();
      // Message input should be available
      expect(screen.getByLabelText("Type your message")).toBeTruthy();
    });

    it("throws error when rendered without config prop and outside SyncAgentProvider", () => {
      expect(() => {
        render(<SyncAgentCustomerChat />);
      }).toThrow(
        "SyncAgentCustomerChat: Either provide a `config` prop, wrap in <SyncAgentProvider>, or pass `apiKey` and `connectionString` props"
      );
    });

    it("supports all features when using Provider context (escalation, resolution)", async () => {
      const onEscalated = vi.fn();
      mockHookReturn.isIdentified = true;
      mockHookReturn.isEscalated = true;
      mockHookReturn.conversationId = "conv_provider_test";

      await act(async () => {
        render(
          <SyncAgentProvider config={validConfig}>
            <SyncAgentCustomerChat
              mode="inline"
              onEscalated={onEscalated}
            />
          </SyncAgentProvider>
        );
      });

      // Escalation should work via Provider context
      expect(onEscalated).toHaveBeenCalledTimes(1);
      const humanAgentElements = screen.getAllByText("human agent");
      expect(humanAgentElements.length).toBeGreaterThan(0);
    });
  });

  // ─── Server config pattern acceptance ───────────────────────────────────────
  // Validates: Requirement 8.2

  describe("Server config pattern acceptance", () => {
    it("accepts a config object created in server-config pattern", () => {
      // Simulates the output of createCustomerServerConfig()
      const serverConfig = {
        apiKey: "sk_server_secret_key",
        connectionString: "mongodb://production-server/db",
        customerMode: true,
      };

      mockHookReturn.isIdentified = true;

      expect(() => {
        render(
          <SyncAgentCustomerChat config={serverConfig} mode="inline" />
        );
      }).not.toThrow();

      expect(screen.getByTestId("customer-chat-ui")).toBeTruthy();
    });

    it("config prop takes precedence over individual apiKey/connectionString props", () => {
      const serverConfig = {
        apiKey: "sk_from_server_config",
        connectionString: "mongodb://server-config-db",
      };

      mockHookReturn.isIdentified = true;

      // Even with empty individual props, config prop should work
      expect(() => {
        render(
          <SyncAgentCustomerChat
            config={serverConfig}
            apiKey=""
            connectionString=""
            mode="inline"
          />
        );
      }).not.toThrow();

      expect(screen.getByTestId("customer-chat-ui")).toBeTruthy();
    });

    it("renders functional chat session with server config (messages, input)", () => {
      const serverConfig = {
        apiKey: "sk_server_key",
        connectionString: "mongodb://server/db",
      };

      mockHookReturn.isIdentified = true;
      mockHookReturn.messages = [
        { role: "user", content: "Help me please" },
        { role: "assistant", content: "Of course! What do you need?" },
      ];

      render(
        <SyncAgentCustomerChat config={serverConfig} mode="inline" />
      );

      // Chat should be fully functional
      expect(screen.getByText("Help me please")).toBeTruthy();
      expect(screen.getByText("Of course! What do you need?")).toBeTruthy();
      expect(screen.getByLabelText("Type your message")).toBeTruthy();
    });

    it("accepts config with additional customerMode flag from createCustomerServerConfig", () => {
      const serverConfig = {
        apiKey: "sk_customer_key",
        connectionString: "mongodb://customer-db",
        customerMode: true,
        externalUserId: "user_from_server",
      };

      mockHookReturn.isIdentified = true;

      expect(() => {
        render(
          <SyncAgentCustomerChat config={serverConfig} mode="inline" />
        );
      }).not.toThrow();

      expect(screen.getByTestId("customer-chat-ui")).toBeTruthy();
    });
  });

  // ─── Floating mode open/close toggle ────────────────────────────────────────
  // Validates: Requirements 11.3 (component lifecycle includes mode behavior)

  describe("Floating mode open/close toggle", () => {
    it("starts closed by default in floating mode", () => {
      mockHookReturn.isIdentified = true;

      render(
        <SyncAgentCustomerChat config={validConfig} mode="floating" />
      );

      // Toggle button should be visible
      expect(screen.getByLabelText("Open chat")).toBeTruthy();
      // Chat panel should NOT be visible
      expect(screen.queryByRole("region", { name: "Customer chat" })).toBeNull();
    });

    it("opens chat panel when toggle button is clicked", () => {
      mockHookReturn.isIdentified = true;

      render(
        <SyncAgentCustomerChat config={validConfig} mode="floating" />
      );

      // Click toggle to open
      fireEvent.click(screen.getByLabelText("Open chat"));

      // Chat panel should now be visible
      expect(screen.getByRole("region", { name: "Customer chat" })).toBeTruthy();
    });

    it("closes chat panel when toggle button is clicked again", () => {
      mockHookReturn.isIdentified = true;

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="floating"
          defaultOpen={true}
        />
      );

      // Panel should be open initially
      expect(screen.getByRole("region", { name: "Customer chat" })).toBeTruthy();

      // Find the FAB toggle button (has aria-expanded attribute)
      const closeButtons = screen.getAllByRole("button", { name: "Close chat" });
      const toggleBtn = closeButtons.find(btn => btn.hasAttribute("aria-expanded"));
      expect(toggleBtn).toBeTruthy();

      // Click toggle to close
      fireEvent.click(toggleBtn!);

      // Chat panel should be hidden
      expect(screen.queryByRole("region", { name: "Customer chat" })).toBeNull();
      // Toggle button should show "Open chat"
      expect(screen.getByLabelText("Open chat")).toBeTruthy();
    });

    it("starts open when defaultOpen is true", () => {
      mockHookReturn.isIdentified = true;

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="floating"
          defaultOpen={true}
        />
      );

      // Chat panel should be visible immediately
      expect(screen.getByRole("region", { name: "Customer chat" })).toBeTruthy();
    });

    it("supports multiple open/close cycles", () => {
      mockHookReturn.isIdentified = true;

      render(
        <SyncAgentCustomerChat config={validConfig} mode="floating" />
      );

      // Cycle 1: Open
      fireEvent.click(screen.getByLabelText("Open chat"));
      expect(screen.getByRole("region", { name: "Customer chat" })).toBeTruthy();

      // Cycle 1: Close (find FAB toggle)
      const closeButtons1 = screen.getAllByRole("button", { name: "Close chat" });
      const toggleBtn1 = closeButtons1.find(btn => btn.hasAttribute("aria-expanded"));
      fireEvent.click(toggleBtn1!);
      expect(screen.queryByRole("region", { name: "Customer chat" })).toBeNull();

      // Cycle 2: Open again
      fireEvent.click(screen.getByLabelText("Open chat"));
      expect(screen.getByRole("region", { name: "Customer chat" })).toBeTruthy();
    });

    it("preserves chat state across open/close cycles", () => {
      mockHookReturn.isIdentified = true;
      mockHookReturn.messages = [
        { role: "user", content: "Hello" },
        { role: "assistant", content: "Hi! How can I help?" },
      ];

      render(
        <SyncAgentCustomerChat config={validConfig} mode="floating" />
      );

      // Open the panel
      fireEvent.click(screen.getByLabelText("Open chat"));

      // Messages should be visible
      expect(screen.getByText("Hello")).toBeTruthy();
      expect(screen.getByText("Hi! How can I help?")).toBeTruthy();

      // Close the panel
      const closeButtons = screen.getAllByRole("button", { name: "Close chat" });
      const toggleBtn = closeButtons.find(btn => btn.hasAttribute("aria-expanded"));
      fireEvent.click(toggleBtn!);

      // Open again
      fireEvent.click(screen.getByLabelText("Open chat"));

      // Messages should still be there (state preserved)
      expect(screen.getByText("Hello")).toBeTruthy();
      expect(screen.getByText("Hi! How can I help?")).toBeTruthy();
    });
  });
});
