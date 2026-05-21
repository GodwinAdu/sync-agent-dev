import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  RobotsRules,
  RobotsTxtParser,
  RobotsAccessDeniedError,
  parseRobotsTxt,
} from "@/lib/services/crawler/robots-parser";

describe("parseRobotsTxt", () => {
  it("parses a simple robots.txt with one user-agent block", () => {
    const content = `
User-agent: *
Disallow: /private/
Allow: /private/public/
Crawl-delay: 2
`;
    const blocks = parseRobotsTxt(content);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].userAgents).toEqual(["*"]);
    expect(blocks[0].rules).toEqual([
      { type: "disallow", pattern: "/private/" },
      { type: "allow", pattern: "/private/public/" },
    ]);
    expect(blocks[0].crawlDelay).toBe(2);
  });

  it("parses multiple user-agent blocks", () => {
    const content = `
User-agent: SyncAgent-KnowledgeBase/1.0
Disallow: /admin/
Crawl-delay: 5

User-agent: *
Disallow: /secret/
`;
    const blocks = parseRobotsTxt(content);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].userAgents).toEqual(["SyncAgent-KnowledgeBase/1.0"]);
    expect(blocks[0].rules).toEqual([
      { type: "disallow", pattern: "/admin/" },
    ]);
    expect(blocks[0].crawlDelay).toBe(5);
    expect(blocks[1].userAgents).toEqual(["*"]);
    expect(blocks[1].rules).toEqual([
      { type: "disallow", pattern: "/secret/" },
    ]);
    expect(blocks[1].crawlDelay).toBeNull();
  });

  it("handles multiple user-agents in one block", () => {
    const content = `
User-agent: Bot1
User-agent: Bot2
Disallow: /no/
`;
    const blocks = parseRobotsTxt(content);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].userAgents).toEqual(["Bot1", "Bot2"]);
    expect(blocks[0].rules).toEqual([
      { type: "disallow", pattern: "/no/" },
    ]);
  });

  it("ignores comments and blank lines", () => {
    const content = `
# This is a comment
User-agent: *
Disallow: /hidden/ # inline comment
`;
    const blocks = parseRobotsTxt(content);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].rules).toEqual([
      { type: "disallow", pattern: "/hidden/" },
    ]);
  });

  it("returns empty blocks for empty content", () => {
    const blocks = parseRobotsTxt("");
    expect(blocks).toEqual([]);
  });

  it("handles crawl-delay with decimal values", () => {
    const content = `
User-agent: *
Crawl-delay: 1.5
`;
    const blocks = parseRobotsTxt(content);
    expect(blocks[0].crawlDelay).toBe(1.5);
  });
});

describe("RobotsRules", () => {
  describe("isAllowed", () => {
    it("allows all URLs when no restrictions", () => {
      const rules = RobotsRules.allowAll();
      expect(rules.isAllowed("https://example.com/anything")).toBe(true);
      expect(rules.isAllowed("https://example.com/private/secret")).toBe(true);
    });

    it("disallows URLs matching a Disallow pattern", () => {
      const blocks = parseRobotsTxt(`
User-agent: *
Disallow: /private/
`);
      const rules = new RobotsRules(blocks);
      expect(rules.isAllowed("https://example.com/private/page")).toBe(false);
      expect(rules.isAllowed("https://example.com/public/page")).toBe(true);
    });

    it("allows URLs matching a more specific Allow pattern", () => {
      const blocks = parseRobotsTxt(`
User-agent: *
Disallow: /private/
Allow: /private/public/
`);
      const rules = new RobotsRules(blocks);
      expect(rules.isAllowed("https://example.com/private/secret")).toBe(false);
      expect(rules.isAllowed("https://example.com/private/public/page")).toBe(true);
    });

    it("uses agent-specific rules over wildcard", () => {
      const blocks = parseRobotsTxt(`
User-agent: SyncAgent-KnowledgeBase/1.0
Disallow: /agent-blocked/

User-agent: *
Disallow: /wildcard-blocked/
`);
      const rules = new RobotsRules(blocks);
      expect(
        rules.isAllowed("https://example.com/agent-blocked/page", "SyncAgent-KnowledgeBase/1.0")
      ).toBe(false);
      // Agent-specific block doesn't include /wildcard-blocked/, so it's allowed
      expect(
        rules.isAllowed("https://example.com/wildcard-blocked/page", "SyncAgent-KnowledgeBase/1.0")
      ).toBe(true);
    });

    it("falls back to wildcard when no agent-specific rules exist", () => {
      const blocks = parseRobotsTxt(`
User-agent: *
Disallow: /blocked/
`);
      const rules = new RobotsRules(blocks);
      expect(
        rules.isAllowed("https://example.com/blocked/page", "SyncAgent-KnowledgeBase/1.0")
      ).toBe(false);
    });

    it("handles wildcard patterns in rules", () => {
      const blocks = parseRobotsTxt(`
User-agent: *
Disallow: /*.pdf$
`);
      const rules = new RobotsRules(blocks);
      expect(rules.isAllowed("https://example.com/doc.pdf")).toBe(false);
      expect(rules.isAllowed("https://example.com/doc.pdf?v=1")).toBe(true);
      expect(rules.isAllowed("https://example.com/doc.html")).toBe(true);
    });

    it("allows everything when Disallow is empty", () => {
      const blocks = parseRobotsTxt(`
User-agent: *
Disallow:
`);
      const rules = new RobotsRules(blocks);
      expect(rules.isAllowed("https://example.com/anything")).toBe(true);
    });

    it("allows everything when no rules match the user-agent", () => {
      const blocks = parseRobotsTxt(`
User-agent: OtherBot
Disallow: /
`);
      const rules = new RobotsRules(blocks);
      expect(
        rules.isAllowed("https://example.com/page", "SyncAgent-KnowledgeBase/1.0")
      ).toBe(true);
    });
  });

  describe("getCrawlDelay", () => {
    it("returns null when no restrictions", () => {
      const rules = RobotsRules.allowAll();
      expect(rules.getCrawlDelay()).toBeNull();
    });

    it("returns crawl-delay for matching agent", () => {
      const blocks = parseRobotsTxt(`
User-agent: SyncAgent-KnowledgeBase/1.0
Crawl-delay: 5
Disallow: /admin/
`);
      const rules = new RobotsRules(blocks);
      expect(rules.getCrawlDelay("SyncAgent-KnowledgeBase/1.0")).toBe(5);
    });

    it("falls back to wildcard crawl-delay", () => {
      const blocks = parseRobotsTxt(`
User-agent: *
Crawl-delay: 3
Disallow: /
`);
      const rules = new RobotsRules(blocks);
      expect(rules.getCrawlDelay("SyncAgent-KnowledgeBase/1.0")).toBe(3);
    });

    it("returns null when no crawl-delay is specified", () => {
      const blocks = parseRobotsTxt(`
User-agent: *
Disallow: /private/
`);
      const rules = new RobotsRules(blocks);
      expect(rules.getCrawlDelay()).toBeNull();
    });

    it("prefers agent-specific crawl-delay over wildcard", () => {
      const blocks = parseRobotsTxt(`
User-agent: SyncAgent-KnowledgeBase/1.0
Crawl-delay: 10

User-agent: *
Crawl-delay: 2
`);
      const rules = new RobotsRules(blocks);
      expect(rules.getCrawlDelay("SyncAgent-KnowledgeBase/1.0")).toBe(10);
    });
  });
});

