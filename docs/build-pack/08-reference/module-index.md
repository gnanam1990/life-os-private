# Module index and canonical names

Generated from the module data. Use these names exactly in code, tests and documents.

## Modules

| Module | Lane | Title | Depends on | Spec | Prompt |
|---|---|---|---|---|---|
| M00 | Claude | Repo scaffold, CI and agent rules | none | `05-modules/M00-scaffold.md` | `06-prompts/claude/01-M00-scaffold.md` |
| M01 | Devin | Shared contracts | M00 | `05-modules/M01-contracts.md` | `06-prompts/devin/01-M01-contracts.md` |
| M02 | Claude | Real-source checks | M00 | `05-modules/M02-spikes-real-sources.md` | `06-prompts/claude/02-M02-spikes-real-sources.md` |
| M03 | Devin | Money and the calculation engine | M01 | `05-modules/M03-core-money-and-engine.md` | `06-prompts/devin/02-M03-core-money-and-engine.md` |
| M04 | Claude | OpenUI component library and validator | M01 | `05-modules/M04-openui-library.md` | `06-prompts/claude/03-M04-openui-library.md` |
| M05 | Devin | Storage, vaults and migrations | M01 | `05-modules/M05-store-and-migrations.md` | `06-prompts/devin/03-M05-store-and-migrations.md` |
| M06 | Claude | Model client, routes and screen generation | M01, M04 | `05-modules/M06-model-layer.md` | `06-prompts/claude/04-M06-model-layer.md` |
| M07 | Devin | Monid client, lookup broker and receipts | M01, M02 | `05-modules/M07-monid-client-and-broker.md` | `06-prompts/devin/04-M07-monid-client-and-broker.md` |
| M08 | Claude | App shell, design tokens and fixed views | M01 | `05-modules/M08-web-shell-and-fixed-views.md` | `06-prompts/claude/05-M08-web-shell-and-fixed-views.md` |
| M09 | Devin | Application core and the HTTP host | M03, M05, M07 | `05-modules/M09-app-core-and-service-api.md` | `06-prompts/devin/05-M09-app-core-and-service-api.md` |
| M10 | Claude | First case screens | M03, M04, M08 | `05-modules/M10-first-case-screens.md` | `06-prompts/claude/06-M10-first-case-screens.md` |
| M11 | Devin | Opinions and the case description | M03 | `05-modules/M11-opinions-and-case-description.md` | `06-prompts/devin/06-M11-opinions-and-case-description.md` |
| M12 | Claude | Invoice reading worker | M01 | `05-modules/M12-ocr-worker.md` | `06-prompts/claude/07-M12-ocr-worker.md` |
| M13 | Devin | Price watch and the scheduler | M05, M07 | `05-modules/M13-watches-and-scheduler.md` | `06-prompts/devin/07-M13-watches-and-scheduler.md` |
| M14 | Claude | Desktop app for Windows, Linux and macOS | M01, M02, M08 | `05-modules/M14-desktop-shell.md` | `06-prompts/claude/08-M14-desktop-shell.md` |
| M15 | Devin | Case templates and further calculations | M03 | `05-modules/M15-case-templates-and-calculations.md` | `06-prompts/devin/08-M15-case-templates-and-calculations.md` |
| M16 | Claude | First case, end to end | M03, M05, M06, M07, M09, M10, M11, M12, M13, M14 | `05-modules/M16-integration-first-case.md` | `06-prompts/claude/09-M16-integration-first-case.md` |
| M17 | Devin | File importers | M01 | `05-modules/M17-importers.md` | `06-prompts/devin/09-M17-importers.md` |
| M18 | Claude | Video and event entry | M16 | `05-modules/M18-demo-and-submission.md` | `06-prompts/claude/10-M18-demo-and-submission.md` |
| M19 | Devin | Ledger and reconciliation | M05, M17 | `05-modules/M19-ledger-and-reconciliation.md` | `06-prompts/devin/10-M19-ledger-and-reconciliation.md` |
| M20 | Claude | Mobile apps for Android and iOS | M16 | `05-modules/M20-mobile-shell.md` | `06-prompts/claude/11-M20-mobile-shell.md` |
| M21 | Devin | Workspaces, roles and grants | M05 | `05-modules/M21-workspaces-roles-grants.md` | `06-prompts/devin/11-M21-workspaces-roles-grants.md` |
| M22 | Claude | Template components and case screens | M15, M16 | `05-modules/M22-template-components-and-case-screens.md` | `06-prompts/claude/12-M22-template-components-and-case-screens.md` |
| M23 | Devin | Monitor catalog | M13, M19, M21 | `05-modules/M23-monitor-catalog.md` | `06-prompts/devin/12-M23-monitor-catalog.md` |
| M24 | Claude | Workspace screens: money and family | M22, M25 | `05-modules/M24-workspace-screens-a.md` | `06-prompts/claude/13-M24-workspace-screens-a.md` |
| M25 | Devin | Workspace services: money and family | M15, M19, M21, M23 | `05-modules/M25-workspace-services-a.md` | `06-prompts/devin/13-M25-workspace-services-a.md` |
| M26 | Claude | Workspace screens: work, assets and the rest | M22, M27 | `05-modules/M26-workspace-screens-b.md` | `06-prompts/claude/14-M26-workspace-screens-b.md` |
| M27 | Devin | Workspace services: work, assets and the rest | M25 | `05-modules/M27-workspace-services-b.md` | `06-prompts/devin/14-M27-workspace-services-b.md` |
| M28 | Claude | Drafts, text preview and the local model route | M06, M24 | `05-modules/M28-drafts-and-text-preview.md` | `06-prompts/claude/15-M28-drafts-and-text-preview.md` |
| M29 | Devin | Authority levels and the action state machine | M21 | `05-modules/M29-authority-and-actions.md` | `06-prompts/devin/15-M29-authority-and-actions.md` |
| M30 | Claude | Memory, evaluation mode and scorecard screens | M22, M31 | `05-modules/M30-memory-and-learning-ui.md` | `06-prompts/claude/16-M30-memory-and-learning-ui.md` |
| M31 | Devin | Learning engine | M11, M21 | `05-modules/M31-learning-engine.md` | `06-prompts/devin/16-M31-learning-engine.md` |
| M32 | Claude | Approval inbox, agent progress and voice question | M12, M29 | `05-modules/M32-approvals-progress-voice.md` | `06-prompts/claude/17-M32-approvals-progress-voice.md` |
| M33 | Devin | Panic lock, backup, restore and the audit journal | M05, M21 | `05-modules/M33-lock-backup-audit.md` | `06-prompts/devin/17-M33-lock-backup-audit.md` |
| M34 | Claude | Recovery screens and the vault review | M14, M20, M33 | `05-modules/M34-recovery-and-vault-review.md` | `06-prompts/claude/18-M34-recovery-and-vault-review.md` |
| M35 | Devin | Connector contract and local tool server | M29 | `05-modules/M35-connector-sdk-and-mcp.md` | `06-prompts/devin/18-M35-connector-sdk-and-mcp.md` |
| M36 | Claude | Whole product, end to end, on every platform | M24, M26, M28, M30, M32, M34, M35, M37 | `05-modules/M36-integration-whole-product.md` | `06-prompts/claude/19-M36-integration-whole-product.md` |
| M37 | Devin | Release pipeline for every platform | M14, M20 | `05-modules/M37-release-pipeline.md` | `06-prompts/devin/19-M37-release-pipeline.md` |

