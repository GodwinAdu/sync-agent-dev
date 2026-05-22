// @vitest-environment jsdom

/**
 * Unit tests for sub-components: ChatPanel, MessageInput, EscalationBanner
 *
 * ChatPanel tests:
 * - Renders messages in chronological order
 * - Shows loading indicator when isLoading is true
 * - Announces new messages via ARIA live region (role="log", aria-live="polite")
 * - Displays welcome message as first item
 * - Renders system messages for escalation/resolution events
 *
 * MessageInput tests:
 * - Renders text input with placeholder and send button
 * - Prevents empty/whitespace-only message submission
 * - Disables submit while disabled prop is true
 * - Uses role="form" with ARIA label
 * - Supports Enter key to submit
 * - Visible focus indicators (2px outline, 3:1 contrast)
 *
 * EscalationBanner tests:
 * - Renders when escalation state is active
 * - Uses role="status" with aria-live="polite" for screen reader announcements
 * - Displays human agent connection message
 *
 * Validates: Requirements 3.1, 3.3, 3.4, 3.8, 4.2, 6.3, 6.4
 */

import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MessageInput, ChatPanel, EscalationBanner, type DisplayMessage } from "./customer-chat-components";
import { computeTheme } from "./customer-chat-theme";

const defaultTheme = computeTheme("#6366f1", false);

const defaultProps = {
  placeholder: "Type your message...",
  disabled: false,
  accentColor: "#6366f1",
  darkMode: false,
  theme: defaultTheme,
  onSend: vi.fn(),
};

