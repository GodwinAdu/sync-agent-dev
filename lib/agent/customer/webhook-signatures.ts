import { createHmac, timingSafeEqual } from "node:crypto";
import { decryptSecret } from "@/lib/crypto/secrets";

/** Checks that a message really comes from the channel's provider. */

const MAX_AGE_SECONDS = 5 * 60;

function same(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

const hmac = (algorithm: string, secret: string, data: string, encoding: "hex" | "base64") =>
  createHmac(algorithm, secret).update(data).digest(encoding);

function recent(timestamp: string): boolean {
  return /^\d+$/.test(timestamp) && Math.abs(Date.now() / 1000 - Number(timestamp)) <= MAX_AGE_SECONDS;
}

export function validMetaSignature(secret: string, body: string, signature: string): boolean {
  return same(signature, `sha256=${hmac("sha256", secret, body, "hex")}`);
}

export function validSlackSignature(secret: string, body: string, timestamp: string, signature: string): boolean {
  return recent(timestamp) && same(signature, `v0=${hmac("sha256", secret, `v0:${timestamp}:${body}`, "hex")}`);
}

export function validTwilioSignature(secret: string, url: string, params: Record<string, string>, signature: string): boolean {
  const data = Object.keys(params).sort().reduce((text, key) => text + key + params[key], url);
  return same(signature, hmac("sha1", secret, data, "base64"));
}

export function validEmailSignature(secret: string, body: string, timestamp: string, signature: string): boolean {
  return recent(timestamp) && same(signature, hmac("sha256", secret, `${timestamp}.${body}`, "hex"));
}

/**
 * Decide on a request given the secrets it may be signed with. Without any secret
 * there is nothing to check, which is only acceptable while developing.
 */
export function signedBy(secrets: (string | undefined | null)[], check: (secret: string) => boolean): boolean {
  const known = secrets.filter((s): s is string => Boolean(s)).map(decryptSecret);
  if (known.length === 0) {
    if (process.env.NODE_ENV === "development") return true;
    console.error("[Channels] Refused a message: no signing secret is configured for this channel");
    return false;
  }
  return known.some(check);
}

/** The credentials of a project's connected channel. */
export function channelCredentials(project: any, type: string): Record<string, string> {
  const channel = project.customerAgent?.channels?.find((c: any) => c.type === type && c.status === "connected");
  return channel?.credentials ?? {};
}
