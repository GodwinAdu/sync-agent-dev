/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CrawlConfigForm } from "@/app/dashboard/_components/panels/crawl-config-form";

// ─── Mocks ─────────────────────────────────────────────────────────────────

const mockFetch = vi.fn();
global.fetch = mockFetch;

// ─── Tests ──────────────────────────────────────────────────────────────────

describe("CrawlConfigForm", () => {
  const mockOnCrawlStarted = vi.fn();
  const defaultProps = {
    projectId: "proj-123",
    onCrawlStarted: mockOnCrawlStarted,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all input fields with correct defaults", () => {
    render(<CrawlConfigForm {...defaultProps} />);

    expect(screen.getByPlaceholderText("https://docs.example.com")).toBeDefined();
    const maxPagesInput = screen.getByLabelText("Max Pages") as HTMLInputElement;
    const maxDepthInput = screen.getByLabelText("Max Depth") as HTMLInputElement;
    expect(maxPagesInput.value).toBe("50");
    expect(maxDepthInput.value).toBe("3");
  });

  it("renders the submit button", () => {
    render(<CrawlConfigForm {...defaultProps} />);

    const button = screen.getByRole("button", { name: /start site crawl/i });
    expect(button).toBeDefined();
  });

  it("disables submit button when Root URL is empty", () => {
    render(<CrawlConfigForm {...defaultProps} />);

    const button = screen.getByRole("button", { name: /start site crawl/i }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it("enables submit button when all fields are valid", () => {
    render(<CrawlConfigForm {...defaultProps} />);

    const urlInput = screen.getByPlaceholderText("https://docs.example.com");
    fireEvent.change(urlInput, { target: { value: "https://example.com/docs" } });

    const button = screen.getByRole("button", { name: /start site crawl/i }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
  });

  it("shows error when Root URL is not HTTPS on blur", () => {
    render(<CrawlConfigForm {...defaultProps} />);

    const urlInput = screen.getByPlaceholderText("https://docs.example.com");
    fireEvent.change(urlInput, { target: { value: "http://example.com" } });
    fireEvent.blur(urlInput);

    expect(screen.getByText("Root URL must use HTTPS protocol")).toBeDefined();
  });

  it("shows error when Root URL is malformed on blur", () => {
    render(<CrawlConfigForm {...defaultProps} />);

    const urlInput = screen.getByPlaceholderText("https://docs.example.com");
    fireEvent.change(urlInput, { target: { value: "not-a-url" } });
    fireEvent.blur(urlInput);

    expect(screen.getByText("URL is malformed")).toBeDefined();
  });

  it("shows error when Max Pages is out of range on blur", () => {
    render(<CrawlConfigForm {...defaultProps} />);

    const maxPagesInput = screen.getByLabelText("Max Pages");
    fireEvent.change(maxPagesInput, { target: { value: "300" } });
    fireEvent.blur(maxPagesInput);

    expect(screen.getByText("Max Pages must be between 1 and 200")).toBeDefined();
  });

  it("shows error when Max Depth is out of range on blur", () => {
    render(<CrawlConfigForm {...defaultProps} />);

    const maxDepthInput = screen.getByLabelText("Max Depth");
    fireEvent.change(maxDepthInput, { target: { value: "10" } });
    fireEvent.blur(maxDepthInput);

    expect(screen.getByText("Max Depth must be between 1 and 5")).toBeDefined();
  });

  it("disables submit button when Max Pages is invalid", () => {
    render(<CrawlConfigForm {...defaultProps} />);

    const urlInput = screen.getByPlaceholderText("https://docs.example.com");
    fireEvent.change(urlInput, { target: { value: "https://example.com" } });

    const maxPagesInput = screen.getByLabelText("Max Pages");
    fireEvent.change(maxPagesInput, { target: { value: "0" } });

    const button = screen.getByRole("button", { name: /start site crawl/i }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it("calls onCrawlStarted with job ID on successful submission", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        job: { id: "job-456", status: "queued", rootUrl: "https://example.com", maxPages: 50, maxDepth: 3, createdAt: "2024-01-01" },
      }),
    });

    render(<CrawlConfigForm {...defaultProps} />);

    const urlInput = screen.getByPlaceholderText("https://docs.example.com");
    fireEvent.change(urlInput, { target: { value: "https://example.com" } });

    const button = screen.getByRole("button", { name: /start site crawl/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockOnCrawlStarted).toHaveBeenCalledWith("job-456");
    });

    expect(mockFetch).toHaveBeenCalledWith("/api/v1/crawl-jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: "proj-123",
        rootUrl: "https://example.com",
        maxPages: 50,
        maxDepth: 3,
      }),
    });
  });

  it("displays error message on submission failure and preserves input", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: "Server error occurred" }),
    });

    render(<CrawlConfigForm {...defaultProps} />);

    const urlInput = screen.getByPlaceholderText("https://docs.example.com") as HTMLInputElement;
    fireEvent.change(urlInput, { target: { value: "https://example.com/docs" } });

    const button = screen.getByRole("button", { name: /start site crawl/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText("Server error occurred")).toBeDefined();
    });

    // Input should be preserved
    expect(urlInput.value).toBe("https://example.com/docs");
    expect(mockOnCrawlStarted).not.toHaveBeenCalled();
  });

  it("displays network error on fetch failure and preserves input", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Network failure"));

    render(<CrawlConfigForm {...defaultProps} />);

    const urlInput = screen.getByPlaceholderText("https://docs.example.com") as HTMLInputElement;
    fireEvent.change(urlInput, { target: { value: "https://example.com" } });

    const button = screen.getByRole("button", { name: /start site crawl/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText("Network error — could not start crawl job")).toBeDefined();
    });

    // Input should be preserved
    expect(urlInput.value).toBe("https://example.com");
  });

  it("shows 'Starting Crawl...' text while submitting", async () => {
    let resolvePromise: (value: any) => void;
    const fetchPromise = new Promise((resolve) => { resolvePromise = resolve; });
    mockFetch.mockReturnValueOnce(fetchPromise);

    render(<CrawlConfigForm {...defaultProps} />);

    const urlInput = screen.getByPlaceholderText("https://docs.example.com");
    fireEvent.change(urlInput, { target: { value: "https://example.com" } });

    const button = screen.getByRole("button", { name: /start site crawl/i });
    fireEvent.click(button);

    const submittingButton = screen.getByRole("button", { name: /starting crawl/i }) as HTMLButtonElement;
    expect(submittingButton.disabled).toBe(true);

    // Resolve the fetch
    resolvePromise!({
      ok: true,
      json: async () => ({ success: true, job: { id: "job-1" } }),
    });

    await waitFor(() => {
      expect(mockOnCrawlStarted).toHaveBeenCalledWith("job-1");
    });
  });
});