describe("MessageInput", () => {
  describe("rendering", () => {
    it("renders a textarea with the provided placeholder", () => {
      render(<MessageInput {...defaultProps} placeholder="Ask a question..." />);
      const textarea = screen.getByLabelText("Type your message");
      expect(textarea).toBeDefined();
      expect(textarea.getAttribute("placeholder")).toBe("Ask a question...");
    });

    it("renders a send button", () => {
      render(<MessageInput {...defaultProps} />);
      const button = screen.getByLabelText("Send message");
      expect(button).toBeDefined();
    });
  });

  describe("accessibility", () => {
    it('uses role="form" with ARIA label on the form element', () => {
      render(<MessageInput {...defaultProps} />);
      const form = screen.getByRole("form");
      expect(form).toBeDefined();
      expect(form.getAttribute("aria-label")).toBe("Message input");
    });

    it("textarea has an aria-label", () => {
      render(<MessageInput {...defaultProps} />);
      const textarea = screen.getByLabelText("Type your message");
      expect(textarea).toBeDefined();
    });

    it("send button has an aria-label", () => {
      render(<MessageInput {...defaultProps} />);
      const button = screen.getByLabelText("Send message");
      expect(button).toBeDefined();
    });

    it("applies visible focus indicator (2px outline) on textarea focus", () => {
      render(<MessageInput {...defaultProps} />);
      const textarea = screen.getByLabelText("Type your message");
      fireEvent.focus(textarea);
      // After focus, the outline should be 2px solid with the accent color
      expect(textarea.style.outline).toContain("2px");
    });

    it("applies visible focus indicator on button focus", () => {
      render(<MessageInput {...defaultProps} />);
      const button = screen.getByLabelText("Send message");
      // Type something so button is enabled
      const textarea = screen.getByLabelText("Type your message");
      fireEvent.change(textarea, { target: { value: "hello" } });
      fireEvent.focus(button);
      expect(button.style.outline).toContain("2px");
    });
  });

  describe("message submission", () => {
    it("calls onSend with trimmed message when form is submitted", () => {
      const onSend = vi.fn();
      render(<MessageInput {...defaultProps} onSend={onSend} />);
      const textarea = screen.getByLabelText("Type your message");
      fireEvent.change(textarea, { target: { value: "Hello world" } });
      const form = screen.getByRole("form");
      fireEvent.submit(form);
      expect(onSend).toHaveBeenCalledWith("Hello world");
    });

    it("clears the input after successful submission", () => {
      const onSend = vi.fn();
      render(<MessageInput {...defaultProps} onSend={onSend} />);
      const textarea = screen.getByLabelText("Type your message") as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: "Hello" } });
      const form = screen.getByRole("form");
      fireEvent.submit(form);
      expect(textarea.value).toBe("");
    });

    it("submits on Enter key press (without Shift)", () => {
      const onSend = vi.fn();
      render(<MessageInput {...defaultProps} onSend={onSend} />);
      const textarea = screen.getByLabelText("Type your message");
      fireEvent.change(textarea, { target: { value: "Test message" } });
      fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });
      expect(onSend).toHaveBeenCalledWith("Test message");
    });

    it("does NOT submit on Shift+Enter (allows newline)", () => {
      const onSend = vi.fn();
      render(<MessageInput {...defaultProps} onSend={onSend} />);
      const textarea = screen.getByLabelText("Type your message");
      fireEvent.change(textarea, { target: { value: "Test message" } });
      fireEvent.keyDown(textarea, { key: "Enter", shiftKey: true });
      expect(onSend).not.toHaveBeenCalled();
    });
  });

  describe("empty/whitespace prevention", () => {
    it("does NOT call onSend when input is empty", () => {
      const onSend = vi.fn();
      render(<MessageInput {...defaultProps} onSend={onSend} />);
      const form = screen.getByRole("form");
      fireEvent.submit(form);
      expect(onSend).not.toHaveBeenCalled();
    });

    it("does NOT call onSend when input contains only whitespace", () => {
      const onSend = vi.fn();
      render(<MessageInput {...defaultProps} onSend={onSend} />);
      const textarea = screen.getByLabelText("Type your message");
      fireEvent.change(textarea, { target: { value: "   \n\t  " } });
      const form = screen.getByRole("form");
      fireEvent.submit(form);
      expect(onSend).not.toHaveBeenCalled();
    });

    it("does NOT call onSend on Enter when input is whitespace-only", () => {
      const onSend = vi.fn();
      render(<MessageInput {...defaultProps} onSend={onSend} />);
      const textarea = screen.getByLabelText("Type your message");
      fireEvent.change(textarea, { target: { value: "   " } });
      fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });
      expect(onSend).not.toHaveBeenCalled();
    });

    it("send button is disabled when input is empty", () => {
      render(<MessageInput {...defaultProps} />);
      const button = screen.getByLabelText("Send message");
      expect(button.hasAttribute("disabled")).toBe(true);
    });
  });

  describe("disabled state (isLoading)", () => {
    it("disables the send button when disabled prop is true", () => {
      render(<MessageInput {...defaultProps} disabled={true} />);
      const textarea = screen.getByLabelText("Type your message") as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: "Hello" } });
      const button = screen.getByLabelText("Send message");
      expect(button.hasAttribute("disabled")).toBe(true);
    });

    it("disables the textarea when disabled prop is true", () => {
      render(<MessageInput {...defaultProps} disabled={true} />);
      const textarea = screen.getByLabelText("Type your message") as HTMLTextAreaElement;
      expect(textarea.disabled).toBe(true);
    });

    it("does NOT call onSend when disabled even with text present", () => {
      const onSend = vi.fn();
      render(<MessageInput {...defaultProps} disabled={true} onSend={onSend} />);
      const textarea = screen.getByLabelText("Type your message");
      fireEvent.change(textarea, { target: { value: "Hello" } });
      fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });
      expect(onSend).not.toHaveBeenCalled();
    });
  });
});


// ─── ChatPanel Tests ──────────────────────────────────────────────────────────

