import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  ChannelManager,
  WhatsAppValidator,
  EmailValidator,
  SmsValidator,
  SlackValidator,
  ICredentialValidator,
  ValidationResult,
  CredentialExpiryInfo,
} from "./channel-manager";
import { IChannelConfig } from "@/lib/models/project";

const verify = vi.hoisted(() => vi.fn());
vi.mock("./channel-senders", () => {
  const sender = { send: vi.fn(), verify };
  return { channelSenders: { whatsapp: sender, email: sender, sms: sender, slack: sender } };
});
beforeEach(() => {
  verify.mockReset().mockResolvedValue(undefined);
  vi.stubEnv("EMAIL_INBOUND_DOMAIN", "in.example.com");
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("ChannelManager", () => {
  let manager: ChannelManager;

  beforeEach(() => {
    // Use default validators for most tests
    manager = new ChannelManager();
  });

  describe("validateAndActivate()", () => {
    it("should activate a channel on successful validation", async () => {
      const channelConfig: IChannelConfig = {
        type: "whatsapp",
        status: "disconnected",
        credentials: {
          phoneNumberId: "123456789",
          accessToken: "EAABwzLixnjYBO1234567890abcdef",
          businessAccountId: "987654321",
        },
        activatedAt: null,
        lastError: null,
      };

      const result = await manager.validateAndActivate(channelConfig);

      expect(result.status).toBe("connected");
      expect(result.activatedAt).toBeInstanceOf(Date);
      expect(result.lastError).toBeNull();
    });

    it("should reject a channel on validation failure", async () => {
      const channelConfig: IChannelConfig = {
        type: "whatsapp",
        status: "disconnected",
        credentials: {
          phoneNumberId: "123456789",
          // Missing accessToken and businessAccountId
        },
        activatedAt: null,
        lastError: null,
      };

      const result = await manager.validateAndActivate(channelConfig);

      expect(result.status).toBe("disconnected");
      expect(result.activatedAt).toBeNull();
      expect(result.lastError).toContain("Missing required WhatsApp credentials");
    });

    it("should timeout after 30 seconds", async () => {
      // Create a validator that never resolves
      const slowValidator: ICredentialValidator = {
        validate: () => new Promise(() => {}), // Never resolves
        checkExpiry: () => ({ channel: "whatsapp", isExpired: false }),
      };

      const customManager = new ChannelManager({ whatsapp: slowValidator });

      const channelConfig: IChannelConfig = {
        type: "whatsapp",
        status: "disconnected",
        credentials: { phoneNumberId: "123", accessToken: "token", businessAccountId: "biz" },
        activatedAt: null,
        lastError: null,
      };

      // Use fake timers to avoid waiting 30 seconds
      vi.useFakeTimers();
      const promise = customManager.validateAndActivate(channelConfig);
      vi.advanceTimersByTime(30_000);
      const result = await promise;
      vi.useRealTimers();

      expect(result.status).toBe("disconnected");
      expect(result.lastError).toContain("timed out");
    });

    it("should generate inbound email address for email channel on success", async () => {
      const channelConfig: IChannelConfig = {
        type: "email",
        status: "disconnected",
        credentials: {
          smtpHost: "smtp.example.com",
          smtpPort: "587",
          smtpUser: "user@example.com",
          smtpPass: "password123",
        },
        activatedAt: null,
        lastError: null,
      };

      const result = await manager.validateAndActivate(channelConfig);

      expect(result.status).toBe("connected");
      expect(result.credentials.inboundAddress).toBeDefined();
      expect(result.credentials.inboundAddress).toMatch(
        /^support-[a-z0-9_-]+@in\.example\.com$/
      );
    });

    it("should not overwrite existing inbound email address", async () => {
      const channelConfig: IChannelConfig = {
        type: "email",
        status: "disconnected",
        credentials: {
          smtpHost: "smtp.example.com",
          smtpPort: "587",
          smtpUser: "user@example.com",
          smtpPass: "password123",
          inboundAddress: "support-existing@inbound.syncagent.io",
        },
        activatedAt: null,
        lastError: null,
      };

      const result = await manager.validateAndActivate(channelConfig);

      expect(result.status).toBe("connected");
      expect(result.credentials.inboundAddress).toBe("support-existing@inbound.syncagent.io");
    });

    it("asks for an address when none can be made", async () => {
      vi.stubEnv("EMAIL_INBOUND_DOMAIN", "");
      const credentials: Record<string, string> = { smtpHost: "smtp.example.com", smtpPort: "587", smtpUser: "u", smtpPass: "p" };
      const config: IChannelConfig = { type: "email", status: "disconnected", credentials, activatedAt: null, lastError: null };
      expect((await manager.validateAndActivate(config)).lastError).toContain("EMAIL_INBOUND_DOMAIN");
      credentials.inboundAddress = " Help@Example.com ";
      expect((await manager.validateAndActivate(config)).credentials.inboundAddress).toBe("help@example.com");
    });

    it("asks the provider, and keeps what it answers", async () => {
      const config: IChannelConfig = {
        type: "slack", status: "disconnected", activatedAt: null, lastError: null,
        credentials: { botToken: "xoxb-1", signingSecret: "s" },
      };
      verify.mockResolvedValue({ teamId: "T1" });
      expect(await manager.validateAndActivate(config)).toMatchObject({ status: "connected", credentials: { botToken: "xoxb-1", teamId: "T1" } });
      verify.mockRejectedValue(new Error("invalid_auth"));
      expect(await manager.validateAndActivate(config)).toMatchObject({ status: "disconnected", lastError: "Slack validation failed: invalid_auth" });
    });

    it("should return error for unsupported channel type with no validator", async () => {
      const customManager = new ChannelManager({});

      const channelConfig: IChannelConfig = {
        type: "whatsapp",
        status: "disconnected",
        credentials: {},
        activatedAt: null,
        lastError: null,
      };

      const result = await customManager.validateAndActivate(channelConfig);

      expect(result.status).toBe("disconnected");
      expect(result.lastError).toContain("No validator available");
    });

    it("should handle validator throwing an exception", async () => {
      const throwingValidator: ICredentialValidator = {
        validate: () => Promise.reject(new Error("Network error")),
        checkExpiry: () => ({ channel: "whatsapp", isExpired: false }),
      };

      const customManager = new ChannelManager({ whatsapp: throwingValidator });

      const channelConfig: IChannelConfig = {
        type: "whatsapp",
        status: "disconnected",
        credentials: { phoneNumberId: "123", accessToken: "token_long_enough_here", businessAccountId: "biz" },
        activatedAt: null,
        lastError: null,
      };

      const result = await customManager.validateAndActivate(channelConfig);

      expect(result.status).toBe("disconnected");
      expect(result.lastError).toBe("Network error");
    });
  });

  describe("disconnect()", () => {
    it("should disconnect a channel and clear credentials", () => {
      const channelConfig: IChannelConfig = {
        type: "slack",
        status: "connected",
        credentials: { botToken: "xoxb-123", signingSecret: "secret" },
        activatedAt: new Date(),
        lastError: null,
      };

      const result = manager.disconnect(channelConfig);

      expect(result.status).toBe("disconnected");
      expect(result.credentials).toEqual({});
      expect(result.activatedAt).toBeNull();
      expect(result.lastError).toBeNull();
    });
  });

  describe("checkCredentialExpiry()", () => {
    it("should detect expired WhatsApp token", () => {
      const channelConfig: IChannelConfig = {
        type: "whatsapp",
        status: "connected",
        credentials: {
          phoneNumberId: "123",
          accessToken: "token",
          businessAccountId: "biz",
          tokenExpiresAt: "2020-01-01T00:00:00Z", // Past date
        },
        activatedAt: new Date(),
        lastError: null,
      };

      const result = manager.checkCredentialExpiry(channelConfig);

      expect(result.isExpired).toBe(true);
      expect(result.channel).toBe("whatsapp");
      expect(result.message).toContain("expired");
    });

    it("should report non-expired for valid WhatsApp token", () => {
      const futureDate = new Date(Date.now() + 86400000 * 30).toISOString(); // 30 days from now
      const channelConfig: IChannelConfig = {
        type: "whatsapp",
        status: "connected",
        credentials: {
          phoneNumberId: "123",
          accessToken: "token",
          businessAccountId: "biz",
          tokenExpiresAt: futureDate,
        },
        activatedAt: new Date(),
        lastError: null,
      };

      const result = manager.checkCredentialExpiry(channelConfig);

      expect(result.isExpired).toBe(false);
    });

    it("should detect revoked Slack token", () => {
      const channelConfig: IChannelConfig = {
        type: "slack",
        status: "connected",
        credentials: {
          botToken: "xoxb-123",
          signingSecret: "secret",
          tokenRevokedAt: "2024-01-01T00:00:00Z",
        },
        activatedAt: new Date(),
        lastError: null,
      };

      const result = manager.checkCredentialExpiry(channelConfig);

      expect(result.isExpired).toBe(true);
      expect(result.message).toContain("revoked");
    });

    it("should report non-expired for email (no expiry concept)", () => {
      const channelConfig: IChannelConfig = {
        type: "email",
        status: "connected",
        credentials: {
          smtpHost: "smtp.example.com",
          smtpPort: "587",
          smtpUser: "user",
          smtpPass: "pass",
        },
        activatedAt: new Date(),
        lastError: null,
      };

      const result = manager.checkCredentialExpiry(channelConfig);

      expect(result.isExpired).toBe(false);
    });
  });

  describe("detectExpiringCredentials()", () => {
    it("should return notifications for expired channels", () => {
      const channels: IChannelConfig[] = [
        {
          type: "whatsapp",
          status: "connected",
          credentials: {
            phoneNumberId: "123",
            accessToken: "token",
            businessAccountId: "biz",
            tokenExpiresAt: "2020-01-01T00:00:00Z",
          },
          activatedAt: new Date(),
          lastError: null,
        },
        {
          type: "email",
          status: "connected",
          credentials: { smtpHost: "smtp.example.com", smtpPort: "587", smtpUser: "u", smtpPass: "p" },
          activatedAt: new Date(),
          lastError: null,
        },
      ];

      const notifications = manager.detectExpiringCredentials(channels, "proj-1");

      expect(notifications).toHaveLength(1);
      expect(notifications[0].channelType).toBe("whatsapp");
      expect(notifications[0].projectId).toBe("proj-1");
      expect(notifications[0].message).toContain("expired");
    });

    it("should skip disconnected channels", () => {
      const channels: IChannelConfig[] = [
        {
          type: "whatsapp",
          status: "disconnected",
          credentials: { tokenExpiresAt: "2020-01-01T00:00:00Z" },
          activatedAt: null,
          lastError: null,
        },
      ];

      const notifications = manager.detectExpiringCredentials(channels, "proj-1");

      expect(notifications).toHaveLength(0);
    });

    it("should return empty array when no channels are expired", () => {
      const futureDate = new Date(Date.now() + 86400000 * 30).toISOString();
      const channels: IChannelConfig[] = [
        {
          type: "whatsapp",
          status: "connected",
          credentials: {
            phoneNumberId: "123",
            accessToken: "token",
            businessAccountId: "biz",
            tokenExpiresAt: futureDate,
          },
          activatedAt: new Date(),
          lastError: null,
        },
      ];

      const notifications = manager.detectExpiringCredentials(channels, "proj-1");

      expect(notifications).toHaveLength(0);
    });
  });

  describe("generateInboundEmailAddress()", () => {
    it("should generate a unique email address", () => {
      const addr1 = manager.generateInboundEmailAddress();
      const addr2 = manager.generateInboundEmailAddress();

      expect(addr1).not.toBe(addr2);
      expect(addr1).toMatch(/^support-[a-z0-9_-]+@in\.example\.com$/);
      expect(addr2).toMatch(/^support-[a-z0-9_-]+@in\.example\.com$/);
    });
  });
});

describe("WhatsAppValidator", () => {
  let validator: WhatsAppValidator;

  beforeEach(() => {
    validator = new WhatsAppValidator();
  });

  it("should reject missing credentials", async () => {
    const result = await validator.validate({});
    expect(result.success).toBe(false);
    expect(result.error).toContain("Missing required WhatsApp credentials");
  });

  it("should reject short access token", async () => {
    const result = await validator.validate({
      phoneNumberId: "123",
      accessToken: "short",
      businessAccountId: "biz",
    });
    expect(result.success).toBe(false);
    expect(result.error).toContain("too short");
  });

  it("should succeed with valid credentials", async () => {
    const result = await validator.validate({
      phoneNumberId: "123456789",
      accessToken: "EAABwzLixnjYBO1234567890abcdef",
      businessAccountId: "987654321",
    });
    expect(result.success).toBe(true);
  });
});

describe("EmailValidator", () => {
  let validator: EmailValidator;

  beforeEach(() => {
    validator = new EmailValidator();
  });

  it("should reject missing credentials", async () => {
    const result = await validator.validate({});
    expect(result.success).toBe(false);
    expect(result.error).toContain("Missing required email credentials");
  });

  it("should reject invalid port", async () => {
    const result = await validator.validate({
      smtpHost: "smtp.example.com",
      smtpPort: "99999",
      smtpUser: "user",
      smtpPass: "pass",
    });
    expect(result.success).toBe(false);
    expect(result.error).toContain("Invalid SMTP port");
  });

  it("should reject invalid host format", async () => {
    const result = await validator.validate({
      smtpHost: "localhost",
      smtpPort: "587",
      smtpUser: "user",
      smtpPass: "pass",
    });
    expect(result.success).toBe(false);
    expect(result.error).toContain("Invalid SMTP host format");
  });

  it("should succeed with valid credentials", async () => {
    const result = await validator.validate({
      smtpHost: "smtp.gmail.com",
      smtpPort: "587",
      smtpUser: "user@gmail.com",
      smtpPass: "app-password",
    });
    expect(result.success).toBe(true);
  });
});

describe("SmsValidator", () => {
  let validator: SmsValidator;

  beforeEach(() => {
    validator = new SmsValidator();
  });

  it("should reject missing credentials", async () => {
    const result = await validator.validate({});
    expect(result.success).toBe(false);
    expect(result.error).toContain("Missing required SMS credentials");
  });

  it("should reject invalid Account SID format", async () => {
    const result = await validator.validate({
      accountSid: "INVALID_SID",
      authToken: "token123",
      phoneNumber: "+15551234567",
    });
    expect(result.success).toBe(false);
    expect(result.error).toContain("Invalid Account SID format");
  });

  it("should reject invalid phone number format", async () => {
    const result = await validator.validate({
      accountSid: "AC" + "a".repeat(32),
      authToken: "token123",
      phoneNumber: "5551234567", // Missing + prefix
    });
    expect(result.success).toBe(false);
    expect(result.error).toContain("Invalid phone number format");
  });

  it("should succeed with valid credentials", async () => {
    const result = await validator.validate({
      accountSid: "AC" + "a".repeat(32),
      authToken: "auth_token_value",
      phoneNumber: "+15551234567",
    });
    expect(result.success).toBe(true);
  });
});

describe("SlackValidator", () => {
  let validator: SlackValidator;

  beforeEach(() => {
    validator = new SlackValidator();
  });

  it("should reject missing credentials", async () => {
    const result = await validator.validate({});
    expect(result.success).toBe(false);
    expect(result.error).toContain("Missing required Slack credentials");
  });

  it("should reject invalid bot token format", async () => {
    const result = await validator.validate({
      botToken: "invalid-token",
      signingSecret: "secret123",
    });
    expect(result.success).toBe(false);
    expect(result.error).toContain("must start with 'xoxb-'");
  });

  it("should succeed with valid credentials", async () => {
    const result = await validator.validate({
      botToken: "xoxb-123456789-abcdefgh",
      signingSecret: "signing_secret_value",
    });
    expect(result.success).toBe(true);
  });
});
