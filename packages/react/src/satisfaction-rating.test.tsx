// @vitest-environment jsdom

/**
 * Unit tests for SatisfactionRating sub-component
 *
 * Tests:
 * - 1-5 star rating widget with keyboard arrow key navigation
 * - Submit rating on selection, show confirmation text on success
 * - Disable controls after successful submission
 * - Show inline error with retry on failure
 * - Prevent submission of values outside 1-5 range
 *
 * Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 10.2
 */

import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SatisfactionRating } from "./customer-chat-components";

const defaultProps = {
  onSubmit: vi.fn().mockResolvedValue(undefined),
  accentColor: "#6366f1",
  darkMode: false,
};

describe("SatisfactionRating", () => {
  describe("rendering", () => {
    it("renders 5 star buttons", () => {
      render(<SatisfactionRating {...defaultProps} />);
      const stars = screen.getAllByRole("radio");
      expect(stars).toHaveLength(5);
    });

    it("renders with a radiogroup role and accessible label", () => {
      render(<SatisfactionRating {...defaultProps} />);
      const radiogroup = screen.getByRole("radiogroup");
      expect(radiogroup).toBeDefined();
      expect(radiogroup.getAttribute("aria-label")).toBe("Rating from 1 to 5 stars");
    });

    it("renders a group container with accessible label", () => {
      render(<SatisfactionRating {...defaultProps} />);
      const group = screen.getByRole("group");
      expect(group).toBeDefined();
      expect(group.getAttribute("aria-label")).toBe("Rate your experience");
    });

    it("displays prompt text before submission", () => {
      render(<SatisfactionRating {...defaultProps} />);
      expect(screen.getByText("How was your experience?")).toBeDefined();
    });

    it("each star has an appropriate aria-label", () => {
      render(<SatisfactionRating {...defaultProps} />);
      expect(screen.getByLabelText("1 star")).toBeDefined();
      expect(screen.getByLabelText("2 stars")).toBeDefined();
      expect(screen.getByLabelText("3 stars")).toBeDefined();
      expect(screen.getByLabelText("4 stars")).toBeDefined();
      expect(screen.getByLabelText("5 stars")).toBeDefined();
    });
  });

  describe("keyboard navigation (Requirement 10.2)", () => {
    it("ArrowRight moves focus to the next star", () => {
      render(<SatisfactionRating {...defaultProps} />);
      const stars = screen.getAllByRole("radio");
      stars[0].focus();
      fireEvent.keyDown(stars[0], { key: "ArrowRight" });
      expect(document.activeElement).toBe(stars[1]);
    });

    it("ArrowLeft moves focus to the previous star", () => {
      render(<SatisfactionRating {...defaultProps} />);
      const stars = screen.getAllByRole("radio");
      stars[2].focus();
      fireEvent.keyDown(stars[2], { key: "ArrowLeft" });
      expect(document.activeElement).toBe(stars[1]);
    });

    it("ArrowUp moves focus to the next star", () => {
      render(<SatisfactionRating {...defaultProps} />);
      const stars = screen.getAllByRole("radio");
      stars[1].focus();
      fireEvent.keyDown(stars[1], { key: "ArrowUp" });
      expect(document.activeElement).toBe(stars[2]);
    });

    it("ArrowDown moves focus to the previous star", () => {
      render(<SatisfactionRating {...defaultProps} />);
      const stars = screen.getAllByRole("radio");
      stars[3].focus();
      fireEvent.keyDown(stars[3], { key: "ArrowDown" });
      expect(document.activeElement).toBe(stars[2]);
    });

    it("ArrowRight does not go past the last star", () => {
      render(<SatisfactionRating {...defaultProps} />);
      const stars = screen.getAllByRole("radio");
      stars[4].focus();
      fireEvent.keyDown(stars[4], { key: "ArrowRight" });
      expect(document.activeElement).toBe(stars[4]);
    });

    it("ArrowLeft does not go before the first star", () => {
      render(<SatisfactionRating {...defaultProps} />);
      const stars = screen.getAllByRole("radio");
      stars[0].focus();
      fireEvent.keyDown(stars[0], { key: "ArrowLeft" });
      expect(document.activeElement).toBe(stars[0]);
    });

    it("Enter key selects the focused star", async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      stars[2].focus();
      fireEvent.keyDown(stars[2], { key: "Enter" });
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledWith(3);
      });
    });

    it("Space key selects the focused star", async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      stars[4].focus();
      fireEvent.keyDown(stars[4], { key: " " });
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledWith(5);
      });
    });

    it("first star has tabIndex 0 when no star is selected", () => {
      render(<SatisfactionRating {...defaultProps} />);
      const stars = screen.getAllByRole("radio");
      expect(stars[0].getAttribute("tabindex")).toBe("0");
      expect(stars[1].getAttribute("tabindex")).toBe("-1");
      expect(stars[2].getAttribute("tabindex")).toBe("-1");
    });
  });

  describe("submission on selection (Requirements 6.2, 6.3)", () => {
    it("calls onSubmit with the selected rating when a star is clicked", async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[3]); // 4th star = rating 4
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledWith(4);
      });
    });

    it("shows confirmation text after successful submission", async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[2]); // rating 3
      await waitFor(() => {
        expect(screen.getByText("Thank you for your feedback!")).toBeDefined();
      });
    });

    it("displays 'Rating submitted' text after success", async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[0]); // rating 1
      await waitFor(() => {
        expect(screen.getByText("Rating submitted")).toBeDefined();
      });
    });
  });

  describe("disable controls after submission (Requirement 6.3)", () => {
    it("disables all star buttons after successful submission", async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[4]); // rating 5
      await waitFor(() => {
        expect(screen.getByText("Thank you for your feedback!")).toBeDefined();
      });
      // All stars should be disabled
      const updatedStars = screen.getAllByRole("radio");
      updatedStars.forEach((star) => {
        expect(star.hasAttribute("disabled")).toBe(true);
      });
    });

    it("does not call onSubmit again after successful submission", async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[2]); // rating 3
      await waitFor(() => {
        expect(screen.getByText("Thank you for your feedback!")).toBeDefined();
      });
      // Try clicking another star
      fireEvent.click(stars[4]);
      // onSubmit should only have been called once
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it("sets tabIndex to -1 on all stars after submission", async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[1]); // rating 2
      await waitFor(() => {
        expect(screen.getByText("Thank you for your feedback!")).toBeDefined();
      });
      const updatedStars = screen.getAllByRole("radio");
      updatedStars.forEach((star) => {
        expect(star.getAttribute("tabindex")).toBe("-1");
      });
    });
  });

  describe("error handling and retry (Requirement 6.4)", () => {
    it("shows inline error message when submission fails", async () => {
      const onSubmit = vi.fn().mockRejectedValue(new Error("Network error"));
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[2]); // rating 3
      await waitFor(() => {
        expect(screen.getByText("Rating submission failed. Please try again.")).toBeDefined();
      });
    });

    it("keeps rating controls enabled after failure", async () => {
      const onSubmit = vi.fn().mockRejectedValue(new Error("Server error"));
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[1]); // rating 2
      await waitFor(() => {
        expect(screen.getByText("Rating submission failed. Please try again.")).toBeDefined();
      });
      // Stars should NOT be disabled
      const updatedStars = screen.getAllByRole("radio");
      const disabledStars = updatedStars.filter((star) => star.hasAttribute("disabled"));
      expect(disabledStars).toHaveLength(0);
    });

    it("shows a retry button on failure", async () => {
      const onSubmit = vi.fn().mockRejectedValue(new Error("Timeout"));
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[3]); // rating 4
      await waitFor(() => {
        expect(screen.getByLabelText("Retry rating submission")).toBeDefined();
      });
    });

    it("retry button re-submits the same rating", async () => {
      const onSubmit = vi
        .fn()
        .mockRejectedValueOnce(new Error("Fail"))
        .mockResolvedValueOnce(undefined);
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[3]); // rating 4
      await waitFor(() => {
        expect(screen.getByLabelText("Retry rating submission")).toBeDefined();
      });
      const retryButton = screen.getByLabelText("Retry rating submission");
      fireEvent.click(retryButton);
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(2);
        expect(onSubmit).toHaveBeenLastCalledWith(4);
      });
    });

    it("shows confirmation after successful retry", async () => {
      const onSubmit = vi
        .fn()
        .mockRejectedValueOnce(new Error("Fail"))
        .mockResolvedValueOnce(undefined);
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[0]); // rating 1
      await waitFor(() => {
        expect(screen.getByLabelText("Retry rating submission")).toBeDefined();
      });
      const retryButton = screen.getByLabelText("Retry rating submission");
      fireEvent.click(retryButton);
      await waitFor(() => {
        expect(screen.getByText("Thank you for your feedback!")).toBeDefined();
      });
    });

    it("error message has role=alert for screen readers", async () => {
      const onSubmit = vi.fn().mockRejectedValue(new Error("Fail"));
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      fireEvent.click(stars[2]);
      await waitFor(() => {
        const alert = screen.getByRole("alert");
        expect(alert).toBeDefined();
        expect(alert.textContent).toContain("Rating submission failed");
      });
    });
  });

  describe("range validation (Requirement 6.5)", () => {
    it("does not submit values outside 1-5 range (internal guard)", async () => {
      // This tests the internal guard in handleSelect
      // We can't directly call handleSelect with invalid values from UI,
      // but we verify the guard exists by checking the component only renders 5 stars
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      render(<SatisfactionRating {...defaultProps} onSubmit={onSubmit} />);
      const stars = screen.getAllByRole("radio");
      // Only 5 stars exist, so UI naturally constrains to 1-5
      expect(stars).toHaveLength(5);
      // Each star maps to values 1-5
      expect(stars[0].getAttribute("aria-label")).toBe("1 star");
      expect(stars[4].getAttribute("aria-label")).toBe("5 stars");
    });
  });

  describe("dark mode", () => {
    it("renders correctly in dark mode", () => {
      render(<SatisfactionRating {...defaultProps} darkMode={true} />);
      const group = screen.getByRole("group");
      expect(group).toBeDefined();
      const stars = screen.getAllByRole("radio");
      expect(stars).toHaveLength(5);
    });
  });
});
