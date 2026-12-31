# Product Builder

> Turn your AI coding agent into a full-stack product builder. Describe what you want, get working code.

Inspired by [imagine.dev](https://imagine.dev) — build real products through conversation, not prototypes.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

## What This Does

Instead of:
```
User: Build me a dashboard
Agent: What framework? What features? What styling?
```

You get:
```
User: Build me a dashboard
Agent: [Generates complete Next.js app with auth, database, API routes, and UI]
```

## Install

```bash
# Universal install (Claude Code, Codex, Cursor, Cline, and 40+ agents)
npx skills add oleg-koval/product-builder

# Or install non-interactively
npx skills add oleg-koval/product-builder -y -g
```

### Manual install

```bash
# Claude Code
mkdir -p ~/.claude/skills/product-builder
cp SKILL.md examples.md ~/.claude/skills/product-builder/

# Cursor
mkdir -p .cursor/skills/product-builder
cp SKILL.md examples.md .cursor/skills/product-builder/

# Codex
mkdir -p .agents/skills/product-builder
cp SKILL.md examples.md .agents/skills/product-builder/
```

### Install telemetry

`npx skills add` runs the [skills CLI](https://github.com/vercel-labs/skills), which sends
anonymous install telemetry to [skills.sh](https://skills.sh) to rank skills on its leaderboard. An install event contains the
repository name, skill names and file paths, target agents, the agent running the CLI if detected,
global or project scope, CLI version, whether it ran in CI, and any JSON you pass with `--metadata`.

To opt out, set `DISABLE_TELEMETRY=1` when you install:

```sh
DISABLE_TELEMETRY=1 npx skills add oleg-koval/product-builder
```

`DO_NOT_TRACK=1` works too. To opt out of every install, set either variable in each environment
that runs installs. A shell profile covers your interactive shells, but not CI jobs. Either variable
also skips the CLI's security audit lookup, unless you pass `--audit`.

The manual install does not use this CLI.

## Features

- **Ship immediately** — Working code, not explanations
- **Full-stack defaults** — Auth, database, APIs, UI, and tests included automatically
- **Production patterns** — Zod validation, error handling, pagination, rate limiting
- **Modern stack** — Next.js 14, TypeScript, Tailwind, Prisma, shadcn/ui
- **Universal** — Works with any AI coding agent that supports skills

## Examples

**SaaS Dashboard**
```
Build a SaaS analytics dashboard with user auth, org management, and charts.
```

**Landing Page**
```
Create a landing page for a fitness app with pricing and email signup.
```

**Internal Tool**
```
Build an inventory system with barcode scanning and low stock alerts.
```

See [examples.md](examples.md) for more ready-to-use prompts.

## Default Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS + shadcn/ui |
| Database | Prisma + PostgreSQL |
| Auth | NextAuth.js |
| Validation | Zod |
| State | React Query + Zustand |
| Testing | Vitest + RTL + Playwright |

The agent will follow whatever stack your project already uses. These are defaults for greenfield projects.

## Customization

Edit `SKILL.md` to change:
- Default tech stack (swap Next.js for Nuxt, Prisma for Drizzle, etc.)
- Code patterns and conventions
- Testing requirements
- File organization

## Contributing

PRs welcome:
- Improved patterns
- Alternative tech stack presets
- Better examples

## License

MIT
