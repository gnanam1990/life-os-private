# Sequence plan

This is not a dated schedule. The owner has said not to plan against a deadline, so the order below is by dependency only and no date is attached to any step. A step starts when everything it needs is merged.

The event closes submissions on 20 December 2026 at 11:59 PM Pacific (21 December 2026, 1:29 PM IST). Module M18, the event entry, needs only sync point SP2. It does not wait for SP3 to SP8.

Sources: `08-reference/module-index.md` (modules, dependencies, sync points) and `WORK-SPLIT.md` sections 3, 6 and 7. Where they differ from this file, they win.

## How to read it

- Even modules are Claude's. Odd modules are Devin's.
- Between sync points a lane never waits for the other lane's code. It builds against `packages/contracts` and uses test doubles that live only inside tests.
- The integration modules (M16, M20, M36) are where the real parts are joined and run on the real path.
- An owner step (HUMAN-n) stops the agent that reaches it. Nothing continues past it until the owner has done it.

## Sync points at a glance

| Point | Name | Needs merged | Then |
|---|---|---|---|
| SP0 | Base | M00 | M01 (Devin) and M02 (Claude) start |
| SP1 | Contracts | M01 | Tag `contracts-v1`. Both lanes run in parallel |
| SP2 | First case | M03 M05 M07 M09 M11 M13 (Devin) and M04 M06 M08 M10 M12 M14 (Claude) | M16 runs T01 to T31. Tag `first-case`. M18 can start |
| SP3 | Phone | M16 | M20 runs the first case on Android and iOS |
| SP4 | Templates | M15 (Devin) and M16 | M22 adds the other six templates |
| SP5 | Workspaces A | M17 M19 M21 M23 M25 (Devin) and M22 | M24 builds five workspaces |
| SP6 | Workspaces B | M27 (Devin) and M22 | M26 and M28 build the rest and drafts |
| SP7 | Authority, learning, recovery | M29 M31 M33 (Devin) | M30, M32, M34 build screens and the vault review |
| SP8 | Release | M35 M37 (Devin) and all Claude modules | M36 runs W01 to W26 on every platform, tags `v1.0.0` |

## SP0 | Base

| | Claude lane | Devin lane |
|---|---|---|
| Before SP0 | M00: repo, pnpm monorepo skeleton, CI, PR template, protected `main`, agent rule files | Waits |
| Must be merged to pass | M00 | |

Owner steps in M00:

| Step | What the owner does |
|---|---|
| HUMAN-1 | Confirm the repo owner and name (`gnanam1990/life-os`), that it is public, and that `docs/build-pack/` may be public. If not, create it private and record in `docs/DECISIONS.md` that it becomes public in M18 |
| HUMAN-2 | Install the Devin GitHub app on the repo and confirm Devin can push a branch and open a pull request |

## SP1 | Contracts

| | Claude lane | Devin lane |
|---|---|---|
| In parallel after SP0 | M02: real-source checks S1, S2, S3, S6, S7, with recorded fixtures and decisions | M01: `packages/contracts` (zod schemas, ports, route table). The files in `08-reference/schemas/` are its second source of truth |
| Must be merged to pass | | M01, then tag `contracts-v1` |

Owner steps in M02:

| Step | What the owner does |
|---|---|
| HUMAN-3 | Create the Monid account and key and put the key in `.env.local` yourself. Decide whether to claim the event credit |
| HUMAN-4 | Name one real appliance model number to look up, and a spend cap for all checks in M02 (suggested 0.25 USD) |

## SP2 | First case

After SP1 both lanes build in parallel. Each module starts as soon as its own "Depends on" is merged.

| | Claude lane | Devin lane |
|---|---|---|
| Order of work | M04 library and validator, M06 model layer (needs M04), M08 shell and fixed views, M10 first case screens (needs M03, M04, M08), M12 invoice worker, M14 desktop app (needs M02, M08) | M03 money and engine, M05 storage, M07 Monid client and broker (needs M02 for the recorded fixtures), then M09 application core (needs M03, M05, M07), M11 opinions (needs M03), M13 price watch (needs M05, M07) |
| Also available to start | | M15 templates (needs M03) and M17 importers (needs M01). They are not needed for SP2 |
| Must be merged to pass | M04 M06 M08 M10 M12 M14 | M03 M05 M07 M09 M11 M13 |
| Then | M16: wire both lanes in `apps/service/src/main.ts` and `apps/desktop/src/compose.ts`, run T01 to T31 on the real path, tag `first-case` | |

Owner steps:

| Step | Module | What the owner does |
|---|---|---|
| HUMAN-5 | M06 | Choose the model endpoint and put its key in `.env.local` yourself. If it is Nebius Token Factory, switch on Zero Data Retention before any call |
| HUMAN-6 | M12 | Pick one real invoice file for check S8. It stays on the machine |
| HUMAN-7 | M14 | Watch check T29 once on Windows: close the window, let a watch cross its target, confirm the notification arrives |
| HUMAN-8 | M16 | Enter your own first case in the app: the real appliance, quote, envelope and trip. Nothing you enter is committed |

### The event entry (M18) needs only SP2

| | Claude lane |
|---|---|
| Work | Dry run of the form against `07-demo-and-submission/submission-checklist.md`, title, one line, repo link, post text, README setup from a clean clone |
| Owner steps | HUMAN-9: record the video of the real app, upload it, publish the public post, submit the form. The agent does none of these. HUMAN-10: tick "Best Use of Monid" only if a real Monid call is visible in the video |