## Tests and where they are carried

T01 to T31 cover the first case (plan section 18). W01 to W26 cover the whole product (plan section 32). A test listed under several modules is written at unit level first and proven end to end in M16 or M36.

| Test | Modules that carry it |
|---|---|
| T01 | M03, M16, M36 |
| T02 | M03, M16, M36 |
| T03 | M10, M16, M20, M36 |
| T04 | M03, M10, M16, M36 |
| T05 | M03, M10, M16, M36 |
| T06 | M03, M10, M16, M36 |
| T07 | M10, M13, M16, M36 |
| T08 | M10, M16, M36 |
| T09 | M10, M12, M16, M36 |
| T10 | M04, M06, M16, M36 |
| T11 | M04, M06, M16, M36 |
| T12 | M04, M06, M16, M36 |
| T13 | M07, M16, M36 |
| T14 | M07, M16, M36 |
| T15 | M07, M16, M36 |
| T16 | M07, M16, M36 |
| T17 | M10, M16, M36 |
| T18 | M10, M11, M16, M36 |
| T19 | M16, M36 |
| T20 | M05, M09, M13, M16, M20, M36 |
| T21 | M13, M16, M36 |
| T22 | M16, M20, M36 |
| T23 | M06, M07, M16, M36 |
| T24 | M16, M36 |
| T25 | M06, M07, M16, M36 |
| T26 | M08, M16, M20, M36 |
| T27 | M08, M16, M36 |
| T28 | M03, M16, M36 |
| T29 | M14, M16, M36 |
| T30 | M11, M16, M36 |
| T31 | M16, M36 |
| W01 | M17, M36 |
| W02 | M30, M31, M36 |
| W03 | M31, M36 |
| W04 | M19, M25, M36 |
| W05 | M19, M36 |
| W06 | M29, M32, M36 |
| W07 | M29, M36 |
| W08 | M21, M22, M36 |
| W09 | M31, M36 |
| W10 | M32, M36 |
| W11 | M17, M26, M27, M36 |
| W12 | M24, M25, M36 |
| W13 | M34, M36 |
| W14 | M29, M33, M34, M36 |
| W15 | M33, M34, M36 |
| W16 | M15, M19, M24, M25, M36 |
| W17 | M06, M26, M27, M36 |
| W18 | M21, M26, M36 |
| W19 | M21, M36 |
| W20 | M17, M21, M27, M36 |
| W21 | M23, M26, M27, M36 |
| W22 | M17, M25, M36 |
| W23 | M28, M36 |
| W24 | M28, M36 |
| W25 | M17, M28, M36 |
| W26 | M23, M24, M36 |

