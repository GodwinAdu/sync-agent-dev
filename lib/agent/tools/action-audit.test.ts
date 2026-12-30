import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  logActionExecution,
  countActionLogs,
  ActionToolType,
  IActionLog,
} from "./action-audit";

describe("action-audit", () => {
  describe("logActionExecution", () => {
    it("creates metadata and actionLogs array if missing", () => {
      const conversation: { metadata?: Record<string, any> } = {};
      logActionExecution(conversation, { toolType: "send_email", success: true });

      expect(conversation.metadata).toBeDefined();
      expect(conversation.metadata!.actionLogs).toHaveLength(1);
    });

    it("appends to existing actionLogs array", () => {
      const conversation = { metadata: { actionLogs: [] } };
      logActionExecution(conversation, { toolType: "send_email", success: true });
      logActionExecution(conversation, { toolType: "create_ticket", success: false });

      expect(conversation.metadata.actionLogs).toHaveLength(2);
    });

    it("stores only toolType, success, timestamp, and optional guardrail fields", () => {
      const conversation = { metadata: { actionLogs: [] as IActionLog[] } };
      vi.useFakeTimers();
      const now = new Date("2024-06-01T12:00:00Z");
      vi.setSystemTime(now);

      logActionExecution(conversation, { toolType: "trigger_webhook", success: true });

      const log = conversation.metadata.actionLogs[0];
      expect(log.toolType).toBe("trigger_webhook");
      expect(log.success).toBe(true);
      expect(log.timestamp).toEqual(now);
      expect(log.guardrailRejected).toBeUndefined();
      expect(log.rejectionReason).toBeUndefined();

      vi.useRealTimers();
    });

    it("stores guardrailRejected and rejectionReason when provided", () => {
      const conversation = { metadata: { actionLogs: [] as IActionLog[] } };
      logActionExecution(conversation, {
        toolType: "send_email",
        success: false,
        guardrailRejected: true,
        rejectionReason: "Max emails reached",
      });

      const log = conversation.metadata.actionLogs[0];
      expect(log.guardrailRejected).toBe(true);
      expect(log.rejectionReason).toBe("Max emails reached");
    });

    it("preserves existing metadata fields", () => {
      const conversation = { metadata: { existingField: "value" } as Record<string, any> };
      logActionExecution(conversation, { toolType: "schedule_callback", success: true });

      expect(conversation.metadata.existingField).toBe("value");
      expect(conversation.metadata.actionLogs).toHaveLength(1);
    });
  });

  describe("countActionLogs", () => {
    it("returns 0 when metadata is undefined", () => {
      const conversation: { metadata?: Record<string, any> } = {};
      expect(countActionLogs(conversation, "send_email")).toBe(0);
    });

    it("returns 0 when actionLogs is undefined", () => {
      const conversation = { metadata: {} };
      expect(countActionLogs(conversation, "send_email")).toBe(0);
    });

    it("returns 0 when no matching successful logs exist", () => {
      const conversation = {
        metadata: {
          actionLogs: [
            { toolType: "send_email", success: false, timestamp: new Date() },
            { toolType: "create_ticket", success: true, timestamp: new Date() },
          ],
        },
      };
      expect(countActionLogs(conversation, "send_email")).toBe(0);
    });

    it("counts only successful logs for the given tool type", () => {
      const conversation = {
        metadata: {
          actionLogs: [
            { toolType: "send_email", success: true, timestamp: new Date() },
            { toolType: "send_email", success: true, timestamp: new Date() },
            { toolType: "send_email", success: false, timestamp: new Date() },
            { toolType: "create_ticket", success: true, timestamp: new Date() },
          ],
        },
      };
      expect(countActionLogs(conversation, "send_email")).toBe(2);
      expect(countActionLogs(conversation, "create_ticket")).toBe(1);
      expect(countActionLogs(conversation, "trigger_webhook")).toBe(0);
    });
  });
});
