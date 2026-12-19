# Life OS | Work split between Claude and Devin

Two coding agents build Life OS in parallel. This file says who builds what, who may touch which folder, and where the two halves meet. It is part of the build pack and is copied into the repo at `docs/build-pack/WORK-SPLIT.md`.

Nothing in the pack is built yet. Every module is planned work.

## 1. The split in one line

**Even module numbers are Claude's. Odd module numbers are Devin's.** There are 38 modules, 19 in each lane.

| | Claude lane | Devin lane |
|---|---|---|
| Runs | On the owner's Windows machine, with the owner present | In Devin's cloud machine (Linux), through pull requests |
| Builds | Everything the owner sees or that needs the real machine: the component library, the model layer, every screen, the desktop app, the phone apps, the invoice worker, the real-source checks and the end-to-end runs | Everything that is pure logic with exact tests: contracts, money and the engine, storage, the Monid client, the application core, importers, ledger, monitors, roles and grants, authority, learning, backup, and the release pipeline |
| Needs secrets | Yes: the Monid key and the model key, typed by the owner into `.env.local` | No. Every Devin module runs its tests without a key |
| Needs the owner's real files | Yes, for the end-to-end runs | Never. The owner's statements, mail and invoices do not go to Devin |

## 2. Why the work is cut this way

- **Devin cannot see the owner's machine.** Anything that depends on Windows, a phone, a real key, a real file or a person watching a notification belongs to the Claude lane.
- **Devin is strongest on work with exact tests.** The engine vectors, the ledger rules, the state machine and the parsers each have a table of expected results. Those are Devin's.
- **The two lanes meet at a written contract.** `packages/contracts` holds every shared type. Each lane codes against it and tests against it, so neither waits for the other's code.
- **Folders do not overlap.** No folder is edited by both lanes, apart from the three project record files and the composition roots named in section 4.

## 3. The two lanes

### Claude lane (even numbers)

| Order | Module | What it delivers | Needs first |
|---:|---|---|---|
| 1 | M00 Repo scaffold, CI and agent rules | Create the GitHub repo, the pnpm monorepo skeleton, CI, the PR template, a protected main branch and the agent rule files, so both lanes start from the same base. | none |
| 2 | M02 Real-source checks | Turn the riskiest assumptions into facts with real calls and real machine tests, and hand the results to both lanes as recorded fixtures and written decisions. | M00 |
| 3 | M04 OpenUI component library and validator | Define the custom component library the model composes screens from, generate its prompt and spec, and build the validator that decides whether a generated program may be shown. | M01 |
| 4 | M06 Model client, routes and screen generation | Call any OpenAI-compatible model to compose a screen, validate the result, and fall back to the fixed view when it does not pass. | M01, M04 |
| 5 | M08 App shell, design tokens and fixed views | Build the React app shell that runs unchanged in a browser, the desktop shell and the mobile shell, with the fixed screens that must work without any model. | M01 |
| 6 | M10 First case screens | Build Capture, Compare, Plan impact, Opinions, Decide and Watchlist for the repair-or-replace case. | M03, M04, M08 |
| 7 | M12 Invoice reading worker | Read an invoice on the device and return fields with their regions and confidence, so the owner confirms instead of typing. | M01 |
| 8 | M14 Desktop app for Windows, Linux and macOS | Ship the app as a desktop program that keeps running in the tray, holds its keys in the operating system's key store and notifies the owner with the window closed. | M01, M02, M08 |
| 9 | M16 First case, end to end | Wire both lanes together and prove the first case on real input, real lookups and real storage. | M03, M05, M06, M07, M09, M10, M11, M12, M13, M14 |
| 10 | M18 Video and event entry | Prepare the event entry from the working first case. | M16 |
| 11 | M20 Mobile apps for Android and iOS | Run the same app on a phone with its own encrypted vaults, with the application core inside the app and no server. | M16 |
| 12 | M22 Template components and case screens | Extend the component library to all seven case templates and build the screens every workspace shares. | M15, M16 |
| 13 | M24 Workspace screens: money and family | Build the screens of the five workspaces that deal with household money and travel. | M22, M25 |
| 14 | M26 Workspace screens: work, assets and the rest | Build the screens of the remaining eleven workspaces, the custom workspace set-up and the Vaults screen. | M22, M27 |
| 15 | M28 Drafts, text preview and the local model route | Let the owner draft a reply, a reminder or a notice with a model only after seeing exactly what will be sent, and hand the result to their own app. | M06, M24 |
| 16 | M30 Memory, evaluation mode and scorecard screens | Show the owner what the app remembers and how well it predicts, and let them correct or forget any of it. | M22, M31 |
| 17 | M32 Approval inbox, agent progress and voice question | Build the screens where the owner approves an exact action, follows progress, and asks one spoken question. | M12, M29 |
| 18 | M34 Recovery screens and the vault review | Give the owner the lock, backup and restore controls on every device, and run the vault review that must pass before real family, finance or health records go in. | M14, M20, M33 |
| 19 | M36 Whole product, end to end, on every platform | Prove the whole product on real files and real lookups on each platform, and cut the release. | M24, M26, M28, M30, M32, M34, M35, M37 |

