"use client";
import React, { useState, useRef, useEffect, useCallback, useMemo, type CSSProperties } from "react";
import {
  type SyncAgentConfig,
  type GuestIdentity,
  type GuestFormConfig,
} from "@syncagent/js";
import { SyncAgentProvider, useSyncAgentClient } from "./provider";
import { useCustomerChat } from "./use-customer-chat";
import { GuestIdentificationForm } from "./guest-identification-form";
import { computeTheme } from "./customer-chat-theme";
import {
  ToggleButton,
  ChatHeader,
  ChatPanel,
  MessageInput,
  EscalationBanner,
  SatisfactionRating,
  type DisplayMessage,
} from "./customer-chat-components";
import { usePusherMessages, type PusherMessage } from "./use-pusher-messages";

// ─── Props Interface ──────────────────────────────────────────────────────────

export interface SyncAgentCustomerChatProps {
  // --- Connection ---
  /**
   * The path where your server mounts createSyncAgentHandler() from @syncagent/server,
   * for example "/api/syncagent". The API key and connection string stay on your server.
   */
  endpoint?: string;
  /** A whole SDK config. When provided, endpoint, apiKey and connectionString are ignored. */
  config?: SyncAgentConfig;
  /** API key. Everyone who opens the page can read it: prefer `endpoint`. */
  apiKey?: string;
  /** Database connection string. Everyone who opens the page can read it: use `endpoint`. */
  connectionString?: string;

  // --- User Identity ---
  /** Authenticated user ID — skips guest form when provided */
  externalUserId?: string;

  // --- Display Mode ---
  /** "floating" (fixed-position toggle) or "inline" (fills parent). Default: "floating" */
  mode?: "floating" | "inline";
  /** Position of floating widget. Default: "bottom-right" */
  position?: "bottom-right" | "bottom-left";
  /** Whether floating panel starts open. Default: false */
  defaultOpen?: boolean;

  // --- Content ---
  /** Header title text (max 100 chars). Default: "Customer Support" */
  title?: string;
  /** Header subtitle text (max 200 chars). Default: "How can we help you?" */
  subtitle?: string;
  /** Input placeholder text (max 150 chars). Default: "Type your message..." */
  placeholder?: string;
  /** Initial welcome message displayed before any interaction */
  welcomeMessage?: string;

  // --- Theming ---
  /** Primary accent color (hex, rgb, or hsl). Default: "#6366f1" */
  accentColor?: string;
  /** Enable dark mode color scheme */
  darkMode?: boolean;
  /** Additional CSS class on root container */
  className?: string;
  /** Inline styles merged onto root container */
  style?: CSSProperties;

  // --- Guest Form ---
  /** Custom guest form configuration (title, subtitle, placeholders, button text) */
  guestForm?: GuestFormConfig;

  // --- Real-time ---
  /** Pusher app key for real-time human agent messages */
  pusherKey?: string;
  /** Pusher cluster (default: "us2") */
  pusherCluster?: string;

  // --- Callbacks ---
  /** Called when conversation is escalated to human agent */
  onEscalated?: () => void;
  /** Called when conversation is resolved */
  onResolved?: (conversationId: string) => void;
  /** Called after guest form submission */
  onGuestIdentified?: (identity: GuestIdentity) => void;

  // --- Metadata ---
  /** Custom metadata attached to conversations */
  metadata?: Record<string, any>;
}

// ─── Config Resolution ────────────────────────────────────────────────────────

/**
 * Resolves the configuration for the customer chat component.
 *
 * Priority order:
 * 1. `config` prop — if provided, use it directly (ignore apiKey/connectionString)
 * 2. `endpoint`, or `apiKey` with an optional `connectionString`
 * 3. Provider context — if inside <SyncAgentProvider>, use the context client
 *
 * Throws descriptive errors when no valid configuration can be resolved.
 */
function resolveConfig(props: SyncAgentCustomerChatProps): {
  config: SyncAgentConfig | null;
  useProvider: boolean;
} {
  // Priority 1: config prop takes precedence over everything
  if (props.config) {
    return { config: props.config, useProvider: false };
  }

  if (props.endpoint) {
    return {
      config: { endpoint: props.endpoint, customerMode: true, externalUserId: props.externalUserId },
      useProvider: false,
    };
  }

  // Priority 2: Check if individual props are provided
  // (Provider context is checked at render time via the hook)
  if (props.apiKey !== undefined || props.connectionString !== undefined) {
    // Validate individual props
    if (!props.apiKey || props.apiKey.trim() === "") {
      throw new Error(
        "SyncAgentCustomerChat: apiKey is required and cannot be empty"
      );
    }
    // connectionString is optional for customer chat — when omitted, DB tools are disabled
    // and the agent uses only persona, knowledge base, flows, and escalation

    const config: SyncAgentConfig = {
      apiKey: props.apiKey,
      connectionString: props.connectionString || undefined,
      customerMode: true,
      externalUserId: props.externalUserId,
    };

    return { config, useProvider: false };
  }

  // Priority 3: No config prop and no individual props — will try Provider context
  return { config: null, useProvider: true };
}