The video is recorded from the real app on the owner's own case, so HUMAN-8 comes first. The pre-recording checklist is the start of `07-demo-and-submission/demo-script.md`.

## SP3 | Phone

| | Claude lane | Devin lane |
|---|---|---|
| Work | M20: Capacitor shell, `platform-mobile` ports, checks S14 and S15 | M37 needs M14 and M20, so it can start once M20 is merged |
| Must be merged to pass | M16 | |

Owner step:

| Step | What the owner does |
|---|---|
| HUMAN-11 | Android: install the build on your phone and run the first case once. iOS: an Apple developer account and a Mac or a macOS CI runner are needed to sign and install. Provide them, or leave iOS at "built in CI, not run on a device" |

## SP4 | Templates

| | Claude lane | Devin lane |
|---|---|---|
| Work | M22: the other six templates in the UI and the screens every workspace shares | M15 (if not already merged): templates as data and the further calculations |
| Must be merged to pass | M16 | M15 |

No owner step.

## SP5 | Workspaces A

Devin's modules run in this dependency order: M17 (needs M01), M21 (needs M05), M19 (needs M05, M17), M23 (needs M13, M19, M21), M25 (needs M15, M19, M21, M23).

| | Claude lane | Devin lane |
|---|---|---|
| Work | M24: screens of the five household-money workspaces (needs M22 and M25) | M17 importers, M19 ledger, M21 workspaces and grants, M23 monitor catalog, M25 services |
| Must be merged to pass | M22 | M17 M19 M21 M23 M25 |

No owner step. Checks S10 and S11 (real statement, `.eml`, `.ics`) wait for HUMAN-14 in M36.

## SP6 | Workspaces B

| | Claude lane | Devin lane |
|---|---|---|
| Work | M26: the remaining eleven workspaces, custom set-up and the Vaults screen (needs M22, M27). M28: drafts, text preview and the local model route (needs M06, M24) | M27: services for the remaining workspaces (needs M25) |
| Must be merged to pass | M22 | M27 |

Owner step:

| Step | Module | What the owner does |
|---|---|---|
| HUMAN-12 | M28 | Judge the ten drafts of check S12 (local model against hosted) and choose the default route for private text |

## SP7 | Authority, learning, recovery

Devin's modules: M29 (needs M21), M31 (needs M11, M21), M33 (needs M05, M21).

| | Claude lane | Devin lane |
|---|---|---|
| Work | M30 memory and scorecard screens (needs M22, M31). M32 approval inbox, progress and voice question (needs M12, M29). M34 recovery screens and the vault review (needs M14, M20, M33). Check S16 (move a vault by backup file) is in M34 | M29 authority and action state machine, M31 learning engine, M33 lock, backup, restore and audit journal |
| Must be merged to pass | | M29 M31 M33 |

Owner step:

| Step | Module | What the owner does |
|---|---|---|
| HUMAN-13 | M32 | Speak the twenty questions of check S9 so recognition of amounts and dates can be measured |

## SP8 | Release

Devin's modules: M35 (needs M29), M37 (needs M14, M20).

| | Claude lane | Devin lane |
|---|---|---|
| Work | M36: W01 to W26 on every platform on real files and real lookups, release evidence, tag `v1.0.0` | M35 connector contract and local tool server. M37 release pipeline for every platform |
| Must be merged to pass | M24 M26 M28 M30 M32 M34 | M35 M37 |

Owner steps:

| Step | Module | What the owner does |
|---|---|---|
| HUMAN-14 | M36 | Provide your own files for S10 and S11: one statement PDF, one statement CSV, one `.eml`, one `.ics`. They stay on your machine |
| HUMAN-15 | M36 | Confirm each release blocker is clear before the tag |
| HUMAN-16 | M37 | Signing material is the owner's: a Windows code-signing certificate, an Apple developer account, an Android upload key. Add each as a repository secret yourself, or leave that platform unsigned |

## All owner steps in one list

| Step | Module | Sync point | What |
|---|---|---|---|
| HUMAN-1 | M00 | SP0 | Confirm repo owner, name, visibility, and what in `docs/build-pack/` may be public |
| HUMAN-2 | M00 | SP0 | Install the Devin GitHub app and confirm it can open a pull request |
| HUMAN-3 | M02 | SP1 | Create the Monid account and key; put the key in `.env.local` yourself |
| HUMAN-4 | M02 | SP1 | Name one real model number and a spend cap for the checks |
| HUMAN-5 | M06 | SP2 | Choose the model endpoint; put its key in `.env.local` yourself |
| HUMAN-6 | M12 | SP2 | Pick one real invoice for check S8 |
| HUMAN-7 | M14 | SP2 | Watch check T29 on Windows |
| HUMAN-8 | M16 | SP2 | Enter your own first case |
| HUMAN-9 | M18 | after SP2 | Record, upload, post publicly, submit |
| HUMAN-10 | M18 | after SP2 | Tick "Best Use of Monid" only if a real Monid call is visible |
| HUMAN-11 | M20 | SP3 | Run the Android build; provide iOS signing or leave iOS unrun |
| HUMAN-12 | M28 | SP6 | Judge ten drafts; choose the private text route |
| HUMAN-13 | M32 | SP7 | Speak twenty questions for S9 |
| HUMAN-14 | M36 | SP8 | Provide your own statement, `.eml` and `.ics` files |
| HUMAN-15 | M36 | SP8 | Confirm release blockers are clear |
| HUMAN-16 | M37 | SP8 | Add signing secrets yourself, or leave a platform unsigned |

Standing rule: an agent never types, prints or commits a key, never creates an account, never posts, submits or pays.
