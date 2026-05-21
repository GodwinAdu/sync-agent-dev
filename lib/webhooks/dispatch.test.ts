import { describe, it, expect, vi } from "vitest";

// Mock all mongoose model imports to prevent DB connection attempts
vi.mock("../models/webhook", () => ({
  default: { find: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }) },
}));
vi.mock("../models/user", () => ({ default: {} }));
vi.mock("../models/project", () => ({ default: {} }));
vi.mock("../db/platform", () => ({ connectPlatformDB: vi.fn().mockResolvedValue(undefined) }));
vi.mock("../email/mailer", () => ({ sendMail: vi.fn() }));
vi.mock("../email/templates", () => ({ usageAlertEmail: vi.fn() }));

import {
  computeSignature,
  calculateBackoffMs,
  buildConversationCreatedPayload,
  buildConversationEscalatedPayload,
  buildConversationResolvedPayload,
  buildConversationDbOperationPayload,
  filterEndpoints,
} from "./dispatch";
import crypto from "crypto";

describe("Webhook Dispatch", () => {
  describe("computeSignature", () => {
    it("should produce a valid HMAC-SHA256 hex signature", () => {
      const secret = "test-secret-123";
      const body = JSON.stringify({ event: "test", data: { foo: "bar" } });
      const signature = computeSignature(secret, body);

      // Verify it matches manual computation
      const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");
      expect(signature).toBe(expected);
    });

    it("should produce different signatures for different secrets", () => {
      const body = JSON.stringify({ event: "test", data: {} });
      const sig1 = computeSignature("secret-a", body);
      const sig2 = computeSignature("secret-b", body);
      expect(sig1).not.toBe(sig2);
    });

    it("should produce different signatures for different payloads", () => {
      const secret = "same-secret";
      const sig1 = computeSignature(secret, "payload-1");
      const sig2 = computeSignature(secret, "payload-2");
      expect(sig1).not.toBe(sig2);
    });

    it("should produce a 64-character hex string", () => {
      const signature = computeSignature("secret", "body");
      expect(signature).toMatch(/^[0-9a-f]{64}$/);
    });
  });

  describe("calculateBackoffMs", () => {
    it("should return 5000ms for attempt 1", () => {
      expect(calculateBackoffMs(1)).toBe(5000);
    });

    it("should return 25000ms for attempt 2", () => {
      expect(calculateBackoffMs(2)).toBe(25000);
    });

    it("should return 125000ms for attempt 3", () => {
      expect(calculateBackoffMs(3)).toBe(125000);
    });
  });

  describe("buildConversationCreatedPayload", () => {
    it("should include all required fields", () => {
      const payload = buildConversationCreatedPayload({
        conversationId: "conv-123",
        projectId: "proj-456",
        customerIdentifier: "user@example.com",
        channel: "email",
      });

      expect(payload.conversationId).toBe("conv-123");
      expect(payload.projectId).toBe("proj-456");
      expect(payload.customerIdentifier).toBe("user@example.com");
      expect(payload.channel).toBe("email");
      expect(payload.timestamp).toBeDefined();
      // Verify ISO 8601 format
      expect(new Date(payload.timestamp).toISOString()).toBe(payload.timestamp);
    });
  });

  describe("buildConversationEscalatedPayload", () => {
    it("should include escalation reason and rule ID", () => {
      const payload = buildConversationEscalatedPayload({
        conversationId: "conv-789",
        escalationReason: "Negative sentiment detected",
        ruleId: "rule-001",
      });

      expect(payload.conversationId).toBe("conv-789");
      expect(payload.escalationReason).toBe("Negative sentiment detected");
      expect(payload.ruleId).toBe("rule-001");
    });
  });

  describe("buildConversationResolvedPayload", () => {
    it("should include resolved_by, duration, and satisfaction score", () => {
      const payload = buildConversationResolvedPayload({
        conversationId: "conv-101",
        resolvedBy: "ai",
        durationSeconds: 300,
        satisfactionScore: 4,
      });

      expect(payload.conversationId).toBe("conv-101");
      expect(payload.resolvedBy).toBe("ai");
      expect(payload.durationSeconds).toBe(300);
      expect(payload.satisfactionScore).toBe(4);
    });

    it("should handle null satisfaction score", () => {
      const payload = buildConversationResolvedPayload({
        conversationId: "conv-102",
        resolvedBy: "human",
        durationSeconds: 600,
        satisfactionScore: null,
      });

      expect(payload.satisfactionScore).toBeNull();
    });
  });

  describe("buildConversationDbOperationPayload", () => {
    it("should include operation type, collection, and success", () => {
      const payload = buildConversationDbOperationPayload({
        conversationId: "conv-201",
        operationType: "read",
        collection: "orders",
        success: true,
      });

      expect(payload.conversationId).toBe("conv-201");
      expect(payload.operationType).toBe("read");
      expect(payload.collection).toBe("orders");
      expect(payload.success).toBe(true);
    });

    it("should handle failed operations", () => {
      const payload = buildConversationDbOperationPayload({
        conversationId: "conv-202",
        operationType: "delete",
        collection: "users",
        success: false,
      });

      expect(payload.success).toBe(false);
    });
  });

  describe("filterEndpoints", () => {
    it("should only return active endpoints subscribed to the event", () => {
      const endpoints = [
        { isActive: true, events: ["conversation.created", "conversation.resolved"] },
        { isActive: true, events: ["conversation.escalated"] },
        { isActive: false, events: ["conversation.created"] },
        { isActive: true, events: ["usage.80"] },
      ];

      const filtered = filterEndpoints(endpoints, "conversation.created");
      expect(filtered).toHaveLength(1);
      expect(filtered[0].events).toContain("conversation.created");
      expect(filtered[0].isActive).toBe(true);
    });

    it("should return empty array when no endpoints match", () => {
      const endpoints = [
        { isActive: true, events: ["usage.80"] },
        { isActive: false, events: ["conversation.created"] },
      ];

      const filtered = filterEndpoints(endpoints, "conversation.created");
      expect(filtered).toHaveLength(0);
    });

    it("should exclude inactive endpoints even if subscribed", () => {
      const endpoints = [
        { isActive: false, events: ["conversation.created"] },
        { isActive: false, events: ["conversation.created", "conversation.escalated"] },
      ];

      const filtered = filterEndpoints(endpoints, "conversation.created");
      expect(filtered).toHaveLength(0);
    });

    it("should return multiple matching endpoints", () => {
      const endpoints = [
        { isActive: true, events: ["conversation.created"] },
        { isActive: true, events: ["conversation.created", "conversation.resolved"] },
        { isActive: true, events: ["conversation.created"] },
      ];

      const filtered = filterEndpoints(endpoints, "conversation.created");
      expect(filtered).toHaveLength(3);
    });
  });
});
