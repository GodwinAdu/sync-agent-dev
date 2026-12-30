import Conversation, { IConversation, IConversationMessage } from "@/lib/models/conversation";
import { fireConversationCreated } from "@/lib/webhooks/dispatch";
import { decryptSecret } from "@/lib/crypto/secrets";
import { channelSenders, type OutboundChannel } from "./channel-senders";
import { channelCredentials } from "./webhook-signatures";

/**
 * Normalized channel message — the unified format for all inbound messages
 * regardless of originating channel.
 */
export interface ChannelMessage {
  channel: OutboundChannel;
  senderId: string;
  content: string;
  timestamp: Date;
  metadata: Record<string, any>;
  attachments?: { type: string; url: string }[];
}

/**
 * Delivery result returned by outbound delivery methods.
 */
export interface DeliveryResult {
  success: boolean;
  error?: string;
  /** Trying again won't help. */
  permanent?: boolean;
}

/**
 * Interface for channel-specific delivery adapters.
 * Each channel (WhatsApp, Email, SMS, Slack) implements this
 * to handle outbound message delivery.
 */
export interface IChannelAdapter {
  send(recipientId: string, content: string, metadata: Record<string, any>): Promise<DeliveryResult>;
}

/**
 * Channel Router interface as defined in the design document.
 */
export interface IChannelRouter {
  normalize(channel: string, rawPayload: any): ChannelMessage;
  routeInbound(projectId: string, message: ChannelMessage): Promise<IConversation | null>;
  deliverOutbound(conversation: IConversation, content: string): Promise<DeliveryResult>;
  retryDelivery(conversation: IConversation, content: string, attempt: number): Promise<DeliveryResult>;
}

/**
 * Supported channel types for validation.
 */
const SUPPORTED_CHANNELS = ["whatsapp", "email", "sms", "slack"] as const;
type SupportedChannel = (typeof SUPPORTED_CHANNELS)[number];

/**
 * Backoff multiplier base for retry delays (in milliseconds).
 * Retry schedule: 5s, 25s, 125s (5 * 5^0, 5 * 5^1, 5 * 5^2)
 */
const RETRY_BASE_MS = 5000;
const RETRY_MULTIPLIER = 5;
const MAX_RETRY_ATTEMPTS = 3;

/**
 * Channel Router — unified ingestion layer for all communication channels.
 *
 * Normalizes inbound messages from external channels (WhatsApp, Email, SMS,
 * Slack) into the Conversation message format, routes them to the
 * correct conversation (create-or-append), and handles outbound delivery
 * with retry logic.
 */
export class ChannelRouter implements IChannelRouter {
  private adapters: Map<SupportedChannel, IChannelAdapter>;

  constructor(adapters?: Partial<Record<SupportedChannel, IChannelAdapter>>) {
    this.adapters = new Map();
    if (adapters) {
      for (const [channel, adapter] of Object.entries(adapters)) {
        if (adapter) {
          this.adapters.set(channel as SupportedChannel, adapter);
        }
      }
    }
  }

  /** A router that sends through the project's connected channels. */
  static forProject(project: any): ChannelRouter {
    const router = new ChannelRouter();
    for (const channel of SUPPORTED_CHANNELS) {
      const saved = Object.entries(channelCredentials(project, channel));
      if (saved.length === 0) continue;
      router.registerAdapter(channel, {
        send: (to, content, metadata) => {
          const credentials = Object.fromEntries(saved.map(([name, value]) => [name, decryptSecret(value)]));
          return channelSenders[channel].send(credentials, to, content, metadata);
        },
      });
    }
    return router;
  }

  /**
   * Register a channel adapter for outbound delivery.
   */
  registerAdapter(channel: SupportedChannel, adapter: IChannelAdapter): void {
    this.adapters.set(channel, adapter);
  }

  /**
   * Normalize an inbound webhook payload into a ChannelMessage.
   *
   * Extracts text content, sets role="user", records timestamp,
   * and stores channel-specific metadata. Handles attachments by
   * storing references and including text placeholders.
   *
   * @param channel - The source channel identifier
   * @param rawPayload - The raw webhook payload from the channel
   * @returns Normalized ChannelMessage
   */
  normalize(channel: string, rawPayload: any): ChannelMessage {
    const channelType = this.validateChannel(channel);

    switch (channelType) {
      case "whatsapp":
        return this.normalizeWhatsApp(rawPayload);
      case "email":
        return this.normalizeEmail(rawPayload);
      case "sms":
        return this.normalizeSms(rawPayload);
      case "slack":
        return this.normalizeSlack(rawPayload);
    }
  }