### Devin lane (odd numbers)

| Order | Module | What it delivers | Needs first |
|---:|---|---|---|
| 1 | M01 Shared contracts | Put every shared type into `packages/contracts` as zod schemas and TypeScript port interfaces, so both lanes code against one source of truth. | M00 |
| 2 | M03 Money and the calculation engine | Build the deterministic arithmetic of the first case as pure functions with no I/O. | M01 |
| 3 | M05 Storage, vaults and migrations | Persist every record in one encrypted database per vault behind the promise-based `Db` port, with revisions and idempotent writes. | M01 |
| 4 | M07 Monid client, lookup broker and receipts | Look up public listings through Monid with a cost cap on every run, and record every outside call at the moment it is made. | M01, M02 |
| 5 | M09 Application core and the HTTP host | Implement the service contract once as host-independent code, and expose it over HTTP for the browser and for tests. | M03, M05, M07 |
| 6 | M11 Opinions and the case description | Compute the Mirror, Advisor and Challenger stances in code, and build the amount-free description that is the only thing a model receives. | M03 |
| 7 | M13 Price watch and the scheduler | Run saved watches on a schedule that survives restarts and sleep, and raise one honest alert when a target is crossed. | M05, M07 |
| 8 | M15 Case templates and further calculations | Describe the seven case templates as data, and add the calculations the other workspaces need, under the same money rules. | M03 |
| 9 | M17 File importers | Read the owner's own files in every workspace without any account: statements, receipts, mail files, calendars and registers. | M01 |
| 10 | M19 Ledger and reconciliation | Match money that was promised against money that arrived, without double counting and without calling anything fraud. | M05, M17 |
| 11 | M21 Workspaces, roles and grants | Make each role of the owner a separate access boundary, and let facts cross only through an explicit grant. | M05 |
| 12 | M23 Monitor catalog | Add the eleven monitors beyond the price watch as rules on the scheduler, each with a clear trigger and a clear stop. | M13, M19, M21 |
| 13 | M25 Workspace services: money and family | Provide the routes and rules behind the five household-money workspaces. | M15, M19, M21, M23 |
| 14 | M27 Workspace services: work, assets and the rest | Provide the routes and rules behind the remaining eleven workspaces. | M25 |
| 15 | M29 Authority levels and the action state machine | Decide in code what may happen without the owner, and track any external commitment from preparation to verified outcome. | M21 |
| 16 | M31 Learning engine | Record decisions as episodes under separate permissions and measure prediction against the owner's first choice without leakage. | M11, M21 |
| 17 | M33 Panic lock, backup, restore and the audit journal | Let the owner stop everything at once, move or recover a vault through an encrypted file, and keep an audit trail nobody can edit. | M05, M21 |
| 18 | M35 Connector contract and local tool server | Define how a provider connection is added safely, without adding any provider connection that was not researched. | M29 |
| 19 | M37 Release pipeline for every platform | Build every installer and app package from a tag, in CI, with checksums. | M14, M20 |

### How the lanes run side by side

```mermaid
flowchart LR
    M00["M00 scaffold (Claude)"] --> M01["M01 contracts (Devin)"]
    M00 --> M02["M02 real-source checks (Claude)"]
    M01 --> CL1["Claude: M04 M06 M08 M10 M12 M14"]
    M01 --> DL1["Devin: M03 M05 M07 M09 M11 M13"]
    M02 --> CL1
    M02 -->|recorded fixtures for M07| DL1
    CL1 --> M16["M16 first case, end to end (Claude)"]
    DL1 --> M16
    M16 --> M18["M18 event entry"]
    M16 --> M20["M20 phone apps"]
    M16 --> CL2["Claude: M22 M24 M26 M28 M30 M32 M34"]
    DL1 --> DL2["Devin: M15 M17 M19 M21 M23 M25 M27 M29 M31 M33 M35 M37"]
    DL2 --> CL2
    CL2 --> M36["M36 whole product, every platform (Claude)"]
    M20 --> M36
```

