# SyncAgent

Add an AI agent to your app that answers questions about your database, and changes it when you allow that. It also has a support chat for your customers. It works with MongoDB, PostgreSQL, MySQL, SQLite, SQL Server and Supabase, and has packages for JavaScript, React, Next.js, Vue and Angular.

SyncAgent runs on [Kernova](https://www.npmjs.com/package/@kernova/framework), so the database agent works with OpenAI, Anthropic, Groq, local models and others.

## Run it

You need Node 22 or later and a MongoDB database, where SyncAgent keeps its projects and keys.

```bash
npm ci
cp .env.example .env   # then set MONGODB_URI, JWT_SECRET and a model key
npm run dev            # http://localhost:3100
```

This starts two programs: the web app, and the agent server that talks to the model and your database. The agent server only takes work from the web app, and should not be reachable from the internet.

For production, use `npm run build` and `npm start`. The host must be able to keep both programs running, so a serverless host such as Vercel can't run it whole.

## Choose a model

Set `SYNCAGENT_MODEL` to `provider:model`:

| Model | Settings |
| --- | --- |
| OpenAI | `OPENAI_API_KEY`. The default is `openai:gpt-4o-mini` |
| Free models | `GROQ_API_KEY` or `GEMINI_API_KEY`, and `SYNCAGENT_MODEL=free:tools` |
| Your own computer | `SYNCAGENT_MODEL=ollama:<model>`, with [Ollama](https://ollama.com) running. Pick a model that can use tools |

The model sees the questions, the database structure and the records it looks up. Free models run at other companies, so read their terms before you send them real customer data.

The support agent, its knowledge base and its analytics still need `OPENAI_API_KEY`.

## Work on it

```bash
npm test
npm run typecheck
```

- `agents/` has the Kernova agents, and `kernova.config.ts` their settings
- `lib/agent/` has the agent's tools, limits and database connections
- `app/` has the website, dashboard and API
- `packages/` has the packages for your app

## License

MIT