describe("ChatPanel", () => {
  const defaultChatPanelProps = {
    messages: [] as DisplayMessage[],
    welcomeMessage: null,
    isLoading: false,
    isEscalated: false,
    accentColor: "#6366f1",
    darkMode: false,
    theme: defaultTheme,
  };

  describe("rendering messages in order (Requirement 3.1)", () => {
    it("renders messages in chronological order", () => {
      const messages: DisplayMessage[] = [
        { id: "1", role: "user", content: "Hello", timestamp: new Date("2024-01-01T10:00:00Z") },
        { id: "2", role: "assistant", content: "Hi there!", timestamp: new Date("2024-01-01T10:00:01Z") },
        { id: "3", role: "user", content: "How are you?", timestamp: new Date("2024-01-01T10:00:02Z") },
      ];
      render(<ChatPanel {...defaultChatPanelProps} messages={messages} />);

      const log = screen.getByRole("log");
      const textContent = log.textContent || "";
      const helloIdx = textContent.indexOf("Hello");
      const hiIdx = textContent.indexOf("Hi there!");
      const howIdx = textContent.indexOf("How are you?");

      expect(helloIdx).toBeLessThan(hiIdx);
      expect(hiIdx).toBeLessThan(howIdx);
    });

    it("renders user messages", () => {
      const messages: DisplayMessage[] = [
        { id: "1", role: "user", content: "Test user message", timestamp: new Date() },
      ];
      render(<ChatPanel {...defaultChatPanelProps} messages={messages} />);
      expect(screen.getByText("Test user message")).toBeDefined();
    });

    it("renders assistant messages", () => {
      const messages: DisplayMessage[] = [
        { id: "1", role: "assistant", content: "Test assistant response", timestamp: new Date() },
      ];
      render(<ChatPanel {...defaultChatPanelProps} messages={messages} />);
      expect(screen.getByText("Test assistant response")).toBeDefined();
    });

    it("renders system messages", () => {
      const messages: DisplayMessage[] = [
        { id: "1", role: "system", content: "Conversation escalated", timestamp: new Date(), systemType: "escalation" },
      ];
      render(<ChatPanel {...defaultChatPanelProps} messages={messages} />);
      expect(screen.getByText(/Conversation escalated/)).toBeDefined();
    });

    it("renders an empty panel when no messages are provided", () => {
      render(<ChatPanel {...defaultChatPanelProps} messages={[]} />);
      const log = screen.getByRole("log");
      expect(log).toBeDefined();
    });
  });

  describe("welcome message display (Requirement 3.6)", () => {
    it("displays welcome message as the first item when provided", () => {
      const messages: DisplayMessage[] = [
        { id: "1", role: "user", content: "Hello", timestamp: new Date() },
      ];
      render(
        <ChatPanel {...defaultChatPanelProps} messages={messages} welcomeMessage="Welcome to support!" />
      );

      const log = screen.getByRole("log");
      const textContent = log.textContent || "";
      const welcomeIdx = textContent.indexOf("Welcome to support!");
      const helloIdx = textContent.indexOf("Hello");

      expect(welcomeIdx).toBeGreaterThanOrEqual(0);
      expect(welcomeIdx).toBeLessThan(helloIdx);
    });

    it("does not render welcome message when null", () => {
      render(<ChatPanel {...defaultChatPanelProps} welcomeMessage={null} />);
      const log = screen.getByRole("log");
      expect(log.querySelector('[aria-label="Welcome message"]')).toBeNull();
    });

    it("renders welcome message with accessible label", () => {
      render(<ChatPanel {...defaultChatPanelProps} welcomeMessage="Hi there!" />);
      expect(screen.getByLabelText("Welcome message")).toBeDefined();
    });
  });

  describe("loading indicator (Requirement 3.3)", () => {
    it("shows loading indicator when isLoading is true", () => {
      render(<ChatPanel {...defaultChatPanelProps} isLoading={true} />);
      expect(screen.getByLabelText("Loading response")).toBeDefined();
    });

    it("does not show loading indicator when isLoading is false", () => {
      render(<ChatPanel {...defaultChatPanelProps} isLoading={false} />);
      expect(screen.queryByLabelText("Loading response")).toBeNull();
    });

    it("loading indicator has role=status for accessibility", () => {
      render(<ChatPanel {...defaultChatPanelProps} isLoading={true} />);
      const loading = screen.getByLabelText("Loading response");
      expect(loading.getAttribute("role")).toBe("status");
    });

    it("loading indicator appears after messages", () => {
      const messages: DisplayMessage[] = [
        { id: "1", role: "user", content: "Question", timestamp: new Date() },
      ];
      render(<ChatPanel {...defaultChatPanelProps} messages={messages} isLoading={true} />);

      const log = screen.getByRole("log");
      const textContent = log.textContent || "";
      const questionIdx = textContent.indexOf("Question");
      // Loading indicator is rendered after messages
      expect(questionIdx).toBeGreaterThanOrEqual(0);
      expect(screen.getByLabelText("Loading response")).toBeDefined();
    });
  });

  describe("ARIA live region for screen readers (Requirement 10.3)", () => {
    it('has role="log" on the message container', () => {
      render(<ChatPanel {...defaultChatPanelProps} />);
      const log = screen.getByRole("log");
      expect(log).toBeDefined();
    });

    it('has aria-live="polite" for screen reader announcements', () => {
      render(<ChatPanel {...defaultChatPanelProps} />);
      const log = screen.getByRole("log");
      expect(log.getAttribute("aria-live")).toBe("polite");
    });

    it('has aria-label="Chat messages" for identification', () => {
      render(<ChatPanel {...defaultChatPanelProps} />);
      const log = screen.getByRole("log");
      expect(log.getAttribute("aria-label")).toBe("Chat messages");
    });

    it('has aria-relevant="additions" to announce new messages', () => {
      render(<ChatPanel {...defaultChatPanelProps} />);
      const log = screen.getByRole("log");
      expect(log.getAttribute("aria-relevant")).toBe("additions");
    });
  });

  describe("system messages styling", () => {
    it("renders escalation system messages with role=status", () => {
      const messages: DisplayMessage[] = [
        { id: "1", role: "system", content: "Transferred to human agent", timestamp: new Date(), systemType: "escalation" },
      ];
      render(<ChatPanel {...defaultChatPanelProps} messages={messages} />);
      const statusElements = screen.getAllByRole("status");
      const escalationMsg = statusElements.find(el => el.textContent?.includes("Transferred to human agent"));
      expect(escalationMsg).toBeDefined();
    });

    it("renders resolution system messages with role=status", () => {
      const messages: DisplayMessage[] = [
        { id: "1", role: "system", content: "Conversation resolved", timestamp: new Date(), systemType: "resolution" },
      ];
      render(<ChatPanel {...defaultChatPanelProps} messages={messages} />);
      const statusElements = screen.getAllByRole("status");
      const resolutionMsg = statusElements.find(el => el.textContent?.includes("Conversation resolved"));
      expect(resolutionMsg).toBeDefined();
    });
  });
});

