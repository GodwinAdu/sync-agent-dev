import { IChannelConfig } from "@/lib/models/project";
import { nanoid } from "nanoid";
import { channelSenders } from "./channel-senders";

/**
 * Result of a credential validation attempt.
 */
export interface ValidationResult {
  success: boolean;
  error?: string;
  /** What the provider told us and we need later. */
  credentials?: Record<string, string>;
}

/**
 * Channel credential expiry information.
 */
export interface CredentialExpiryInfo {
  channel: IChannelConfig["type"];
  isExpired: boolean;
  expiresAt?: Date;
  message?: string;
}

/**
 * Notification payload for credential expiry events.
 */
export interface ExpiryNotification {
  channelType: IChannelConfig["type"];
  projectId: string;
  message: string;
  timestamp: Date;
}

/**
 * Interface for channel-specific credential validators.
 * Each channel type implements this to validate its credentials.
 */
export interface ICredentialValidator {
  validate(credentials: Record<string, string>): Promise<ValidationResult>;
  checkExpiry(credentials: Record<string, string>): CredentialExpiryInfo;
}

/**
 * Default validation timeout in milliseconds (30 seconds).
 */
const VALIDATION_TIMEOUT_MS = 30_000;

/**
 * Channel Manager — handles credential validation, activation, and expiry
 * detection for all supported communication channels.
 *
 * Responsibilities:
 * - Validate credentials for each channel type within 30 seconds
 * - Activate channels on successful validation
 * - Reject and report errors on validation failure
 * - Generate unique inbound email addresses for email channels
 * - Detect credential expiry and generate notifications
 */
export class ChannelManager {
  private validators: Map<IChannelConfig["type"], ICredentialValidator>;

  constructor(validators?: Partial<Record<IChannelConfig["type"], ICredentialValidator>>) {
    this.validators = new Map();
    if (validators) {
      for (const [type, validator] of Object.entries(validators)) {
        if (validator) {
          this.validators.set(type as IChannelConfig["type"], validator);
        }
      }
    } else {
      // Register default validators
      this.validators.set("whatsapp", new WhatsAppValidator());
      this.validators.set("email", new EmailValidator());
      this.validators.set("sms", new SmsValidator());
      this.validators.set("slack", new SlackValidator());
    }
  }

  /**
   * Register a custom credential validator for a channel type.
   */
  registerValidator(type: IChannelConfig["type"], validator: ICredentialValidator): void {
    this.validators.set(type, validator);
  }

  /**
   * Validate credentials for a channel and return the updated channel config.
   *
   * - Validates within 30 seconds (times out if validation takes longer)
   * - On success: sets status to "connected", records activatedAt, clears lastError
   * - On failure: keeps status as "disconnected", records the error in lastError
   *
   * @param channelConfig - The channel configuration to validate
   * @returns Updated channel configuration with new status
   */
  async validateAndActivate(channelConfig: IChannelConfig): Promise<IChannelConfig> {
    const validator = this.validators.get(channelConfig.type);
    if (!validator) {
      return {
        ...channelConfig,
        status: "disconnected",
        lastError: `No validator available for channel type: ${channelConfig.type}`,
      };
    }

    try {
      const result = await this.withTimeout(
        validator.validate(channelConfig.credentials),
        VALIDATION_TIMEOUT_MS
      );

      if (result.success) {
        // For email channels, generate a unique inbound address if not already set
        const credentials = { ...channelConfig.credentials, ...result.credentials };
        if (channelConfig.type === "email") {
          credentials.inboundAddress = (credentials.inboundAddress || this.generateInboundEmailAddress()).trim().toLowerCase();
        }

        return {
          ...channelConfig,
          credentials,
          status: "connected",
          activatedAt: new Date(),
          lastError: null,
        };
      } else {
        return {
          ...channelConfig,
          status: "disconnected",
          lastError: result.error || "Credential validation failed",
          activatedAt: null,
        };
      }
    } catch (err: any) {
      const errorMessage =
        err.message === "Validation timed out"
          ? "Credential validation timed out (exceeded 30 seconds)"
          : err.message || "Unknown validation error";

      return {
        ...channelConfig,
        status: "disconnected",
        lastError: errorMessage,
        activatedAt: null,
      };
    }
  }

  /**
   * Disconnect a channel by deactivating it and removing stored credentials.
   *
   * @param channelConfig - The channel configuration to disconnect
   * @returns Updated channel configuration with disconnected status
   */
  disconnect(channelConfig: IChannelConfig): IChannelConfig {
    return {
      ...channelConfig,
      status: "disconnected",
      credentials: {},
      activatedAt: null,
      lastError: null,
    };
  }