## 4. Who owns which folder

| Folder | Owner | Note |
|---|---|---|
| `packages/contracts/` | Devin (M01) | Both lanes read it. Changes follow section 5 |
| `packages/core/` | Devin | Pure domain logic. No I/O, no Node imports |
| `packages/store/` | Devin | The mobile driver in `packages/platform-mobile/` is Claude's |
| `packages/monid/` | Devin |  |
| `packages/importers/` | Devin |  |
| `packages/monitors/` | Devin |  |
| `packages/app-core/` | Devin | The service contract, host-independent |
| `packages/connector-sdk/` | Devin |  |
| `apps/service/` | Devin | `src/main.ts` is edited by Claude in M16 and M36 only |
| `.github/workflows/release.yml`, `tools/release/` | Devin (M37) |  |
| `packages/openui-lib/` | Claude |  |
| `packages/model/` | Claude |  |
| `packages/platform-desktop/`, `packages/platform-mobile/` | Claude |  |
| `packages/ocr-client/`, `workers/ocr/` | Claude |  |
| `apps/web/`, `apps/desktop/`, `apps/mobile/` | Claude |  |
| `e2e/`, `tools/` (except `tools/release/`) | Claude |  |
| `fixtures/monid/recorded/` | Claude (M02) | Devin reads them in tests |
| Root config, `.github/workflows/ci.yml` | Claude (M00) | Later changes: a small `chore/` PR by whoever needs it |
| `docs/DECISIONS.md`, `docs/PROVEN.md`, `docs/STATUS.md` | Both | Append-only. One line per entry, so merges do not collide |

Rules:

- An agent edits only the folders of its own lane, and inside a module only the paths that module lists.
- A composition root (`apps/service/src/main.ts`, `apps/desktop/src/compose.ts`, `apps/mobile/src/compose.ts`) is where real implementations are wired together. Claude edits them, in the integration modules M16, M20 and M36.
- If an agent finds a bug in the other lane's folder, it opens an issue with a failing test. It does not fix it in place.

## 5. Contract change rule

After M01 is merged and tagged `contracts-v1`:

1. A change to `packages/contracts` goes in its own pull request on a branch named `contracts/<what-changes>`. It contains the contract change and its tests, and nothing else.
2. Changes are additive: a new field is optional, a new enum value is appended. A rename or a removal needs the owner's yes, because it breaks the other lane.
3. The PR description starts with `CONTRACT CHANGE` and names the modules affected. One line is added to `docs/DECISIONS.md`.
4. Either lane may open such a PR. The lane that did not open it rebases its open branch after the merge.

## 6. Sync points

| Point | Name | Needs merged | What happens |
|---|---|---|---|
| SP0 | Base | M00 | M01 (Devin) and M02 (Claude) start |
| SP1 | Contracts | M01 | Tag `contracts-v1`. Both lanes run in parallel from here |
| SP2 | First case | M03 M05 M07 M09 M11 M13 (Devin) and M04 M06 M08 M10 M12 M14 (Claude) | M16 wires both lanes and runs T01 to T31. Tag `first-case`. M18 (event entry) depends only on this |
| SP3 | Phone | M16 | M20 runs the first case on Android and iOS |
| SP4 | Templates | M15 (Devin) and M16 | M22 adds the other six templates to the UI |
| SP5 | Workspaces A | M17 M19 M21 M23 M25 (Devin) and M22 | M24 builds the five household-money workspaces |
| SP6 | Workspaces B | M27 (Devin) and M22 | M26 and M28 build the remaining eleven workspaces and drafts |
| SP7 | Authority, learning, recovery | M29 M31 M33 (Devin) | M30, M32 and M34 build their screens and the vault review |
| SP8 | Release | M35 M37 (Devin) and all Claude modules | M36 runs W01 to W26 on every platform and tags `v1.0.0` |

Between sync points a lane never waits for the other lane's code. It builds against the contract, with test doubles that live only inside tests. The integration modules (M16, M20, M36) are where the real parts are joined and run on the real path.

The order is by dependency. No date is attached to any module here. The event's closing time is a fact stated in `00-context/01-hackathon-brief.md`; M18 needs only sync point SP2.

## 7. What the owner does

Agents stop at each of these and wait.

