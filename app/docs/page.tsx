"use client";

import Link from "next/link";
import { useState } from "react";
import { Navbar } from "@/app/_components/navbar";
import { Footer } from "@/app/_components/footer";

const LANGS = ["curl", "Node.js", "Python", "Go", "PHP", "Ruby", "Java", "C#", "Swift", "Dart", "Rust"] as const;
type Lang = (typeof LANGS)[number];

function Code({ children }: { children: string }) {
  return (
    <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto whitespace-pre">
      {children}
    </pre>
  );
}

function LangTabs({ examples }: { examples: Record<Lang, string> }) {
  const [active, setActive] = useState<Lang>("curl");
  return (
    <div>
      <div className="flex flex-wrap gap-1 bg-gray-800 rounded-t-xl p-2">
        {LANGS.map((l) => (
          <button key={l} onClick={() => setActive(l)} className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
            active === l ? "bg-emerald-600 text-white" : "text-gray-400 hover:text-gray-200 hover:bg-gray-700"
          }`}>{l}</button>
        ))}
      </div>
      <pre className="p-4 bg-gray-900 text-gray-300 round
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <Navbar />

      <div className="max-w-4xl mx-auto px-6 py-12 space-y-16">
        <div>
          <p className="text-sm text-emerald-600 font-medium mb-3">Developers</p>
          <h1 className="text-4xl font-bold mb-4">Documentation</h1>
          <p className="text-[var(--muted-foreground)] text-lg">Everything you need to integrate SyncAgent into your application.</p>
        </div>

        {/* Quick Start */}
        <section id="quick-start">
          <h2 className="text-2xl font-bold mb-4">Quick Start</h2>
          <div className="space-y-6">
            <div>
              <h3 className="font-semibold mb-2">1. Create a Project</h3>
              <p className="text-sm text-[var(--muted-foreground)] mb-3">
                <Link href="/auth/register" className="text-emerald-600 hover:underline">Sign up</Link>, go to the Dashboard, and create a project. Choose your database type and configure permissions. Your database URL is never stored on our servers.
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-2">2. Install the SDK</h3>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`npm install @syncagent/react @syncagent/js`}
              </pre>
            </div>
            <div>
              <h3 className="font-semibold mb-2">3. Add to Your App</h3>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`import { SyncAgentChat } from "@syncagent/react";

export default function App() {
  return (
    <SyncAgentChat
      config={{
        apiKey: "sa_your_key",
        connectionString: process.env.DATABASE_URL, // stays in YOUR code
      }}
    />
  );
}`}
              </pre>
            </div>
          </div>
        </section>

        {/* Security Model */}
        <section>
          <h2 className="text-2xl font-bold mb-4">Security Model</h2>
          <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm space-y-2">
            <p className="font-medium text-emerald-800 dark:text-emerald-200">🔒 Your database URL never leaves your code.</p>
            <p className="text-emerald-700 dark:text-emerald-300">
              Unlike other platforms, SyncAgent does not store your database connection string. It&apos;s passed through the SDK at runtime — from your app directly to our API. We process the query and return results. Nothing is persisted.
            </p>
          </div>
        </section>

        {/* React SDK */}
        <section id="react-sdk">
          <h2 className="text-2xl font-bold mb-4">React SDK</h2>
          <div className="space-y-6">
            <div>
              <h3 className="font-semibold mb-2">Drop-in Widget</h3>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`import { SyncAgentChat } from "@syncagent/react";

// Floating widget (default)
<SyncAgentChat config={{ apiKey: "...", connectionString: "..." }} />

// Inline mode
<SyncAgentChat config={...} mode="inline" />

// Customized
<SyncAgentChat
  config={...}
  position="bottom-left"
  title="Data Assistant"
  accentColor="#6366f1"
  defaultOpen={true}
/>`}
              </pre>
            </div>
            <div>
              <h3 className="font-semibold mb-2">Custom UI with Hooks</h3>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`import { SyncAgentProvider, useSyncAgent } from "@syncagent/react";

function App() {
  return (
    <SyncAgentProvider config={{ apiKey: "...", connectionString: "..." }}>
      <MyChat />
    </SyncAgentProvider>
  );
}

function MyChat() {
  const { messages, isLoading, sendMessage, stop, reset } = useSyncAgent();

  return (
    <div>
      {messages.map((msg, i) => (
        <div key={i}>{msg.role}: {msg.content}</div>
      ))}
      <button onClick={() => sendMessage("Show all users")}>Ask</button>
    </div>
  );
}`}
              </pre>
            </div>
          </div>
        </section>

        {/* JS SDK */}
        <section id="javascript-sdk">
          <h2 className="text-2xl font-bold mb-4">JavaScript SDK</h2>
          <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
});

// Streaming
await agent.chat(
  [{ role: "user", content: "Show all orders over $500" }],
  {
    onToken: (token) => process.stdout.write(token),
    onComplete: (text) => console.log("\\nDone"),
  }
);

// Non-streaming
const result = await agent.chat([{ role: "user", content: "Count all users" }]);
console.log(result.text);

// Schema discovery
const schema = await agent.getSchema();`}
          </pre>
        </section>

        {/* Custom Tools */}
        <section id="custom-tools">
          <h2 className="text-2xl font-bold mb-4">Custom Tools</h2>
          <div className="p-4 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-xl text-sm mb-6 space-y-2">
            <p className="font-medium text-purple-800 dark:text-purple-200">🧩 Give the agent superpowers beyond your database.</p>
            <p className="text-purple-700 dark:text-purple-300">
              Define custom tools that the AI agent can call — send emails, create invoices, trigger webhooks, anything. Tools execute client-side in your app, so your secrets and logic never leave your environment.
            </p>
          </div>

          <div className="space-y-8">
            <div>
              <h3 className="font-semibold mb-1">How it works</h3>
              <ol className="text-sm text-[var(--muted-foreground)] list-decimal pl-6 space-y-1 mb-4">
                <li>You define tools with a name, description, parameters, and an execute function</li>
                <li>The SDK sends tool schemas to SyncAgent (the execute function stays in your code)</li>
                <li>The AI decides when to call a tool based on the user&apos;s message</li>
                <li>The SDK runs your function locally and sends the result back</li>
                <li>The AI uses the result to continue the conversation</li>
              </ol>
              <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-lg text-xs text-[var(--muted-foreground)] flex items-center gap-3">
                <span className="text-lg">🔒</span>
                <span>Your execute functions run entirely in your app. SyncAgent only sees the tool schema and the result you return — never your implementation.</span>
              </div>
            </div>

            <div>
              <h3 className="font-semibold mb-2">JS SDK — Basic Example</h3>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`import { SyncAgentClient } from "@syncagent/js";

const agent = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
  tools: {
    sendEmail: {
      description: "Send an email to a user",
      parameters: {
        to:      { type: "string", description: "Recipient email address" },
        subject: { type: "string", description: "Email subject line" },
        body:    { type: "string", description: "Email body (plain text)" },
      },
      execute: async ({ to, subject, body }) => {
        await sendgrid.send({ to, subject, text: body });
        return { sent: true, to };
      },
    },
  },
});

// The agent can now send emails when the user asks
await agent.chat(
  [{ role: "user", content: "Email all users whose subscription expired" }],
  { onToolCall: (name, args, result) => console.log(name, args, result) }
);`}
              </pre>
            </div>

            <div>
              <h3 className="font-semibold mb-2">React SDK — With Custom Tools</h3>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`import { SyncAgentChat } from "@syncagent/react";

<SyncAgentChat
  config={{
    apiKey: "sa_your_key",    connectionString: process.env.DATABASE_URL,
    tools: {
      createInvoice: {
        description: "Create a Stripe invoice for a customer",
        parameters: {
          customerId: { type: "string", description: "Stripe customer ID" },
          amount:     { type: "number", description: "Amount in cents" },
          memo:       { type: "string", description: "Invoice memo", required: false },
        },
        execute: async ({ customerId, amount, memo }) => {
          const invoice = await stripe.invoices.create({
            customer: customerId,
            collection_method: "send_invoice",
            description: memo,
          });
          return { invoiceId: invoice.id, status: invoice.status };
        },
      },
    },
  }}
/>`}
              </pre>
            </div>

            <div>
              <h3 className="font-semibold mb-2">Multiple Tools — Real-World Example</h3>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`const agent = new SyncAgentClient({
  apiKey: "sa_your_key",  connectionString: process.env.DATABASE_URL,
  tools: {
    sendSlackMessage: {
      description: "Post a message to a Slack channel",
      parameters: {
        channel: { type: "string", description: "Channel name (e.g. #alerts)" },
        text:    { type: "string", description: "Message text" },
      },
      execute: async ({ channel, text }) => {
        await slack.chat.postMessage({ channel, text });
        return { posted: true };
      },
    },
    generatePdf: {
      description: "Generate a PDF report and return the download URL",
      parameters: {
        title: { type: "string", description: "Report title" },
        data:  { type: "string", description: "Report content as markdown" },
      },
      execute: async ({ title, data }) => {
        const url = await pdfService.generate({ title, markdown: data });
        return { url };
      },
    },
    createJiraTicket: {
      description: "Create a Jira ticket",
      parameters: {
        summary:  { type: "string", description: "Ticket title" },
        priority: { type: "string", description: "Priority level", enum: ["low", "medium", "high"] },
      },
      execute: async ({ summary, priority }) => {
        const ticket = await jira.createIssue({ fields: { summary, priority: { name: priority } } });
        return { key: ticket.key, url: ticket.self };
      },
    },
  },
});

// Now the agent can query your DB AND take actions:
// "Find all overdue invoices, post a summary to #billing, and create a Jira ticket"`}
              </pre>
            </div>

            <div>
              <h3 className="font-semibold mb-2">Tool Definition Reference</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)]">
                      <th className="text-left py-2 font-semibold">Field</th>
                      <th className="text-left py-2 font-semibold">Type</th>
                      <th className="text-left py-2 font-semibold">Description</th>
                    </tr>
                  </thead>
                  <tbody className="text-[var(--muted-foreground)]">
                    <tr className="border-b border-[var(--border)]"><td className="py-2 font-mono text-xs">description</td><td>string</td><td>What the tool does — the AI reads this to decide when to use it</td></tr>
                    <tr className="border-b border-[var(--border)]"><td className="py-2 font-mono text-xs">parameters</td><td>object</td><td>Map of parameter names to their definitions</td></tr>
                    <tr className="border-b border-[var(--border)]"><td className="py-2 font-mono text-xs">parameters.*.type</td><td>string</td><td>&quot;string&quot; | &quot;number&quot; | &quot;boolean&quot; | &quot;object&quot; | &quot;array&quot;</td></tr>
                    <tr className="border-b border-[var(--border)]"><td className="py-2 font-mono text-xs">parameters.*.description</td><td>string?</td><td>Helps the AI understand what value to pass</td></tr>
                    <tr className="border-b border-[var(--border)]"><td className="py-2 font-mono text-xs">parameters.*.required</td><td>boolean?</td><td>Defaults to true — set false for optional params</td></tr>
                    <tr className="border-b border-[var(--border)]"><td className="py-2 font-mono text-xs">parameters.*.enum</td><td>string[]?</td><td>Restrict values to a specific set</td></tr>
                    <tr><td className="py-2 font-mono text-xs">execute</td><td>function</td><td>Your function — receives args, returns any value (or Promise)</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Node.js */}
        <section id="nodejs">
          <h2 className="text-2xl font-bold mb-4">Node.js (Server-Side)</h2>
          <p className="text-sm text-[var(--muted-foreground)] mb-4">Use the JS SDK directly in Node.js, Express, Fastify, or any server-side JavaScript runtime.</p>
          <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`import { SyncAgentClient } from "@syncagent/js";
import express from "express";

const app = express();
const agent = new SyncAgentClient({
  apiKey: "sa_your_key",  connectionString: process.env.DATABASE_URL,
  tools: {
    sendEmail: {
      description: "Send an email to a user",
      parameters: {
        to:      { type: "string", description: "Recipient email" },
        subject: { type: "string", description: "Subject line" },
        body:    { type: "string", description: "Email body" },
      },
      execute: async ({ to, subject, body }) => {
        await transporter.sendMail({ to, subject, text: body });
        return { sent: true };
      },
    },
  },
});

app.post("/chat", async (req, res) => {
  const { text } = await agent.chat(
    [{ role: "user", content: req.body.message }],
    { onToken: (t) => res.write(t) }
  );
  res.end();
});

app.listen(3000);`}
          </pre>
        </section>

        {/* Script Widget */}
        <section>
          <h2 className="text-2xl font-bold mb-4">Script Widget (Vanilla JS)</h2>
          <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`<script src="https://syncagent.dev/api/v1/widget"></script>
<script>
  SyncAgent.init({
    apiKey: "sa_your_key",
    connectionString: "your_database_url",
    position: "right",  // "right" or "left"
    open: false,        // start open?
  })

  // Programmatic control
  SyncAgent.open()
  SyncAgent.close()
  SyncAgent.toggle()
</script>`}
          </pre>
        </section>

        {/* REST API */}
        <section id="rest-api">
          <h2 className="text-2xl font-bold mb-4">REST API</h2>
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl text-sm mb-8">
            <p className="font-medium text-blue-800 dark:text-blue-200">🌐 Works with any language.</p>
            <p className="text-blue-700 dark:text-blue-300 mt-1">
              SyncAgent is a standard REST API. If your language can make HTTP requests, it can use SyncAgent — no SDK required.
            </p>
          </div>
          <div className="space-y-8">
            <div>
              <h3 className="font-semibold mb-2">POST /api/v1/chat</h3>
              <p className="text-sm text-[var(--muted-foreground)] mb-3">Send a message to the AI agent. Returns a streaming response.</p>
              <LangTabs examples={{
                curl: `curl -X POST https://syncagent.dev/api/v1/chat \\
  -H "Authorization: Bearer sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "connectionString": "mongodb+srv://user:pass@cluster/db",
    "messages": [{
      "id": "1",
      "role": "user",
      "parts": [{ "type": "text", "text": "Show all active users" }]
    }]
  }'`,
                "Node.js": `const res = await fetch("https://syncagent.dev/api/v1/chat", {
  method: "POST",
  headers: {
    "Authorization": "Bearer sa_your_key",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    connectionString: "mongodb+srv://user:pass@cluster/db",
    messages: [{
      id: "1", role: "user",
      parts: [{ type: "text", text: "Show all active users" }],
    }],
  }),
});
const reader = res.body.getReader();
const decoder = new TextDecoder();
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  process.stdout.write(decoder.decode(value));
}`,
                Python: `import requests

res = requests.post(
    "https://syncagent.dev/api/v1/chat",
    headers={"Authorization": "Bearer sa_your_key"},
    json={
        "connectionString": "mongodb+srv://user:pass@cluster/db",
        "messages": [{
            "id": "1",
            "role": "user",
            "parts": [{"type": "text", "text": "Show all active users"}]
        }]
    },
    stream=True
)
for chunk in res.iter_content(decode_unicode=True):
    print(chunk, end="")`,
                Go: `package main

import (
    "bytes"
    "encoding/json"
    "fmt"
    "io"
    "net/http"
)

func main() {
    body, _ := json.Marshal(map[string]any{
        "connectionString": "mongodb+srv://user:pass@cluster/db",
        "messages": []map[string]any{{
            "id": "1", "role": "user",
            "parts": []map[string]string{{"type": "text", "text": "Show all active users"}},
        }},
    })
    req, _ := http.NewRequest("POST", "https://syncagent.dev/api/v1/chat", bytes.NewReader(body))
    req.Header.Set("Authorization", "Bearer sa_your_key")
    req.Header.Set("Content-Type", "application/json")
    res, _ := http.DefaultClient.Do(req)
    defer res.Body.Close()
    io.Copy(fmt.Stdout, res.Body)
}`,
                PHP: `$ch = curl_init("https://syncagent.dev/api/v1/chat");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
        "Authorization: Bearer sa_your_key",
        "Content-Type: application/json",
    ],
    CURLOPT_POSTFIELDS => json_encode([
        "connectionString" => "mongodb+srv://user:pass@cluster/db",
        "messages" => [[
            "id" => "1",
            "role" => "user",
            "parts" => [["type" => "text", "text" => "Show all active users"]],
        ]],
    ]),
]);
echo curl_exec($ch);
curl_close($ch);`,
                Ruby: `require "net/http"
require "json"

uri = URI("https://syncagent.dev/api/v1/chat")
req = Net::HTTP::Post.new(uri, {
  "Authorization" => "Bearer sa_your_key",
  "Content-Type" => "application/json"
})
req.body = {
  connectionString: "mongodb+srv://user:pass@cluster/db",
  messages: [{
    id: "1", role: "user",
    parts: [{ type: "text", text: "Show all active users" }]
  }]
}.to_json

Net::HTTP.start(uri.hostname, uri.port, use_ssl: true) do |http|
  http.request(req) { |res| res.read_body { |chunk| print chunk } }
end`,
                Java: `HttpClient client = HttpClient.newHttpClient();
String json = """
  {
    "connectionString": "mongodb+srv://user:pass@cluster/db",
    "messages": [{
      "id": "1", "role": "user",
      "parts": [{ "type": "text", "text": "Show all active users" }]
    }]
  }
  """;
HttpRequest req = HttpRequest.newBuilder()
    .uri(URI.create("https://syncagent.dev/api/v1/chat"))
    .header("Authorization", "Bearer sa_your_key")
    .header("Content-Type", "application/json")
    .POST(HttpRequest.BodyPublishers.ofString(json))
    .build();
HttpResponse<String> res = client.send(req, HttpResponse.BodyHandlers.ofString());
System.out.println(res.body());`,
                "C#": `using var client = new HttpClient();
client.DefaultRequestHeaders.Add("Authorization", "Bearer sa_your_key");

var res = await client.PostAsync(
    "https://syncagent.dev/api/v1/chat",
    new StringContent(@"{
        ""connectionString"": ""mongodb+srv://user:pass@cluster/db"",
        ""messages"": [{
            ""id"": ""1"", ""role"": ""user"",
            ""parts"": [{ ""type"": ""text"", ""text"": ""Show all active users"" }]
        }]
    }", System.Text.Encoding.UTF8, "application/json")
);
Console.WriteLine(await res.Content.ReadAsStringAsync());`,
                Swift: `var req = URLRequest(url: URL(string: "https://syncagent.dev/api/v1/chat")!)
req.httpMethod = "POST"
req.setValue("Bearer sa_your_key", forHTTPHeaderField: "Authorization")
req.setValue("application/json", forHTTPHeaderField: "Content-Type")
req.httpBody = try? JSONSerialization.data(withJSONObject: [
    "connectionString": "mongodb+srv://user:pass@cluster/db",
    "messages": [[
        "id": "1", "role": "user",
        "parts": [["type": "text", "text": "Show all active users"]]
    ]]
])
let (data, _) = try await URLSession.shared.data(for: req)
print(String(data: data, encoding: .utf8)!)`,
                Dart: `import 'dart:convert';
import 'package:http/http.dart' as http;

final res = await http.post(
  Uri.parse('https://syncagent.dev/api/v1/chat'),
  headers: {
    'Authorization': 'Bearer sa_your_key',
    'Content-Type': 'application/json',
  },
  body: jsonEncode({
    'connectionString': 'mongodb+srv://user:pass@cluster/db',
    'messages': [{
      'id': '1', 'role': 'user',
      'parts': [{'type': 'text', 'text': 'Show all active users'}],
    }],
  }),
);
print(res.body);`,
                Rust: `let client = reqwest::Client::new();
let res = client
    .post("https://syncagent.dev/api/v1/chat")
    .header("Authorization", "Bearer sa_your_key")
    .json(&serde_json::json!({
        "connectionString": "mongodb+srv://user:pass@cluster/db",
        "messages": [{
            "id": "1", "role": "user",
            "parts": [{ "type": "text", "text": "Show all active users" }]
        }]
    }))
    .send()
    .await?;
println!("{}", res.text().await?);`,
              }} />
            </div>
            <div>
              <h3 className="font-semibold mb-2">POST /api/v1/schema</h3>
              <p className="text-sm text-[var(--muted-foreground)] mb-3">Discover your database schema.</p>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`curl -X POST https://syncagent.dev/api/v1/schema \\
  -H "Authorization: Bearer sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{ "connectionString": "mongodb+srv://user:pass@cluster/db" }'`}
              </pre>
            </div>

            <div>
              <h3 className="font-semibold mb-2">Custom Tools via REST API</h3>
              <p className="text-sm text-[var(--muted-foreground)] mb-3">
                Pass <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">clientTools</code> in the request body to give the agent custom capabilities. When the agent calls a tool, the response includes a tool call marker — your code executes the tool and sends the result back.
              </p>
              <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-lg text-xs text-[var(--muted-foreground)] mb-4 flex items-center gap-3">
                <span className="text-lg">🔁</span>
                <span>The tool call loop: Send message → Detect tool call in response → Execute locally → Send result back → Get final answer</span>
              </div>

              <p className="text-sm font-medium mb-2">Step 1 — Send message with tool definitions</p>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto mb-4">
{`curl -X POST https://syncagent.dev/api/v1/chat \\
  -H "Authorization: Bearer sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "connectionString": "mongodb+srv://user:pass@cluster/db",
    "messages": [{
      "id": "1", "role": "user",
      "parts": [{ "type": "text", "text": "Email all expired users" }]
    }],
    "clientTools": {
      "sendEmail": {
        "description": "Send an email to a user",
        "parameters": {
          "to":      { "type": "string", "description": "Recipient email" },
          "subject": { "type": "string", "description": "Subject line" },
          "body":    { "type": "string", "description": "Email body" }
        }
      }
    }
  }'`}
              </pre>

              <p className="text-sm font-medium mb-2">Step 2 — Detect tool call in the response stream</p>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto mb-4">
{`// The response stream will include a line like:
a:{"type":"client_tool_call","id":"call_abc123","name":"sendEmail","args":{"to":"user@example.com","subject":"Subscription expired","body":"Your subscription has expired."}}`}
              </pre>

              <p className="text-sm font-medium mb-2">Step 3 — Execute the tool locally, then send the result back</p>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto mb-4">
{`curl -X POST https://syncagent.dev/api/v1/chat \\
  -H "Authorization: Bearer sa_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "connectionString": "mongodb+srv://user:pass@cluster/db",
    "messages": [
      { "id": "1", "role": "user", "parts": [{ "type": "text", "text": "Email all expired users" }] },
      { "id": "2", "role": "tool", "parts": [{
        "type": "tool-result",
        "toolCallId": "call_abc123",
        "toolName": "sendEmail",
        "result": { "sent": true, "to": "user@example.com" }
      }]}
    ],
    "clientTools": {
      "sendEmail": {
        "description": "Send an email to a user",
        "parameters": {
          "to":      { "type": "string", "description": "Recipient email" },
          "subject": { "type": "string", "description": "Subject line" },
          "body":    { "type": "string", "description": "Email body" }
        }
      }
    }
  }'`}
              </pre>

              <p className="text-sm font-medium mb-2">Full example in Python</p>
              <pre className="p-4 bg-gray-900 text-gray-300 rounded-xl text-sm overflow-x-auto">
{`import requests, json

API = "https://syncagent.dev/api/v1/chat"
HEADERS = {"Authorization": "Bearer sa_your_key", "Content-Type": "application/json"}

client_tools = {
    "sendEmail": {
        "description": "Send an email to a user",
        "parameters": {
            "to":      {"type": "string", "description": "Recipient email"},
            "subject": {"type": "string", "description": "Subject line"},
            "body":    {"type": "string", "description": "Email body"},
        },
    }
}

def execute_tool(name, args):
    if name == "sendEmail":
        # your email logic here
        print(f"Sending email to {args['to']}")
        return {"sent": True, "to": args["to"]}

messages = [{"id": "1", "role": "user", "parts": [{"type": "text", "text": "Email all expired users"}]}]

for _ in range(10):  # max tool call rounds
    res = requests.post(API, headers=HEADERS, json={
        "connectionString": "mongodb+srv://user:pass@cluster/db",
        "messages": messages,
        "clientTools": client_tools,
    })
    text, tool_calls = "", []
    for line in res.text.split("\\n"):
        if line.startswith("a:"):
            data = json.loads(line[2:])
            if data.get("type") == "client_tool_call":
                tool_calls.append(data)
                continue
        text += line

    if not tool_calls:
        print(text)
        break

    for tc in tool_calls:
        result = execute_tool(tc["name"], tc["args"])
        messages.append({"id": str(len(messages)+1), "role": "tool", "parts": [{
            "type": "tool-result",
            "toolCallId": tc["id"],
            "toolName": tc["name"],
            "result": result,
        }]})`}
              </pre>
            </div>
          </div>
        </section>

        {/* Permissions */}
        <section>
          <h2 className="text-2xl font-bold mb-4">Permissions & Safety</h2>
          <div className="space-y-3 text-sm text-[var(--muted-foreground)]">
            <p>Configure which operations the agent can perform per project:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong className="text-[var(--foreground)]">read</strong> — query, count, aggregate</li>
              <li><strong className="text-[var(--foreground)]">create</strong> — insert new records</li>
              <li><strong className="text-[var(--foreground)]">update</strong> — modify existing records</li>
              <li><strong className="text-[var(--foreground)]">delete</strong> — remove records (always confirms first)</li>
            </ul>
            <p className="mt-4">Built-in safety:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Empty filter deletes are always blocked</li>
              <li>Query results capped at 50 documents</li>
              <li>Agent confirms before any write operation</li>
              <li>Database URL is never stored — only used at runtime</li>
            </ul>
          </div>
        </section>

        {/* Rate Limits */}
        <section>
          <h2 className="text-2xl font-bold mb-4">Rate Limits</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th className="text-left py-2 font-semibold">Plan</th>
                  <th className="text-left py-2 font-semibold">Requests/Month</th>
                  <th className="text-left py-2 font-semibold">Collections</th>
                  <th className="text-left py-2 font-semibold">Price</th>
                </tr>
              </thead>
              <tbody className="text-[var(--muted-foreground)]">
                <tr className="border-b border-[var(--border)]"><td className="py-2">Free</td><td>100</td><td>5</td><td>$0</td></tr>
                <tr className="border-b border-[var(--border)]"><td className="py-2">Starter</td><td>5,000</td><td>20</td><td>$29/mo</td></tr>
                <tr className="border-b border-[var(--border)]"><td className="py-2">Pro</td><td>50,000</td><td>Unlimited</td><td>$99/mo</td></tr>
                <tr><td className="py-2">Enterprise</td><td>Unlimited</td><td>Unlimited</td><td>Custom</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm">
            <Link href="/pricing" className="text-emerald-600 hover:underline">View full pricing details →</Link>
          </p>
        </section>
      </div>

      <Footer />
    </div>
  );
}

