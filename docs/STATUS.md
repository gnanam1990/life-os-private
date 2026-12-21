# Status

| Module | Lane | PR | Merged | Notes |
|---|---|---|---|---|
| M00 | Devin (owner asked Devin to create the repo) | this PR | pending | Scaffold, CI, rules, pack in docs/build-pack/. HUMAN-1 done by owner (repo created private; public in M18). HUMAN-2 pending: owner installs the Devin GitHub app — this PR itself proves push/PR access |
| M01 | Devin | upcoming | pending | Contracts: 41 zod schemas generated from pack JSON schemas, ports, 56-route table, round-trip + JSON-Schema export tests |
| M03 | Devin | upcoming | pending | Money/labels/engine, vectors A–F exact, 100% branch coverage on money+engine |
| M05 | Devin | upcoming | pending | Vault storage: better-sqlite3 drivers, AES-256-GCM payload encryption (F2), migrations with checksums, idempotent writes |
| M07 | Devin | upcoming | pending | Monid client + broker: T13/T14/T15/T16/T23/T25 pass against in-test HTTP server shaped from the sponsor digest; recorded fixtures absent (M02 not running) — real-shape verification deferred to M16 |
| M09 | Devin | upcoming | pending | app-core service contract (cases, offers, preview, decision, outcome, lookups, receipts, settings, connections, imports, screen fallback) + loopback-only Hono host with origin allow-list and session token |
| M11 | Devin | upcoming | pending | Advisor, Challenger, Mirror stances and the amount-free case description builder |
| M13 | Devin | upcoming | pending | pure tick scheduler with catch-up gap records, watch routes (create/edit/check), alert dedupe fingerprints, cap pause, restart persistence |
| M15 | Devin | upcoming | pending | seven case templates as data, workspace map, and the plan §22 calculations under the shared money rules |
| M17 | Devin | upcoming | pending | statement CSV/PDF (registry + OCR hand-off), .eml, .ics busy-intervals, registers, digest/reference dedupe, identity masking |
| M19 | Devin | upcoming | pending | ledger entries (pending/posted/reversed/refunded), single-use allocations, reference-first matching, closure states, follow-up pause, migration 001 |
| M21 | Devin | upcoming | pending | permission matrix, custom workspace validation, context broker with granted-fields-only contexts, grant create/revoke routes |
| M23 | Devin | upcoming | pending | eleven monitor rules with triggers and stops, file-freshness rule, planned-spend estimate, approval invalidation causes |
| M25 | Devin | upcoming | pending | workspace services for Shopping, Subscriptions, Finance, Family and Travel with closure rules and per-role visibility |
| M27 | Devin | upcoming | pending | services for Personal, Office, Startup, Industry, Trading, Property, Vehicles, Health, Education, Events and Developer with their limits |
| M29 | Devin | upcoming | pending | authority levels, restricted kinds with no executor, the twelve-state action machine with prepare/approve/reject/handoff routes |
| M31 | Devin | upcoming | pending | episode lifecycle, per-use permissions, sealed predictions with leakage exclusion, effective counts, revocation cascade and the adapter gate |
| M33 | Devin | upcoming | pending | panic lock blocks grants/actions/outside ops, AES-256-GCM backup v1 with the key outside the file, empty-install restore with owner isolation, append-only hash-chained audit journal |
| M34 | Claude | upcoming | pending | recovery shell, backup/restore panels, private-display redaction helpers, and the four-check vault review; Family, Finance and Health pass on the local working tree; S16 pending M20 |
| M35 | Devin | upcoming | pending | connector manifest contract, conformance kit rejecting undeclared outgoing fields, HMAC webhook checks with replay rejection, local MCP server allow-listed by version; no provider connector ships |
| M37 | Devin | upcoming | pending | tag-triggered release matrix, checksum file verified in-job, unsigned labelling without owner secrets, Linux install-and-start check, dry-run tool |
- M04 merged: OpenUI component library (13 components, 5 actions), spec.json generated, server validator (filterStatements + validateProgram) — 14 tests.
- M06 built: model client (OpenAI-compatible, no SDK), routes enforced, screen generation with validate+retry+fallback, receipt rows; S4 spike script ready — live run waits on HUMAN-5.
- M08 built: web shell (Vite+React+Tailwind v4), product-look tokens light/dark, Today/Receipt/standard fixed views, Settings/Connections key entry, private display, HttpTransport; axe clean, keyboard order stable at 375/768/1440.
- M10 built: first-case screens (Capture, Compare, Plan impact, Opinions, Decide, Watchlist) and TripMap; 20 component tests covering T03-T09, T17, T18 pass; parse failure falls back to the Standard view; slider arithmetic runs in the page from @lifeos/core.
- M12 built: loopback OCR worker (PDF text layer first, PP-OCRv5 for scans) and @lifeos/ocr-client; pytest generates images incl. a blurred digit that returns low-confidence; no-network test passes; worker down returns NOT_SET_UP with typed entry intact.
| M14 | Desktop shell: Electron tray app, OS key store, autostart, notifications without amounts | merged |
- M16 built: both lanes wired. `pnpm dev` starts service+web+OCR worker; composition roots compose model client, Monid broker and OCR client against real ports; the screen route runs the case-description pipeline (states, ids, labels only — deepScanForLeaks enforced); receipts persist into the vault repository the Receipt view reads. 12 e2e journeys pass against the real service and the real web bundle.

