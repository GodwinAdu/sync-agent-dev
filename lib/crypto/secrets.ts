import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

const PREFIX = "enc:v1:";

function key(): Buffer {
  const secret = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!secret) throw new Error("Set ENCRYPTION_KEY or JWT_SECRET to store credentials");
  return Buffer.from(hkdfSync("sha256", secret, "", "syncagent credentials", 32));
}

export function encryptSecret(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

/** Values saved before encryption was added are returned as they are. */
export function decryptSecret(value: string): string {
  if (!value.startsWith(PREFIX)) return value;
  const raw = Buffer.from(value.slice(PREFIX.length), "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12), { authTagLength: 16 });
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

// The rest (phone numbers, addresses, ids) is needed to find the project of a message
const SECRET_CREDENTIALS = new Set(["accessToken", "appSecret", "smtpPass", "authToken", "botToken", "signingSecret"]);

export function encryptCredentials(credentials: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(credentials).map(([name, value]) => [name, SECRET_CREDENTIALS.has(name) && value ? encryptSecret(value) : value])
  );
}
