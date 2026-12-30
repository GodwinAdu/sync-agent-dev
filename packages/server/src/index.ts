/**
 * @syncagent/server
 *
 * A request handler for your own backend. The browser talks to it, and it talks to
 * SyncAgent: it adds the API key, the connection string and each user's limits, so
 * the browser never sees the first two and can't change the last.
 */

export type Operation = "read" | "create" | "update" | "delete";

/** What a user may do with the database agent. */
export interface DatabaseAccess {
  /**
   * Added to every query and write, so the user only reaches matching records:
   * `{ orgId: user.orgId }`. To give access to everything, say so with `null`.
   */
  filter: Record<string, unknown> | null;
  /** Default: `["read"]`. */
  operations?: Operation[];
  /** Ask the user before every change. Default: true. */
  confirmWrites?: boolean;
  /** Fields whose values are hidden. Default: password, token and secret. */
  sensitiveFields?: string[];
  maxResults?: number;
}

/** What a user may do with the support agent. */
export interface SupportAccess {
  /** Your id for this customer. Leave it out for a visitor who isn't signed in. */
  externalUserId?: string;
  /** Limits the support agent's database lookups. Without it: `{ userId: externalUserId }`. */
  filter?: Record<string, unknown>;
  /** Saved with the conversation, for your support team. */
  metadata?: Record<string, unknown>;
}

/** An agent that isn't listed isn't available to this user. */
export interface Access {
  database?: DatabaseAccess;
  support?: SupportAccess;
}

export interface SyncAgentHandlerOptions {
  /** Where SyncAgent runs, such as `https://syncagent.example.com`. It receives your connection string. */
  baseUrl: string;
  /** Your SyncAgent API key. */
  apiKey: string;
  /** Your database. Leave it out when the agents only use custom tools or the knowledge base. */
  connectionString?: string;
  /**
   * Decides what the person behind a request may do. Look them up from your own
   * session, never from the request body. Return null to refuse.
   */
  authorize(request: Request): Access | null | Promise<Access | null>;
}

const MAX_BODY_BYTES = 10 * 1024 * 1024;
const PASSED_HEADERS = ["content-type", "x-conversation-id", "x-escalated", "x-flow-active"];

// The only fields a browser may set. Limits aren't among them.
const CHAT_FIELDS = ["messages", "clientTools", "toolsOnly", "context", "systemInstruction", "language", "maxResults", "continuation"];
const RATE_FIELDS = ["rating"];
const UPDATES_FIELDS = ["after"];
const SUPPORT_FIELDS = ["message", "conversationId", "history"];

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function pick(body: Record<string, unknown>, fields: string[]): Record<string, unknown> {
  return Object.fromEntries(fields.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));
}

/** JSON drops undefined, which would turn `{ orgId: undefined }` into "everyone's records". */
function checkedFilter(filter: Record<string, unknown> | null | undefined, name: string): Record<string, unknown> {
  if (filter === undefined) {
    throw new Error(`@syncagent/server: authorize() must return ${name}. Use null to give access to every record.`);
  }
  const entries = Object.entries(filter ?? {});
  const missing = entries.find(([, value]) => value === undefined);
  if (missing) throw new Error(`@syncagent/server: "${missing[0]}" in ${name} is undefined`);
  if (filter && entries.length === 0) throw new Error(`@syncagent/server: ${name} is empty. Use null to give access to every record.`);
  return filter ?? {};
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) throw new HttpError(413, "The request is too large");
  try {
    const body = JSON.parse(text);
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch {}
  throw new HttpError(400, "The request body must be a JSON object");
}

function supportIdentity(access: SupportAccess, body: Record<string, unknown>): string | undefined {
  if (access.externalUserId) return String(access.externalUserId);
  // A visitor's own id, made up in the browser. The prefix keeps it from being a customer's.
  const guest = body.externalUserId;
  return typeof guest === "string" && /^guest_[\w-]{1,64}$/.test(guest) ? guest : undefined;
}

/**
 * Create the handler. Mount it on a catch-all route and give its URL to the SDK
 * as `endpoint`.
 *
 * @example
 * // app/api/syncagent/[...path]/route.ts
 * export const POST = createSyncAgentHandler({
 *   baseUrl: process.env.SYNCAGENT_URL!,
 *   apiKey: process.env.SYNCAGENT_KEY!,
 *   connectionString: process.env.DATABASE_URL!,
 *   async authorize(request) {
 *     const user = await getUser(request);
 *     if (!user) return null;
 *     return {
 *       database: { filter: { orgId: user.orgId }, operations: ["read"] },
 *       support: { externalUserId: user.id },
 *     };
 *   },
 * });
 */
