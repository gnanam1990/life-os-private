# Builder assets

The owner's earlier repos, and the pattern each Life OS module can lift from them.

**Read this first: the repos were not opened for this pack.** Everything below comes from one summary file about the owner's public repos (`MY_STACK.md`, built on 8 November 2026). No file, folder or function inside any repo was read. So every lift starts with reading that repo. Where this file says "look for", it means look and see whether it is there.

## 1. Rules for a lift

1. **Read before lifting.** Open the repo, find the pattern, and confirm it does what the summary says. If it is not there, or it does something else, build from the module spec.
2. **The module spec wins.** A lift never changes a name, a port, a route or a test in `02-TDD.md` or the module spec.
3. **Lift the pattern, not the code.** Most of these repos are about agent payments on a blockchain. Several are written in Go or Solidity. Life OS is TypeScript, moves no money and uses no chain. What transfers is the shape of a design and the style of its tests.
4. **A lift is never a blocker.** If the agent cannot reach a repo, it builds from the module spec and carries on.
5. **Copy no secret and no data.** No key, no environment file, no recorded run and no sample data comes across. Nothing lifted may add a mocked, sampled or replayed part to the shipped product.
6. **Check before copying a file.** If a file is copied and not rewritten, check the repo's licence file and any third-party code inside that file first.
7. **Say what was lifted.** Name the source repo and the pattern in the pull request description.

Where the repos are: under the same GitHub owner as the Life OS repo. Owner step HUMAN-1 confirms that owner. Read a repo outside the Life OS working tree. Never add one as a dependency or a submodule.

## 2. The repos

Stack and size are as written in the summary file. They may be out of date.

| Repo | Stack | What the summary says it is | Pattern worth lifting | Size noted |
|---|---|---|---|---|
| `flowops` | Go, Solidity, Next | A control and evidence plane for agent payments: authorize, then human approval, then a bounded envelope, then reconcile against settlement evidence | Policy engine. Approval flow. Bounded envelope with caps. Settlement reconciler | 377 commits, 214 tests |
| `uptimebuyer` | TypeScript, Fastify, Postgres | A refrigeration fault becomes an evidence-bound recovery plan. Spending stays inside a bounded, broker-isolated authority. The incident closes only on independent telemetry | The incident, spend, proof loop. A broker that isolates authority. Closing only on independent evidence | 243 commits, 243 tests |
| `sherpa` | TypeScript, Solidity, Next, MCP | A natural-language agent: text becomes an intent, deterministic safety checks run, a confirmation card is shown before anything happens | Intent parser. Deterministic checks after the model. Confirmation cards | 305 commits, 186 tests, 2 security reviews |
| `corporate-action-guard` | Not stated | Fail-closed preflight receipts, so an integration cannot act on stale state | Fail-closed receipts. Adapter verification. Adversarial scenario tests | 86 commits, 8 of 8 adversarial scenarios |
| `accessforge` | Python, TypeScript | Evidence-grounded accessibility work: reproduce a barrier with a real screen reader, prepare a constrained repair, rerun independently | Evidence pipeline. A Python and TypeScript boundary. Screen-reader harness | 689 commits, 244 tests |
| `webmcp-loom` | Not stated | One semantic tool surface for outside agents and for an in-app agent | One tool surface with one set of rules for every caller | 110 commits |
| `argus` | Go | A provider-agnostic computer-use agent: observe, think, act | Provider-agnostic model client. Driving a desktop window | 70 commits, 95 tests |

Also named in the summary, with a narrower use:

| Repo | Pattern | Possible use |
|---|---|---|
| `sieve` / `zero-review` (Go) | Provider-agnostic model calls. Findings are kept only when they anchor to a real line | Checking model output against known IDs (M04, M06) |
| `tollbooth` | Never pay for a missing response | Reading the billed cost of a run that returned no data (M02, M07) |
| `heirloom` / `heirloom-protocol` | An inactivity and liveness state machine. Guardian recovery | Catch-up after missed checks (M13). Recovery flows (M33, M34) |

Ideas that repeat across these repos, and where Life OS already asks for the same thing:

