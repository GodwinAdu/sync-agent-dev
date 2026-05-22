"use client";
import React, { useState, useRef, useEffect, useCallback, type CSSProperties, type KeyboardEvent, type FormEvent } from "react";
import type { ThemeColors } from "./customer-chat-theme";

// ─── ChatHeader ───────────────────────────────────────────────────────────────

export interface ChatHeaderProps {
  /** Header title text */
  title: string;
  /** Header subtitle text */
  subtitle: string;
  /** Primary accent color */
  accentColor: string;
  /** Whether dark mode is enabled */
  darkMode: boolean;
  /** Computed theme colors */
  theme: ThemeColors;
  /** Close handler — rendered only in floating mode */
  onClose?: () => void;
}

/**
 * Header bar for the customer chat widget.
 * Renders title, subtitle, and an optional close button (for floating mode).
 * Uses semantic HTML with appropriate ARIA labels and CSS-in-JS inline styles.
 *
 * @internal Not exported from the package — used only within SyncAgentCustomerChat.
 */
export function ChatHeader({ title, subtitle, theme, onClose }: ChatHeaderProps): React.JSX.Element {
  const headerStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "16px 20px",
    background: theme.accent,
    borderRadius: "12px 12px 0 0",
    flexShrink: 0,
  };

  const titleContainerStyle: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
    minWidth: 0,
    flex: 1,
  };

  const titleStyle: CSSProperties = {
    fontSize: "15px",
    fontWeight: 700,
    color: theme.userBubbleText,
    margin: 0,
    lineHeight: 1.3,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  };

  const subtitleStyle: CSSProperties = {
    fontSize: "12.5px",
    fontWeight: 400,
    color: theme.userBubbleText,
    opacity: 0.85,
    margin: 0,
    lineHeight: 1.4,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  };

  const closeButtonStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "28px",
    height: "28px",
    borderRadius: "50%",
    border: "none",
    background: "rgba(255, 255, 255, 0.2)",
    color: theme.userBubbleText,
    cursor: "pointer",
    fontSize: "16px",
    lineHeight: 1,
    flexShrink: 0,
    marginLeft: "12px",
    transition: "background 0.15s ease",
    outline: "none",
  };

  return (
    <div
      style={headerStyle}
      aria-label="Chat header"
    >
      <div style={titleContainerStyle}>
        <h2 style={titleStyle}>{title}</h2>
        <p style={subtitleStyle}>{subtitle}</p>
      </div>
      {onClose && (
        <button
          type="button"
          style={closeButtonStyle}
          onClick={onClose}
          aria-label="Close chat"
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(255, 255, 255, 0.35)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(255, 255, 255, 0.2)";
          }}
          onFocus={(e) => {
            e.currentTarget.style.outline = `2px solid ${theme.userBubbleText}`;
            e.currentTarget.style.outlineOffset = "2px";
          }}
          onBlur={(e) => {
            e.currentTarget.style.outline = "none";
            e.currentTarget.style.outlineOffset = "";
          }}
        >
          ✕
        </button>
      )}
    </div>
  );
}

// ─── EscalationBanner ─────────────────────────────────────────────────────────

export interface EscalationBannerProps {
  accentColor: string;
  darkMode: boolean;
  /** Computed theme colors — used for all color decisions */
  theme?: ThemeColors;
}

/**
 * Persistent banner displayed above the MessageInput during escalation.
 * Informs the user that their conversation has been escalated to a human agent.
 * Removed when the conversation transitions to resolved.
 *
 * Themed with the accent color for visual consistency.
 * All color decisions use the computed theme (no hardcoded colors).
 *
 * @internal Not exported from the package — used only within SyncAgentCustomerChat.
 */
