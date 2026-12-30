# Contributing

Open an issue before a large change, so we can agree on it first. Small fixes can go straight to a pull request.

```bash
npm ci
cp .env.example .env   # then set MONGODB_URI and JWT_SECRET
npm run dev
```

Before you send a pull request:

- Run `npm run typecheck` and `npm test`. The tests need no database, keys or network.
- Add a test for what you fix or add. Tests stay next to the file they test.
- Update the documentation in `app/docs/page.tsx` and the changelog in `app/changelog/page.tsx` when users will notice the change.
- If you change a package, build it with `npm ci && npm run build` in its folder. Build `packages/js` and `packages/server` first, because the others use them.

Never put real keys, connection strings or customer data in the code, tests or issues.

Your contribution is published under the [MIT license](LICENSE).