| Repeating idea | Where Life OS asks for it |
|---|---|
| Deterministic policy decides, not the model | The engine computes every amount (M03). Authority levels are decided in code, and no function takes model output as an authority input (M29) |
| Bounded authority: caps, scopes and human approval | `maxCost` on every run and the allow-list in the `LookupBroker` (M07). Grants (M21). The Approval inbox (M32) |
| Receipts and evidence that fail closed | One `OutboundCall` row per outside call (M07). The Receipt screen (M08). The audit journal (M33) |
| Honest status: say what is and is not proven | `docs/PROVEN.md`, `docs/STATUS.md`, and the ⚠ marks in this pack |

## 3. Lift map by module

Fit: **Strong** means the pattern matches the module's main job. **Partial** means one idea transfers. **None** means the summary names nothing useful, so build from the spec.

| Module | Title | Lift from | What to look for | Fit |
|---|---|---|---|---|
| M00 | Repo scaffold, CI and agent rules | `uptimebuyer`, `sherpa` | The layout of a TypeScript repo with tests and CI. The "what is proven" section of the README, as a model for `docs/STATUS.md` and `docs/PROVEN.md` | Partial |
| M01 | Shared contracts | `sherpa`, `corporate-action-guard` | How the intent and the receipt are typed at a boundary. Use only the idea: Life OS contracts are the zod schemas in `02-TDD.md` | Partial |
| M02 | Real-source checks | `corporate-action-guard`, `tollbooth` | Scenario scripts that record a pass or a fail with evidence. The check that nothing was paid for an empty response (S1 and S2 record `cost` on a run with no data) | Partial |
| M03 | Money and the calculation engine | `sherpa`, `flowops` | Deterministic checks kept apart from the model. Invariants written as tests | Strong (principle) |
| M04 | OpenUI component library and validator | `sieve` / `zero-review`, `sherpa` | Keeping only model output that anchors to a known ID, as `validateProgram` does with `allowedIds`. The content of a confirmation card, for `DecisionBar` | Partial |
| M05 | Storage, vaults and migrations | `uptimebuyer` | Repository and migration layout on Postgres. The summary names no encrypted-storage work, so the storage ladder is built from `02-TDD.md` section 10.2 | Partial |
| M06 | Model client, routes and screen generation | `sieve` / `zero-review`, `argus`, `sherpa` | A model client that works with any provider. Parse, check, and refuse when the reply is invalid. Two of these are Go; port the shape | Partial |
| M07 | Monid client, lookup broker and receipts | `corporate-action-guard`, `flowops`, `uptimebuyer`, `tollbooth` | Fail-closed receipts: no receipt row, no call. A cap checked before the call and the bill checked after. A broker that is the only way out. Reconciling what was billed against what was expected | Strong |
| M08 | App shell, design tokens and fixed views | `sherpa`, `accessforge` | The confirmation card, for the Decide confirmation. The screen-reader harness, for keyboard and accessibility tests (T27) | Partial |
| M09 | Application core and the HTTP host | `uptimebuyer` | Service layout and error handling at the HTTP edge (it uses Fastify; Life OS uses Hono). The summary counts Hono in 26 of the owner's repos but does not name them | Partial |
| M10 | First case screens | `sherpa`, `uptimebuyer` | Confirmation before a decision. A plan in which each claim points to its evidence, for `EvidenceChip` | Partial |
| M11 | Opinions and the case description | `sherpa`, `uptimebuyer` | The intent parser: free text becomes a typed structure, then code checks it. A plan bound to evidence, for opinions that cite evidence IDs | Partial |
| M12 | Invoice reading worker | `accessforge` | A Python worker behind a TypeScript client. Keeping the raw capture next to the reading. The independent rerun. It is not a text-recognition project | Partial |
| M13 | Price watch and the scheduler | `uptimebuyer`, `heirloom` | A loop from a detected event to an action to a proof. A state machine for missed intervals, for the single catch-up check (T21) | Partial |
| M14 | Desktop app for Windows, Linux and macOS | None | The summary names no Electron or installer work | None |
| M15 | Case templates and further calculations | `sherpa`, `flowops` | The same as M03 | Strong (principle) |
| M16 | First case, end to end | `uptimebuyer`, `corporate-action-guard` | An end-to-end run that closes only on independent evidence, as the invoice closes the case. Adversarial scenarios as the style for tests T01 to T31 | Partial |
| M17 | File importers | `accessforge` | Keeping the source and where each value came from. The summary names no PDF, mail or calendar parsing work | Partial |
| M18 | Video and event entry | None | Use the honest-status habit in the write-up: say what is proven and what is not | None |
| M19 | Ledger and reconciliation | `flowops` | The settlement reconciler: match what was expected against what the evidence shows, and mark what stays open | Strong |
| M20 | Mobile apps for Android and iOS | None | The summary names no Capacitor or phone work | None |
| M21 | Workspaces, roles and grants | `flowops`, `uptimebuyer` | The bounded envelope: scope, cap, expiry. Authority that is isolated per actor | Strong |
| M22 | Template components and case screens | `sherpa` | Confirmation cards, as in M10 | Partial |
| M23 | Monitor catalog | `uptimebuyer`, `heirloom` | Fault detection rules that open an incident. Liveness rules | Partial |
| M24 | Workspace screens: money and family | None | Reuse what M08 and M10 lifted | None |
| M25 | Workspace services: money and family | `flowops` | The reconciler, as in M19 | Partial |
| M26 | Workspace screens: work, assets and the rest | None | Reuse what M08 and M10 lifted | None |
| M27 | Workspace services: work, assets and the rest | None | Build from the spec | None |
| M28 | Drafts, text preview and the local model route | `flowops`, `sherpa`, `sieve` / `zero-review` | Nothing leaves without approval. A preview before sending. A model client that can point at a local endpoint | Partial |
| M29 | Authority levels and the action state machine | `flowops`, `sherpa`, `uptimebuyer` | The policy engine and the approval flow: authorize, approve, act inside a bound, reconcile. This is the closest match in the whole list | Strong |
| M30 | Memory, evaluation mode and scorecard screens | None | Use the honest-status habit: the scorecard shows what is not yet known | None |
| M31 | Learning engine | None | Build from the spec | None |
| M32 | Approval inbox, agent progress and voice question | `flowops`, `sherpa` | The approval screens. Turning a spoken or typed question into a typed intent | Strong (approval) |
| M33 | Panic lock, backup, restore and the audit journal | `flowops`, `corporate-action-guard`, `heirloom` | An evidence log that cannot be skipped. Receipts that fail closed. Recovery states | Partial |
| M34 | Recovery screens and the vault review | `heirloom` | The steps of a recovery flow as the user sees them | Partial |
| M35 | Connector contract and local tool server | `webmcp-loom`, `corporate-action-guard`, `sherpa` | One tool surface for outside agents and the in-app agent. Adapter verification, for the connector conformance kit. MCP server wiring | Strong |
| M36 | Whole product, end to end, on every platform | `corporate-action-guard`, `accessforge` | Adversarial scenarios as the style for tests W01 to W26. The screen-reader harness for the accessibility pass | Partial |
| M37 | Release pipeline for every platform | `sieve` / `zero-review` | Release automation for a packaged tool. It is a Go binary, so only the workflow shape transfers | Partial |

