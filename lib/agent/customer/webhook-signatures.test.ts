import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signedBy, validEmailSignature, validMetaSignature, validSlackSignature, validTwilioSignature } from "./webhook-signatures";
import { decryptSecret, encryptCredentials, encryptSecret } from "@/lib/crypto/secrets";

const now = () => String(Math.floor(Date.now() / 1000));

beforeEach(() => { vi.stubEnv("ENCRYPTION_KEY", "test-key"); vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("webhook signatures", () => {
  it("matches Twilio's published example", () => {
    const params = { CallSid: "CA1234567890ABCDE", Caller: "+12349013030", Digits: "1234", From: "+12349013030", To: "+18005551212" };
    const url = "https://mycompany.com/myapp.php?foo=1&bar=2";
    expect(validTwilioSignature("12345", url, params, "0/KCTR6DLpKmkAf8muzZqo1nDgQ=")).toBe(true);
    expect(validTwilioSignature("12345", url, { ...params, Digits: "9" }, "0/KCTR6DLpKmkAf8muzZqo1nDgQ=")).toBe(false);
  });

  it("matches Slack's published example, and refuses it once it is old", () => {
    const body = "token=xyzz0WbapA4vBCDEFasx0q6G&team_id=T1DC2JH3J&team_domain=testteamnow&channel_id=G8PSS9T3V&channel_name=foobar&user_id=U2CERLKJA&user_name=roadrunner&command=%2Fwebhook-collect&text=&response_url=https%3A%2F%2Fhooks.slack.com%2Fcommands%2FT1DC2JH3J%2F397700885554%2F96rGlfmibIGlgcZRskXaIFfN&trigger_id=398738663015.47445629121.803a0bc887a14d10d2c447fce8b6703c";
    const args = ["8f742231b10e8888abcd99yyyzzz85a5", body, "1531420618", "v0=a2114d57b48eac39b9ad189dd8316235a7b4a8d21a10bd27519666489c69b503"] as const;
    expect(validSlackSignature(...args)).toBe(false);
    vi.spyOn(Date, "now").mockReturnValue(1531420618_000);
    expect(validSlackSignature(...args)).toBe(true);
  });

  it("refuses wrong, missing and odd-length signatures without failing", () => {
    for (const signature of ["", "sha256=short", "é"]) {
      expect(validMetaSignature("s", "{}", signature)).toBe(false);
      expect(validEmailSignature("s", "{}", now(), signature)).toBe(false);
    }
    expect(validMetaSignature("s", "{}", `sha256=${createHmac("sha256", "s").update("{}").digest("hex")}`)).toBe(true);
  });

  it("refuses everything when no secret is set, except in development", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(signedBy([undefined, ""], () => true)).toBe(false);
    vi.stubEnv("NODE_ENV", "development");
    expect(signedBy([undefined], () => false)).toBe(true);
    expect(signedBy(["secret"], () => false)).toBe(false);
  });

  it("reads encrypted and older plain secrets", () => {
    const stored = encryptSecret("shh");
    expect(stored).not.toContain("shh");
    expect(decryptSecret("plain")).toBe("plain");
    expect(signedBy([stored], (secret) => secret === "shh")).toBe(true);
    expect(() => decryptSecret(stored.slice(0, -6) + "AAAAA=")).toThrow();
    expect(encryptCredentials({ phoneNumber: "+1", authToken: "t" })).toMatchObject({ phoneNumber: "+1", authToken: expect.stringMatching(/^enc:v1:/) });
  });
});