## Checks that turn assumptions into facts

| Check | What it settles | Module | Plan check |
|---|---|---|---|
| S1 | Monid Amazon lookup: inspect and one capped run | M02 | check 1 |
| S2 | eBay sold listings: inspect and one capped run | M02 | check 2 |
| S3 | Free inspect of the remaining Monid sources | M02 | checks 3 and 17 |
| S4 | Model validity against the component library | M06 | check 4 |
| S5 | Engine vectors A to F | M03 | check 5 |
| S6 | Encrypted database and key store on desktop | M02 | check 13 |
| S7 | Background process and desktop notification | M02, M14 | check 16 |
| S8 | Invoice reading on a real invoice | M12 | none |
| S9 | Speech recognition on twenty spoken questions | M32 | check 15 |
| S10 | Real statement PDF and CSV, compared row by row | M36 (parser in M17) | check 11 |
| S11 | Real .eml and .ics import | M36 (parser in M17) | check 12 |
| S12 | Local model drafting against hosted | M28 | check 14 |
| S13 | Desktop installers build on three systems | M14, M37 | none |
| S14 | Phone build: encrypted database, secure storage, notification, background interval | M20 | none |
| S15 | On-device text and speech recognition on a phone | M20, M32 | none |
| S16 | Move a vault between desktop and phone by backup file | M34 | none |

Plan checks 6, 7 and 8 are tests T10 to T12, T20 and T25. Plan check 9 (Nebius sign-up) is owner step HUMAN-5. Plan check 10 (entry form dry run) is module M18.

## Sync points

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

## Packages

| Package | Folder | Lane | Holds |
|---|---|---|---|
| `@lifeos/contracts` | `packages/contracts` | Devin | zod schemas, enums, ports |
| `@lifeos/core` | `packages/core` | Devin | money, engine, opinions, templates, ledger, access, policy, learning, recovery |
| `@lifeos/store` | `packages/store` | Devin | vault databases, repositories, migrations |
| `@lifeos/monid` | `packages/monid` | Devin | Monid client, lookup broker, receipt log |
| `@lifeos/importers` | `packages/importers` | Devin | statement, receipt, .eml, .ics, CSV readers; masking |
| `@lifeos/monitors` | `packages/monitors` | Devin | watch, scheduler, monitor rules |
| `@lifeos/app-core` | `packages/app-core` | Devin | the service contract as host-independent code |
| `@lifeos/connector-sdk` | `packages/connector-sdk` | Devin | connector contract, conformance kit, local tool server |
| `@lifeos/service` | `apps/service` | Devin | HTTP host for the browser and for tests |
| `@lifeos/openui-lib` | `packages/openui-lib` | Claude | component library, prompt, validator |
| `@lifeos/model` | `packages/model` | Claude | model client, routes, screen generation, drafts |
| `@lifeos/platform-desktop` | `packages/platform-desktop` | Claude | desktop ports: key store, file store, notifier, background trigger |
| `@lifeos/platform-mobile` | `packages/platform-mobile` | Claude | phone ports: the same set on Capacitor plugins |
| `@lifeos/ocr-client` | `packages/ocr-client` | Claude | client for the invoice reading worker |
| `@lifeos/web` | `apps/web` | Claude | the React app, shared by every shell |
| `@lifeos/desktop` | `apps/desktop` | Claude | Electron shell: Windows, Linux, macOS |
| `@lifeos/mobile` | `apps/mobile` | Claude | Capacitor shell: Android, iOS |
| `ocr worker` | `workers/ocr` | Claude | Python worker: invoice reading and speech on desktop |

## OpenUI components

| Group | Components | Module |
|---|---|---|
| Core | Screen, OpinionColumns, Opinion, EvidenceChip, DecisionBar, Timeline, OpenQuestion | M04 |
| Repair or replace | BudgetEnvelope, OfferCard, RepairShopCard, TripCostCard, TripMap, WatchCard, AssetCard, DowntimeCard, FitCheck | M04, M22 |
| Buy or wait | OfferCard, WatchCard, BudgetEnvelope | M04 |
| Renew or cancel | RenewalCard, CostTimeline, OfficialLink | M22 |
| Recover money | LedgerMatch, OpenAmount, FollowUpDraft | M22 |
| Book or hold | TripCostCard, TripMap, ItineraryBoard, RefundTerms | M04, M22 |
| Resolve a conflict | ConflictCard, BusyBlocks | M22 |
| Review a judgement | DiffSummary, Contradictions, ThesisCard, CashScenario | M22 |

`ReceiptPanel`, the Decide confirmation and the Approval inbox are fixed application views and are never in the library.
