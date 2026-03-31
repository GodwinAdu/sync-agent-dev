import { useState, useRef, useEffect, type CSSProperties } from "react";
import { SyncAgentClient, type SyncAgentConfig } from "@syncagent/js";
import { SyncAgentProvider } from "./provider";
import { useSyncAgent } from "./use-sync-agent";

export interface SyncAgentChatProps {
  /** Config — required if not wrapped in SyncAgentProvider */
  config?: SyncAgentConfig;
  /** Show as floating widget (FAB + panel) or inline */
  mode?: "floating" | "inline";
  /** FAB position */
  position?: "bottom-right" | "bottom-left";
  /** Start open */
  defaultOpen?: boolean;
  /** Widget title */
  title?: string;
  /** Placeholder text */
  placeholder?: string;
  /** Welcome message */
  welcomeMessage?: string;
  /** Accent color */
  accentColor?: string;
  /** Custom class for the container */
  className?: string;
  /** Custom styles for the container */
  style?: CSSProperties;
}

function ChatInner({
  mode = "floating",
  position = "bottom-right",
  defaultOpen = false,
  title = "✨ AI Assistant",
  placeholder = "Ask about your data...",
  welcomeMessage = "Ask me anything about your data. I can query, create, update, and analyze your database.",
  accentColor = "#10b981",
  className,
  style: customStyle,
}: Omit<SyncAgentChatProps, "config">) {
  const { messages, isLoading, sendMessage } = useSyncAgent();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage(input);
    setInput("");
  };

  const panel = (
    <div style={{ ...styles.panel, ...(mode === "inline" ? styles.panelInline : {}), ...customStyle }} className={className}>
      <div style={{ ...styles.header, background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})` }}>
        <span>{title}</span>
        {mode === "floating" && (
          <button style={styles.closeBtn} onClick={() => setIsOpen(false)}>&times;</button>
        )}
      </div>

      <div style={styles.messages}>
        {messages.length === 0 && (
          <div style={styles.welcome}>
            <p style={{ fontSize: 14, color: "#9ca3af" }}>{welcomeMessage}</p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            style={{
              ...styles.msg,
              ...(msg.role === "user"
                ? { ...styles.msgUser, background: accentColor }
                : styles.msgAi),
            }}
          >
            {msg.content || (isLoading && i === messages.length - 1 ? "..." : "")}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form style={styles.form} onSubmit={handleSubmit}>
        <input
          style={styles.input}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          style={{ ...styles.sendBtn, background: accentColor }}
        >
          Send
        </button>
      </form>
    </div>
  );

  if (mode === "inline") return panel;

  const isLeft = position === "bottom-left";

  return (
    <>
      {isOpen && (
        <div style={{ ...styles.floatingPanel, ...(isLeft ? { left: 24, right: "auto" } : {}) }}>
          {panel}
        </div>
      )}
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          ...styles.fab,
          background: `linear-gradient(135deg, ${accentColor}, ${adjustColor(accentColor, -20)})`,
          ...(isLeft ? { left: 24, right: "auto" } : {}),
        }}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="white">
          <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z" />
        </svg>
      </button>
    </>
  );
}

export function SyncAgentChat({ config, ...props }: SyncAgentChatProps) {
  if (config) {
    return (
      <SyncAgentProvider config={config}>
        <ChatInner {...props} />
      </SyncAgentProvider>
    );
  }
  return <ChatInner {...props} />;
}

function adjustColor(hex: string, amount: number): string {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

const styles: Record<string, CSSProperties> = {
  fab: {
    position: "fixed", bottom: 24, right: 24, zIndex: 99999,
    width: 56, height: 56, borderRadius: "50%",
    border: "none", cursor: "pointer",
    boxShadow: "0 4px 20px rgba(0,0,0,0.2)",
    display: "flex", alignItems: "center", justifyContent: "center",
  },
  floatingPanel: {
    position: "fixed", bottom: 96, right: 24, zIndex: 99998,
    width: 400, maxWidth: "calc(100vw - 48px)",
  },
  panel: {
    height: 560, maxHeight: "calc(100vh - 120px)",
    background: "#fff", borderRadius: 16,
    boxShadow: "0 8px 40px rgba(0,0,0,0.15)",
    display: "flex", flexDirection: "column", overflow: "hidden",
    fontFamily: "system-ui, -apple-system, sans-serif",
  },
  panelInline: {
    height: "100%", maxHeight: "none",
    borderRadius: 12, boxShadow: "0 2px 12px rgba(0,0,0,0.1)",
  },
  header: {
    padding: "16px", color: "white", fontWeight: 600, fontSize: 15,
    display: "flex", alignItems: "center", justifyContent: "space-between",
  },
  closeBtn: {
    background: "none", border: "none", color: "white",
    cursor: "pointer", padding: 4, fontSize: 20,
  },
  messages: {
    flex: 1, overflowY: "auto" as const, padding: 16,
    display: "flex", flexDirection: "column" as const, gap: 12,
  },
  welcome: { textAlign: "center" as const, padding: "40px 20px" },
  msg: {
    maxWidth: "85%", padding: "10px 14px", borderRadius: 12,
    fontSize: 14, lineHeight: 1.5, wordBreak: "break-word" as const,
    whiteSpace: "pre-wrap" as const,
  },
  msgUser: {
    alignSelf: "flex-end" as const, color: "white",
    borderBottomRightRadius: 4,
  },
  msgAi: {
    alignSelf: "flex-start" as const, background: "#f3f4f6", color: "#1f2937",
    borderBottomLeftRadius: 4,
  },
  form: {
    padding: "12px 16px", borderTop: "1px solid #e5e7eb",
    display: "flex", gap: 8,
  },
  input: {
    flex: 1, padding: "10px 14px", border: "1px solid #d1d5db",
    borderRadius: 10, fontSize: 14, outline: "none",
  },
  sendBtn: {
    padding: "10px 16px", color: "white", border: "none",
    borderRadius: 10, cursor: "pointer", fontWeight: 600, fontSize: 14,
  },
};