| Step | Module | Lane | What the owner does |
|---|---|---|---|
| HUMAN-1 | M00 | Claude | Confirm the repo owner and name (`gnanam1990/life-os`), that it is public, and that `docs/build-pack/` (plan, PRD, design) may be public. If not, create it with `--private` and record in docs/DECISIONS.md that it becomes public in M18. |
| HUMAN-2 | M00 | Claude | Install the Devin GitHub app on the repo and confirm Devin can push a branch and open a pull request. |
| HUMAN-3 | M02 | Claude | Create the Monid account and key and put the key in `.env.local` yourself. The agent never types or prints a key. Decide whether to claim the event credit. |
| HUMAN-4 | M02 | Claude | Name one real appliance model number to look up, and a spend cap for all checks in this module (suggested 0.25 USD). |
| HUMAN-5 | M06 | Claude | Choose the model endpoint and put its key in `.env.local` yourself. If it is Nebius Token Factory, switch on Zero Data Retention before any call. |
| HUMAN-6 | M12 | Claude | Pick one real invoice file for check S8. It stays on the machine and is never committed. |
| HUMAN-7 | M14 | Claude | Watch check T29 once on your Windows machine: close the window, let a watch cross its target, confirm the notification arrives. |
| HUMAN-8 | M16 | Claude | Enter your own first case in the app: the real appliance, the real quote, the real envelope and trip. Nothing you enter is committed. |
| HUMAN-9 | M18 | Claude | Record the video of the real app, upload it, publish the public post, and submit the form. The agent does none of these. |
| HUMAN-10 | M18 | Claude | Tick "Best Use of Monid" only if a real Monid call is visible in the video. |
| HUMAN-11 | M20 | Claude | Android: install the build on your phone and run the first case once. iOS: an Apple developer account and a Mac or a macOS CI runner are needed to sign and install; provide them or leave iOS at "built in CI, not run on a device". |
| HUMAN-12 | M28 | Claude | Judge the ten drafts of check S12 (local model against hosted) and choose the default route for private text. |
| HUMAN-13 | M32 | Claude | Speak the twenty questions of check S9 so recognition of amounts and dates can be measured. |
| HUMAN-14 | M36 | Claude | Provide your own files for S10 and S11: one statement PDF, one statement CSV, one `.eml`, one `.ics`. They stay on your machine. |
| HUMAN-15 | M36 | Claude | Confirm each release blocker is clear before the tag. |
| HUMAN-16 | M37 | Devin | Signing material is the owner's: a Windows code-signing certificate, an Apple developer account, an Android upload key. Add each as a repository secret yourself, or leave that platform unsigned. |

Standing rule: an agent never types, prints or commits a key, never creates an account, never posts, submits or pays.

## 8. How to start each agent

**Claude lane**

1. Unzip the pack to a local folder.
2. Open a new Claude Code session there and paste `06-prompts/claude/00-bootstrap.md`.
3. After M00, the pack lives in the repo at `docs/build-pack/`. Each later module is one new session with the next file from `06-prompts/claude/`.

**Devin lane**

1. Wait until M00 is merged and the Devin GitHub app is installed on the repo (HUMAN-2).
2. Start a Devin session on the repo and paste `06-prompts/devin/00-bootstrap.md`. Devin reads `AGENTS.md` from the repo root by itself; only the first 16,384 bytes are read, so that file is kept short.
3. Each later module is one new Devin session with the next file from `06-prompts/devin/`. Devin needs no secret.

Run one module per session. A lane works its modules in the order of section 3, and may start a module as soon as everything in its "Needs first" column is merged.

## 9. Pull requests and merging

- One module is one branch and one pull request: `mXX-<name>`.
- CI must be green before a merge. Nobody pushes to `main` directly.
- Each agent reviews its own diff against the module's Definition of Done before merging.
- Claude merges its own PRs with `gh pr merge --squash --delete-branch`. Devin does the same if the repo lets it; otherwise it comments `READY TO MERGE` and the owner merges.
- If two open PRs touch the same file, the one opened later rebases. With disjoint folders this should only happen in the three record files, which are append-only.

## 10. Status and hand-off

- Every PR ends with a hand-off block: Goal, Progress, Next, Status, PR link.
- Every merged module adds one line to `docs/STATUS.md`.
- The Claude lane also follows the owner's local dashboard reporting rule from their global settings. The Devin lane cannot reach that dashboard, so its hand-off block in the PR is the record.
- "Done" means verified on the real path. If something was only built, or only tested against a recorded response, the hand-off says so.