- M18 prepared: submission materials in docs/submission/ (entry text with claim-by-claim honesty mapping, dry-run checklist, link check passing, clean-clone build verified: 481 tests pass). Owner steps remain: HUMAN-1 repo flip confirmation, HUMAN-9 record/post/submit, HUMAN-10 Monid box.
- M22 built: seven OpenUI template groups with generated prompts and validation, shared Cases/Case/Planner/Asset/Decisions views with four states and axe checks; module and regression tests pass locally. Shell wiring and service endpoints for planner/assets/decisions lists remain outside this module.
- M24 built: Shopping, Subscriptions, Finance, Family and Travel workspace screens with W12/W16/W26/import-confirmation component coverage; 36 workspace tests pass locally; shell wiring waits on M22/host integration.
| M30 | Claude | upcoming | pending | Memory episode controls, evaluation-mode first-choice gating and weekly scorecard UI; memory/first-choice verified through real app-core routes; screen wiring and scorecard route await missing dependencies |
- Local CI (Claude, 2026-12-19): `pnpm verify` replaces GitHub Actions (manual-only now, D-local-ci); Windows fixes: LF checkout via .gitattributes (shebang+CRLF broke checksums.test), service disposes vault DBs before temp cleanup (EBUSY), `pnpm dev`/e2e spawn node directly and find the OCR venv at .venv\Scripts\python.exe, electron-winstaller build allowed for Squirrel packaging, `test:live` no longer needs a POSIX shell. `pnpm verify` passes on Windows 11.
- M26 built: workspace screens for Personal, Office, Startup, Industry, Trading, Property, Vehicles, Health, Education, Events and Developer, plus Workspace setup and Vaults; 20 UI tests cover W11/W17/W18/W21, four states, axe and 375px keyboard order. Screens are presentational and not yet wired into the app shell because shell wiring is outside M26's owned paths.
- M28 built: masked draft previews, hosted/local drafting client, owner-app hand-off helpers and the S12 comparison spike; W23-W25 pass in unit/jsdom tests. Service wiring of POST /v1/drafts and the HUMAN-12 route decision remain pending.
- M32 built: fixed Approval inbox, Agent progress and Voice question components plus the desktop speech endpoint/S9 harness; 23 Vitest tests and 10 pytest speech tests pass; shell/core wiring and HUMAN-13 owner speech measurement remain pending.
- M20 built: Capacitor Android/iOS shell and native mobile ports. The iOS debug build compiles for device and runs in the iPhone 17 simulator with an encrypted SQLCipher vault; Android: `pnpm --filter @lifeos/app-mobile build:android` builds a debug APK on Windows 11 (JDK 21, SDK 37, Capacitor CLI on Node 24 via CAP_NODE; 2026-12-19); not yet run on a device or emulator. Open gaps: a case cannot be opened past creation in the shared web UI, and the case screen has no camera/OCR capture (the native adapters exist but nothing calls them). HUMAN-11 remains owner-run on a physical phone.