  /**
   * Check credential expiry for a channel and return expiry information.
   *
   * @param channelConfig - The channel configuration to check
   * @returns Expiry information for the channel
   */
  checkCredentialExpiry(channelConfig: IChannelConfig): CredentialExpiryInfo {
    const validator = this.validators.get(channelConfig.type);
    if (!validator) {
      return {
        channel: channelConfig.type,
        isExpired: false,
      };
    }

    return validator.checkExpiry(channelConfig.credentials);
  }

  /**
   * Check all channels for credential expiry and generate notifications
   * for any expired or soon-to-expire credentials.
   *
   * @param channels - Array of channel configurations to check
   * @param projectId - The project ID for notification context
   * @returns Array of expiry notifications for channels that need attention
   */
  detectExpiringCredentials(
    channels: IChannelConfig[],
    projectId: string
  ): ExpiryNotification[] {
    const notifications: ExpiryNotification[] = [];

    for (const channel of channels) {
      if (channel.status !== "connected") continue;

      const expiryInfo = this.checkCredentialExpiry(channel);
      if (expiryInfo.isExpired) {
        notifications.push({
          channelType: channel.type,
          projectId,
          message:
            expiryInfo.message ||
            `${channel.type} channel credentials have expired. Please update your credentials to restore the connection.`,
          timestamp: new Date(),
        });
      }
    }

    return notifications;
  }

  /**
   * Generate a unique inbound email address for the email channel.
   *
   * Format: support-{uniqueId}@{domain}
   *
   * @returns A unique inbound email address
   */
  generateInboundEmailAddress(): string {
    const uniqueId = nanoid(12);
    const domain = process.env.EMAIL_INBOUND_DOMAIN;
    if (!domain) throw new Error("Enter the address your customers write to, or set EMAIL_INBOUND_DOMAIN to have one made");
    return `support-${uniqueId}@${domain}`.toLowerCase();
  }

  // ─── Private Helpers ─────────────────────────────────────────────────

  /**
   * Wrap a promise with a timeout. Rejects if the promise doesn't resolve
   * within the specified duration.
   */
  private withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("Validation timed out"));
      }, timeoutMs);

      promise
        .then((result) => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch((err) => {
          clearTimeout(timer);
          reject(err);
        });
    });
  }
}

// ─── Channel-Specific Validators ─────────────────────────────────────────

/**
 * WhatsApp Business API credential validator.
 *
 * Required credentials:
 * - phoneNumberId: The WhatsApp Business phone number ID
 * - accessToken: The access token for the WhatsApp Business API
 * - businessAccountId: The WhatsApp Business Account ID
 */
export class WhatsAppValidator implements ICredentialValidator {
  async validate(credentials: Record<string, string>): Promise<ValidationResult> {
    const { phoneNumberId, accessToken, businessAccountId } = credentials;

    if (!phoneNumberId || !accessToken || !businessAccountId) {
      return {
        success: false,
        error:
          "Missing required WhatsApp credentials: phoneNumberId, accessToken, and businessAccountId are required",
      };
    }

    // Validate token format (WhatsApp tokens are typically long alphanumeric strings)
    if (accessToken.length < 20) {
      return {
        success: false,
        error: "Invalid access token format: token appears too short",
      };
    }

    try {
      const found = await channelSenders.whatsapp.verify(credentials);
      return { success: true, ...(found && { credentials: found }) };
    } catch (err: any) {
      return {
        success: false,
        error: `WhatsApp validation failed: ${err.message}`,
      };
    }
  }

  checkExpiry(credentials: Record<string, string>): CredentialExpiryInfo {
    // WhatsApp access tokens can expire (typically 60-day tokens)
    const { tokenExpiresAt } = credentials;
    if (tokenExpiresAt) {
      const expiresAt = new Date(tokenExpiresAt);
      const now = new Date();
      if (expiresAt <= now) {
        return {
          channel: "whatsapp",
          isExpired: true,
          expiresAt,
          message:
            "WhatsApp access token has expired. Please generate a new token from the Meta Business Suite.",
        };
      }
    }
    return { channel: "whatsapp", isExpired: false };
  }
}

/**
 * Email channel credential validator.
 *
 * Required credentials:
 * - smtpHost: SMTP server hostname
 * - smtpPort: SMTP server port
 * - smtpUser: SMTP username
 * - smtpPass: SMTP password
 *
 * Optional:
 * - inboundAddress: Auto-generated unique inbound email address
 */