  /**
   * Find or create a conversation for an inbound message.
   *
   * Logic:
   * - Search for the most recently updated open conversation for the
   *   sender within the same project.
   * - If found, append the message to that conversation.
   * - If not found, create a new conversation with the message.
   *
   * @param projectId - The project ID to scope the conversation lookup
   * @param message - The normalized inbound message
   * @returns The conversation (existing or newly created), or null when the
   *   provider sent a message again that was already handled
   */
  async routeInbound(projectId: string, message: ChannelMessage): Promise<IConversation | null> {
    const externalId: string | undefined = message.metadata.messageId || undefined;
    if (externalId && (await Conversation.exists({ projectId, externalUserId: message.senderId, "messages.externalId": externalId }))) {
      return null;
    }

    // Build the conversation message from the normalized channel message
    const conversationMessage: IConversationMessage = {
      role: "user",
      content: message.content,
      timestamp: message.timestamp,
      channel: message.channel,
      ...(externalId && { externalId }),
    };

    // Add attachment info to the message if present
    if (message.attachments && message.attachments.length > 0) {
      conversationMessage.attachments = message.attachments.map((att) => ({
        type: att.type,
        url: att.url,
        placeholder: `[Attachment: ${att.type}]`,
      }));
    }

    // Look for an existing open conversation for this sender in this project
    const existingConversation = await Conversation.findOne({
      projectId,
      externalUserId: message.senderId,
      // Someone in the web chat can call themselves anything, a phone number too
      channel: message.channel,
      status: { $in: ["open", "pending_handoff", "human_assigned"] },
    })
      .sort({ updatedAt: -1 })
      .exec();

    if (existingConversation) {
      // Append message to existing conversation
      existingConversation.messages.push(conversationMessage);

      // Store/update channel metadata
      existingConversation.metadata = {
        ...existingConversation.metadata,
        channel: message.channel,
        senderId: message.senderId,
        ...message.metadata,
      };

      await existingConversation.save();
      return existingConversation;
    }

    // Create a new conversation
    const newConversation = await Conversation.create({
      projectId,
      externalUserId: message.senderId,
      title: `${message.channel} conversation`,
      messages: [conversationMessage],
      channel: message.channel,
      status: "open",
      metadata: {
        channel: message.channel,
        senderId: message.senderId,
        ...message.metadata,
      },
    });

    // Fire conversation.created webhook event
    fireConversationCreated({
      projectId,
      conversationId: newConversation._id.toString(),
      customerIdentifier: message.senderId,
      channel: message.channel,
    }).catch(() => {});

    return newConversation;
  }

  /**
   * Deliver an outbound message to the customer's originating channel.
   *
   * Routes the response through the same channel recorded in the
   * conversation metadata.
   *
   * @param conversation - The conversation containing channel info
   * @param content - The message content to deliver
   * @returns Delivery result indicating success or failure
   */
  async deliverOutbound(conversation: IConversation, content: string): Promise<DeliveryResult> {
    const channel = conversation.channel as SupportedChannel;
    const adapter = this.adapters.get(channel);

    if (!adapter) {
      return {
        success: false,
        error: `No adapter registered for channel: ${channel}`,
      };
    }

    const recipientId = conversation.externalUserId || conversation.metadata?.senderId;
    if (!recipientId) {
      return {
        success: false,
        error: "No recipient identifier found in conversation",
      };
    }

    try {
      const result = await adapter.send(recipientId, content, conversation.metadata || {});
      return result;
    } catch (err: any) {
      return {
        success: false,
        error: err.message || "Unknown delivery error",
      };
    }
  }

  /** Deliver a message, trying again when the provider can't be reached, and remember how it went. */
  async deliver(conversation: IConversation, content: string): Promise<DeliveryResult> {
    let result = await this.deliverOutbound(conversation, content);
    for (let attempt = 1; !result.success && !result.permanent && attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
      result = await this.retryDelivery(conversation, content, attempt);
    }
    await this.recordDelivery(conversation, result);
    return result;
  }

  /** Save the outcome, so the inbox can show a message that didn't arrive. */
  async recordDelivery(conversation: IConversation, result: DeliveryResult): Promise<void> {
    if (!result.success) return this.markDeliveryFailed(conversation, result.error || "Delivery failed");
    conversation.deliveryStatus = "ok";
    conversation.deliveryError = null;
    await conversation.save();
  }