## Takeover state (Claude, 2026-12-19)

Merged since Devin handed over: #40 local CI and Windows fixes, #37 M26, #33 M28, #39 M32, #38 M20. No PRs are open. On `main` (bbfa2d5), `pnpm verify` passes on Windows 11 with Node 22.23.1: lint, typecheck, 736 tests (2 skipped), scan:no-sample, check:isomorphic, build, the web build and all 12 e2e journeys. A debug Android APK builds on this PC (see docs/LOCAL-CI.md).

Known gaps (not fixed, recorded honestly):
- Web app wiring: Plans, Watchlist, Decisions, Vaults and Approvals show "Could not load", because their screens exist but have no service route or shell wiring behind them. The M24/M26 workspace screens and the M32 approval/progress/voice components are presentational and not yet mounted in the shell.
- A case cannot be opened past creation. OpenCase only confirms, and the Cases list cannot open a saved case, so compare, plan impact and decide are not reachable from the UI. This applies to the web, desktop and mobile shells alike.
- Mobile has no camera/OCR capture in the case screen. Core `/v1/imports` does not run OCR on an attached image yet.
- There is no service handler for `POST /v1/drafts`. The M28 client sends `route` (D-draft-route-in-request), but nothing serves it yet.
- `.tsx` files are outside the root `tsc` project, so typecheck does not cover them. Running them through a tsx-inclusive config shows existing errors in `shell.test.tsx`, `first-case.test.tsx`, `compare.tsx` (an `onAction` comparison that can never match) and `main.tsx` (`import.meta.env` types).
- `apps/web/src/features/drafts` imports `packages/model/src/drafts` by relative path instead of through the package.
- The service's `main.ts` builds two cores over the same data directory.
- The Python speech-worker tests were not re-run in this takeover, because pytest is not installed on this PC.
- Owner steps unchanged: HUMAN-11 (phone), HUMAN-12 (draft route), HUMAN-13 (speech measurement), plus the M18 submission steps.
- Local model kit (feat/local-model-kit): Ollama models lifeos-screen and lifeos-draft (gemma4:12b, num_ctx 8192) plus gemma4:e4b and qwen3-embedding:0.6b; ModelClient gains an opt-in reasoningEffort (OPENAI_REASONING_EFFORT=none) because Gemma 4 thinks by default; tools/local-model holds the M31-aware dataset exporter, 4-bit QLoRA trainer, GGUF merge and Ollama import, and held-out evaluation. Smoke run passed end to end; no owner adapter trained yet.

## Screen wiring (Claude, 2026-12-19)