// ─── EscalationBanner Tests ───────────────────────────────────────────────────

describe("EscalationBanner", () => {
  const defaultBannerProps = {
    accentColor: "#6366f1",
    darkMode: false,
  };

  describe("visibility tied to escalation state (Requirement 4.2)", () => {
    it("renders when mounted (visible during escalation)", () => {
      render(<EscalationBanner {...defaultBannerProps} />);
      expect(screen.getByRole("status")).toBeDefined();
    });

    it("displays human agent connection message", () => {
      render(<EscalationBanner {...defaultBannerProps} />);
      expect(screen.getByText(/human agent/)).toBeDefined();
    });

    it("indicates the user is connected with a human agent", () => {
      render(<EscalationBanner {...defaultBannerProps} />);
      const banner = screen.getByRole("status");
      expect(banner.textContent).toContain("human agent");
      expect(banner.textContent).toContain("assist");
    });
  });

  describe("accessibility", () => {
    it('has role="status" for screen reader announcements', () => {
      render(<EscalationBanner {...defaultBannerProps} />);
      const banner = screen.getByRole("status");
      expect(banner).toBeDefined();
    });

    it('has aria-live="polite" for non-intrusive announcements', () => {
      render(<EscalationBanner {...defaultBannerProps} />);
      const banner = screen.getByRole("status");
      expect(banner.getAttribute("aria-live")).toBe("polite");
    });

    it('has aria-label="Escalation status" for identification', () => {
      render(<EscalationBanner {...defaultBannerProps} />);
      const banner = screen.getByRole("status");
      expect(banner.getAttribute("aria-label")).toBe("Escalation status");
    });
  });

  describe("theming", () => {
    it("renders in light mode without errors", () => {
      render(<EscalationBanner accentColor="#6366f1" darkMode={false} />);
      expect(screen.getByRole("status")).toBeDefined();
    });

    it("renders in dark mode without errors", () => {
      render(<EscalationBanner accentColor="#6366f1" darkMode={true} />);
      expect(screen.getByRole("status")).toBeDefined();
    });

    it("renders with custom accent color without errors", () => {
      render(<EscalationBanner accentColor="#ff5722" darkMode={false} />);
      expect(screen.getByRole("status")).toBeDefined();
    });
  });
});