export function EscalationBanner({ accentColor, darkMode, theme }: EscalationBannerProps): React.JSX.Element {
  const textColor = theme?.text ?? (darkMode ? "#e4e4e7" : "#1f2937");
  const secondaryText = theme?.textSecondary ?? (darkMode ? "#e4e4e7" : "#374151");

  const bannerStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "10px 16px",
    backgroundColor: darkMode ? `${accentColor}1a` : `${accentColor}12`,
    borderTop: `1px solid ${darkMode ? `${accentColor}33` : `${accentColor}28`}`,
    borderBottom: `1px solid ${darkMode ? `${accentColor}33` : `${accentColor}28`}`,
    fontSize: "13px",
    lineHeight: "1.4",
    color: textColor,
  };

  const iconStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    backgroundColor: accentColor,
    flexShrink: 0,
  };

  const iconSvgStyle: CSSProperties = {
    width: "14px",
    height: "14px",
    color: theme?.userBubbleText ?? "#ffffff",
  };

  const textStyle: CSSProperties = {
    fontWeight: 500,
    color: secondaryText,
  };

  const highlightStyle: CSSProperties = {
    color: accentColor,
    fontWeight: 600,
  };

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Escalation status"
      style={bannerStyle}
    >
      <span style={iconStyle} aria-hidden="true">
        <svg
          style={iconSvgStyle}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
          />
        </svg>
      </span>
      <span style={textStyle}>
        You are now connected with a{" "}
        <span style={highlightStyle}>human agent</span>. They will assist you
        shortly.
      </span>
    </div>
  );
}

// ─── ToggleButton (FAB) ───────────────────────────────────────────────────────

export interface ToggleButtonProps {
  /** Whether the chat panel is currently open */
  isOpen: boolean;
  /** Click handler to toggle the chat panel */
  onClick: () => void;
  /** Primary accent color for the button background */
  accentColor: string;
  /** Viewport corner for fixed positioning */
  position: "bottom-right" | "bottom-left";
  /** Computed theme colors — used for icon color on accent background */
  theme?: ThemeColors;
}

/**
 * Floating Action Button (FAB) that toggles the chat panel open/closed.
 *
 * - Fixed-position at the specified viewport corner (bottom-right or bottom-left)
 * - Shows a chat icon when closed, a close/X icon when open
 * - Themed with the accent color
 * - Accessible focus indicator (2px outline, 3:1 contrast ratio)
 *
 * @internal Not exported from the package — used only within SyncAgentCustomerChat.
 */
export function ToggleButton({
  isOpen,
  onClick,
  accentColor,
  position,
  theme,
}: ToggleButtonProps): React.JSX.Element {
  const isRight = position === "bottom-right";

  const buttonStyle: CSSProperties = {
    position: "fixed",
    bottom: "20px",
    ...(isRight ? { right: "20px" } : { left: "20px" }),
    width: "56px",
    height: "56px",
    borderRadius: "50%",
    backgroundColor: accentColor,
    color: theme?.userBubbleText ?? "#ffffff",
    border: "none",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
    transition: "transform 0.2s ease, box-shadow 0.2s ease",
    zIndex: 9999,
    outline: "none",
  };

  const focusVisibleStyle = `
    .syncagent-toggle-btn:focus-visible {
      outline: 2px solid ${accentColor};
      outline-offset: 2px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15), 0 0 0 4px ${accentColor}33;
    }
    .syncagent-toggle-btn:hover {
      transform: scale(1.05);
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
    }
    .syncagent-toggle-btn:active {
      transform: scale(0.95);
    }
  `;

  const iconStyle: CSSProperties = {
    width: "24px",
    height: "24px",
    transition: "transform 0.2s ease",
    transform: isOpen ? "rotate(90deg)" : "rotate(0deg)",
  };

  return (
    <>
      <style>{focusVisibleStyle}</style>
      <button
        type="button"
        className="syncagent-toggle-btn"
        style={buttonStyle}
        onClick={onClick}
        aria-label={isOpen ? "Close chat" : "Open chat"}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          // Close (X) icon
          <svg
            style={iconStyle}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        ) : (
          // Chat bubble icon
          <svg
            style={iconStyle}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
        )}
      </button>
    </>
  );
}

// ─── SatisfactionRating ───────────────────────────────────────────────────────

