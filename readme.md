# Product Builder

> An agent skill that turns an idea into a web app, then proves it runs on a machine that isn't yours.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Coding agents are quick to say an app is finished. Then you clone it and find a missing file, an undocumented variable or a test that never ran.

This skill makes the agent check first. It copies only the files git would ship into an empty directory, removes your personal environment variables, then installs, builds, tests and serves that copy. This is the output for a houseplant tracker it built from one sentence:

```text
ok      install  13.4s
ok      build  5.7s
ok      typecheck  1.4s
ok      lint  2.2s
ok      test  2.5s
ok      serve  GET / returned 200
ok      test:e2e  6.1s

PROVEN: a clean copy installs, passes its checks and serves.
```

## Install

```sh
npx skills add oleg-koval/product-builder
```

Then ask your agent for something:

```
Build me something to keep track of my houseplants. I keep killing them.
```

More in [EXAMPLES.md](EXAMPLES.md).

<details>
<summary>Install without the CLI</summary>

Clone the repository into your agent's skills directory. For Claude Code:

```sh
git clone https://github.com/oleg-koval/product-builder ~/.claude/skills/product-builder
```

Codex reads `~/.agents/skills/`, and Cursor reads `.cursor/skills/` inside a project. Copy the whole directory, because `SKILL.md` uses `scripts/` and `references/`.

</details>

## What it does differently

- **Builds what you described.** It adds accounts, a database or payments only when the idea needs them.
- **Keeps your stack.** In an existing app it follows your conventions. The [default stack](references/default-stack.md) is only for empty projects.
- **Asks only when a wrong guess is expensive.** It writes down its other assumptions so you can correct them.
- **Runs without accounts.** Paid services get a local stand-in until you connect your own.
- **Tests the rules,** including that the server refuses the wrong person.
- **Reports honestly,** including what failed and what it left out.

It does not deploy your app or make it ready for production. Hosting, backups, monitoring and a security review are still yours to do.

## Use the proof on its own

[`scripts/prove.mjs`](scripts/prove.mjs) has no dependencies and works on any git project with a `package.json`, however it was written:

```sh
node scripts/prove.mjs path/to/project --expect "Welcome"
```

Add `--port 3111` if the app always uses that port. If the project's `setup` starts Docker Compose, the copy gets its own containers and they are removed afterwards.

It needs Node.js 20+, git, and macOS or Linux. It supports npm, pnpm, Yarn (version 2 or later) and Bun. It runs the project's own install and package scripts, so use it only on code you trust.

## Does it work?

See [evals/README.md](evals/README.md) for the test prompts, the results against the previous version, and what has not been tested.

## Make it yours

Fork it and edit [`references/default-stack.md`](references/default-stack.md) to change the stack. The workflow in `SKILL.md` does not depend on it.

## Contributing

Useful contributions:

- **A failure.** Open an issue with your prompt, agent, model and the proof output.
- **A default stack** for another framework, with a proof run of an app built from it.
- **A check** that `prove.mjs` misses, with a test that fails without it.

Run the script's tests with `node --test evals/check-prove.mjs`. If you change `SKILL.md`, rerun the prompts in `evals/` and include the results, worse ones too.

## Install telemetry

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
Cloning the repository does not use this CLI.

## License

[MIT](LICENSE)
