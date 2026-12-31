# Evaluation

Results from 31 December 2026, comparing this version with the previous one (commit `a1a23b2`). Model and agent: claude-sonnet-5-6 / Claude Code 2.1.358.

This is a small test: one model, one agent, and one counted build per case. Treat it as evidence that the skill works, not as a benchmark.

## Summary

- **Both versions built working apps.** The previous version did not produce broken code in these cases.
- **The new version starts when it should.** The previous one never loaded unless named.
- **The new version's apps ran from a clean copy with no manual steps.** One of the previous version's apps needed a secret, a database and a migration set up by hand.
- **The new version cost more on the small feature,** about $0.27 against $0.15, because it also checked a clean copy and used the page in a browser.

## Does it load at the right time?

Each prompt ran three times unless noted, without naming the skill.

| Prompt | Should load | Previous | New |
| --- | --- | --- | --- |
| build me something to keep track of my houseplants, i keep killing them | yes | 0 of 3 | 3 of 3 |
| I need a little website where my running club can sign up for weekend runs | yes | 0 of 3 | 2 of 3 |
| Let people filter the saved links by tag. Add that to this app. | yes | 0 of 3 | 3 of 3 |
| In this app, why does POST /api/links return 400 when the title is only spaces? | no | 0 of 1 | 0 of 3 |
| There's a typo in README.md: 'bookmark' should be 'link'. Fix it. | no | 0 of 1 | 0 of 3 |
| Review src/app.js for security problems, don't change anything. | no | 0 of 1 | 0 of 3 |
| Rename the function openDb to openDatabase everywhere. | no | 0 of 1 | 0 of 3 |

The previous version's last five rows used an earlier test setup with a lower turn limit. In plan mode, neither version loaded.

## Does the result work?

The skill was named in these prompts, so both versions were used. Each result was then checked separately with `scripts/prove.mjs`.

**Houseplants:** "build me something to keep track of my houseplants, i keep killing them"

| | Previous | New |
| --- | --- | --- |
| What it built | Next.js, PostgreSQL in Docker, sign-in | One page that keeps its data in the browser |
| Runtime dependencies | 7 | 2 |
| Clean copy | Installs, builds, passes tests and serves. Browser test not confirmed (see below) | Proven |

**Climbing gym:** "Build me an app for our climbing gym: route setters log routes (name, grade, wall, date set), and members mark the ones they've climbed and give them a star rating. Members shouldn't be able to add or edit routes."

| | Previous | New |
| --- | --- | --- |
| What it built | Next.js, PostgreSQL in Docker, sign-in | Next.js, SQLite, sign-in |
| Clean copy | Fails without manual setup. Works after following its instructions | Proven |
| Tests that members are refused | Yes | Yes |

**Tags:** "Add tags to saved links in this app, and let people filter the list by tag", in a small existing Express app

| | Previous | New |
| --- | --- | --- |
| Clean copy | Proven | Proven |
| Kept the existing stack | Yes, by ignoring the skill's instructions | Yes |

## What to be careful about

- **The proof favours the new version.** The new skill tells the agent which scripts the proof expects, and the previous one did not. The previous houseplant app's browser test failed only because it starts its own server on a port the proof was already using.
- **First attempts ran out of time.** The first run of both gym apps and the previous houseplant app hit a 25-minute limit on an overloaded computer. The table uses reruns, done one at a time with a 50-minute limit. The unfinished new gym app also passed the proof.
- **The skill changed during testing.** The new tags and houseplant builds used an earlier description and lacked the note about generating into a non-empty directory. The gym rerun used the final skill text.
- **No timings are reported,** because the computer was too busy to compare them fairly.
- **Not tested:** other models, Codex, Cursor and other agents, stacks other than JavaScript, Windows, and hosting.

## Run it again

The script's own tests:

```sh
node --test evals/check-prove.mjs
```

For the builds, install the skill in an empty directory, start a new session with no other skills or personal instructions, and use the prompts above. Then run `scripts/prove.mjs` on the result.
