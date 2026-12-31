# Default stack for new apps

Use this only when the project is empty and the user has not named a stack. The aim is an app a stranger can start with one or two commands and no accounts.

## Pick a shape

| The app | Use |
| --- | --- |
| Content only, or data that can stay in one browser | Vite with React and TypeScript |
| Shared data, accounts or server work | Next.js (App Router) with TypeScript and SQLite |
| Someone will deploy to serverless hosting, or many servers will write at once | The same, with PostgreSQL |

SQLite is one file, so there is nothing to install. Most serverless hosts do not keep local files, so tell the user to move to PostgreSQL before deploying there.

A Vite app has no server. Give it a `start` script that serves the build on `PORT`, such as `vite preview --port ${PORT:-3000} --strictPort`.

## Parts

| Need | Default | Note |
| --- | --- | --- |
| Styling | Tailwind CSS | Add shadcn/ui when you need dialogs, menus or complex forms |
| Database access | Drizzle ORM with `better-sqlite3` | Commit the generated migrations |
| Accounts | Better Auth | Auth.js recommends it for new projects |
| Validation | Zod | Share one schema between form and server |
| Unit and rule tests | Vitest | Run against a temporary database, not a mock |
| Journey test | Playwright | Expose as `test:e2e` |

Do not add client state or data-fetching libraries until server rendering and React state are not enough.

## Start

```sh
npx create-next-app@latest my-app --yes
```

The generator refuses a directory that already holds other files, including agent settings such as `.claude/`. In that case, generate with `--skip-install --disable-git` into a new temporary directory, move the files in, set the package name, then install.

The generator installs matching versions and agent instructions. Next.js 16.2 and later ship their own documentation in `node_modules/next/dist/docs/`. Search `llms.txt` there before writing framework code.

## Common failures

- **Server Actions are public endpoints.** Anyone can send a request to one, so check the session and the permission inside each action.
- **`proxy.ts` is not authorization.** It replaced `middleware.ts` in Next.js 16. Use it for redirects, and check permissions where the data is read or written.
- **`params`, `searchParams`, `cookies()` and `headers()` are asynchronous.** Await them.
- **A page that reads the database can be frozen at build time.** Make sure live data is rendered per request.
- **`next build` can run several workers.** Do not create tables or seed data when a module loads. Do it in `setup`.
- **`next lint` was removed.** Call `eslint` directly.
- **Better Auth's command is `npx auth@latest generate`.** It needs `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`. A fixed URL breaks sign-in when the app runs on another port, so test sign-in through the proof script.
- **Never let sign-up accept a role.** Mark the field as not user-settable and test that a crafted request cannot set it.
- **"Today" depends on the user's time zone.** Store calendar dates as `YYYY-MM-DD` and decide whose day it is.

## Scripts the proof expects

```json
{
  "setup": "create and migrate the database",
  "build": "next build",
  "start": "next start",
  "lint": "eslint .",
  "typecheck": "tsc --noEmit",
  "test": "vitest run",
  "test:e2e": "playwright test"
}
```

`next start` reads `PORT`. The proof runs `test:e2e` against the app it has already started and passes its address as `BASE_URL`, so read that in `playwright.config.ts` and start a server only when it is missing.
