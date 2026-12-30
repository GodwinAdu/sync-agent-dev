"use client";
import React, { useState, useRef, useEffect, useCallback, type CSSProperties, type KeyboardEvent, type FormEvent } from "react";
import type { ThemeColors } from "./customer-chat-theme";
import { escapeHtml } from "./escape-html";

// ─── CSS Animations ───────────────────────────────────────────────────────────

const CUSTOMER_CHAT_CSS = (accent: string) => `
  @keyframes syncagent-dot-bounce {
    0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
    40% { transform: scale(1); opacity: 1; }
  }
  @keyframes sa-cc-fadein {
    from { opacity: 0; transform: translateY(6px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes sa-cc-slidein {
    from { opacity: 0; transform: translateX(-8px); }
    to { opacity: 1; transform: translateX(0); }
  }
  @keyframes sa-cc-pulse {
    0%, 100% { opacity: 0.6; }
    50% { opacity: 1; }
  }
  @keyframes sa-cc-shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  @keyframes sa-cc-cursor {
    0%, 100% { opacity: 1; }
    50% { opacity: 0; }
  }
  @keyframes sa-cc-typing-appear {
    from { opacity: 0; transform: scale(0.8) translateY(4px); }
    to { opacity: 1; transform: scale(1) translateY(0); }
  }
  .sa-cc-msg { animation: sa-cc-fadein 0.25s cubic-bezier(0.16, 1, 0.3, 1); }
  .sa-cc-scroll::-webkit-scrollbar { width: 5px; }
  .sa-cc-scroll::-webkit-scrollbar-track { background: transparent; }
  .sa-cc-scroll::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.08); border-radius: 10px; }
  .sa-cc-scroll::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.15); }
  .sa-cc-cursor { display: inline-block; width: 2px; height: 1em; background: ${accent}; margin-left: 2px; vertical-align: text-bottom; animation: sa-cc-cursor 0.7s infinite; border-radius: 1px; }
  .sa-cc-input-wrap { transition: border-color 0.2s, box-shadow 0.2s, background 0.2s; }
  .sa-cc-input-wrap:focus-within { border-color: ${accent} !important; box-shadow: 0 0 0 3px ${accent}15 !important; background: #fff !important; }
  .sa-cc-send:hover:not(:disabled) { filter: brightness(1.08); transform: scale(1.05); }
  .sa-cc-send:active:not(:disabled) { transform: scale(0.95); }
  .sa-cc-send { transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1); }

  /* Markdown in assistant messages */
  .sa-cc-md p { margin: 4px 0; line-height: 1.65; }
  .sa-cc-md strong { font-weight: 700; color: inherit; }
  .sa-cc-md em { font-style: italic; }
  .sa-cc-md code { background: rgba(0,0,0,0.06); padding: 1px 5px; border-radius: 4px; font-size: 12px; font-family: 'SF Mono', 'Fira Code', monospace; }
  .sa-cc-md ul, .sa-cc-md ol { margin: 6px 0; padding-left: 20px; }
  .sa-cc-md li { margin: 3px 0; line-height: 1.6; }
  .sa-cc-md a { color: ${accent}; text-decoration: underline; text-underline-offset: 2px; }
  .sa-cc-md blockquote { border-left: 3px solid ${accent}44; padding: 6px 12px; margin: 8px 0; color: inherit; opacity: 0.85; font-style: italic; background: ${accent}08; border-radius: 0 6px 6px 0; }
  .sa-cc-md pre { background: #1a1d27; color: #e2e8f0; padding: 10px 14px; border-radius: 8px; overflow-x: auto; font-size: 12px; line-height: 1.6; font-family: 'SF Mono', 'Fira Code', monospace; margin: 8px 0; }
  .sa-cc-md pre code { background: none; padding: 0; color: inherit; font-size: inherit; }
  .sa-cc-md h1, .sa-cc-md h2, .sa-cc-md h3 { font-weight: 700; margin: 10px 0 4px; }
  .sa-cc-md h1 { font-size: 16px; }
  .sa-cc-md h2 { font-size: 14.5px; }
  .sa-cc-md h3 { font-size: 13.5px; }
`;


// ─── Markdown Renderer ────────────────────────────────────────────────────────

/** Web, email and phone links only. "javascript:" and the like stay plain text. */
const SAFE_LINK = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i;

