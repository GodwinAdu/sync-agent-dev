# SyncAgent

Add an AI agent to your app that answers questions about your database, and changes it when you allow that. It also has a support chat for your customers. It works with MongoDB, PostgreSQL, MySQL, SQLite, SQL Server and Supabase, and has packages for JavaScript, React, Next.js, Vue and Angular.

SyncAgent runs on [Kernova](https://www.npmjs.com/package/@kernova/framework), so both agents work with OpenAI, Anthropic, Groq, local models and others.

## Try it

```bash
npm ci
echo "GROQ_API_KEY=your-key" >> .env.local   # or GEMINI_API_KEY, or OPENAI_API_KEY
npm run example                              # http://localhost:3200
```

This opens a small shop with a SQLite database, an assistant for its team and a support chat. You need Node 22 or later, Docker for MongoDB, and a model key. Groq and Gemini give free ones. [The example](examples/sqlite-shop) shows how to add SyncAgent to your own app.

## Run it

You need Node 22 or later and a MongoDB database, where SyncAgent keeps its projects and keys.

```bash
npm ci
cp .env.example .env   # then set MONGODB_URI, JWT_SECRET and a model key
npm run dev            # http://localhost:3100
```

This starts two programs: the web app, and the agent server, which runs the agents and talks to the model. The agent server only takes work from the web app, and should not be reachable from the internet.

For production, use `npm run build` and `npm start`. The host must be able to keep both programs running, so a serverless host such as Vercel can't run it whole.

## What the agent can do

| | Tools |
| --- | --- |
| Read | Look up, count and combine records, search every collection, compare two groups, show samples and distinct values |
| Check | Find duplicates and empty fields, show statistics and indexes, explain a slow query |
| Change | Add, update and delete records, one or many, copy a collection, manage indexes |
| Your own | Custom tools that run in your app |

You choose the operations and collections for each project and API key. Your server sets a filter for each user, which SyncAgent adds to every query. By default the agent asks the user before it changes anything.

## Choose a model

Set `SYNCAGENT_MODEL` to `provider:model`:

| Model | Settings |
| --- | --- |
| OpenAI | `OPENAI_API_KEY`. The default is `openai:gpt-4o-mini` |
| Free models | `GROQ_API_KEY` or `GEMINI_API_KEY`, and `SYNCAGENT_MODEL=free:tools` |
| Your own computer | `SYNCAGENT_MODEL=ollama:<model>`, with [Ollama](https://ollama.com) running. Pick a model that can use tools |

The model sees the questions, the database structure and the records it looks up. Free models run at other companies, so read their terms before you send them real customer data.

The support chat's knowledge base also needs a model that makes embeddings, and MongoDB Atlas for its vector search ([index settings](lib/models/kb-chunk.ts)). It uses OpenAI's `text-embedding-3-small`; set `SYNCAGENT_EMBEDDINGS` to use another. After changing it, set the index to the new model's size and add your documents again. Without embeddings the support chat still answers, only without the knowledge base.

## Support channels

The support agent also answers on WhatsApp, email, SMS and Slack. Connect them in the project's Channels panel, which shows the webhook address to enter at the provider. When a customer needs a person, your team answers from the Live Inbox, and the reply goes back the way the customer came. `/docs#channels` has the details.

[Pusher](https://pusher.com) is optional: it makes the inbox update at once instead of every few seconds.

## Work on it

```bash
npm test
npm run typecheck
```

- `agents/` has the Kernova agents, and `kernova.config.ts` their settings
- `lib/agent/` has the agent's tools, limits and database connections
- `app/` has the website, dashboard and API
- `packages/` has the packages for your app
- `examples/` has the example

See [CONTRIBUTING.md](CONTRIBUTING.md) before you send a change, and [SECURITY.md](SECURITY.md) to report a security problem.

## License

MIT
