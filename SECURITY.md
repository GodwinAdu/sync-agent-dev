# Security

Please don't report a security problem in a public issue. Use **Report a vulnerability** in the Security tab of this repository. Tell us what someone could do with it, and the steps to repeat it.

Fixes go into the newest version only.

## If you run SyncAgent

- Set your own `JWT_SECRET` and `ENCRYPTION_KEY`, and keep them out of the code.
- Only the web app may be reachable from the internet, not the agent server on port 4555.
- Give SyncAgent a database user with no more rights than the agent needs.
- Use `@syncagent/server` in your backend. An API key or connection string in the browser can be read by anyone who opens the page.
- The model provider receives the questions and the records the agent looks up.