describe("RobotsTxtParser", () => {
  let mockFetch: ReturnType<typeof vi.fn>;
  let parser: RobotsTxtParser;

  beforeEach(() => {
    mockFetch = vi.fn();
    parser = new RobotsTxtParser(mockFetch as unknown as typeof fetch);
  });

  it("fetches and parses robots.txt successfully", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => `
User-agent: *
Disallow: /private/
Crawl-delay: 2
`,
    });

    const rules = await parser.fetchAndParse("example.com");
    expect(rules.isAllowed("https://example.com/private/page")).toBe(false);
    expect(rules.isAllowed("https://example.com/public/page")).toBe(true);
    expect(rules.getCrawlDelay()).toBe(2);

    expect(mockFetch).toHaveBeenCalledWith(
      "https://example.com/robots.txt",
      expect.objectContaining({
        headers: { "User-Agent": "SyncAgent-KnowledgeBase/1.0" },
      })
    );
  });

  it("returns allow-all on 404 (Req 4.6)", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 404,
    });

    const rules = await parser.fetchAndParse("example.com");
    expect(rules.isAllowed("https://example.com/anything")).toBe(true);
  });

  it("throws RobotsAccessDeniedError on 403 (Req 4.5)", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 403,
    });

    await expect(parser.fetchAndParse("example.com")).rejects.toThrow(
      RobotsAccessDeniedError
    );
  });

  it("returns allow-all on 5xx with warning (Req 4.4)", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
    });

    const rules = await parser.fetchAndParse("example.com");
    expect(rules.isAllowed("https://example.com/anything")).toBe(true);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("Server error (500)")
    );
    warnSpy.mockRestore();
  });

  it("returns allow-all on network error with warning (Req 4.4)", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockFetch.mockRejectedValue(new Error("Network error"));

    const rules = await parser.fetchAndParse("example.com");
    expect(rules.isAllowed("https://example.com/anything")).toBe(true);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("Failed to fetch robots.txt")
    );
    warnSpy.mockRestore();
  });

  it("returns allow-all on timeout with warning (Req 4.1)", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockFetch.mockRejectedValue(new DOMException("Aborted", "AbortError"));

    const rules = await parser.fetchAndParse("example.com");
    expect(rules.isAllowed("https://example.com/anything")).toBe(true);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("uses the correct user-agent header (Req 4.2)", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => "User-agent: *\nDisallow:",
    });

    await parser.fetchAndParse("example.com");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: { "User-Agent": "SyncAgent-KnowledgeBase/1.0" },
      })
    );
  });

  it("handles domain with protocol prefix", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => "User-agent: *\nDisallow:",
    });

    await parser.fetchAndParse("https://example.com");
    expect(mockFetch).toHaveBeenCalledWith(
      "https://example.com/robots.txt",
      expect.anything()
    );
  });

  it("handles domain with http protocol", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => "User-agent: *\nDisallow:",
    });

    await parser.fetchAndParse("http://example.com");
    expect(mockFetch).toHaveBeenCalledWith(
      "http://example.com/robots.txt",
      expect.anything()
    );
  });
});
