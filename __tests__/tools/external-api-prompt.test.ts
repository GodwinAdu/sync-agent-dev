import { describe, it, expect } from "vitest";
import { buildCustomerAgentSystemPrompt } from "@/lib/agent/system-prompt";

describe("buildCustomerAgentSystemPrompt - external API tools block", () => {
  const baseOptions = {
    persona: {
      name: "Support Agent",
      avatarUrl: "",
      welcomeMessage: "Hello!",
      fallbackMessage: "Sorry, I cannot help.",
      toneDirective: "",
    },
    toneDirective: "",
    ragChunks: [],
    projectName: "TestProject",
    dbType: "mongodb",
    schema: [],
    allowedOps: ["read"],
    mandatoryFilter: {},
    confirmWrites: true,
  };

  it("does not include EXTERNAL API TOOLS block when externalApiToolsEnabled is undefined", () => {
    const prompt = buildCustomerAgentSystemPrompt(baseOptions);
    expect(prompt).not.toContain("EXTERNAL API TOOLS");
  });

  it("does not include EXTERNAL API TOOLS block when externalApiToolsEnabled is empty array", () => {
    const prompt = buildCustomerAgentSystemPrompt({
      ...baseOptions,
      externalApiToolsEnabled: [],
    });
    expect(prompt).not.toContain("EXTERNAL API TOOLS");
  });

  it("includes EXTERNAL API TOOLS block when integrations are enabled", () => {
    const prompt = buildCustomerAgentSystemPrompt({
      ...baseOptions,
      externalApiToolsEnabled: ["check_shipping", "get_inventory"],
    });

    expect(prompt).toContain("EXTERNAL API TOOLS");
    expect(prompt).toContain("check_shipping, get_inventory");
    expect(prompt).toContain(
      "You have access to external API tools that fetch data from third-party services."
    );
  });

  it("includes all rule lines when external API tools are enabled", () => {
    const prompt = buildCustomerAgentSystemPrompt({
      ...baseOptions,
      externalApiToolsEnabled: ["track_order"],
    });

    expect(prompt).toContain("Available integrations: track_order");
    expect(prompt).toContain("RULES FOR EXTERNAL API TOOLS:");
    expect(prompt).toContain(
      "Use these tools when the customer asks about information that comes from external systems"
    );
    expect(prompt).toContain(
      "Parameters are derived from the customer's input — ask for clarification if ambiguous"
    );
    expect(prompt).toContain(
      "If a tool returns an error, inform the customer that the information is temporarily unavailable"
    );
    expect(prompt).toContain(
      "Do NOT retry external API tools more than once in the same response"
    );
  });
});
