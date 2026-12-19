# Life OS build pack | START HERE

This folder is everything two coding agents need to build Life OS with no other context: the product requirements, the technical design, the test plan, the UI spec, 38 module specs, a ready prompt for each module, and the split of work between **Claude** and **Devin**.

Nothing in this pack is built yet. It is a plan and a set of instructions. Written on 19 December 2026.

## The idea in 30 seconds

Life OS is one app for a person with many roles. When something changes (the washing machine breaks nine days before a family trip, and a replacement just dropped in price), it shows what each option does to the plans the owner has protected, gives three separate opinions, saves the decision, and keeps watching until the outcome is verified.

- **No chat window.** Each screen is composed with OpenUI from the state of the case.
- **Code owns the numbers.** Money, permissions and stances are computed in code. The model only arranges IDs and labels.
- **Real prices, with a cost cap.** Public listings come through Monid. Every outside call is listed on a Receipt screen.
- **Local first.** One encrypted vault per role, on the device. No account and no telemetry.
- **Every platform.** Desktop apps for Windows, Linux and macOS and mobile apps for Android and iOS, from one TypeScript codebase.
- **Working, not staged.** The shipped app holds no sample data and no recorded mode.

It is entered in the Burn the Chat event (Application track). The entry needs only the first case; the pack covers the whole product.

## Two agents, two lanes

| | Claude | Devin |
|---|---|---|
| Modules | Even numbers, M00 to M36 (19 modules) | Odd numbers, M01 to M37 (19 modules) |
| Where | The owner's Windows machine | Devin's cloud machine, through pull requests |
| Builds | Screens, the OpenUI library, the model layer, the desktop and phone apps, the invoice worker, real-source checks, end-to-end runs | Contracts, the engine, storage, the Monid client, the application core, importers, ledger, monitors, grants, authority, learning, backup, the release pipeline |
| Needs keys | Yes, typed by the owner | No |

The full split, the folder ownership table, the contract change rule and the sync points are in `WORK-SPLIT.md`.

## How to start

**Claude**

1. Unzip this pack into any folder.
2. Open a new Claude Code session in that folder.
3. Paste `06-prompts/claude/00-bootstrap.md`.
4. It runs module M00, which creates the GitHub repo, copies this pack into the repo at `docs/build-pack/`, and puts `AGENTS.md` and `CLAUDE.md` at the repo root.
5. For each later module: a new session in the repo, and the next prompt from `06-prompts/claude/`.

**Devin**

1. Wait until M00 is merged and the Devin GitHub app is installed on the repo.
2. Start a Devin session on the repo and paste `06-prompts/devin/00-bootstrap.md`.
3. For each later module: a new session, and the next prompt from `06-prompts/devin/`.

One module per session. A lane may start a module as soon as everything in its "Needs first" column is merged.

## Reading order

1. `README.md` (this file)
2. `WORK-SPLIT.md`
3. `AGENTS.md`, then `CLAUDE.md` if you are Claude
4. `01-PRD.md`
5. `02-TDD.md`
6. `00-context/05-feasibility-and-gaps.md`
7. `03-TEST-PLAN.md` and `04-UIUX-SPEC.md`
8. Your module spec in `05-modules/` and its prompt in `06-prompts/`

## What is in the pack

```
README.md                         this file
WORK-SPLIT.md                     who builds what; folder ownership; contract rule; sync points; owner steps
AGENTS.md                         rules for both agents (copied to the repo root; Devin reads it by itself)
CLAUDE.md                         extra rules for the Claude lane (copied to the repo root)
01-PRD.md                         product requirements
02-TDD.md                         technical design
03-TEST-PLAN.md                   tests to write first; T01 to T31; W01 to W26; red-team cases; release evidence
04-UIUX-SPEC.md                   design tokens, components, every screen and its states
00-context/
  00-full-plan.md                 the full 36-section plan with all sources
  01-hackathon-brief.md           event facts, judging map, submission fields
  02-sponsor-docs-digest.md       exact OpenUI, Monid, Nebius, cookbook and Devin facts
  03-research-evidence.md         problem evidence and similar products
  04-builder-assets.md            the owner's earlier repos and what to lift from each
  05-feasibility-and-gaps.md      verified facts, gaps, fallback ladders, checks S1 to S16
05-modules/                       38 module specs, M00 to M37
06-prompts/
  00-bootstrap.md                 which prompt to paste for which agent
  claude/00-bootstrap.md          first prompt for Claude, then 19 module prompts
  devin/00-bootstrap.md           first prompt for Devin, then 19 module prompts
07-demo-and-submission/
  demo-script.md                  timed script for the event video, recorded from the real app
  video-storyboard.md
  writeup-draft.md
  x-thread-draft.md
  submission-checklist.md
08-reference/
  module-index.md                 modules, tests, checks, packages, component names
  env.example                     every configuration name, with empty values
  schemas/                        JSON Schema for every record, with test examples
  day-plan.md                     the sequence plan, by dependency
  risk-register.md
  cut-list.md                     the deferral order
  glossary.md
```

