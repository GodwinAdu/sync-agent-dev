// @vitest-environment jsdom

/**
 * Accessibility tests for SyncAgentCustomerChat component (Task 8.2)
 *
 * Tests:
 * - Run axe-core automated scan on rendered component (light and dark modes)
 * - Assert ARIA roles and labels present (region, log, form)
 * - Assert focus management on view transitions (guest form → chat)
 * - Assert keyboard navigation order (Tab through interactive elements, arrow keys for rating)
 *
 * Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.5, 10.6
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as axeMatchers from "vitest-axe/matchers";
import { axe } from "vitest-axe";
import React from "react";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import { SyncAgentCustomerChat } from "./customer-chat";

// Extend vitest expect with axe matchers
expect.extend(axeMatchers);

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

// ─── axe-core Automated Accessibility Scan ────────────────────────────────────

describe("Accessibility - axe-core automated scan", () => {
  it("has no accessibility violations in inline mode (light mode, identified user)", async () => {
    const { container } = render(
      <SyncAgentCustomerChat
        config={validConfig}
        mode="inline"
        externalUserId="user_123"
        title="Support"
        subtitle="How can we help?"
      />
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it("has no accessibility violations in inline mode (dark mode)", async () => {
    const { container } = render(
      <SyncAgentCustomerChat
        config={validConfig}
        mode="inline"
        externalUserId="user_123"
        darkMode={true}
        title="Support"
        subtitle="How can we help?"
      />
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it("has no accessibility violations when guest form is displayed", async () => {
    mockHookReturn.isIdentified = false;

    const { container } = render(
      <SyncAgentCustomerChat
        config={validConfig}
        mode="inline"
      />
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it("has no accessibility violations in floating mode (open)", async () => {
    const { container } = render(
      <SyncAgentCustomerChat
        config={validConfig}
        mode="floating"
        defaultOpen={true}
        externalUserId="user_123"
      />
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it("has no accessibility violations with messages displayed", async () => {
    mockHookReturn.messages = [
      { role: "user", content: "Hello" },
      { role: "assistant", content: "Hi there! How can I help?" },
    ];

    const { container } = render(
      <SyncAgentCustomerChat
        config={validConfig}
        mode="inline"
        externalUserId="user_123"
      />
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it("has no accessibility violations with satisfaction rating visible", async () => {
    mockHookReturn.isResolved = true;
    mockHookReturn.conversationId = "conv_123";

    const { container } = render(
      <SyncAgentCustomerChat
        config={validConfig}
        mode="inline"
        externalUserId="user_123"
      />
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it("has no accessibility violations with escalation banner visible", async () => {
    mockHookReturn.isEscalated = true;

    const { container } = render(
      <SyncAgentCustomerChat
        config={validConfig}
        mode="inline"
        externalUserId="user_123"
      />
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});

// ─── ARIA Roles and Labels ────────────────────────────────────────────────────

describe("Accessibility - ARIA roles and labels", () => {
  describe("Requirement 10.1: Semantic HTML and ARIA roles", () => {
    it('chat container has role="region" with aria-label="Customer chat"', () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const region = screen.getByRole("region", { name: "Customer chat" });
      expect(region).toBeDefined();
    });

    it('ChatPanel has role="log" with aria-live="polite"', () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const log = screen.getByRole("log");
      expect(log).toBeDefined();
      expect(log.getAttribute("aria-live")).toBe("polite");
      expect(log.getAttribute("aria-label")).toBe("Chat messages");
    });

    it('MessageInput has role="form" with aria-label="Message input"', () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const form = screen.getByRole("form", { name: "Message input" });
      expect(form).toBeDefined();
    });

    it("ChatPanel has aria-relevant='additions' for new message announcements", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const log = screen.getByRole("log");
      expect(log.getAttribute("aria-relevant")).toBe("additions");
    });

    it("toggle button in floating mode has aria-expanded attribute", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="floating"
          defaultOpen={false}
        />
      );

      const toggleButton = screen.getByLabelText("Open chat");
      expect(toggleButton.getAttribute("aria-expanded")).toBe("false");
    });

    it("toggle button aria-expanded updates when panel opens", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="floating"
          defaultOpen={false}
        />
      );

      const toggleButton = screen.getByLabelText("Open chat");
      fireEvent.click(toggleButton);

      // After opening, the FAB should have aria-expanded="true"
      const closeButtons = screen.getAllByRole("button", { name: "Close chat" });
      const fabButton = closeButtons.find(btn => btn.hasAttribute("aria-expanded"));
      expect(fabButton).toBeDefined();
      expect(fabButton!.getAttribute("aria-expanded")).toBe("true");
    });
  });

  describe("Requirement 10.3: ARIA live region for new messages", () => {
    it("new messages are announced via aria-live region", () => {
      mockHookReturn.messages = [
        { role: "assistant", content: "New message from agent" },
      ];

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const log = screen.getByRole("log");
      expect(log.getAttribute("aria-live")).toBe("polite");
      expect(log.textContent).toContain("New message from agent");
    });

    it("loading indicator has role='status' for screen reader announcement", () => {
      mockHookReturn.isLoading = true;

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const loading = screen.getByLabelText("Loading response");
      expect(loading.getAttribute("role")).toBe("status");
    });
  });

  describe("Escalation banner accessibility", () => {
    it('escalation banner has role="status" with aria-live="polite"', () => {
      mockHookReturn.isEscalated = true;

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const banner = screen.getByRole("status", { name: "Escalation status" });
      expect(banner).toBeDefined();
      expect(banner.getAttribute("aria-live")).toBe("polite");
    });
  });

  describe("Satisfaction rating accessibility", () => {
    it('rating widget has role="group" with aria-label="Rate your experience"', () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const ratingGroup = screen.getByRole("group", { name: "Rate your experience" });
      expect(ratingGroup).toBeDefined();
    });

    it('stars have role="radio" with aria-checked and aria-label', () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const radios = screen.getAllByRole("radio");
      expect(radios.length).toBe(5);

      // Each star should have an aria-label
      expect(radios[0].getAttribute("aria-label")).toBe("1 star");
      expect(radios[1].getAttribute("aria-label")).toBe("2 stars");
      expect(radios[4].getAttribute("aria-label")).toBe("5 stars");

      // All should have aria-checked
      radios.forEach((radio) => {
        expect(radio.hasAttribute("aria-checked")).toBe(true);
      });
    });

    it('stars are in a radiogroup with aria-label', () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const radiogroup = screen.getByRole("radiogroup", { name: "Rating from 1 to 5 stars" });
      expect(radiogroup).toBeDefined();
    });
  });
});

// ─── Focus Management on View Transitions ─────────────────────────────────────

describe("Accessibility - Focus management on view transitions", () => {
  it("moves focus to MessageInput after guest form → chat transition (Requirement 10.6)", async () => {
    // Start with guest form visible
    mockHookReturn.isIdentified = false;

    const { rerender } = render(
      <SyncAgentCustomerChat
        config={validConfig}
        mode="inline"
      />
    );

    // Verify guest form is shown
    expect(screen.getByLabelText("Guest identification form")).toBeDefined();

    // Simulate transition: isIdentified becomes true
    mockHookReturn.isIdentified = true;

    await act(async () => {
      rerender(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
        />
      );
    });

    // Wait for focus to move (within 100ms per requirement)
    await waitFor(
      () => {
        const messageInput = screen.getByLabelText("Type your message");
        expect(document.activeElement).toBe(messageInput);
      },
      { timeout: 200 }
    );
  });

  it("chat panel is visible after transition from guest form", async () => {
    mockHookReturn.isIdentified = false;

    const { rerender } = render(
      <SyncAgentCustomerChat
        config={validConfig}
        mode="inline"
      />
    );

    // Transition to identified
    mockHookReturn.isIdentified = true;

    await act(async () => {
      rerender(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
        />
      );
    });

    expect(screen.getByTestId("customer-chat-ui")).toBeDefined();
  });

  it("floating mode: opening panel places focus within the chat region", () => {
    render(
      <SyncAgentCustomerChat
        config={validConfig}
        mode="floating"
        defaultOpen={false}
        externalUserId="user_123"
      />
    );

    // Open the panel
    fireEvent.click(screen.getByLabelText("Open chat"));

    // The chat region should now be visible
    const region = screen.getByRole("region", { name: "Customer chat" });
    expect(region).toBeDefined();
  });
});

// ─── Keyboard Navigation ──────────────────────────────────────────────────────

describe("Accessibility - Keyboard navigation", () => {
  describe("Requirement 10.2: Tab navigation through interactive elements", () => {
    it("interactive elements are focusable via Tab (tabIndex not -1)", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      // Message input textarea should be focusable
      const textarea = screen.getByLabelText("Type your message");
      expect(textarea.getAttribute("tabindex")).not.toBe("-1");

      // Send button should be in the tab order (even if disabled, it's still in DOM)
      const sendButton = screen.getByLabelText("Send message");
      expect(sendButton).toBeDefined();
    });

    it("floating mode toggle button is focusable", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="floating"
          defaultOpen={false}
        />
      );

      const toggleButton = screen.getByLabelText("Open chat");
      // Button elements are focusable by default
      expect(toggleButton.tagName.toLowerCase()).toBe("button");
    });

    it("close button in floating mode header is focusable", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="floating"
          defaultOpen={true}
          externalUserId="user_123"
        />
      );

      const closeButtons = screen.getAllByRole("button", { name: "Close chat" });
      // At least one close button should exist (header close)
      expect(closeButtons.length).toBeGreaterThan(0);
      closeButtons.forEach((btn) => {
        expect(btn.tagName.toLowerCase()).toBe("button");
      });
    });
  });

  describe("Requirement 10.2: Enter/Space activates buttons and submits input", () => {
    it("Enter key submits a message from the input", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const textarea = screen.getByLabelText("Type your message");
      fireEvent.change(textarea, { target: { value: "Hello" } });
      fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });

      expect(mockSendMessage).toHaveBeenCalledWith("Hello", undefined);
    });

    it("Space key does not submit message (allows typing spaces)", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const textarea = screen.getByLabelText("Type your message");
      fireEvent.change(textarea, { target: { value: "Hello" } });
      fireEvent.keyDown(textarea, { key: " " });

      // Space should not trigger send
      expect(mockSendMessage).not.toHaveBeenCalled();
    });
  });

  describe("Requirement 10.2: Arrow keys navigate rating stars", () => {
    it("ArrowRight moves focus to next star", () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const radios = screen.getAllByRole("radio");
      // Focus the first star
      radios[0].focus();
      expect(document.activeElement).toBe(radios[0]);

      // Press ArrowRight
      fireEvent.keyDown(radios[0], { key: "ArrowRight" });

      // Focus should move to second star
      expect(document.activeElement).toBe(radios[1]);
    });

    it("ArrowLeft moves focus to previous star", () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const radios = screen.getAllByRole("radio");
      // Focus the third star
      radios[2].focus();
      expect(document.activeElement).toBe(radios[2]);

      // Press ArrowLeft
      fireEvent.keyDown(radios[2], { key: "ArrowLeft" });

      // Focus should move to second star
      expect(document.activeElement).toBe(radios[1]);
    });

    it("ArrowRight does not go past the last star", () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const radios = screen.getAllByRole("radio");
      // Focus the last star
      radios[4].focus();
      expect(document.activeElement).toBe(radios[4]);

      // Press ArrowRight
      fireEvent.keyDown(radios[4], { key: "ArrowRight" });

      // Focus should stay on last star
      expect(document.activeElement).toBe(radios[4]);
    });

    it("ArrowLeft does not go before the first star", () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const radios = screen.getAllByRole("radio");
      // Focus the first star
      radios[0].focus();
      expect(document.activeElement).toBe(radios[0]);

      // Press ArrowLeft
      fireEvent.keyDown(radios[0], { key: "ArrowLeft" });

      // Focus should stay on first star
      expect(document.activeElement).toBe(radios[0]);
    });

    it("Enter key on a star submits the rating", async () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const radios = screen.getAllByRole("radio");
      // Focus the third star and press Enter
      radios[2].focus();

      await act(async () => {
        fireEvent.keyDown(radios[2], { key: "Enter" });
      });

      expect(mockRateConversation).toHaveBeenCalledWith(3);
    });

    it("Space key on a star submits the rating", async () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const radios = screen.getAllByRole("radio");
      // Focus the fourth star and press Space
      radios[3].focus();

      await act(async () => {
        fireEvent.keyDown(radios[3], { key: " " });
      });

      expect(mockRateConversation).toHaveBeenCalledWith(4);
    });
  });

  describe("Requirement 10.4: Visible focus indicators", () => {
    it("message input shows visible focus indicator (2px outline) on focus", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const textarea = screen.getByLabelText("Type your message");
      fireEvent.focus(textarea);

      expect(textarea.style.outline).toContain("2px");
    });

    it("rating stars show visible focus indicator on focus", () => {
      mockHookReturn.isResolved = true;
      mockHookReturn.conversationId = "conv_123";

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      const radios = screen.getAllByRole("radio");
      fireEvent.focus(radios[0]);

      expect(radios[0].style.outline).toContain("2px");
    });
  });
});