  /**
   * Retry a failed delivery with exponential backoff.
   *
   * Backoff schedule: 5s * 5^(attempt-1)
   *   - Attempt 1: 5s delay
   *   - Attempt 2: 25s delay
   *   - Attempt 3: 125s delay
   *
   * After 3 failed attempts, marks the conversation with
   * deliveryStatus="failed" and records the error reason.
   *
   * @param conversation - The conversation to retry delivery for
   * @param content - The message content to deliver
   * @param attempt - The current attempt number (1-based)
   * @returns Delivery result
   */
  async retryDelivery(
    conversation: IConversation,
    content: string,
    attempt: number
  ): Promise<DeliveryResult> {
    if (attempt > MAX_RETRY_ATTEMPTS) {
      // All retries exhausted — mark conversation as failed
      await this.markDeliveryFailed(
        conversation,
        `Delivery failed after ${MAX_RETRY_ATTEMPTS} retry attempts`
      );
      return {
        success: false,
        error: `Delivery failed after ${MAX_RETRY_ATTEMPTS} retry attempts`,
      };
    }

    // Calculate backoff delay: 5s * 5^(attempt-1)
    const delayMs = RETRY_BASE_MS * Math.pow(RETRY_MULTIPLIER, attempt - 1);
    await this.delay(delayMs);

    // Attempt delivery
    const result = await this.deliverOutbound(conversation, content);

    if (result.success) {
      return result;
    }

    // If this was the last attempt, mark as failed
    if (attempt >= MAX_RETRY_ATTEMPTS) {
      await this.markDeliveryFailed(
        conversation,
        result.error || "Delivery failed after all retry attempts"
      );
    }

    return result;
  }

  // ─── Private Helpers ─────────────────────────────────────────────────

  /**
   * Validate that the channel string is a supported channel type.
   */
  private validateChannel(channel: string): SupportedChannel {
    if (!SUPPORTED_CHANNELS.includes(channel as SupportedChannel)) {
      throw new Error(
        `Unsupported channel: "${channel}". Supported channels: ${SUPPORTED_CHANNELS.join(", ")}`
      );
    }
    return channel as SupportedChannel;
  }

  /**
   * Mark a conversation's delivery status as failed with an error reason.
   */
  private async markDeliveryFailed(conversation: IConversation, error: string): Promise<void> {
    conversation.deliveryStatus = "failed";
    conversation.deliveryError = error;
    await conversation.save();
  }

  /**
   * Delay execution for the specified number of milliseconds.
   * Extracted for testability (can be overridden in tests).
   */
  protected delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // ─── Channel-Specific Normalizers ────────────────────────────────────

  /**
   * Normalize a WhatsApp Business API webhook payload.
   */
  private normalizeWhatsApp(rawPayload: any): ChannelMessage {
    const message = rawPayload.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    const contact = rawPayload.entry?.[0]?.changes?.[0]?.value?.contacts?.[0];

    const senderId = contact?.wa_id || message?.from || rawPayload.from || "";
    const timestamp = message?.timestamp
      ? new Date(Number(message.timestamp) * 1000)
      : new Date();

    let content = "";
    const attachments: { type: string; url: string }[] = [];

    if (message?.type === "text") {
      content = message.text?.body || "";
    } else if (message?.type === "image" || message?.type === "video" || message?.type === "audio" || message?.type === "document") {
      // Non-text content — store as attachment with placeholder
      const mediaObj = message[message.type];
      attachments.push({
        type: message.type,
        url: mediaObj?.id || mediaObj?.link || "",
      });
      content = `[Attachment: ${message.type}]`;
      const caption = mediaObj?.caption || message.caption;
      if (caption) {
        content = `${caption}\n${content}`;
      }
    } else {
      const chosen = message?.interactive?.button_reply || message?.interactive?.list_reply;
      content = message?.text?.body || message?.button?.text || chosen?.title || rawPayload.text || rawPayload.content || "";
    }

    return {
      channel: "whatsapp",
      senderId,
      content: content || "[Empty message]",
      timestamp,
      metadata: {
        messageId: message?.id,
        contactName: contact?.profile?.name,
        messageType: message?.type || "text",
      },
      attachments: attachments.length > 0 ? attachments : undefined,
    };
  }

