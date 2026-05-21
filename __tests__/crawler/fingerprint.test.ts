import { describe, it, expect } from "vitest";
import { computeFingerprint, hasChanged } from "@/lib/services/crawler/fingerprint";

describe("computeFingerprint", () => {
  it("returns a 64-character hex string (SHA-256)", () => {
    const result = computeFingerprint("hello world");
    expect(result).toHaveLength(64);
    expect(result).toMatch(/^[0-9a-f]{64}$/);
  });

  it("produces the same hash for the same content", () => {
    const content = "some page content here";
    expect(computeFingerprint(content)).toBe(computeFingerprint(content));
  });

  it("produces different hashes for different content", () => {
    const hash1 = computeFingerprint("page version 1");
    const hash2 = computeFingerprint("page version 2");
    expect(hash1).not.toBe(hash2);
  });

  it("handles empty string", () => {
    const result = computeFingerprint("");
    expect(result).toHaveLength(64);
    expect(result).toMatch(/^[0-9a-f]{64}$/);
  });

  it("handles unicode content", () => {
    const result = computeFingerprint("日本語テスト 🚀");
    expect(result).toHaveLength(64);
    expect(result).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("hasChanged", () => {
  it("returns false when fingerprints match", () => {
    const fingerprint = computeFingerprint("same content");
    expect(hasChanged(fingerprint, fingerprint)).toBe(false);
  });

  it("returns true when fingerprints differ", () => {
    const oldFingerprint = computeFingerprint("old content");
    const newFingerprint = computeFingerprint("new content");
    expect(hasChanged(newFingerprint, oldFingerprint)).toBe(true);
  });

  it("returns true when stored fingerprint is null", () => {
    const newFingerprint = computeFingerprint("content");
    expect(hasChanged(newFingerprint, null)).toBe(true);
  });

  it("returns true when stored fingerprint is undefined", () => {
    const newFingerprint = computeFingerprint("content");
    expect(hasChanged(newFingerprint, undefined)).toBe(true);
  });

  it("returns true when stored fingerprint is empty string", () => {
    const newFingerprint = computeFingerprint("content");
    expect(hasChanged(newFingerprint, "")).toBe(true);
  });
});
