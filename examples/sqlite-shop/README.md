# Example: a shop with SQLite

```bash
npm ci
echo "GROQ_API_KEY=your-key" >> .env.local   # or GEMINI_API_KEY, or OPENAI_API_KEY
npm run example
```

Open <http://localhost:3200>. The page has an assistant that answers questions about a small shop database, and a support chat. You can switch between two people, who each see only their own shop.

You need Node 22 or later, and Docker, which runs MongoDB for SyncAgent's own data. To use another MongoDB for testing, set `EXAMPLE_MONGODB_URI`.

Groq and Gemini give free keys. You can also use [another model](../../README.md#choose-a-model), such as one on your own computer. Without any key the support chat can still hand you to a person, but most questions fail.

If `npm run dev` is running in this folder, stop it first: Next.js runs once per folder.

| File | What it shows |
| --- | --- |
| `run.ts` | `createSyncAgentHandler()`, with the limits of each person |
| `page.ts` | The two script tags of the chat |
| `shop.ts` | The database, which is made again at every start |

Remove the example's MongoDB and its data with `docker compose -p syncagent-example down -v`.
