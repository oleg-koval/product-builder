---
name: product-builder
description: Use before planning or writing any code when someone wants something built - "build me", "make an app", "I need a website", a tool, dashboard, tracker, SaaS or MVP - or wants a user-facing feature added to an existing app, even if the idea is small or vague. Builds the working app, then proves a clean copy installs, passes its tests and serves. Do not use for questions, code review, isolated bug fixes, refactors or docs edits.
license: MIT
compatibility: Works in any agent that can edit files and run shell commands. The bundled proof script needs Node.js 20+, git, and macOS or Linux.
metadata:
  author: Oleg Koval
---

# Product Builder

Turn an idea into an app that runs on someone else's machine. Code that has only been written, or has only run in your working directory, is not finished.

## 1. Look before choosing

- **Existing app:** read its README, agent instructions, manifest, and one feature similar to the request, through every layer. Run its tests to learn the starting state. Keep its stack, structure and conventions. Add no framework, auth or database it does not need for this request.
- **Empty directory:** you choose the stack in step 3.

## 2. Decide what to build

Write down, in a few lines the user can correct:

- **Who** uses it, and the **one journey** that makes it worth having: "a setter adds a route, then a member marks it climbed".
- **Rules** that must hold, especially who may see or change what.
- **Assumptions** you made, and what you are leaving out.

Then keep going. For a vague idea, pick the smallest version that solves the problem behind it. Someone whose houseplants keep dying needs to know what to water today, not a plant database.

Ask only when a wrong guess would be costly to undo: spending money, using someone's real data or accounts, or choosing between two different products. Ask once, with a recommendation.

## 3. Choose the least that works

Add each part only when the journey needs it:

| Part | Add it when |
| --- | --- |
| Server and database | data must outlive one browser or be shared |
| Accounts | people have different data or permissions |
| Payments, email, AI, file storage | the user asked for it |

Use the stack the user names. Otherwise use [references/default-stack.md](references/default-stack.md).

Create projects with the framework's official generator and install current stable releases. Your memory of version numbers and APIs may be out of date: read the documentation for the installed version before using an API you are unsure of.

The app must start with no paid service or outside account. When the request depends on one, put it behind a small interface with a local stand-in, make the stand-in obvious in the UI, and tell the user.

## 4. Build the journey first

Get the one journey working from screen to storage before adding anything else. Then cover:

- **Permissions on the server**, on every read and write, for the specific record. Hiding a button is not a permission.
- **Input** validated on the server, with errors shown next to the field.
- **Empty, loading and error states.** The first screen must tell a new user what to do.
- **Small screens and keyboards:** real labels, visible focus, no sideways scrolling.
- **A first way in:** if there are roles, make it possible to become the first admin, and document how. Never ship a known default password outside local demo data.

Do not leave dead buttons, invented numbers or "coming soon" pages. Leave the feature out and say so.

## 5. Test what would hurt

- The journey, from start to finish.
- Each rule from step 2, including a test that the wrong person is refused by the server.
- Invalid input, and boundaries such as dates and empty lists.

Break one rule on purpose and check that its test fails. Then restore it.

## 6. Prove it

The project needs a committed lockfile, `test` and `start` scripts, and a `start` that respects `PORT`. If it uses a database, add a `setup` script that creates it from nothing. Put every required variable in `.env.example` with a safe local value, and never put a real secret there.

Run the script from this skill's directory:

```sh
node <this-skill>/scripts/prove.mjs <project> --expect "<text on the first screen>"
```

It copies only what git would ship, drops your personal environment variables, then installs, sets up, builds, lints, type-checks, tests and serves that copy. If it reports `NOT PROVEN`, fix the cause and run it again. Do not weaken a check to make it pass.

For a stack without `package.json`, do the same steps by hand in a fresh clone.

Then use the running app yourself. With a browser tool, complete the journey at desktop and phone widths and look at the screenshots. Without one, send the journey's real requests and say that the interface was not checked by eye.

If the same failure survives three different fixes, stop and report it.

## 7. Hand over

Keep it short:

1. What the user can do now, and the exact commands to run it.
2. The proof result, plus anything that failed or was not checked.
3. Assumptions worth correcting, stand-ins that need real accounts, and what was left out.

Describe only what you saw work. "Production-ready" is a claim about hosting, backups, monitoring and security review, so do not make it from a local run.

Deploy, publish, push or create paid resources only when the user asks.