PR #42 (app-core routes, single core, drafts) and the web wiring PR close the takeover gaps listed above:
- Every nav screen loads real data from the service: Today (workspace names), Cases (open or archive a case), Plans, Watchlist, Decisions (records, Memory, Scorecard), Workspaces (list, setup, each workspace's template screen), Vaults (grants can be revoked), Approvals (top bar), Receipt, Ask about a document, Settings (keys and preferences: market, currency, Monid spend cap) and Recovery. None shows "Could not load" against the real service.
- A case has its own address per step (`#/cases/{id}/{capture|compare|plan|opinions|decide|receipt|outcome}`). Capture stores budget, quote and commitments; an invoice file or phone camera photo goes to `/v1/imports`, which runs the OCR client or answers NOT_SET_UP. Compare runs the Monid lookup (NOT_SET_UP without a key), takes manual offers, excludes offers and starts capped price watches. Plan impact and the opinions are computed in the page from `@lifeos/core`. Decide saves the record and pauses or stops watches; Outcome closes the case; the case Receipt shows agent progress and the outside calls.
- `POST /v1/drafts` is served on the service and desktop hosts, and both pass OPENAI_REASONING_EFFORT through for local models. The root `tsc` covers `.tsx`. The service builds one core. Drafts import through `@lifeos/model/drafts`.
- The panic lock is mounted around every screen.
- `pnpm verify` e2e now also clicks every nav screen and runs the whole first-case journey in the browser with no console errors (T13-T23).

Still open, recorded honestly:
- The mirror opinion always reports insufficient history: no band data is stored yet.
- Workspace template screens mount in their empty state, because there is no template-specific record store yet. Cases in a workspace are listed above its screen.
- Voice needs a speech worker (VITE_SPEECH_WORKER_URL), otherwise NOT_SET_UP; a typed question works and the refusal says what can be asked.
- A generated layout needs a market (Settings, Preferences) and a model key or local model; without them Compare says why and shows the standard table.
- Several feature components nest their own `<main>` inside the shell's; the restyle stage should flatten them.
- `packages/app-core/src/core.ts` is about 1260 lines, over the 800-line soft limit. (Closed by the launch-gaps PR below.)

## Launch gaps (Claude, 2026-12-19)

Checked in a real browser against the real service with a fresh data folder and the local model (Ollama gemma4:e4b), unless the line says otherwise:
- Generated boards: the screen pipeline (`@lifeos/app-core` `runScreenPipeline`) runs on every host, and the generator gets the case's allowed IDs, option IDs and stances and retries with the validator's errors. The validator stayed strict and the Standard-view fallback stayed. Over 12 real cases: 0/12 before; 35/36 (97%) on gemma4:e4b in three runs and 11/12 on lifeos-screen after. Each miss was a 15 s model cold-load timeout, and those cases fell back to the Standard view (docs/PROVEN.md). In the browser a new case opened a generated board live in a thread. Thread boards now load their figures from the stored case.
- Prefill: the quote, budget and trip forms are filled from the owner's message (`formPrefill` over `extractSlots`), marked owner-entered. Nothing is saved until Save. A figure in another currency than the case is not filled in. In the browser, "add a repair quote of 180 EUR valid until 15 January 2027" filled 180 and 2027-01-15, and Save stored it.
- Draft card: `draft_form` cards render the draft studio. `GET /v1/drafts/endpoints` gives it the host's endpoints without keys, so the preview names the endpoint. The case Decide tab uses the same route. In the browser the preview named the local endpoint and model, and the local model wrote a draft after approval. On the hosted route without an OPENAI_API_KEY the studio answers NOT_SET_UP after approval, as before.
- Document without a case (D-document-without-case): a question asked with an attached file is answered from its reading, and one click opens a case from the file. Covered by app-core thread tests with an OCR port and by a web card test. Not checked in the browser: this PC has no OCR worker virtualenv (`workers\ocr\.venv`), so `/v1/imports` answers NOT_SET_UP here. Setting it up is an owner step (`py -3.12 -m venv .venv` and `pip install -r requirements.txt` in `workers\ocr`).
- Check-ins (D-check-ins-run): due check-ins post into the case thread as unread scheduler messages with the outcome card. In the browser a decision with today's check-in posted once. The thread that was already open at that start showed it only after the next load, because the open thread's stream started before the post. A closed app posts nothing until it starts again: no host has a background timer with a vault id.
- Phone host: the Capacitor composition now has the screen generator, message reader and drafting client, the same as desktop. It reads its model settings from build-time globals. Unit tests cover it. It has not run on a device (HUMAN-11).
- `core.ts` split with no behaviour change: `core-types.ts` (request, envelope, repositories), `core-case-routes.ts` and `core-vault-routes.ts`. core.ts is now about 670 lines.
- First run: New conversation asks for market and currency before the first message, with the market prefilled from the device region. A thread whose first case needs a currency shows the same form as a `preferences_form` card instead of sending the owner to Settings. In the browser, on a fresh vault, saving IN and INR removed the form.
- New conversation reloads the workspace list each time it opens. A workspace made on the Workspaces page now enables the message box without a full reload. Checked in the browser on a fresh vault.
- Figures in the opening message: "Washing machine stopped spinning. Repair quote 4500, new one 32000. Repair or replace?" opens the case and posts a Repair quote card prefilled with 4500 and an offer card with the price prefilled at 32000. Both are marked owner-entered and nothing is stored until Save (`caseFigures` tells the two figures apart by the word just before each). In the browser the quote saved as 4500.00 INR. The offer still needs the item, store and listing link from the owner, because an offer must have a source.

Still open, recorded honestly:
- OCR worker setup on this PC (owner step, above). The mirror opinion still has no band history. Workspace template screens still mount empty.
- Voice needs the speech worker (HUMAN-13). Phone run on a device (HUMAN-11). The M18 submission steps.
- The draft studio inside a thread card keeps its older light styling, with low-contrast text on the dark theme. That is left for the UI polish lane.

## Desktop reconcile (Claude, 2026-12-19)

- One change lands PR #52 (macos-desktop-polish: IPC body fix, resent-request ids, Keychain via `security -i`, untracked renderer build, scan exclusion, macOS window, menu, Dock, tray and sidebar material) and PR #49 (entitlements, navigation lock-down, second-instance focus, mac packaging). No app icon files were taken from either; the brand icon belongs to the UI lane.
- Windows desktop now composes: keys go to a `safeStorage`-encrypted file (D-win-keystore). The dev build and the installed NSIS build both pass the smoke in PROVEN.
- Conversation: a case opened from a message binds the header, board and composer without a reload on every transport; "Open a case: ..." always opens one; cards opened from the chip fill in from the owner's words (D-explicit-open-case). New e2e journeys T35 to T37.
- Thread stream: the page now opens the event stream from the cursor its snapshot was read at (the service reads that cursor before the messages). Before, the stream started "from now", so a reply that finished between the read and the stream stayed on "Working…" until a reload; e2e T35 caught it.

## Local task models (Claude, 2026-12-20)

- The three model calls (read a message, compose a screen, draft a message) each get a trained local model: Qwen3.5-4B with one LoRA adapter per agent, merged and quantized to Q4_K_M, served by Ollama as `lifeos-read`, `lifeos-screen` and `lifeos-draft` (`packages/model/src/model-names.ts`, `tools/local-model/setup-models.ps1`). Reader 99.2% intent accuracy (untrained `gemma4:e4b` 45.9%), screens 100% valid on the first try and 36/36 live boards (`gemma4:12b` 87.7%), drafts 100% pass the draft rules (`gemma4:12b` 29.5%). Trained on synthetic data from the app's own code, on Daytona; numbers in `tools/local-model/task/RESULTS.md`.

## v0.1.0 public launch (Claude, 2026-12-20)

- Windows installer and Android APK rebuilt from `main` at 884f092 (#59); Windows silent install, launch and uninstall pass; APK signed and verified, not run on a device. Release v0.1.0 published, repository made public, landing page on GitHub Pages (https://gnanam1990.github.io/life-os/). History scanned for secrets before going public: none found.

## Test report fixes (Claude, 2026-12-21)

- Seven test-report issues fixed: Decide form keeps inputs and checks the reason inline; Planner moves save through the check-in PATCH, show old -> new dates and record history, closed cases leave Plans; outcome saves only after an explicit confirm that says it closes the case; reader errors get full width and a manual-entry action; Memory shows case titles and workspaces show card styling without the template slug; Compare shows the item with total, completeness and rank; desktop IPC passes server refusals through so the voice question shows the real message.