export class EmailValidator implements ICredentialValidator {
  async validate(credentials: Record<string, string>): Promise<ValidationResult> {
    const { smtpHost, smtpPort, smtpUser, smtpPass } = credentials;

    if (!smtpHost || !smtpPort || !smtpUser || !smtpPass) {
      return {
        success: false,
        error:
          "Missing required email credentials: smtpHost, smtpPort, smtpUser, and smtpPass are required",
      };
    }

    // Validate SMTP port is a valid number
    const port = parseInt(smtpPort, 10);
    if (isNaN(port) || port < 1 || port > 65535) {
      return {
        success: false,
        error: "Invalid SMTP port: must be a number between 1 and 65535",
      };
    }

    // Validate host format (basic check)
    if (!smtpHost.includes(".")) {
      return {
        success: false,
        error: "Invalid SMTP host format",
      };
    }

    try {
      const found = await channelSenders.email.verify(credentials);
      return { success: true, ...(found && { credentials: found }) };
    } catch (err: any) {
      return {
        success: false,
        error: `Email validation failed: ${err.message}`,
      };
    }
  }

  checkExpiry(_credentials: Record<string, string>): CredentialExpiryInfo {
    // Email SMTP credentials typically don't expire (password-based)
    return { channel: "email", isExpired: false };
  }
}

/**
 * Twilio SMS credential validator.
 *
 * Required credentials:
 * - accountSid: Twilio Account SID
 * - authToken: Twilio Auth Token
 * - phoneNumber: Twilio phone number (E.164 format)
 */
export class SmsValidator implements ICredentialValidator {
  async validate(credentials: Record<string, string>): Promise<ValidationResult> {
    const { accountSid, authToken, phoneNumber } = credentials;

    if (!accountSid || !authToken || !phoneNumber) {
      return {
        success: false,
        error:
          "Missing required SMS credentials: accountSid, authToken, and phoneNumber are required",
      };
    }

    // Validate Account SID format (starts with "AC" followed by 32 hex chars)
    if (!/^AC[0-9a-fA-F]{32}$/.test(accountSid)) {
      return {
        success: false,
        error: "Invalid Account SID format: must start with 'AC' followed by 32 hex characters",
      };
    }

    // Validate phone number format (E.164)
    if (!/^\+[1-9]\d{1,14}$/.test(phoneNumber)) {
      return {
        success: false,
        error: "Invalid phone number format: must be in E.164 format (e.g., +15551234567)",
      };
    }

    try {
      const found = await channelSenders.sms.verify(credentials);
      return { success: true, ...(found && { credentials: found }) };
    } catch (err: any) {
      return {
        success: false,
        error: `SMS validation failed: ${err.message}`,
      };
    }
  }

  checkExpiry(_credentials: Record<string, string>): CredentialExpiryInfo {
    // Twilio auth tokens don't expire unless rotated
    return { channel: "sms", isExpired: false };
  }
}

/**
 * Slack Bot credential validator.
 *
 * Required credentials:
 * - botToken: Slack Bot OAuth token (xoxb-...)
 * - signingSecret: Slack app signing secret for webhook verification
 */
export class SlackValidator implements ICredentialValidator {
  async validate(credentials: Record<string, string>): Promise<ValidationResult> {
    const { botToken, signingSecret } = credentials;

    if (!botToken || !signingSecret) {
      return {
        success: false,
        error: "Missing required Slack credentials: botToken and signingSecret are required",
      };
    }

    // Validate bot token format (starts with xoxb-)
    if (!botToken.startsWith("xoxb-")) {
      return {
        success: false,
        error: "Invalid bot token format: Slack bot tokens must start with 'xoxb-'",
      };
    }

    try {
      const found = await channelSenders.slack.verify(credentials);
      return { success: true, ...(found && { credentials: found }) };
    } catch (err: any) {
      return {
        success: false,
        error: `Slack validation failed: ${err.message}`,
      };
    }
  }

  checkExpiry(credentials: Record<string, string>): CredentialExpiryInfo {
    // Slack bot tokens can be revoked but don't have a set expiry date.
    // Check if a tokenRevokedAt marker has been set (from webhook events).
    const { tokenRevokedAt } = credentials;
    if (tokenRevokedAt) {
      return {
        channel: "slack",
        isExpired: true,
        expiresAt: new Date(tokenRevokedAt),
        message:
          "Slack bot token has been revoked. Please reinstall the Slack app to generate a new token.",
      };
    }
    return { channel: "slack", isExpired: false };
  }
}