export function createSyncAgentHandler(options: SyncAgentHandlerOptions): (request: Request) => Promise<Response> {
  if (!options.baseUrl) throw new Error("@syncagent/server: baseUrl is required, the address where SyncAgent runs");
  if (!options.apiKey) throw new Error("@syncagent/server: apiKey is required");
  if (typeof options.authorize !== "function") throw new Error("@syncagent/server: authorize is required");
  const baseUrl = options.baseUrl.replace(/\/$/, "");
  const secrets = options.connectionString ? { connectionString: options.connectionString } : {};

  async function forward(request: Request): Promise<Response> {
    if (request.method !== "POST") throw new HttpError(405, "Use POST");
    // Other sites can send a form with the user's cookies, but not JSON
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
      throw new HttpError(415, "Send JSON");
    }

    const { pathname } = new URL(request.url);
    const conversation = pathname.match(/\/conversations\/([\w-]+)\/(rate|updates)\/?$/);
    const agent = conversation || /\/customer-chat(\/stream)?\/?$/.test(pathname) ? "support" : /\/chat\/?$/.test(pathname) ? "database" : null;
    if (!agent) throw new HttpError(404, "Not found");

    // authorize() gets a copy, so it may read the body too
    const access = await options.authorize(request.clone());
    if (!access) throw new HttpError(401, "Sign in to use the assistant");
    const body = await readBody(request);

    let path: string;
    let payload: Record<string, unknown>;
    if (agent === "database") {
      const { database } = access;
      if (!database) throw new HttpError(403, "You can't use this assistant");
      const filter = checkedFilter(database.filter, "database.filter");
      path = "chat";
      payload = {
        ...pick(body, CHAT_FIELDS),
        ...secrets,
        filter,
        operations: database.operations ?? ["read"],
        confirmWrites: database.confirmWrites ?? true,
        ...(database.sensitiveFields && { sensitiveFields: database.sensitiveFields }),
        ...(database.maxResults && { maxResults: database.maxResults }),
      };
    } else {
      const { support } = access;
      if (!support) throw new HttpError(403, "You can't use this assistant");
      const externalUserId = supportIdentity(support, body);
      if (conversation) {
        const [, id, action] = conversation;
        if (!externalUserId) throw new HttpError(403, "This isn't your conversation");
        path = `conversations/${id}/${action}`;
        payload = { ...pick(body, action === "rate" ? RATE_FIELDS : UPDATES_FIELDS), externalUserId };
      } else {
        const given = body.metadata && typeof body.metadata === "object" ? (body.metadata as Record<string, unknown>) : {};
        path = /\/stream\/?$/.test(pathname) ? "customer-chat/stream" : "customer-chat";
        payload = {
          ...pick(body, SUPPORT_FIELDS),
          ...secrets,
          ...(externalUserId && { externalUserId }),
          ...(support.filter && { filter: checkedFilter(support.filter, "support.filter") }),
          metadata: { ...given, ...support.metadata },
        };
      }
    }

    const response = await fetch(`${baseUrl}/api/v1/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${options.apiKey}` },
      body: JSON.stringify(payload),
      signal: request.signal,
    });
    const headers = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    for (const name of PASSED_HEADERS) {
      const value = response.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(response.body, { status: response.status, headers });
  }

  return async (request) => {
    try {
      return await forward(request);
    } catch (error: any) {
      if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status });
      if (error?.name === "AbortError") return new Response(null, { status: 499 });
      // The details may name your database or users, so they stay in your logs
      console.error("[SyncAgent]", error);
      return Response.json({ error: "The assistant is unavailable right now" }, { status: 500 });
    }
  };
}

/**
 * The same handler for Express, Fastify's raw requests and node:http.
 *
 * @example
 * app.use("/api/syncagent", toNodeHandler(createSyncAgentHandler({ ... })));
 */
export function toNodeHandler(handler: (request: Request) => Promise<Response>) {
  return async (req: any, res: any): Promise<void> => {
    const aborted = new AbortController();
    res.on("close", () => { if (!res.writableEnded) aborted.abort(); });

    let body: BodyInit | undefined;
    if (req.method !== "GET" && req.method !== "HEAD") {
      if (req.body !== undefined && !(req.body instanceof Uint8Array) && typeof req.body === "object") {
        body = JSON.stringify(req.body); // already parsed by express.json()
      } else {
        const chunks: Uint8Array[] = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > MAX_BODY_BYTES) { res.statusCode = 413; res.end(); return; }
          chunks.push(chunk);
        }
        const all = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.length; }
        body = all;
      }
    }

    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers as Record<string, string | string[] | undefined>)) {
      if (value !== undefined && name !== "content-length") headers.set(name, Array.isArray(value) ? value.join(", ") : value);
    }
    const url = new URL(req.originalUrl || req.url, "http://localhost");
    const response = await handler(new Request(url, { method: req.method, headers, body, signal: aborted.signal }));

    res.statusCode = response.status;
    response.headers.forEach((value: string, name: string) => res.setHeader(name, value));
    try {
      if (response.body) for await (const chunk of response.body as any) res.write(chunk);
    } catch {
      // The browser left, or SyncAgent stopped: end what was sent
    }
    res.end();
  };
}
