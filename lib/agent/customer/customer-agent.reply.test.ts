import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/models/action-configuration", () => ({ default: { findOne: () => ({ lean: async () => null }) } }));
vi.mock("@/lib/agent/memory-loader", () => ({ loadMemoriesForPrompt: async () => ({ preferences: [], pastIssues: [] }) }));
vi.mock("@/lib/agent/suggestions/loader", () => ({ loadSuggestionsForPrompt: async () => ({ suggestions: [] }) }));
vi.mock("@/lib/agent/tools/external-api", () => ({
  createExternalApiTools: async () => ({ check_shipping: { description: "Check shipping", execute: async () => ({}) } }),
}));

import { CustomerAgent } from "./customer-agent";

describe("CustomerAgent reply", () => {
  it("answers with the AI's text, and offers external API tools in both the prompt and the tool set", async () => {
    const generateAIResponse = vi.fn().mockResolvedValue({ text: "Your order is on its way." });
    const agent = new CustomerAgent({
      project: {
        _id: "507f1f77bcf86cd799439011", name: "Shop", dbType: "mongodb",
        allowedOperations: ["read"], allowedCollections: [], blockedCollections: [],
        customerAgent: { enabled: true, confirmWrites: true, knowledgeBaseId: "507f1f77bcf86cd799439012" },
      } as any,
      connector: {} as any,
      schema: [],
      knowledgeBaseService: { search: async () => [] } as any,
      handoffEngine: { evaluate: async () => ({ shouldEscalate: false }) } as any,
      generateAIResponse,
    });
    const conversation = { _id: "507f1f77bcf86cd799439013", externalUserId: "u1", status: "active", messages: [{ role: "assistant", content: "Hello" }, { role: "user", content: "Where is my order?" }], metadata: {} } as any;

    const reply = await agent.processMessage(conversation, "Where is my order?");

    expect(reply.content).toBe("Your order is on its way.");
    const [prompt, messages, tools] = generateAIResponse.mock.calls[0];
    // The saved message isn't sent twice
    expect(messages).toEqual([{ role: "assistant", content: "Hello" }, { role: "user", content: "Where is my order?" }]);
    expect(prompt).toContain("check_shipping");
    expect(tools).toHaveProperty("check_shipping");
  });
});