export default function DocsPage() {
  const API = "https://syncagent.dev";

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <Navbar />
      <div className="max-w-4xl mx-auto px-6 py-12 space-y-20">

        {/* Header */}
        <div>
          <p className="text-sm text-emerald-600 font-medium mb-3">Developers</p>
          <h1 className="text-4xl font-bold mb-4">Documentation</h1>
          <p className="text-[var(--muted-foreground)] text-lg">
            Everything you need to embed an AI database agent into your app.
          </p>
        </div>

        {/* Quick Start */}
        <Section id="quick-start" title="Quick Start">
          <Sub title="1. Create a Project">
            <p className="text-sm text-[var(--muted-foreground)]">
              <Link href="/auth/register" className="text-emerald-600 hover:underline">Sign up</Link>, go to the Dashboard, create a project, choose your database type, and copy your API key.
            </p>
          </Sub>
          <Sub title="2. Install">
            <Code>{`npm install @syncagent/react   # React apps
npm install @syncagent/js      # Node.js / any JS runtime`}</Code>
          </Sub>
          <Sub title="3. Drop in the widget">
            <Code>{`import { SyncAgentChat } from "@syncagent/react";

export default function App() {
  return (
    <SyncAgentChat
      config={{
        apiKey: "sa_your_key",
        connectionString: process.env.DATABASE_URL,
      }}
    />
  );
}`}</Code>
          </Sub>
          <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm">
            <p className="font-medium text-emerald-800 dark:text-emerald-200">🔒 Your database URL never leaves your code.</p>
            <p className="text-emerald-700 dark:text-emerald-300 mt-1">
              The connection string is passed from your app to our API at runtime only. We never store it.
            </p>
          </div>
        </Section>

        {/* React SDK */}
        <Section id="react-sdk" title="React SDK — @syncagent/react">
          <Sub title="SyncAgentChat — Drop-in widget">
            <p className="text-sm text-[var(--muted-foreground)]">
              The easiest way to add an AI assistant. Renders a floating chat button (FAB) or an inline panel.
            </p>
            <Code>{`import { SyncAgentChat } from "@syncagent/react";

// Floating widget (default) — fixed button bottom-right
<SyncAgentChat
  config={{
    apiKey: "sa_your_key",
    connectionString: process.env.DATABASE_URL,
  }}
/>

// Inline — embed inside a div
<SyncAgentChat
  config={{ apiKey: "sa_your_key", connectionString: process.env.DATABASE_URL }}
  mode="inline"
/>

// All props
<SyncAgentChat
  config={{ apiKey: "sa_your_key", connectionString: process.env.DATABASE_URL }}
  mode="floating"           // "floating" | "inline"
  position="bottom-right"   // "bottom-right" | "bottom-left"
  defaultOpen={false}       // start open?
  title="✨ AI Assistant"   // header title
  placeholder="Ask about your data..."
  welcomeMessage="Ask me anything about your data."
  accentColor="#10b981"     // any hex color
  className="my-class"      // custom CSS class on the panel
/>`}</Code>
          </Sub>

          <Sub title="SyncAgentProvider + useSyncAgent — Custom UI">
            <p className="text-sm text-[var(--muted-foreground)]">
              Build your own chat UI using the hook. Wrap your component in <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">SyncAgentProvider</code> and call <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">useSyncAgent()</code>.
            </p>
            <Code>{`import { SyncAgentProvider, useSyncAgent } from "@syncagent/react";

// 1. Wrap your app (or just the chat component)
export default function App() {
  return (
    <SyncAgentProvider
      config={{
        apiKey: "sa_your_key",
        connectionString: process.env.DATABASE_URL,
      }}
    >
      <MyChat />
    </SyncAgentProvider>
  );
}

// 2. Use the hook inside
function MyChat() {
  const { messages, isLoading, error, sendMessage, stop, reset } = useSyncAgent();

  return (
    <div>
      {messages.map((msg, i) => (
        <div key={i} className={msg.role === "user" ? "user" : "ai"}>
          {msg.content}
        </div>
      ))}
      {isLoading && <div>Thinking...</div>}
      {error && <div>Error: {error.message}</div>}
      <button onClick={() => sendMessage("Show all users")}>Ask</button>
      <button onClick={stop}>Stop</button>
      <button onClick={reset}>Clear</button>
    </div>
  );
}`}</Code>
          </Sub>

          <Sub title="useSyncAgent — Return values">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    <th className="text-left py-2 font-semibold">Name</th>
                    <th className="text-left py-2 font-semibold">Type</th>
                    <th className="text-left py-2 font-semibold">Description</th>
                  </tr>
                </thead>
                <tbody className="text-[var(--muted-foreground)]">
                  {[
                    ["messages", "Message[]", "Full conversation history. Each message has role and content."],
                    ["isLoading", "boolean", "True while the agent is streaming a response."],
                    ["error", "Error | null", "Last error, or null if none."],
                    ["sendMessage", "(content: string) => void", "Send a user message and start streaming."],
                    ["stop", "() => void", "Abort the current streaming response."],
                    ["reset", "() => void", "Clear all messages and stop any active stream."],
                  ].map(([name, type, desc]) => (
                    <tr key={name} className="border-b border-[var(--border)]">
                      <td className="py-2 font-mono text-xs text-[var(--foreground)]">{name}</td>
                      <td className="py-2 font-mono text-xs">{type}</td>
                      <td className="py-2">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Sub>

          <Sub title="useSyncAgent without Provider">
            <p className="text-sm text-[var(--muted-foreground)]">Pass a client directly if you don't want to use the provider.</p>
            <Code>{`import { SyncAgentClient } from "@syncagent/js";
import { useSyncAgent } from "@syncagent/react";

const client = new SyncAgentClient({
  apiKey: "sa_your_key",
  connectionString: process.env.DATABASE_URL,
});

function MyChat() {
  const { messages, sendMessage } = useSyncAgent({ client });
  // ...
}`}</Code>
          </Sub>
        </Section>