export interface SatisfactionRatingProps {
  /** Async callback invoked with the selected rating (1-5). Returns a Promise. */
  onSubmit: (rating: number) => Promise<void>;
  accentColor: string;
  darkMode: boolean;
  /** Computed theme colors — used for all color decisions */
  theme?: ThemeColors;
}

/**
 * 1-5 star rating widget shown after a conversation is resolved.
 * Supports keyboard arrow key navigation between stars.
 * Submits rating on selection, shows confirmation on success.
 * Disables controls after successful submission.
 * Shows inline error with retry on failure.
 * Prevents submission of values outside 1-5 range.
 * All color decisions use the computed theme (no hardcoded colors).
 *
 * @internal Not exported from the package — used only within SyncAgentCustomerChat.
 */
export function SatisfactionRating({
  onSubmit,
  accentColor,
  darkMode,
  theme,
}: SatisfactionRatingProps): React.JSX.Element {
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const [selectedStar, setSelectedStar] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationText, setConfirmationText] = useState<string | null>(null);

  const starRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleSelect = useCallback(
    async (rating: number) => {
      // Prevent submission of values outside 1-5 range
      if (rating < 1 || rating > 5 || !Number.isInteger(rating)) return;
      // Prevent re-submission after success
      if (submitted || submitting) return;

      setSelectedStar(rating);
      setError(null);
      setSubmitting(true);

      try {
        await onSubmit(rating);
        setSubmitted(true);
        setConfirmationText("Thank you for your feedback!");
      } catch (e: any) {
        setError("Rating submission failed. Please try again.");
        // Keep controls enabled for retry — selectedStar stays set so user can retry
      } finally {
        setSubmitting(false);
      }
    },
    [onSubmit, submitted, submitting]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, starIndex: number) => {
      if (submitted) return;

      let nextIndex: number | null = null;

      if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault();
        nextIndex = Math.min(starIndex + 1, 4);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault();
        nextIndex = Math.max(starIndex - 1, 0);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleSelect(starIndex + 1);
        return;
      }

      if (nextIndex !== null) {
        starRefs.current[nextIndex]?.focus();
      }
    },
    [submitted, handleSelect]
  );

  // ─── Styles ───────────────────────────────────────────────────────────────

  const containerStyle: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "12px",
    padding: "16px",
    borderRadius: "12px",
    backgroundColor: theme?.surface ?? (darkMode ? "#27272a" : "#f9fafb"),
    border: `1px solid ${theme?.border ?? (darkMode ? "#3f3f46" : "#e5e7eb")}`,
  };

  const labelStyle: CSSProperties = {
    fontSize: "14px",
    fontWeight: 500,
    color: theme?.text ?? (darkMode ? "#e4e4e7" : "#374151"),
    margin: 0,
  };

  const starsContainerStyle: CSSProperties = {
    display: "flex",
    gap: "4px",
    alignItems: "center",
  };

  const getStarStyle = (index: number): CSSProperties => {
    const starNumber = index + 1;
    const isActive =
      hoveredStar !== null ? starNumber <= hoveredStar : starNumber <= (selectedStar || 0);
    const isDisabled = submitted || submitting;
    const inactiveColor = theme?.border ?? (darkMode ? "#52525b" : "#d1d5db");

    return {
      background: "none",
      border: "none",
      padding: "4px",
      cursor: isDisabled ? "default" : "pointer",
      fontSize: "28px",
      lineHeight: 1,
      color: isActive ? accentColor : inactiveColor,
      transition: "color 0.15s ease, transform 0.15s ease",
      transform: isActive && !isDisabled ? "scale(1.1)" : "scale(1)",
      opacity: isDisabled && !submitted ? 0.6 : 1,
      outline: "none",
      borderRadius: "4px",
    };
  };

  const getStarFocusStyle = (): CSSProperties => ({
    outline: `2px solid ${accentColor}`,
    outlineOffset: "2px",
  });

  const confirmationStyle: CSSProperties = {
    fontSize: "13px",
    fontWeight: 500,
    color: theme?.textSecondary ?? (darkMode ? "#a1a1aa" : "#6b7280"),
    margin: 0,
    display: "flex",
    alignItems: "center",
    gap: "6px",
  };

  const errorStyle: CSSProperties = {
    fontSize: "13px",
    fontWeight: 500,
    color: "#ef4444",
    margin: 0,
    display: "flex",
    alignItems: "center",
    gap: "6px",
  };

  const retryButtonStyle: CSSProperties = {
    background: "none",
    border: "none",
    color: accentColor,
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: 600,
    padding: "2px 6px",
    borderRadius: "4px",
    textDecoration: "underline",
    outline: "none",
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div
      role="group"
      aria-label="Rate your experience"
      style={containerStyle}
    >
      <p style={labelStyle}>
        {submitted ? "Rating submitted" : "How was your experience?"}
      </p>

      <div
        role="radiogroup"
        aria-label="Rating from 1 to 5 stars"
        style={starsContainerStyle}
        onMouseLeave={() => {
          if (!submitted && !submitting) setHoveredStar(null);
        }}
      >
        {[0, 1, 2, 3, 4].map((index) => {
          const starNumber = index + 1;
          const isSelected = selectedStar === starNumber;

          return (
            <button
              key={index}
              ref={(el) => {
                starRefs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`${starNumber} star${starNumber > 1 ? "s" : ""}`}
              tabIndex={
                submitted
                  ? -1
                  : selectedStar
                    ? isSelected
                      ? 0
                      : -1
                    : index === 0
                      ? 0
                      : -1
              }
              disabled={submitted}
              style={getStarStyle(index)}
              onFocus={(e) => {
                if (!submitted && !submitting) {
                  Object.assign(e.currentTarget.style, getStarFocusStyle());
                }
              }}
              onBlur={(e) => {
                e.currentTarget.style.outline = "none";
                e.currentTarget.style.outlineOffset = "";
              }}
              onMouseEnter={() => {
                if (!submitted && !submitting) setHoveredStar(starNumber);
              }}
              onClick={() => handleSelect(starNumber)}
              onKeyDown={(e) => handleKeyDown(e, index)}
            >
              {(hoveredStar !== null ? starNumber <= hoveredStar : starNumber <= (selectedStar || 0))
                ? "★"
                : "☆"}
            </button>
          );
        })}
      </div>

      {confirmationText && submitted && (
        <p style={confirmationStyle} role="status" aria-live="polite">
          <span aria-hidden="true">✓</span>
          {confirmationText}
        </p>
      )}

      {error && !submitted && (
        <p style={errorStyle} role="alert">
          <span aria-hidden="true">⚠</span>
          {error}
          <button
            type="button"
            style={retryButtonStyle}
            onClick={() => {
              if (selectedStar !== null) {
                handleSelect(selectedStar);
              }
            }}
            aria-label="Retry rating submission"
            onFocus={(e) => {
              e.currentTarget.style.outline = `2px solid ${accentColor}`;
              e.currentTarget.style.outlineOffset = "2px";
            }}
            onBlur={(e) => {
              e.currentTarget.style.outline = "none";
              e.currentTarget.style.outlineOffset = "";
            }}
          >
            Retry
          </button>
        </p>
      )}
    </div>
  );
}