## 4. About argus

`argus` drives a desktop by looking at the screen and acting. It is listed because it was asked for, not because a module needs it.

- The pack's test tools are Vitest, fast-check, Playwright and pytest (`02-TDD.md` section 13.1). No module adds `argus`.
- Its model client may be worth reading for M06, as noted in the table.
- Checks that need a person stay with the owner. Example: watching the desktop notification in T29 is owner step HUMAN-7.

## 5. What does not transfer

| In the earlier repos | In Life OS |
|---|---|
| Smart contracts, escrow, on-chain settlement | None. Life OS moves no money and holds no funds |
| Wallets, signers, payment protocols | None. The only paid outside calls are Monid runs, billed to the owner's Monid balance, and the model endpoint the owner sets up |
| Agents that spend on their own inside a cap | Life OS never buys. An action that commits the owner to something outside waits for the owner's approval (M29, M32) |
| Server databases (Postgres) | Encrypted SQLite on the device (`02-TDD.md` section 10) |
| Hosted services | The app runs on the device. The outside calls are Monid lookups, the model endpoint the owner sets up, and map tiles. Each one is a row on the Receipt screen |
| Recorded or sample runs for a showcase | Not allowed in the shipped product. Recorded responses are test fixtures only |

## 6. Limits of this file

- The source is a summary of public repos built on 8 November 2026. Commit and test counts may have changed.
- The summary describes each repo in one line. A pattern may be smaller, larger or shaped differently than the line suggests.
- Private repos are not in the summary.
- No fit rating was tested. Each rating is a reading of two one-line descriptions side by side.