## Rules that are never broken

1. Nothing shipped is mocked, sampled, replayed or simulated. Test doubles and recorded responses live only in tests.
2. Code decides money, permissions and safety. The model writes IDs and labels, never amounts.
3. No chat window. English only.
4. Tests first. One module, one branch, one pull request. CI green before merge. Never push to `main`.
5. No secret in code, logs, fixtures or chat. The owner types keys.
6. An agent never creates an account, posts, submits, pays or spends credits. It stops at every `[HUMAN]` step.
7. Each agent edits only its own folders.
8. Report what is verified and what is not. Do not state whether the product can or cannot be finished by a date.

## Where this pack differs from the usual layout

| Usual | Here | Why |
|---|---|---|
| One prompt folder | `06-prompts/claude/` and `06-prompts/devin/` | Two agents |
| `CLAUDE.md` only | `AGENTS.md` plus `CLAUDE.md` | Devin reads `AGENTS.md`; both share one rule set |
| A dated day plan | `08-reference/day-plan.md` is a sequence plan by dependency, with no dates | The owner asked not to plan against a deadline. The event's closing time is stated once, as a fact, in `00-context/01-hackathon-brief.md` |
| A cut list of features to fake or drop | `08-reference/cut-list.md` is a deferral order of whole modules | A module is built for real or left out whole. Nothing is replaced by a mock |
| "What is mocked" in the honesty section | "Nothing in the shipped app is mocked" | The owner's rule |

## Checks to run first

These turn the riskiest assumptions into facts. Each belongs to a module and writes its result to `docs/PROVEN.md`.

| Check | Settles | Module |
|---|---|---|
| S1, S2, S3 | Monid input shapes, response fields, currency, cost, for Amazon, eBay and the other sources | M02 |
| S6, S7 | Encrypted database, key store and background notification on desktop | M02, M14 |
| S4 | How often the chosen model returns a valid screen | M06 |
| S5 | Engine vectors A to F | M03 |
| S8 | Invoice reading on a real invoice | M12 |
| S14, S15 | Encrypted storage, notifications, background interval and text recognition on a phone | M20 |
| S9 to S13, S16 | Speech, statements, mail and calendar files, local drafting, installers, moving a vault to a phone | M28 to M37 |

The full list is in `08-reference/module-index.md`. The fallback ladders are in `00-context/05-feasibility-and-gaps.md` section 3.

## What was and was not verified for this pack

Verified on 19 December 2026 by reading public pages (sources in `00-context/02-sponsor-docs-digest.md`):

- OpenUI package versions, parser and renderer API names, the CLI flags, and that issue #1978 is still open.
- The organizer cookbook's Monid call, package versions and Node requirement.
- Monid routes, headers, status values, error codes and listed prices.
- The event's rules, submission fields and closing time.
- The two Nebius model IDs and base URL.
- How Devin reads `AGENTS.md`, handles secrets and works with pull requests.

Not verified:

- No account was created, no key was used and no call was made to Monid, to a model endpoint or to any other service.
- No code was written or run. No library named in the design was installed or tried on any platform.
- The exact input keys of each Monid endpoint, the model validity rate, encrypted storage on each platform, phone background behaviour, invoice reading and speech accuracy are all unknown until their checks run.
- The owner's earlier repos named in `00-context/04-builder-assets.md` were not opened.
- Whether Devin can merge its own pull request on this repo. The rules cover both cases.
