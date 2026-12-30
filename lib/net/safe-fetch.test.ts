import { afterEach, describe, expect, it, vi } from "vitest";
import { createServer } from "node:http";

vi.unmock("@/lib/net/safe-fetch");
import { isPrivateAddress, readLimited, safeFetch } from "@/lib/net/safe-fetch";

afterEach(() => { vi.unstubAllEnvs(); });

async function withServer(run: (port: number) => Promise<void>) {
  let hits = 0;
  const server = createServer((_req, res) => { hits++; res.end("secret"); });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await run((server.address() as any).port);
  } finally {
    server.closeAllConnections();
    server.close();
  }
  return hits;
}

const reason = (promise: Promise<unknown>) => promise.then(() => "connected", (e) => String(e.cause?.message ?? e.message));

describe("safeFetch", () => {
  it("knows private addresses in every notation", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.31.0.1", "192.168.1.1", "169.254.169.254", "0.0.0.0", "100.100.0.1",
      "::1", "::", "[::1]", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "64:ff9b::7f00:1", "not-an-ip"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ["8.8.8.8", "172.32.0.1", "1.1.1.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"]) {
      expect(isPrivateAddress(ip), ip).toBe(false);
    }
  });

  it("doesn't reach this machine by name, by address or by a disguised address", async () => {
    const hits = await withServer(async (port) => {
      for (const host of ["localhost", "127.0.0.1", "[::ffff:127.0.0.1]", "2130706433", "0x7f.1"]) {
        expect(await reason(safeFetch(`http://${host}:${port}/`)), host).toMatch(/private or internal/);
      }
    });
    expect(hits).toBe(0);
    await expect(safeFetch("file:///etc/passwd")).rejects.toThrow(/http/);
  });

  it("reaches private addresses when the host allows it", async () => {
    vi.stubEnv("ALLOW_PRIVATE_NETWORK", "true");
    const hits = await withServer(async (port) => {
      expect(await (await safeFetch(`http://localhost:${port}/`)).text()).toBe("secret");
    });
    expect(hits).toBe(1);
  });

  it("stops reading a body that is too large", async () => {
    await expect(readLimited(new Response("x".repeat(100)), 10)).rejects.toThrow(/larger/);
    expect((await readLimited(new Response("hello"), 10)).toString()).toBe("hello");
  });
});
