import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

const PREFIX = "enc:v1:";
const CREDENTIALS = "syncagent credentials";

/** Each purpose has its own key, so text sealed for one can't be used for another. */
function key(purpose: string): Buffer {
  const secret = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!secret) throw new Error("Set ENCRYPTION_KEY or JWT_SECRET: SyncAgent encrypts credentials with it");
  return Buffer.from(hkdfSync("sha256", secret, "", purpose, 32));
}

export function seal(text: string, purpose: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(purpose), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

/** Throws when the text was changed, or sealed with another key or for another purpose. */
export function unseal(sealed: string, purpose: string): string {
  const raw = Buffer.from(sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(purpose), raw.subarray(0, 12), { authTagLength: 16 });
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

export function encryptSecret(text: string): string {
  return PREFIX + seal(text, CREDENTIALS);
}

/** Values saved before encryption was added are returned as they are. */
export function decryptSecret(value: string): string {
  return value.startsWith(PREFIX) ? unseal(value.slice(PREFIX.length), CREDENTIALS) : value;
}

// The rest (phone numbers, addresses, ids) is needed to find the project of a message
const SECRET_CREDENTIALS = new Set(["accessToken", "appSecret", "smtpPass", "authToken", "botToken", "signingSecret"]);

export function encryptCredentials(credentials: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(credentials).map(([name, value]) => [name, SECRET_CREDENTIALS.has(name) && value ? encryptSecret(value) : value])
  );
}
