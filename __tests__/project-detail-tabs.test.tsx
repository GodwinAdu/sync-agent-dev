/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ProjectDetail } from "@/app/dashboard/[projectId]/_components/project-detail";

// ─── Mocks ─────────────────────────────────────────────────────────────────

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

// Mock server actions
vi.mock("@/lib/actions/project.action", () => ({
  generateNewApiKey: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  revokeApiKey: vi.fn(),
  renameApiKey: vi.fn(),
  clearSchemaCache: vi.fn(),
  updateCollectionAccess: vi.fn(),
}));

// Mock ThemeToggle
vi.mock("@/app/_components/theme-toggle", () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

// Mock panel components so we can detect when they render
vi.mock("@/app/dashboard/_components/panels/analytics-panel", () => ({
  AnalyticsPanel: ({ projectId }: { projectId: string }) => (
    <div data-testid="analytics-panel">AnalyticsPanel:{projectId}</div>
  ),
}));

vi.mock("@/app/dashboard/_components/panels/team-panel", () => ({
  TeamPanel: ({ projectId }: { projectId: string }) => (
    <div data-testid="team-panel">TeamPanel:{projectId}</div>
  ),
}));

vi.mock("@/app/dashboard/_components/panels/webhooks-panel", () => ({
  WebhooksPanel: ({ projectId }: { projectId: string }) => (
    <div data-testid="webhooks-panel">WebhooksPanel:{projectId}</div>
  ),
}));

vi.mock("@/app/dashboard/_components/panels/playground-panel", () => ({
  PlaygroundPanel: () => <div data-testid="playground-panel">PlaygroundPanel</div>,
}));

vi.mock("@/app/dashboard/_components/panels/schema-panel", () => ({
  SchemaPanel: () => <div data-testid="schema-panel">SchemaPanel</div>,
}));

vi.mock("@/app/dashboard/_components/panels/customer-agent-panel", () => ({
  CustomerAgentPanel: ({ projectId }: { projectId: string }) => (
    <div data-testid="customer-agent-panel">CustomerAgentPanel:{projectId}</div>
  ),
}));

vi.mock("@/app/dashboard/_components/panels/knowledge-base-panel", () => ({
  KnowledgeBasePanel: ({ projectId }: { projectId: string }) => (
    <div data-testid="knowledge-base-panel">KnowledgeBasePanel:{projectId}</div>
  ),
}));

vi.mock("@/app/dashboard/_components/panels/flows-panel", () => ({
  FlowsPanel: ({ projectId }: { projectId: string }) => (
    <div data-testid="flows-panel">FlowsPanel:{projectId}</div>
  ),
}));

vi.mock("@/app/dashboard/_components/panels/channels-panel", () => ({
  ChannelsPanel: ({ projectId }: { projectId: string }) => (
    <div data-testid="channels-panel">ChannelsPanel:{projectId}</div>
  ),
}));

// ─── Test Data ──────────────────────────────────────────────────────────────

const mockUser = { id: "user-1", name: "Test User", email: "test@example.com" };

const mockProject = {
  id: "proj-123",
  name: "Test Project",
  dbType: "mongodb",
  allowedOperations: ["read"],
  plan: "free",
  requestsThisMonth: 50,
  keys: [{ id: "key-1", prefix: "sa_test12345", name: "Default", createdAt: "2024-01-01", lastUsedAt: null }],
  lastSchemaSync: null,
  createdAt: "2024-01-01",
  isOwner: true,
  memberCount: 1,
  subscriptionStatus: "active",
  hasSubscription: false,
  allowedCollections: [],
  blockedCollections: [],
  knownCollections: ["users", "orders"],
  schemaCache: {},
  trialEndsAt: null,
  isOnTrial: false,
};

// ─── Expected Tab Order ─────────────────────────────────────────────────────

const EXPECTED_TAB_ORDER = [
  { id: "overview", label: "Overview" },
  { id: "playground", label: "Playground" },
  { id: "schema", label: "Schema" },
  { id: "keys", label: "API Keys" },
  { id: "analytics", label: "Analytics" },
  { id: "team", label: "Team" },
  { id: "webhooks", label: "Webhooks" },
  { id: "customer-agent", label: "Customer Agent" },
  { id: "knowledge-base", label: "Knowledge Base" },
  { id: "flows", label: "Flows" },
  { id: "channels", label: "Channels" },
  { id: "billing", label: "Billing" },
  { id: "setup", label: "Setup Guide" },
  { id: "settings", label: "Settings" },
];

// ─── Tests ──────────────────────────────────────────────────────────────────

describe("ProjectDetail - Tab Navigation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all 14 tabs in the correct order", () => {
    render(<ProjectDetail user={mockUser} project={mockProject} />);

    const tabButtons = screen.getAllByRole("button").filter((btn) => {
      // Tab buttons are in the sidebar nav and contain tab labels
      return EXPECTED_TAB_ORDER.some((t) => btn.textContent?.includes(t.label));
    });

    expect(tabButtons).toHaveLength(14);

    // Verify order
    EXPECTED_TAB_ORDER.forEach((expected, index) => {
      expect(tabButtons[index].textContent).toContain(expected.label);
    });
  });

  it("places the four new tabs after 'Webhooks' and before 'Billing'", () => {
    render(<ProjectDetail user={mockUser} project={mockProject} />);

    const tabButtons = screen.getAllByRole("button").filter((btn) =>
      EXPECTED_TAB_ORDER.some((t) => btn.textContent?.includes(t.label))
    );

    const labels = tabButtons.map((btn) => btn.textContent);

    const webhooksIndex = labels.findIndex((l) => l?.includes("Webhooks"));
    const billingIndex = labels.findIndex((l) => l?.includes("Billing"));

    // The four new tabs should be between webhooks and billing
    expect(labels[webhooksIndex + 1]).toContain("Customer Agent");
    expect(labels[webhooksIndex + 2]).toContain("Knowledge Base");
    expect(labels[webhooksIndex + 3]).toContain("Flows");
    expect(labels[webhooksIndex + 4]).toContain("Channels");
    expect(billingIndex).toBe(webhooksIndex + 5);
  });

  it("defaults to the 'overview' tab on initial load", () => {
    render(<ProjectDetail user={mockUser} project={mockProject} />);

    // The overview tab should be active (has the active class styling)
    const overviewButton = screen.getAllByRole("button").find((btn) =>
      btn.textContent?.includes("Overview")
    );
    expect(overviewButton).toBeDefined();
    expect(overviewButton!.className).toContain("bg-emerald-500/10");

    // Overview content should be visible (h1 heading with project name)
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Test Project");
  });

  it("renders CustomerAgentPanel when 'Customer Agent' tab is clicked", () => {
    render(<ProjectDetail user={mockUser} project={mockProject} />);

    const tabButton = screen.getAllByRole("button").find((btn) =>
      btn.textContent?.includes("Customer Agent")
    );
    fireEvent.click(tabButton!);

    expect(screen.getByTestId("customer-agent-panel")).toBeDefined();
    expect(screen.getByTestId("customer-agent-panel").textContent).toBe(
      "CustomerAgentPanel:proj-123"
    );
  });

  it("renders KnowledgeBasePanel when 'Knowledge Base' tab is clicked", () => {
    render(<ProjectDetail user={mockUser} project={mockProject} />);

    const tabButton = screen.getAllByRole("button").find((btn) =>
      btn.textContent?.includes("Knowledge Base")
    );
    fireEvent.click(tabButton!);

    expect(screen.getByTestId("knowledge-base-panel")).toBeDefined();
    expect(screen.getByTestId("knowledge-base-panel").textContent).toBe(
      "KnowledgeBasePanel:proj-123"
    );
  });

  it("renders FlowsPanel when 'Flows' tab is clicked", () => {
    render(<ProjectDetail user={mockUser} project={mockProject} />);

    const tabButton = screen.getAllByRole("button").find((btn) =>
      btn.textContent?.includes("Flows")
    );
    fireEvent.click(tabButton!);

    expect(screen.getByTestId("flows-panel")).toBeDefined();
    expect(screen.getByTestId("flows-panel").textContent).toBe("FlowsPanel:proj-123");
  });

  it("renders ChannelsPanel when 'Channels' tab is clicked", () => {
    render(<ProjectDetail user={mockUser} project={mockProject} />);

    const tabButton = screen.getAllByRole("button").find((btn) =>
      btn.textContent?.includes("Channels")
    );
    fireEvent.click(tabButton!);

    expect(screen.getByTestId("channels-panel")).toBeDefined();
    expect(screen.getByTestId("channels-panel").textContent).toBe("ChannelsPanel:proj-123");
  });

  it("renders existing tabs unchanged - Analytics", () => {
    render(<ProjectDetail user={mockUser} project={mockProject} />);

    const tabButton = screen.getAllByRole("button").find((btn) =>
      btn.textContent?.includes("Analytics")
    );
    fireEvent.click(tabButton!);

    expect(screen.getByTestId("analytics-panel")).toBeDefined();
    expect(screen.getByTestId("analytics-panel").textContent).toBe("AnalyticsPanel:proj-123");
  });

  it("renders existing tabs unchanged - Webhooks", () => {
    render(<ProjectDetail user={mockUser} project={mockProject} />);

    const tabButton = screen.getAllByRole("button").find((btn) =>
      btn.textContent?.includes("Webhooks")
    );
    fireEvent.click(tabButton!);

    expect(screen.getByTestId("webhooks-panel")).toBeDefined();
    expect(screen.getByTestId("webhooks-panel").textContent).toBe("WebhooksPanel:proj-123");
  });

  it("only renders one panel at a time", () => {
    render(<ProjectDetail user={mockUser} project={mockProject} />);

    // Click Customer Agent tab
    const caTab = screen.getAllByRole("button").find((btn) =>
      btn.textContent?.includes("Customer Agent")
    );
    fireEvent.click(caTab!);

    expect(screen.getByTestId("customer-agent-panel")).toBeDefined();
    expect(screen.queryByTestId("knowledge-base-panel")).toBeNull();
    expect(screen.queryByTestId("flows-panel")).toBeNull();
    expect(screen.queryByTestId("channels-panel")).toBeNull();

    // Switch to Flows tab
    const flowsTab = screen.getAllByRole("button").find((btn) =>
      btn.textContent?.includes("Flows")
    );
    fireEvent.click(flowsTab!);

    expect(screen.getByTestId("flows-panel")).toBeDefined();
    expect(screen.queryByTestId("customer-agent-panel")).toBeNull();
  });
});