  /**
   * Normalize an inbound email webhook payload.
   */
  private normalizeEmail(rawPayload: any): ChannelMessage {
    // "Ama Mensah <ama@example.com>": the address alone tells who it is
    const from = String(rawPayload.from || rawPayload.sender || rawPayload.fromEmail || "");
    const [, name, address] = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/) ?? [, "", from];
    const senderId = (address ?? "").trim().toLowerCase();
    const timestamp = rawPayload.timestamp
      ? new Date(rawPayload.timestamp)
      : rawPayload.date
        ? new Date(rawPayload.date)
        : new Date();

    let content = rawPayload.text || rawPayload.body || rawPayload.textContent || "";
    const attachments: { type: string; url: string }[] = [];

    // Handle email attachments
    if (rawPayload.attachments && Array.isArray(rawPayload.attachments)) {
      for (const att of rawPayload.attachments) {
        attachments.push({
          type: att.contentType || att.type || "file",
          url: att.url || att.id || "",
        });
        content += `\n[Attachment: ${att.filename || att.contentType || "file"}]`;
      }
    }

    return {
      channel: "email",
      senderId,
      content: content || "[Empty message]",
      timestamp,
      metadata: {
        subject: rawPayload.subject,
        threadId: rawPayload.threadId || rawPayload.inReplyTo,
        messageId: rawPayload.messageId,
        cc: rawPayload.cc,
        ...(name && { contactName: name }),
      },
      attachments: attachments.length > 0 ? attachments : undefined,
    };
  }

  /**
   * Normalize a Twilio SMS webhook payload.
   */
  private normalizeSms(rawPayload: any): ChannelMessage {
    const senderId = rawPayload.From || rawPayload.from || rawPayload.sender || "";
    const timestamp = rawPayload.timestamp
      ? new Date(rawPayload.timestamp)
      : new Date();

    let content = rawPayload.Body || rawPayload.body || rawPayload.text || "";
    const attachments: { type: string; url: string }[] = [];

    // Twilio MMS attachments (NumMedia > 0)
    const numMedia = parseInt(rawPayload.NumMedia || "0", 10);
    for (let i = 0; i < numMedia; i++) {
      const mediaUrl = rawPayload[`MediaUrl${i}`] || "";
      const mediaType = rawPayload[`MediaContentType${i}`] || "file";
      attachments.push({ type: mediaType, url: mediaUrl });
      content += `\n[Attachment: ${mediaType}]`;
    }

    return {
      channel: "sms",
      senderId,
      content: content || "[Empty message]",
      timestamp,
      metadata: {
        messageId: rawPayload.MessageSid || rawPayload.SmsSid,
        accountSid: rawPayload.AccountSid,
        toNumber: rawPayload.To || rawPayload.to,
      },
      attachments: attachments.length > 0 ? attachments : undefined,
    };
  }

  /**
   * Normalize a Slack Events API webhook payload.
   */
  private normalizeSlack(rawPayload: any): ChannelMessage {
    const event = rawPayload.event || rawPayload;
    const senderId = event.user || rawPayload.user || "";
    const timestamp = event.ts
      ? new Date(parseFloat(event.ts) * 1000)
      : new Date();

    let content = event.text || rawPayload.text || "";
    const attachments: { type: string; url: string }[] = [];

    // Handle Slack file attachments
    if (event.files && Array.isArray(event.files)) {
      for (const file of event.files) {
        attachments.push({
          type: file.mimetype || file.filetype || "file",
          url: file.url_private || file.permalink || "",
        });
        content += `\n[Attachment: ${file.name || file.filetype || "file"}]`;
      }
    }

    return {
      channel: "slack",
      senderId,
      content: content || "[Empty message]",
      timestamp,
      metadata: {
        channelId: event.channel || rawPayload.channel,
        messageId: event.ts,
        threadTs: event.thread_ts,
        teamId: rawPayload.team_id || rawPayload.team,
        eventType: event.type,
      },
      attachments: attachments.length > 0 ? attachments : undefined,
    };
  }
}

/**
 * Calculate the retry delay for a given attempt number.
 * Exported for use in tests and other modules.
 *
 * @param attempt - 1-based attempt number
 * @returns Delay in milliseconds
 */
export function calculateRetryDelay(attempt: number): number {
  return RETRY_BASE_MS * Math.pow(RETRY_MULTIPLIER, attempt - 1);
}