// ─── Message Types ────────────────────────────────────────────────────────────

/**
 * Extended message type for display purposes.
 * Adds system messages (escalation/resolution events) beyond the base Message type.
 */
export interface DisplayMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  /** For system messages: "escalation" | "resolution" | "info" */
  systemType?: string;
}

// ─── ChatPanel ────────────────────────────────────────────────────────────────

export interface ChatPanelProps {
  messages: DisplayMessage[];
  welcomeMessage: string | null;
  isLoading: boolean;
  isEscalated: boolean;
  accentColor: string;
  darkMode: boolean;
  theme: ThemeColors;
}

/**
 * Message list panel for the customer chat widget.
 *
 * - Renders messages in chronological order with auto-scroll to bottom
 * - Displays welcome message as the first item when present
 * - Shows animated loading dots when `isLoading` is true
 * - Uses ARIA `role="log"` and `aria-live="polite"` for screen reader announcements
 * - Renders system messages for escalation/resolution events with distinct styling
 *
 * @internal Not exported from the package — used only within SyncAgentCustomerChat.
 */
export function ChatPanel({
  messages,
  welcomeMessage,
  isLoading,
  isEscalated,
  accentColor,
  darkMode,
  theme,
}: ChatPanelProps): React.JSX.Element {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change or loading state changes
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const panelStyle: CSSProperties = {
    flex: 1,
    overflowY: "auto",
    padding: "16px",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    background: theme.background,
  };

  const welcomeStyle: CSSProperties = {
    padding: "12px 16px",
    borderRadius: "4px 16px 16px 16px",
    background: theme.assistantBubble,
    color: theme.assistantBubbleText,
    fontSize: "14px",
    lineHeight: 1.6,
    maxWidth: "85%",
    alignSelf: "flex-start",
  };

  const userBubbleStyle: CSSProperties = {
    padding: "10px 16px",
    borderRadius: "16px 4px 16px 16px",
    background: theme.userBubble,
    color: theme.userBubbleText,
    fontSize: "14px",
    lineHeight: 1.6,
    maxWidth: "80%",
    alignSelf: "flex-end",
    wordBreak: "break-word",
  };

  const assistantBubbleStyle: CSSProperties = {
    padding: "10px 16px",
    borderRadius: "4px 16px 16px 16px",
    background: theme.assistantBubble,
    color: theme.assistantBubbleText,
    fontSize: "14px",
    lineHeight: 1.6,
    maxWidth: "85%",
    alignSelf: "flex-start",
    wordBreak: "break-word",
  };

  const systemMessageStyle: CSSProperties = {
    padding: "8px 14px",
    borderRadius: "8px",
    background: darkMode ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.03)",
    border: `1px solid ${theme.border}`,
    color: theme.textSecondary,
    fontSize: "12.5px",
    lineHeight: 1.5,
    textAlign: "center",
    alignSelf: "center",
    maxWidth: "90%",
    fontStyle: "italic",
  };

  const loadingContainerStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    padding: "10px 16px",
    borderRadius: "4px 16px 16px 16px",
    background: theme.assistantBubble,
    alignSelf: "flex-start",
    maxWidth: "80px",
  };

  const dotStyle = (delay: number): CSSProperties => ({
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    background: theme.textSecondary,
    animation: "syncagent-dot-bounce 1.4s infinite ease-in-out both",
    animationDelay: `${delay}s`,
  });

  const keyframesStyle = `
    @keyframes syncagent-dot-bounce {
      0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
      40% { transform: scale(1); opacity: 1; }
    }
  `;

  function renderMessage(msg: DisplayMessage) {
    if (msg.role === "system") {
      return (
        <div key={msg.id} style={systemMessageStyle} role="status">
          {msg.systemType === "escalation" && "🔄 "}
          {msg.systemType === "resolution" && "✓ "}
          {msg.content}
        </div>
      );
    }

    if (msg.role === "user") {
      return (
        <div key={msg.id} style={userBubbleStyle}>
          {msg.content}
        </div>
      );
    }

    // assistant
    return (
      <div key={msg.id} style={assistantBubbleStyle}>
        {msg.content}
      </div>
    );
  }

  return (
    <>
      <style>{keyframesStyle}</style>
      <div
        ref={scrollRef}
        style={panelStyle}
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
        aria-relevant="additions"
      >
        {/* Welcome message */}
        {welcomeMessage && (
          <div style={welcomeStyle} aria-label="Welcome message">
            {welcomeMessage}
          </div>
        )}

        {/* Messages in chronological order */}
        {messages.map((msg) => renderMessage(msg))}

        {/* Loading indicator */}
        {isLoading && (
          <div style={loadingContainerStyle} role="status" aria-label="Loading response">
            <span style={dotStyle(0)} />
            <span style={dotStyle(0.16)} />
            <span style={dotStyle(0.32)} />
          </div>
        )}
      </div>
    </>
  );
}