// ─── Main Component ───────────────────────────────────────────────────────────

/**
 * Pre-built customer support chat widget.
 *
 * Provides a complete chat experience including guest identification,
 * real-time messaging with AI and human agents, escalation display,
 * and satisfaction rating — all as a single drop-in component.
 *
 * Configuration resolution order:
 * 1. `config` prop
 * 2. `endpoint`, or `apiKey` with an optional `connectionString`
 * 3. Provider context (when wrapped in <SyncAgentProvider>)
 *
 * @example
 * // With @syncagent/server mounted at /api/syncagent
 * <SyncAgentCustomerChat endpoint="/api/syncagent" externalUserId={user.id} />
 *
 * @example
 * // With Provider context
 * <SyncAgentProvider config={config}>
 *   <SyncAgentCustomerChat />
 * </SyncAgentProvider>
 */
export function SyncAgentCustomerChat(props: SyncAgentCustomerChatProps) {
  const { config, useProvider } = resolveConfig(props);

  if (config) {
    // Wrap in provider with the resolved config
    return (
      <SyncAgentProvider config={config}>
        <CustomerChatInner {...props} />
      </SyncAgentProvider>
    );
  }

  if (useProvider) {
    // Attempt to use existing Provider context — will throw if not available
    return <CustomerChatWithProvider {...props} />;
  }

  return <CustomerChatInner {...props} />;
}

/**
 * Wrapper that validates Provider context is available before rendering.
 * Throws a descriptive error if no Provider is found.
 */
function CustomerChatWithProvider(props: SyncAgentCustomerChatProps) {
  // This will throw if not inside a <SyncAgentProvider>
  try {
    useSyncAgentClient();
  } catch {
    throw new Error(
      "SyncAgentCustomerChat: Pass an `endpoint`, a `config` or an `apiKey`, or wrap it in <SyncAgentProvider>"
    );
  }

  return <CustomerChatInner {...props} />;
}

/**
 * Internal component that renders the actual customer chat UI.
 * Assumes a valid client is available via Provider context.
 *
 * Supports two rendering modes:
 * - "floating" (default): Fixed-position toggle button + expandable panel at specified corner
 * - "inline": Block-level element filling parent width/height, always visible
 *
 * Implements view routing:
 * - Renders GuestIdentificationForm when isIdentified === false
 * - Renders Chat UI when isIdentified === true
 * - Manages focus transition from guest form to message input
 */