export function renderMarkdown(text: string): string {
  let s = escapeHtml(text)
    .replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      return `<pre><code>${code.trimEnd()}</code></pre>`;
    })
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/^> (.+)$/gm, "<blockquote>$1</blockquote>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, label, href) =>
      SAFE_LINK.test(href) ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>` : all)
    .replace(/(^\d+\. .+$\n?)+/gm, (match) => {
      const items = match.trim().split("\n").map(l => l.replace(/^\d+\.\s+/, ""));
      return `<ol>${items.map(i => `<li>${i}</li>`).join("")}</ol>`;
    })
    .replace(/^[-*+] (.+)$/gm, "<li>$1</li>")
    .replace(/(<li>[\s\S]*?<\/li>\n?)+/g, m => {
      if (m.includes("<ol>")) return m;
      return `<ul>${m}</ul>`;
    })
    .replace(/\n\n+/g, "</p><p>")
    .replace(/\n/g, "<br/>");
  return `<p>${s}</p>`;
}

// ─── ChatHeader ───────────────────────────────────────────────────────────────

export interface ChatHeaderProps {
  title: string;
  subtitle: string;
  accentColor: string;
  darkMode: boolean;
  theme: ThemeColors;
  onClose?: () => void;
}


export function ChatHeader({ title, subtitle, theme, onClose }: ChatHeaderProps): React.JSX.Element {
  const headerStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 18px",
    background: `linear-gradient(135deg, ${theme.accent}, ${adjustColor(theme.accent, -25)})`,
    borderRadius: "12px 12px 0 0",
    flexShrink: 0,
    boxShadow: `0 4px 16px ${theme.accent}33`,
  };

  return (
    <div style={headerStyle} aria-label="Chat header">
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
        <div style={{
          width: 34, height: 34, borderRadius: "50%",
          background: "rgba(255,255,255,0.18)", backdropFilter: "blur(8px)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 15, flexShrink: 0,
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="white" opacity="0.9">
            <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/>
          </svg>
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 style={{
            fontSize: "14.5px", fontWeight: 700, color: theme.userBubbleText,
            margin: 0, lineHeight: 1.3, overflow: "hidden",
            textOverflow: "ellipsis", whiteSpace: "nowrap", letterSpacing: "-0.01em",
          }}>{title}</h2>
          <p style={{
            fontSize: "11.5px", fontWeight: 400, color: theme.userBubbleText,
            opacity: 0.8, margin: 0, lineHeight: 1.4,
            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          }}>{subtitle}</p>
        </div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chat"
          style={{
            display: "flex", alignItems: "center", justifyContent: "center",
            width: "30px", height: "30px", borderRadius: "8px",
            border: "none", background: "rgba(255, 255, 255, 0.15)",
            color: theme.userBubbleText, cursor: "pointer", fontSize: "16px",
            lineHeight: 1, flexShrink: 0, marginLeft: "12px",
            transition: "background 0.15s ease",
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(255, 255, 255, 0.3)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(255, 255, 255, 0.15)"; }}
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
  theme?: ThemeColors;
}

export function EscalationBanner({ accentColor, darkMode, theme }: EscalationBannerProps): React.JSX.Element {
  const textColor = theme?.text ?? (darkMode ? "#e4e4e7" : "#1f2937");

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Escalation status"
      className="sa-cc-msg"
      style={{
        display: "flex", alignItems: "center", gap: "10px",
        padding: "10px 16px", margin: "0 12px 8px",
        backgroundColor: darkMode ? `${accentColor}1a` : `${accentColor}0a`,
        borderRadius: "10px",
        border: `1px solid ${darkMode ? `${accentColor}33` : `${accentColor}22`}`,
        fontSize: "13px", lineHeight: "1.4",
      }}
    >
      <span style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        width: "28px", height: "28px", borderRadius: "50%",
        background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -15)})`,
        flexShrink: 0, boxShadow: `0 2px 8px ${accentColor}33`,
      }} aria-hidden="true">
        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke={theme?.userBubbleText ?? "#fff"} strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      </span>
      <span style={{ fontWeight: 500, color: textColor, fontSize: "12.5px" }}>
        You're now connected with a{" "}
        <span style={{ color: accentColor, fontWeight: 600 }}>human agent</span>. They'll assist you shortly.
      </span>
    </div>
  );
}


// ─── ToggleButton (FAB) ───────────────────────────────────────────────────────