// ─── MessageInput ─────────────────────────────────────────────────────────────

export interface MessageInputProps {
  /** Placeholder text for the input field */
  placeholder: string;
  /** Whether the input and send button are disabled (e.g. while loading) */
  disabled: boolean;
  /** Primary accent color */
  accentColor: string;
  /** Whether dark mode is enabled */
  darkMode: boolean;
  /** Computed theme colors */
  theme: ThemeColors;
  /** Callback invoked with the trimmed message text on submit */
  onSend: (message: string) => void;
}

/**
 * Text input with send button for the customer chat widget.
 *
 * - Prevents empty/whitespace-only message submission
 * - Disables submit while loading (via `disabled` prop)
 * - Uses `role="form"` with ARIA label for accessibility
 * - Supports Enter key to submit (without Shift for newline in future)
 * - Visible focus indicators: 2px outline, 3:1 contrast ratio
 *
 * @internal Not exported from the package — used only within SyncAgentCustomerChat.
 */
export function MessageInput({
  placeholder,
  disabled,
  accentColor,
  darkMode,
  theme,
  onSend,
}: MessageInputProps): React.JSX.Element {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const canSubmit = value.trim().length > 0 && !disabled;

  const handleSubmit = useCallback(
    (e?: FormEvent) => {
      if (e) e.preventDefault();
      const trimmed = value.trim();
      if (trimmed.length === 0 || disabled) return;
      onSend(trimmed);
      setValue("");
    },
    [value, disabled, onSend]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit]
  );

  // ─── Styles ───────────────────────────────────────────────────────────────

  const formStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "12px 16px",
    borderTop: `1px solid ${theme.border}`,
    background: theme.surface,
    borderRadius: "0 0 12px 12px",
    flexShrink: 0,
  };

  const inputStyle: CSSProperties = {
    flex: 1,
    padding: "10px 14px",
    fontSize: "14px",
    lineHeight: "1.5",
    color: theme.text,
    backgroundColor: theme.inputBackground,
    border: `1px solid ${theme.inputBorder}`,
    borderRadius: "8px",
    outline: "none",
    transition: "border-color 0.15s ease, box-shadow 0.15s ease",
    minWidth: 0,
  };

  const sendButtonStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "36px",
    height: "36px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: canSubmit ? theme.accent : theme.border,
    color: canSubmit ? theme.userBubbleText : theme.textSecondary,
    cursor: canSubmit ? "pointer" : "not-allowed",
    transition: "background-color 0.15s ease, transform 0.1s ease",
    flexShrink: 0,
    outline: "none",
    opacity: disabled ? 0.6 : 1,
  };

  return (
    <form
      role="form"
      aria-label="Message input"
      onSubmit={handleSubmit}
      style={formStyle}
    >
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        aria-label="Type your message"
        aria-disabled={disabled}
        style={inputStyle}
        onFocus={(e) => {
          e.currentTarget.style.borderColor = theme.accent;
          e.currentTarget.style.outline = `2px solid ${theme.accent}`;
          e.currentTarget.style.outlineOffset = "-2px";
        }}
        onBlur={(e) => {
          e.currentTarget.style.borderColor = theme.inputBorder;
          e.currentTarget.style.outline = "none";
          e.currentTarget.style.outlineOffset = "";
        }}
      />
      <button
        type="submit"
        disabled={!canSubmit}
        aria-label="Send message"
        aria-disabled={!canSubmit}
        style={sendButtonStyle}
        onFocus={(e) => {
          e.currentTarget.style.outline = `2px solid ${theme.accent}`;
          e.currentTarget.style.outlineOffset = "2px";
        }}
        onBlur={(e) => {
          e.currentTarget.style.outline = "none";
          e.currentTarget.style.outlineOffset = "";
        }}
        onMouseDown={(e) => {
          if (canSubmit) {
            (e.currentTarget as HTMLButtonElement).style.transform = "scale(0.92)";
          }
        }}
        onMouseUp={(e) => {
          (e.currentTarget as HTMLButtonElement).style.transform = "scale(1)";
        }}
      >
        {/* Send arrow icon */}
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
      </button>
    </form>
  );
}
