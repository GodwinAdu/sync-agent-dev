// @vitest-environment jsdom

/**
 * Unit tests for SyncAgentCustomerChat component - config resolution
 *
 * Tests:
 * - Config prop takes precedence over individual apiKey/connectionString props
 * - Throws descriptive error when apiKey is empty
 * - Throws descriptive error when connectionString is empty
 * - Throws descriptive error when no config, no Provider, and no individual props
 * - Provider context is used when no config or individual props provided
 * - Individual props build a valid config when no config prop provided
 *
 * Validates: Requirements 8.1, 8.2, 8.3, 8.4, 9.1, 9.2, 9.3, 9.4, 11.5, 11.6
 */

import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render } from "@testing-library/react";
import { SyncAgentCustomerChat } from "./customer-chat";
import { SyncAgentProvider } from "./provider";

// Suppress React error boundary console errors during expected throws
const originalError = console.error;
beforeEach(() => {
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
});

describe("SyncAgentCustomerChat", () => {
  describe("config resolution", () => {
    it("throws when no config, no Provider, and no individual props are provided", () => {
      expect(() => {
        render(<SyncAgentCustomerChat />);
      }).toThrow(
        "SyncAgentCustomerChat: Either provide a `config` prop, wrap in <SyncAgentProvider>, or pass `apiKey` and `connectionString` props"
      );
    });

    it("throws when apiKey is provided but empty", () => {
      expect(() => {
        render(
          <SyncAgentCustomerChat apiKey="" connectionString="mongodb://localhost" />
        );
      }).toThrow("SyncAgentCustomerChat: apiKey is required and cannot be empty");
    });

    it("throws when apiKey is only whitespace", () => {
      expect(() => {
        render(
          <SyncAgentCustomerChat apiKey="   " connectionString="mongodb://localhost" />
        );
      }).toThrow("SyncAgentCustomerChat: apiKey is required and cannot be empty");
    });

    it("throws when connectionString is provided but empty", () => {
      expect(() => {
        render(
          <SyncAgentCustomerChat apiKey="sk_test_123" connectionString="" />
        );
      }).toThrow(
        "SyncAgentCustomerChat: connectionString is required and cannot be empty"
      );
    });

    it("throws when connectionString is only whitespace", () => {
      expect(() => {
        render(
          <SyncAgentCustomerChat apiKey="sk_test_123" connectionString="   " />
        );
      }).toThrow(
        "SyncAgentCustomerChat: connectionString is required and cannot be empty"
      );
    });

    it("throws when apiKey is provided without connectionString", () => {
      expect(() => {
        render(<SyncAgentCustomerChat apiKey="sk_test_123" />);
      }).toThrow(
        "SyncAgentCustomerChat: connectionString is required and cannot be empty"
      );
    });

    it("throws when connectionString is provided without apiKey", () => {
      expect(() => {
        render(<SyncAgentCustomerChat connectionString="mongodb://localhost" />);
      }).toThrow("SyncAgentCustomerChat: apiKey is required and cannot be empty");
    });

    it("does not throw when valid config prop is provided", () => {
      expect(() => {
        render(
          <SyncAgentCustomerChat
            config={{ apiKey: "sk_test_123", connectionString: "mongodb://localhost" }}
          />
        );
      }).not.toThrow();
    });

    it("does not throw when valid apiKey and connectionString props are provided", () => {
      expect(() => {
        render(
          <SyncAgentCustomerChat
            apiKey="sk_test_123"
            connectionString="mongodb://localhost"
          />
        );
      }).not.toThrow();
    });

    it("does not throw when inside a SyncAgentProvider without config or individual props", () => {
      expect(() => {
        render(
          <SyncAgentProvider config={{ apiKey: "sk_test_123", connectionString: "mongodb://localhost" }}>
            <SyncAgentCustomerChat />
          </SyncAgentProvider>
        );
      }).not.toThrow();
    });

    it("config prop takes precedence — ignores individual apiKey/connectionString", () => {
      // If config prop is provided, individual props should be ignored even if invalid
      expect(() => {
        render(
          <SyncAgentCustomerChat
            config={{ apiKey: "sk_from_config", connectionString: "mongodb://config" }}
            apiKey=""
            connectionString=""
          />
        );
      }).not.toThrow();
    });
  });

  describe("props interface", () => {
    it("accepts all optional props without errors", () => {
      expect(() => {
        render(
          <SyncAgentCustomerChat
            config={{ apiKey: "sk_test", connectionString: "mongodb://localhost" }}
            mode="floating"
            position="bottom-right"
            defaultOpen={true}
            title="Help Center"
            subtitle="We're here to help"
            placeholder="Ask us anything..."
            welcomeMessage="Hello! How can I help?"
            accentColor="#ff6600"
            darkMode={true}
            className="my-chat"
            style={{ zIndex: 9999 }}
            externalUserId="user_123"
            guestForm={{ title: "Hi!", submitButtonText: "Go" }}
            pusherKey="pk_test"
            pusherCluster="eu1"
            onEscalated={() => {}}
            onResolved={() => {}}
            onGuestIdentified={() => {}}
            metadata={{ source: "homepage" }}
          />
        );
      }).not.toThrow();
    });

    it("accepts inline mode without position or defaultOpen", () => {
      expect(() => {
        render(
          <SyncAgentCustomerChat
            config={{ apiKey: "sk_test", connectionString: "mongodb://localhost" }}
            mode="inline"
          />
        );
      }).not.toThrow();
    });
  });
});
