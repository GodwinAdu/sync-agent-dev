import { lookup } from "node:dns";
import { lookup as lookupAsync } from "node:dns/promises";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { Agent, buildConnector, fetch as undiciFetch } from "undici";

/**
 * fetch() for addresses that come from users: attachments, crawled sites, webhooks.
 *
 * It refuses private and internal addresses, so that nobody can use this server to
 * reach its own network or the cloud's metadata service. The check is made when the
 * connection opens, on the address actually used, so redirects and names that change
 * their answer are covered too.
 *
 * Set ALLOW_PRIVATE_NETWORK=true when you host SyncAgent yourself and need it to
 * reach services on your own network.
 */

const blocked = new BlockList();
for (const [network, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(network, bits, "ipv4");
}
for (const [network, bits] of [
  ["::", 127], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["2002::", 16], ["2001::", 32], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
] as const) {
  blocked.addSubnet(network, bits, "ipv6");
}

export function isPrivateAddress(address: string): boolean {
  const ip = address.replace(/^\[|\]$/g, "").split("%")[0];
  const family = isIP(ip);
  // BlockList also applies the IPv4 rules to IPv4 addresses written as IPv6
  return family === 0 || blocked.check(ip, family === 4 ? "ipv4" : "ipv6");
}

const allowPrivate = () => process.env.ALLOW_PRIVATE_NETWORK === "true";

function refuse(host: string): Error {
  return new Error(`Refused to connect to ${host}: it is a private or internal address`);
}

const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    const usable = allowPrivate() ? addresses : addresses.filter((a) => !isPrivateAddress(a.address));
    if (usable.length === 0) return callback(refuse(hostname), "", 0);
    if (options.all) return (callback as any)(null, usable);
    callback(null, usable[0].address, usable[0].family);
  });
};

/** The address of a host that isn't private, for connections other than fetch(). */
export async function resolvePublicHost(host: string): Promise<string> {
  const addresses = await lookupAsync(host.replace(/^\[|\]$/g, ""), { all: true });
  const usable = allowPrivate() ? addresses : addresses.filter((a) => !isPrivateAddress(a.address));
  if (usable.length === 0) throw refuse(host);
  return usable[0].address;
}

const connect = buildConnector({ lookup: publicLookup, timeout: 10_000 } as buildConnector.BuildOptions);
const agent = new Agent({
  connect(options, callback) {
    // An address written as an IP is never looked up
    const host = options.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && !allowPrivate() && isPrivateAddress(host)) return callback(refuse(host), null);
    connect(options, callback);
  },
});

export const safeFetch = ((input: string | URL, init: RequestInit = {}) => {
  const url = new URL(input);
  if (url.protocol !== "https:" && url.protocol !== "http:") return Promise.reject(new Error("Only http and https addresses are allowed"));
  return undiciFetch(url, { signal: AbortSignal.timeout(30_000), ...init, dispatcher: agent } as any);
}) as unknown as typeof fetch;

/** Read a body, and stop as soon as it is larger than allowed. */
export async function readLimited(response: Response, maxBytes: number): Promise<Buffer> {
  const tooLarge = () => new Error(`The file is larger than ${Math.round(maxBytes / 1024 / 1024)} MB`);
  if (Number(response.headers.get("content-length")) > maxBytes) {
    await response.body?.cancel();
    throw tooLarge();
  }
  if (!response.body) return Buffer.from(await response.arrayBuffer());
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > maxBytes) throw tooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