export interface ToggleButtonProps {
  isOpen: boolean;
  onClick: () => void;
  accentColor: string;
  position: "bottom-right" | "bottom-left";
  theme?: ThemeColors;
}

export function ToggleButton({ isOpen, onClick, accentColor, position, theme }: ToggleButtonProps): React.JSX.Element {
  const isRight = position === "bottom-right";

  const buttonStyle: CSSProperties = {
    position: "fixed",
    bottom: "20px",
    ...(isRight ? { right: "20px" } : { left: "20px" }),
    width: "58px", height: "58px", borderRadius: "16px",
    background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -25)})`,
    color: theme?.userBubbleText ?? "#ffffff",
    border: "none", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
    boxShadow: `0 6px 24px ${accentColor}50, 0 2px 8px rgba(0,0,0,0.12)`,
    transition: "transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s",
    zIndex: 9999,
  };

  return (
    <button
      type="button"
      style={buttonStyle}
      onClick={onClick}
      aria-label={isOpen ? "Close chat" : "Open chat"}
      aria-expanded={isOpen}
      onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.06)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
      onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}
      onMouseUp={(e) => { e.currentTarget.style.transform = "scale(1.06)"; }}
    >
      <div style={{
        transition: "transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s",
        transform: isOpen ? "rotate(90deg) scale(0.9)" : "rotate(0) scale(1)",
        opacity: isOpen ? 0.85 : 1, display: "flex",
      }}>
        {isOpen ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/>
          </svg>
        )}
      </div>
    </button>
  );
}


// ─── SatisfactionRating ───────────────────────────────────────────────────────

export interface SatisfactionRatingProps {
  onSubmit: (rating: number) => Promise<void>;
  accentColor: string;
  darkMode: boolean;
  theme?: ThemeColors;
}

export function SatisfactionRating({ onSubmit, accentColor, darkMode, theme }: SatisfactionRatingProps): React.JSX.Element {
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const [selectedStar, setSelectedStar] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusedStar, setFocusedStar] = useState<number | null>(null);
  const starRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleSelect = useCallback(async (rating: number) => {
    if (rating < 1 || rating > 5 || !Number.isInteger(rating)) return;
    if (submitted || submitting) return;
    setSelectedStar(rating);
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(rating);
      setSubmitted(true);
    } catch {
      setError("Rating submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }, [onSubmit, submitted, submitting]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLButtonElement>, starIndex: number) => {
    if (submitted) return;
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); nextIndex = Math.min(starIndex + 1, 4); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); nextIndex = Math.max(starIndex - 1, 0); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleSelect(starIndex + 1); return; }
    if (nextIndex !== null) starRefs.current[nextIndex]?.focus();
  }, [submitted, handleSelect]);

  return (
    <div role="group" aria-label="Rate your experience" className="sa-cc-msg" style={{
      display: "flex", flexDirection: "column", alignItems: "center", gap: "10px",
      padding: "14px 16px", borderRadius: "12px", margin: "0 12px 8px",
      background: theme?.surface ?? (darkMode ? "#27272a" : "#f8fafc"),
      border: `1px solid ${theme?.border ?? (darkMode ? "#3f3f46" : "#e5e7eb")}`,
    }}>
      <p style={{ fontSize: "13px", fontWeight: 600, color: theme?.text ?? "#374151", margin: 0 }}>
        {submitted ? "Thank you for your feedback!" : "How was your experience?"}
      </p>
      <div role="radiogroup" aria-label="Rating from 1 to 5 stars" style={{ display: "flex", gap: "2px" }}
        onMouseLeave={() => { if (!submitted && !submitting) setHoveredStar(null); }}>
        {[0, 1, 2, 3, 4].map((index) => {
          const starNumber = index + 1;
          const isActive = hoveredStar !== null ? starNumber <= hoveredStar : starNumber <= (selectedStar || 0);
          const isDisabled = submitted || submitting;
          return (
            <button key={index} ref={(el) => { starRefs.current[index] = el; }}
              type="button" role="radio" aria-checked={selectedStar === starNumber}
              aria-label={`${starNumber} star${starNumber > 1 ? "s" : ""}`}
              tabIndex={submitted ? -1 : selectedStar ? (selectedStar === starNumber ? 0 : -1) : index === 0 ? 0 : -1}
              disabled={submitted}
              style={{
                background: "none", border: "none", padding: "4px", cursor: isDisabled ? "default" : "pointer",
                fontSize: "26px", lineHeight: 1, color: isActive ? accentColor : (theme?.border ?? "#d1d5db"),
                transition: "color 0.15s, transform 0.15s",
                transform: isActive && !isDisabled ? "scale(1.15)" : "scale(1)",
                opacity: isDisabled && !submitted ? 0.6 : 1, borderRadius: "4px",
                outline: focusedStar === index ? `2px solid ${accentColor}` : "none",
              }}
              onFocus={() => setFocusedStar(index)}
              onBlur={() => setFocusedStar(null)}
              onMouseEnter={() => { if (!isDisabled) setHoveredStar(starNumber); }}
              onClick={() => handleSelect(starNumber)}
              onKeyDown={(e) => handleKeyDown(e, index)}
            >
              {isActive ? "★" : "☆"}
            </button>
          );
        })}
      </div>
      {submitted && <p style={{ fontSize: "12px", color: "#10b981", margin: 0, display: "flex", alignItems: "center", gap: "4px" }}>
        <span>✓</span> Rating submitted
      </p>}
      {error && !submitted && (
        <div role="alert" style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "#ef4444" }}>
          <span>{error}</span>
          <button
            type="button"
            aria-label="Retry rating submission"
            onClick={() => { if (selectedStar) handleSelect(selectedStar); }}
            style={{ background: "none", border: "none", padding: 0, color: "inherit", font: "inherit", textDecoration: "underline", cursor: "pointer" }}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}


// ─── Message Types ────────────────────────────────────────────────────────────

export interface DisplayMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  systemType?: string;
  /** Whether this message is currently being streamed */
  streaming?: boolean;
}

// ─── QuickReplies ─────────────────────────────────────────────────────────────

export interface QuickRepliesProps {
  replies: string[];
  onSelect: (reply: string) => void;
  accentColor: string;
  theme: ThemeColors;
}

/**
 * Quick reply suggestion chips shown after assistant messages.
 * Provides natural conversation flow by suggesting common follow-ups.
 */
export function QuickReplies({ replies, onSelect, accentColor, theme }: QuickRepliesProps): React.JSX.Element {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", padding: "4px 0" }} className="sa-cc-msg">
      {replies.map((reply) => (
        <button
          key={reply}
          type="button"
          onClick={() => onSelect(reply)}
          style={{
            padding: "6px 12px", borderRadius: "16px", fontSize: "12px",
            cursor: "pointer", border: `1px solid ${accentColor}28`,
            background: `${accentColor}06`, color: accentColor,
            fontWeight: 500, transition: "all 0.15s",
            lineHeight: 1.4,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = `${accentColor}14`;
            e.currentTarget.style.borderColor = `${accentColor}55`;
            e.currentTarget.style.transform = "translateY(-1px)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = `${accentColor}06`;
            e.currentTarget.style.borderColor = `${accentColor}28`;
            e.currentTarget.style.transform = "translateY(0)";
          }}
        >
          {reply}
        </button>
      ))}
    </div>
  );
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
  /** Quick reply suggestions for natural conversation flow */
  quickReplies?: string[];
  /** Called when a quick reply is selected */
  onQuickReply?: (reply: string) => void;
}

export function ChatPanel({
  messages, welcomeMessage, isLoading, isEscalated,
  accentColor, darkMode, theme, quickReplies, onQuickReply,
}: ChatPanelProps): React.JSX.Element {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const noMessages = messages.length === 0 && !welcomeMessage;

  return (
    <>
      <style>{CUSTOMER_CHAT_CSS(accentColor)}</style>
      <div
        ref={scrollRef}
        className="sa-cc-scroll"
        style={{
          flex: 1, overflowY: "auto", padding: "16px 14px",
          display: "flex", flexDirection: "column", gap: "10px",
          background: theme.background,
        }}
        role="log" aria-live="polite" aria-label="Chat messages" aria-relevant="additions"
      >
        {/* Empty state */}
        {noMessages && !isLoading && (
          <div style={{
            flex: 1, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
            padding: "32px 20px", textAlign: "center", gap: "12px",
          }}>
            <div style={{
              width: 52, height: 52, borderRadius: "14px",
              background: `linear-gradient(135deg, ${accentColor}15, ${accentColor}28)`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "22px", boxShadow: `0 4px 16px ${accentColor}18`,
            }}>💬</div>
            <p style={{ fontSize: "14px", fontWeight: 600, color: theme.text, margin: 0 }}>
              How can we help?
            </p>
            <p style={{ fontSize: "12.5px", color: theme.textSecondary, lineHeight: 1.5, maxWidth: 240, margin: 0 }}>
              Send us a message and we'll get back to you as soon as possible.
            </p>
          </div>
        )}

        {/* Welcome message */}
        {welcomeMessage && (
          <div role="group" aria-label="Welcome message" className="sa-cc-msg" style={{
            display: "flex", gap: "8px", alignItems: "flex-start", alignSelf: "flex-start", maxWidth: "88%",
          }}>
            <div style={{
              width: 26, height: 26, borderRadius: "50%", flexShrink: 0,
              background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "11px", color: "white", fontWeight: 700,
              boxShadow: `0 2px 8px ${accentColor}33`,
            }}>✦</div>
            <div style={{
              padding: "10px 14px", borderRadius: "4px 14px 14px 14px",
              background: theme.assistantBubble, color: theme.assistantBubbleText,
              fontSize: "13.5px", lineHeight: 1.6, border: `1px solid ${theme.border}`,
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
            }}>
              {welcomeMessage}
            </div>
          </div>
        )}


        {/* Messages */}
        {messages.map((msg) => {
          if (msg.role === "system") {
            return (
              <div key={msg.id} className="sa-cc-msg" style={{
                padding: "7px 12px", borderRadius: "8px",
                background: darkMode ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
                border: `1px solid ${theme.border}`, color: theme.textSecondary,
                fontSize: "12px", lineHeight: 1.5, textAlign: "center",
                alignSelf: "center", maxWidth: "85%", fontStyle: "italic",
              }} role="status">
                {msg.content}
              </div>
            );
          }

          if (msg.role === "user") {
            return (
              <div key={msg.id} className="sa-cc-msg" style={{
                display: "flex", justifyContent: "flex-end",
              }}>
                <div style={{
                  padding: "10px 14px", borderRadius: "14px 4px 14px 14px",
                  background: `linear-gradient(135deg, ${theme.userBubble}, ${adjustColor(theme.userBubble, -15)})`,
                  color: theme.userBubbleText, fontSize: "13.5px", lineHeight: 1.6,
                  maxWidth: "80%", wordBreak: "break-word",
                  boxShadow: `0 2px 12px ${accentColor}25`,
                }}>
                  {msg.content}
                </div>
              </div>
            );
          }

          // Assistant message
          return (
            <div key={msg.id} className="sa-cc-msg" style={{
              display: "flex", gap: "8px", alignItems: "flex-start",
              alignSelf: "flex-start", maxWidth: "88%",
            }}>
              <div style={{
                width: 26, height: 26, borderRadius: "50%", flexShrink: 0,
                background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "11px", color: "white", fontWeight: 700,
                boxShadow: `0 2px 8px ${accentColor}33`,
              }}>✦</div>
              <div style={{
                padding: "10px 14px", borderRadius: "4px 14px 14px 14px",
                background: theme.assistantBubble, color: theme.assistantBubbleText,
                fontSize: "13.5px", lineHeight: 1.65, wordBreak: "break-word",
                border: `1px solid ${theme.border}`,
                boxShadow: "0 1px 6px rgba(0,0,0,0.04)",
              }}>
                <div className="sa-cc-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
                {msg.streaming && <span className="sa-cc-cursor" />}
              </div>
            </div>
          );
        })}

        {/* Typing indicator */}
        {isLoading && (
          <div role="status" aria-label="Loading response" className="sa-cc-msg" style={{
            display: "flex", gap: "8px", alignItems: "flex-start",
            alignSelf: "flex-start", animation: "sa-cc-typing-appear 0.2s ease-out",
          }}>
            <div style={{
              width: 26, height: 26, borderRadius: "50%", flexShrink: 0,
              background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "11px", color: "white", fontWeight: 700,
              boxShadow: `0 2px 8px ${accentColor}33`,
            }}>✦</div>
            <div style={{
              padding: "12px 16px", borderRadius: "4px 14px 14px 14px",
              background: theme.assistantBubble, border: `1px solid ${theme.border}`,
              display: "flex", alignItems: "center", gap: "5px",
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
            }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: theme.textSecondary, animation: "syncagent-dot-bounce 1.4s infinite ease-in-out both", animationDelay: "0s" }} />
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: theme.textSecondary, animation: "syncagent-dot-bounce 1.4s infinite ease-in-out both", animationDelay: "0.16s" }} />
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: theme.textSecondary, animation: "syncagent-dot-bounce 1.4s infinite ease-in-out both", animationDelay: "0.32s" }} />
            </div>
          </div>
        )}

        {/* Quick replies */}
        {quickReplies && quickReplies.length > 0 && onQuickReply && !isLoading && (
          <QuickReplies replies={quickReplies} onSelect={onQuickReply} accentColor={accentColor} theme={theme} />
        )}
      </div>
    </>
  );
}


// ─── MessageInput ─────────────────────────────────────────────────────────────

export interface MessageInputProps {
  placeholder: string;
  disabled: boolean;
  accentColor: string;
  darkMode: boolean;
  theme: ThemeColors;
  onSend: (message: string) => void;
}

export function MessageInput({ placeholder, disabled, accentColor, darkMode, theme, onSend }: MessageInputProps): React.JSX.Element {
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState<"input" | "send" | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const canSubmit = value.trim().length > 0 && !disabled;

  const handleSubmit = useCallback((e?: FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length === 0 || disabled) return;
    onSend(trimmed);
    setValue("");
    // Reset textarea height
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
    }
  }, [value, disabled, onSend]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }, [handleSubmit]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
    // Auto-resize textarea
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 100) + "px";
  }, []);

  return (
    <form
      role="form"
      aria-label="Message input"
      onSubmit={handleSubmit}
      style={{
        padding: "10px 12px 12px", borderTop: `1px solid ${theme.border}`,
        background: theme.surface, borderRadius: "0 0 12px 12px", flexShrink: 0,
      }}
    >
      <div className="sa-cc-input-wrap" style={{
        display: "flex", gap: "8px", alignItems: "flex-end",
        background: darkMode ? theme.inputBackground : "#f8fafc",
        borderRadius: "12px", border: `2px solid ${theme.inputBorder}`,
        padding: "8px 8px 8px 14px",
      }}>
        <textarea
          ref={inputRef}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocused("input")}
          onBlur={() => setFocused(null)}
          placeholder={placeholder}
          disabled={disabled}
          aria-label="Type your message"
          aria-disabled={disabled}
          rows={1}
          style={{
            flex: 1, background: "none", border: "none", resize: "none",
            fontSize: "13.5px", lineHeight: 1.5, color: theme.text,
            fontFamily: "inherit", padding: 0, maxHeight: 100,
            outline: focused === "input" ? `2px solid ${accentColor}` : "none", outlineOffset: "4px", borderRadius: "4px",
            minHeight: "20px",
          }}
        />
        <button
          type="submit"
          className="sa-cc-send"
          disabled={!canSubmit}
          aria-label="Send message"
          aria-disabled={!canSubmit}
          onFocus={() => setFocused("send")}
          onBlur={() => setFocused(null)}
          style={{
            width: "34px", height: "34px", borderRadius: "10px",
            border: "none", flexShrink: 0, cursor: canSubmit ? "pointer" : "not-allowed",
            background: canSubmit
              ? `linear-gradient(135deg, ${theme.accent}, ${adjustColor(theme.accent, -18)})`
              : theme.border,
            color: canSubmit ? theme.userBubbleText : theme.textSecondary,
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: canSubmit ? `0 3px 12px ${accentColor}35` : "none",
            opacity: disabled ? 0.5 : 1,
            outline: focused === "send" ? `2px solid ${accentColor}` : "none", outlineOffset: "2px",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
          </svg>
        </button>
      </div>
      <div style={{
        textAlign: "center", marginTop: "6px", fontSize: "10px",
        color: theme.textSecondary, opacity: 0.6, letterSpacing: "0.01em",
      }}>
        Powered by <span style={{ color: accentColor, fontWeight: 600 }}>SyncAgent</span>
      </div>
    </form>
  );
}


// ─── Utility ──────────────────────────────────────────────────────────────────

function adjustColor(hex: string, amount: number): string {
  const h = hex.replace("#", "");
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  const r = Math.min(255, Math.max(0, ((n >> 16) & 0xff) + amount));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (n & 0xff) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
