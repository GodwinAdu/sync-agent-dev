/** npm run example: SyncAgent with a small shop database, and a page that uses it. */
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
// In your own app: import { ... } from "@syncagent/server"
import { createSyncAgentHandler, toNodeHandler } from "../../packages/server/src/index";
import { page } from "./page";
import { createShop } from "./shop";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const PAGE = Number(process.env.EXAMPLE_PORT) || 3200;
const APP = PAGE + 1;
const AGENTS = PAGE + 2;
// Not MONGODB_URI: the example must never write into the database of a real installation
const MONGO = process.env.EXAMPLE_MONGODB_URI || "mongodb://127.0.0.1:27018";
const DATA = join(here, "data");
const SHOP = join(DATA, "shop.db");

/** The people who can use the shop's page. A real app reads this from its own session. */
const USERS = { ama: { name: "Ama", shopId: 1 }, kofi: { name: "Kofi", shopId: 2 } } as const;
const userOf = (cookie: string | null | undefined) => (/(?:^|;\s*)user=kofi(?:;|$)/.test(cookie ?? "") ? "kofi" : "ama");

const connects = () =>
  mongoose.connect(MONGO, { dbName: "SyncAgent", serverSelectionTimeoutMS: 3000 }).then(() => true, () => false);

async function connectMongo() {
  if (await connects()) return;
  if (!process.env.EXAMPLE_MONGODB_URI) {
    console.log("Starting MongoDB with Docker (the first time, this downloads it)...");
    const docker = spawnSync("docker", ["compose", "-p", "syncagent-example", "up", "-d", "--wait"], { cwd: here, stdio: "inherit" });
    if (docker.status === 0 && (await connects())) return;
  }
  console.error("\nThe example needs MongoDB. Start Docker, or set EXAMPLE_MONGODB_URI to a MongoDB you can use for testing.\n");
  process.exit(1);
}

/** What you would otherwise do in the dashboard: an account, a project and an API key. */
async function createProject() {
  const [{ default: User }, { default: Project }] = await Promise.all([import("../../lib/models/user"), import("../../lib/models/project")]);
  const password = randomBytes(9).toString("base64url");
  const apiKey = `sa_${randomBytes(24).toString("hex")}`;
  const user = await User.findOneAndUpdate(
    { email: "demo@example.com" },
    { $set: { name: "Demo", password: await bcrypt.hash(password, 10) } },
    { upsert: true, returnDocument: "after" }
  );
  await Project.findOneAndUpdate(
    { userId: user._id, name: "Example shop" },
    {
      $set: {
        dbType: "sqlite",
        isActive: true,
        allowedOperations: ["read", "create", "update"],
        apiKeys: [{ key: await bcrypt.hash(apiKey, 10), prefix: apiKey.slice(0, 12), name: "example" }],
        "customerAgent.enabled": true,
        "customerAgent.persona": { name: "Shop helper", welcomeMessage: "Hello! How can I help?", toneDirective: "Friendly and short" },
        "customerAgent.escalation": { rules: [{ id: "person", name: "Asks for a person", type: "manual_request", config: {}, priority: 1, isActive: true }] },
      },
    },
    { upsert: true, setDefaultsOnInsert: true }
  );
  return { apiKey, password };
}

mkdirSync(DATA, { recursive: true });
createShop(SHOP);
await connectMongo();
const { apiKey, password } = await createProject();
await mongoose.disconnect();

const secret = randomBytes(32).toString("base64");
const kernova = join(dirname(createRequire(import.meta.url).resolve("@kernova/cli/package.json")), "dist/bin.js");
const syncagent = spawn(process.execPath, [kernova, "dev", "--port", String(APP), "--agent-port", String(AGENTS)], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    MONGODB_URI: MONGO,
    JWT_SECRET: secret,
    ENCRYPTION_KEY: secret,
    NEXT_PUBLIC_APP_URL: `http://localhost:${APP}`,
    KERNOVA_URL: `http://localhost:${AGENTS}`,
    KERNOVA_DATA_DIR: DATA,
    // Leave out the mail and Pusher accounts of a real installation
    SMTP_HOST: "",
    SMTP_USER: "",
    PUSHER_APP_ID: "",
    PUSHER_SECRET: "",
    NEXT_PUBLIC_PUSHER_KEY: "",
  },
});
syncagent.on("exit", (code) => process.exit(code ?? 0));
// Ctrl+C reaches SyncAgent too. Wait until it has stopped its own programs
process.on("SIGINT", () => {});
process.on("SIGTERM", () => syncagent.kill("SIGTERM"));

const agent = toNodeHandler(
  createSyncAgentHandler({
    baseUrl: `http://localhost:${APP}`,
    apiKey,
    connectionString: `file:${SHOP}`,
    authorize(request) {
      const id = userOf(request.headers.get("cookie"));
      return {
        // Each person only reaches their own shop, whatever they ask
        database: { filter: { shop_id: USERS[id].shopId }, operations: ["read", "create", "update"] },
        support: { externalUserId: id, filter: { shop_id: USERS[id].shopId } },
      };
    },
  })
);

/** Kernova reads the same two files. The keyless free models are too small for a whole database structure. */
function hasModel() {
  const files = [".env", ".env.local"].map((name) => join(root, name)).filter((file) => existsSync(file));
  const env = Object.assign({}, ...files.map((file) => parseEnv(readFileSync(file, "utf8"))), process.env);
  return ["SYNCAGENT_MODEL", "OPENAI_API_KEY", "GROQ_API_KEY", "GEMINI_API_KEY"].some((name) => env[name]);
}

createServer((req, res) => {
  if (req.url?.startsWith("/api/syncagent/")) return void agent(req, res);
  const url = new URL(req.url ?? "/", "http://localhost");
  const chosen = url.searchParams.get("user");
  if (chosen) {
    res.writeHead(303, { "Set-Cookie": `user=${chosen === "kofi" ? "kofi" : "ama"}; HttpOnly; SameSite=Lax; Path=/`, Location: "/" });
    return void res.end();
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(page({ user: USERS[userOf(req.headers.cookie)], support: url.pathname === "/support", app: `http://localhost:${APP}` }));
}).listen(PAGE, "127.0.0.1", () => {
  console.log(`
  The shop's page     http://localhost:${PAGE}
  Its support chat    http://localhost:${PAGE}/support
  SyncAgent           http://localhost:${APP}   (sign in as demo@example.com with ${password})

  The first page takes a moment, while SyncAgent starts. Stop everything with Ctrl+C.
`);
  if (!hasModel()) {
    console.warn("  No model is set, so most questions will fail. Put GROQ_API_KEY, GEMINI_API_KEY or OPENAI_API_KEY in .env.local, and start again.\n");
  }
});