function CustomerChatInner(props: SyncAgentCustomerChatProps) {
  const {
    mode = "floating",
    position = "bottom-right",
    defaultOpen = false,
    title = "Customer Support",
    subtitle = "How can we help you?",
    accentColor,
    darkMode = false,
    className,
    style,
    externalUserId,
    guestForm,
    onGuestIdentified,
    onEscalated,
    onResolved,
  } = props;

  // Compute theme colors from accent + dark mode
  const theme = computeTheme(accentColor, darkMode);

  // Panel open/close state — only relevant for floating mode
  // In inline mode, the panel is always visible regardless of defaultOpen
  const [isOpen, setIsOpen] = useState<boolean>(
    mode === "inline" ? true : defaultOpen
  );

  // Ref for the chat container — used to focus the message input after guest form transition
  const chatContainerRef = useRef<HTMLDivElement>(null);
  // Track previous isIdentified state to detect transition
  const wasIdentifiedRef = useRef<boolean | null>(null);

  // Ref guard to fire onEscalated callback exactly once per escalation
  const escalationFiredRef = useRef(false);
  // Track whether rating has been submitted to prevent duplicate submissions
  const [ratingSubmitted, setRatingSubmitted] = useState(false);

  const {
    messages,
    conversationId,
    isLoading,
    isEscalated,
    isResolved,
    error,
    welcomeMessage: apiWelcomeMessage,
    sendMessage,
    rateConversation,
    isIdentified,
    identifyGuest,
  } = useCustomerChat({
    externalUserId,
    onGuestIdentified,
  });

  // Focus management: move focus to MessageInput within 100ms after guest form → chat transition
  useEffect(() => {
    // On first render, just record the initial state
    if (wasIdentifiedRef.current === null) {
      wasIdentifiedRef.current = isIdentified;
      return;
    }

    // Detect transition from not-identified to identified
    if (!wasIdentifiedRef.current && isIdentified) {
      const timer = setTimeout(() => {
        // Find the message input within the chat container
        const input = chatContainerRef.current?.querySelector<HTMLTextAreaElement>(
          'textarea[aria-label="Type your message"]'
        );
        input?.focus();
      }, 50); // Focus within 100ms (using 50ms to be well within the requirement)

      wasIdentifiedRef.current = isIdentified;
      return () => clearTimeout(timer);
    }

    wasIdentifiedRef.current = isIdentified;
  }, [isIdentified]);

  // Fire onEscalated callback exactly once per escalation (ref guard)
  useEffect(() => {
    if (isEscalated && !escalationFiredRef.current) {
      escalationFiredRef.current = true;
      onEscalated?.();
    }
    // Reset the guard when escalation ends (resolved)
    if (!isEscalated && escalationFiredRef.current) {
      escalationFiredRef.current = false;
    }
  }, [isEscalated, onEscalated]);

  // Fire onResolved callback with conversationId on resolution
  useEffect(() => {
    if (isResolved && conversationId) {
      onResolved?.(conversationId);
    }
  }, [isResolved, conversationId, onResolved]);

  // ─── Pusher Real-Time Integration ───────────────────────────────────────────

  // Track messages received via Pusher (appended to display in chronological order)
  const [pusherMessages, setPusherMessages] = useState<DisplayMessage[]>([]);
  // Track Pusher connection status (used for silent fallback to polling)
  const [pusherConnected, setPusherConnected] = useState(false);

  // Compute existing message IDs for deduplication — includes both hook messages and Pusher messages
  const existingMessageIds = useMemo(() => {
    const ids = new Set<string>();
    messages.forEach((_msg, idx) => ids.add(`msg-${idx}`));
    pusherMessages.forEach((msg) => ids.add(msg.id));
    return ids;
  }, [messages, pusherMessages]);

  // Handle new messages arriving via Pusher
  const handlePusherMessage = useCallback((message: PusherMessage) => {
    const displayMsg: DisplayMessage = {
      id: message.id,
      role: "assistant",
      content: message.content,
      timestamp: message.timestamp ? new Date(message.timestamp) : new Date(),
    };
    setPusherMessages((prev) => [...prev, displayMsg]);
  }, []);

  // Handle Pusher connection status changes (silent — no user-visible error)
  const handlePusherConnectionChange = useCallback((connected: boolean) => {
    setPusherConnected(connected);
  }, []);

  // Connect usePusherMessages hook — enabled when escalated and pusherKey is provided
  const { disconnect: disconnectPusher } = usePusherMessages({
    enabled: isEscalated && !!props.pusherKey,
    pusherKey: props.pusherKey || "",
    pusherCluster: props.pusherCluster || "us2",
    conversationId,
    existingMessageIds,
    onMessage: handlePusherMessage,
    onConnectionChange: handlePusherConnectionChange,
  });

  // Cleanup Pusher on resolution — disconnect when conversation is resolved/closed
  useEffect(() => {
    if (isResolved) {
      disconnectPusher();
      setPusherMessages([]);
    }
  }, [isResolved, disconnectPusher]);

  // Determine the effective welcome message: prop takes precedence over API-returned
  const effectiveWelcomeMessage = props.welcomeMessage ?? apiWelcomeMessage;

  // Generate contextual quick reply suggestions based on conversation state
  const quickReplies = React.useMemo(() => {
    if (isLoading || isEscalated || isResolved || messages.length === 0) return [];
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.role !== "assistant") return [];
    const content = lastMsg.content.toLowerCase();
    // Contextual suggestions based on the last assistant response
    if (content.includes("help") || content.includes("assist") || content.includes("welcome")) {
      return ["Check my order status", "I have a billing question", "Technical support"];
    }
    if (content.includes("order") || content.includes("shipping") || content.includes("delivery")) {
      return ["Track my package", "Change delivery address", "Cancel order"];
    }
    if (content.includes("anything else") || content.includes("help you with")) {
      return ["That's all, thanks!", "I have another question"];
    }
    if (content.includes("sorry") || content.includes("apologize") || content.includes("issue")) {
      return ["Talk to a human agent", "Try again", "That's okay"];
    }
    return [];
  }, [messages, isLoading, isEscalated, isResolved]);

  // Handle guest form submission
  const handleGuestSubmit = useCallback(
    (identity: GuestIdentity) => {
      identifyGuest({
        name: identity.name,
        email: identity.email,
        phone: identity.phone || undefined,
      });
    },
    [identifyGuest]
  );

  // Handle sending a message
  const handleSendMessage = useCallback(
    (content: string) => {
      sendMessage(content, props.metadata);
    },
    [sendMessage, props.metadata]
  );

  // Handle rating submission with duplicate prevention
  const handleRateConversation = useCallback(
    async (rating: number) => {
      if (ratingSubmitted) return;
      await rateConversation(rating);
      setRatingSubmitted(true);
    },
    [rateConversation, ratingSubmitted]
  );

  const handleToggle = () => setIsOpen((prev) => !prev);
  const handleClose = () => setIsOpen(false);

  // ─── View Routing: Guest Form vs Chat UI ──────────────────────────────────

  /**
   * Renders the guest identification form when the user is not identified.
   * The form is shown inside the chat panel container (inline or floating).
   */
  const renderContent = () => {
    if (!isIdentified) {
      return (
        <GuestIdentificationForm
          onSubmit={handleGuestSubmit}
          config={guestForm}
        />
      );
    }

    // Chat UI — fully wired with messaging, escalation, and rating flows
    // Build display messages from hook messages, adding error inline below last user message
    const displayMessages: DisplayMessage[] = messages.map((msg, idx) => ({
      id: `msg-${idx}`,
      role: msg.role as "user" | "assistant" | "system",
      content: msg.content,
      timestamp: new Date(),
    }));

    // Append Pusher messages (from human agents) in chronological order
    // These are already deduplicated by the usePusherMessages hook
    displayMessages.push(...pusherMessages);

    // Display API errors inline below last user message
    if (error) {
      displayMessages.push({
        id: "error-inline",
        role: "system",
        content: error.message || "Something went wrong. Please try again.",
        timestamp: new Date(),
        systemType: "info",
      });
    }

    return (
      <div
        ref={chatContainerRef}
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          background: theme.background,
          overflow: "hidden",
        }}
        data-testid="customer-chat-ui"
      >
        {/* Chat panel with messages */}
        <ChatPanel
          messages={displayMessages}
          welcomeMessage={effectiveWelcomeMessage}
          isLoading={isLoading}
          isEscalated={isEscalated}
          accentColor={theme.accent}
          darkMode={darkMode}
          theme={theme}
          quickReplies={quickReplies}
          onQuickReply={handleSendMessage}
        />

        {/* Satisfaction rating widget — shown when conversation is resolved */}
        {isResolved && !ratingSubmitted && (
          <div style={{ padding: "8px 16px" }}>
            <SatisfactionRating
              onSubmit={handleRateConversation}
              accentColor={theme.accent}
              darkMode={darkMode}
              theme={theme}
            />
          </div>
        )}

        {/* Escalation banner — shown when escalated, removed on resolution */}
        {isEscalated && !isResolved && (
          <EscalationBanner
            accentColor={theme.accent}
            darkMode={darkMode}
            theme={theme}
          />
        )}

        {/* Message input — connected to sendMessage */}
        <MessageInput
          placeholder={props.placeholder || "Type your message..."}
          disabled={isLoading}
          accentColor={theme.accent}
          darkMode={darkMode}
          theme={theme}
          onSend={handleSendMessage}
        />
      </div>
    );
  };

  // ─── Inline Mode ────────────────────────────────────────────────────────────
  if (mode === "inline") {
    const inlineContainerStyle: CSSProperties = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      height: "100%",
      borderRadius: "12px",
      border: `1px solid ${theme.border}`,
      overflow: "hidden",
      background: theme.background,
      fontFamily:
        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      ...style,
    };

    return (
      <div
        className={className}
        style={inlineContainerStyle}
        role="region"
        aria-label="Customer chat"
      >
        <ChatHeader
          title={title}
          subtitle={subtitle}
          accentColor={theme.accent}
          darkMode={darkMode}
          theme={theme}
        />
        {renderContent()}
      </div>
    );
  }

  // ─── Floating Mode (default) ────────────────────────────────────────────────
  const isRight = position === "bottom-right";

  const panelStyle: CSSProperties = {
    position: "fixed",
    bottom: "88px",
    ...(isRight ? { right: "20px" } : { left: "20px" }),
    width: "390px",
    maxWidth: "calc(100vw - 40px)",
    height: "560px",
    maxHeight: "calc(100vh - 120px)",
    display: "flex",
    flexDirection: "column",
    borderRadius: "16px",
    boxShadow:
      "0 20px 60px rgba(0, 0, 0, 0.15), 0 4px 20px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0,0,0,0.04)",
    border: `1px solid ${theme.border}`,
    overflow: "hidden",
    background: theme.background,
    zIndex: 9998,
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    transition: "opacity 0.28s cubic-bezier(0.16, 1, 0.3, 1), transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
    ...style,
  };

  return (
    <>
      {/* Toggle button (FAB) */}
      <ToggleButton
        isOpen={isOpen}
        onClick={handleToggle}
        accentColor={theme.accent}
        position={position}
        theme={theme}
      />

      {/* Expandable chat panel */}
      {isOpen && (
        <div
          className={className}
          style={panelStyle}
          role="region"
          aria-label="Customer chat"
        >
          <ChatHeader
            title={title}
            subtitle={subtitle}
            accentColor={theme.accent}
            darkMode={darkMode}
            theme={theme}
            onClose={handleClose}
          />
          {renderContent()}
        </div>
      )}
    </>
  );
}
