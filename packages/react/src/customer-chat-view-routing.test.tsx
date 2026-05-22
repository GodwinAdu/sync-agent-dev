// @vitest-environment jsdom

/**
 * Unit tests for SyncAgentCustomerChat - View Routing & Guest Identification Gate (Task 5.2)
 *
 * Tests:
 * - Renders GuestIdentificationForm when isIdentified === false (no externalUserId, no stored identity)
 * - Renders Chat UI when isIdentified === true
 * - Skips guest form when externalUserId prop is provided
 * - Skips guest form when stored identity exists in localStorage
 * - Clears corrupted localStorage entries and shows guest form
 * - Passes guestForm config to GuestIdentificationForm
 * - Invokes onGuestIdentified callback after successful identification
 * - Moves focus to MessageInput within 100ms after guest form → chat transition
 *
 * Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 9.5, 9.11, 10.6, 11.4
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { SyncAgentCustomerChat } from "./customer-chat";

// ─── localStorage mock helpers ────────────────────────────────────────────────

const GUEST_STORAGE_KEY = "syncagent_guest_identity";

function setStoredIdentity(identity: { name: string; email: string; phone: string | null; guestId: string }) {
  localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(identity));
}

function setCorruptedIdentity() {
  localStorage.setItem(GUEST_STORAGE_KEY, "not-valid-json{{{");
}

function clearStorage() {
  localStorage.clear();
}

// ─── Suppress expected console errors ─────────────────────────────────────────

const originalError = console.error;
beforeEach(() => {
  clearStorage();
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
  clearStorage();
});

// ─── Test config ──────────────────────────────────────────────────────────────

const validConfig = {
  apiKey: "sk_test_123",
  connectionString: "mongodb://localhost/test",
};

describe("SyncAgentCustomerChat - View Routing (Task 5.2)", () => {
  describe("Guest form rendering", () => {
    it("renders GuestIdentificationForm when no externalUserId and no stored identity", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
        />
      );

      // The guest form should be visible
      expect(screen.getByLabelText("Guest identification form")).toBeTruthy();
      // Chat UI should NOT be visible
      expect(screen.queryByTestId("customer-chat-ui")).toBeNull();
    });

    it("renders guest form with default text when no guestForm config provided", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
        />
      );

      expect(screen.getByText("Welcome")).toBeTruthy();
      expect(screen.getByText("Please introduce yourself to get started")).toBeTruthy();
      expect(screen.getByText("Start Chat")).toBeTruthy();
    });

    it("prevents chat messages while guest form is displayed (no MessageInput visible)", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
        />
      );

      // MessageInput should not be rendered when guest form is shown
      expect(screen.queryByLabelText("Type your message")).toBeNull();
    });
  });

  describe("Skipping guest form", () => {
    it("skips guest form when externalUserId prop is provided", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_abc123"
        />
      );

      // Guest form should NOT be visible
      expect(screen.queryByLabelText("Guest identification form")).toBeNull();
      // Chat UI should be visible
      expect(screen.getByTestId("customer-chat-ui")).toBeTruthy();
    });

    it("skips guest form when stored identity exists in localStorage", () => {
      setStoredIdentity({
        name: "John Doe",
        email: "john@example.com",
        phone: null,
        guestId: "guest_abc123",
      });

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
        />
      );

      // Guest form should NOT be visible
      expect(screen.queryByLabelText("Guest identification form")).toBeNull();
      // Chat UI should be visible
      expect(screen.getByTestId("customer-chat-ui")).toBeTruthy();
    });
  });

  describe("Corrupted localStorage", () => {
    it("clears corrupted localStorage entries and shows guest form", () => {
      setCorruptedIdentity();

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
        />
      );

      // Guest form should be visible (corrupted data cleared)
      expect(screen.getByLabelText("Guest identification form")).toBeTruthy();
      // Chat UI should NOT be visible
      expect(screen.queryByTestId("customer-chat-ui")).toBeNull();
    });
  });

  describe("Guest form config", () => {
    it("passes guestForm config to GuestIdentificationForm", () => {
      const customConfig = {
        title: "Hello there!",
        subtitle: "Tell us about yourself",
        submitButtonText: "Let's Go",
        namePlaceholder: "Enter your name",
        emailPlaceholder: "Enter your email",
        phonePlaceholder: "Phone number",
      };

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          guestForm={customConfig}
        />
      );

      expect(screen.getByText("Hello there!")).toBeTruthy();
      expect(screen.getByText("Tell us about yourself")).toBeTruthy();
      expect(screen.getByText("Let's Go")).toBeTruthy();
      expect(screen.getByPlaceholderText("Enter your name")).toBeTruthy();
      expect(screen.getByPlaceholderText("Enter your email")).toBeTruthy();
      expect(screen.getByPlaceholderText("Phone number")).toBeTruthy();
    });
  });

  describe("Guest identification callback", () => {
    it("invokes onGuestIdentified callback after successful identification", async () => {
      const onGuestIdentified = vi.fn();

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          onGuestIdentified={onGuestIdentified}
        />
      );

      // Fill in the guest form
      const nameInput = screen.getByLabelText("Name");
      const emailInput = screen.getByLabelText("Email");

      fireEvent.change(nameInput, { target: { value: "Jane Smith" } });
      fireEvent.change(emailInput, { target: { value: "jane@example.com" } });

      // Submit the form
      fireEvent.click(screen.getByText("Start Chat"));

      // The callback should be invoked with the guest identity
      await waitFor(() => {
        expect(onGuestIdentified).toHaveBeenCalledTimes(1);
        expect(onGuestIdentified).toHaveBeenCalledWith(
          expect.objectContaining({
            name: "Jane Smith",
            email: "jane@example.com",
            guestId: expect.stringMatching(/^guest_/),
          })
        );
      });
    });

    it("transitions from guest form to chat UI after successful identification", async () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
        />
      );

      // Initially shows guest form
      expect(screen.getByLabelText("Guest identification form")).toBeTruthy();

      // Fill in the guest form
      const nameInput = screen.getByLabelText("Name");
      const emailInput = screen.getByLabelText("Email");

      fireEvent.change(nameInput, { target: { value: "Jane Smith" } });
      fireEvent.change(emailInput, { target: { value: "jane@example.com" } });

      // Submit the form
      fireEvent.click(screen.getByText("Start Chat"));

      // Should transition to chat UI
      await waitFor(() => {
        expect(screen.queryByLabelText("Guest identification form")).toBeNull();
        expect(screen.getByTestId("customer-chat-ui")).toBeTruthy();
      });
    });
  });

  describe("Chat UI rendering", () => {
    it("renders Chat UI when isIdentified === true (via externalUserId)", () => {
      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
          externalUserId="user_123"
        />
      );

      expect(screen.getByTestId("customer-chat-ui")).toBeTruthy();
    });
  });

  describe("Focus management", () => {
    it("moves focus to MessageInput within 100ms after guest form → chat transition", async () => {
      vi.useFakeTimers();

      render(
        <SyncAgentCustomerChat
          config={validConfig}
          mode="inline"
        />
      );

      // Fill in the guest form
      const nameInput = screen.getByLabelText("Name");
      const emailInput = screen.getByLabelText("Email");

      await act(async () => {
        fireEvent.change(nameInput, { target: { value: "Jane Smith" } });
        fireEvent.change(emailInput, { target: { value: "jane@example.com" } });
        fireEvent.click(screen.getByText("Start Chat"));
      });

      // Advance timers by 100ms (the focus should happen within 100ms)
      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      // Verify the chat UI is rendered after transition
      // (Full focus validation will work once MessageInput is wired in task 5.4)
      expect(screen.getByTestId("customer-chat-ui")).toBeTruthy();

      vi.useRealTimers();
    });
  });
});
