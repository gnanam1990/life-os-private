# Deferral order

This file is a reference for the owner. It is not a plan to defer anything, and it says nothing about whether the product can be built.

## The rule

A module is either built for real or left out whole. It is never replaced by a mock, a sample, a canned screen or a stub that returns made-up data. A deferred module leaves no placeholder behind: no empty screen, no route that answers with invented results, no sample record.

What the owner sees where a deferred module would have been:

| Case | What the UI shows |
|---|---|
| The module owns a screen or menu entry that nothing else needs | The entry is hidden |
| Another built screen would have used the module's result | That spot reads "not set up", with the plain reason, as every missing key or source does (`NOT_SET_UP`, `02-TDD.md` section 6.3) |

A port that is absent is a supported state (`02-TDD.md` section 4). Which of the two a given spot uses is decided by the module that owns the screen, named in the last column below.

Dependencies are taken from `08-reference/module-index.md`. A module is deferred only after every module that depends on it is deferred. Deferring "through step N" means steps 1 to N are all deferred.

## Order, latest and least depended on first

| Step | Defer | Needs it (must already be deferred) | What the product loses | What the UI shows | Checks and tests not run | Decided by |
|---:|---|---|---|---|---|---|
| 1 | M35 Connector contract and local tool server | M36 only (see "M36 under deferral") | The connector contract, the conformance kit, the local tool server (`search_offers`, `read_case_summary`) | Nothing: no provider connector ships in this pack either way. Settings, Connections lists only keys | None named for M35 in the test table | M36 |
| 2 | M31 Learning engine and M30 Memory, evaluation mode and scorecard screens (together: M30 needs M31) | M36 only | Episodes with separate permissions, sealed predictions, the weekly scorecard, the memory screen, the Mirror note wording of M30. The first-case Mirror (T30) is M11 and stays | The Memory and Scorecard entries are hidden. Decide saves a decision as in the first case and seals nothing | W02, W03, W09 | M30 |
| 3 | M33 Panic lock, backup, restore, audit journal and M34 Recovery screens and the vault review (together: M34 needs M33) | M36 only | Panic lock, encrypted backup and restore, the audit journal, the vault review, moving a vault between devices | The Lock and Backup entries are hidden. See the gate note below | S16, W13, W14, W15 | M34 |
| 4 | M29 Authority levels and the action state machine and M32 Approval inbox, agent progress, voice question (together: M32 needs M29). M35 was step 1 | M32, M35 | Prepared actions with a hash and expiry, one-use approval, the approval inbox, progress view, the spoken question | The Approvals entry is hidden (to confirm in M08 whether the shell holds an Approvals entry of its own). The spoken question is absent | S9, W06, W07, W10, W14 | M32, M08 |
| 5 | M27 Workspace services: work, assets and the rest and M26 Workspace screens: work, assets and the rest (together: M26 needs M27) | M26, M36 | Eleven workspaces, the custom workspace set-up, the Vaults screen | Those workspace entries are hidden | W11, W17, W18, W20, W21 | M26 |
| 6 | M28 Drafts, text preview and the local model route | M36 only | Model drafts with a preview, the local model route for private text | The Draft entry is hidden. `POST /v1/drafts` answers `NOT_SET_UP` because the `DraftWriter` port is absent. The first case's quote request is not a model draft if M10 builds it from fixed text (to confirm in M10) | S12, W23, W24, W25 | M28 |
| 7 | M25 Workspace services: money and family and M24 Workspace screens: money and family (together: M24 needs M25) | M24, M27 (step 5), M36 | Five household-money workspaces: ledger views, shared goals, contributions, planner | Those workspace entries are hidden | W04, W12, W16, W26 | M24 |
| 8 | M23 Monitor catalog | M25 (step 7), M36 | The eleven monitors beyond the price watch | Only the price watch from M13 is listed under Monitors | W21, W26 | M23 |
| 9 | M19 Ledger and reconciliation | M23, M25 (steps 7 and 8), M36 | Matching promised money to money that arrived, allocations, closure states | The ledger spots read "not set up" | W04, W05, W16 | M19 |
| 10 | M17 File importers | M19 (step 9), M36 | Statement, receipt, `.eml`, `.ics` and register import | `POST /v1/calendar/import` answers `NOT_SET_UP` (`02-TDD.md` section 6.1). Import entries hidden | S10, S11, W01, W11, W20, W22, W25 | M09, M08 |
| 11 | M21 Workspaces, roles and grants | M23, M25, M29, M31, M33 (all deferred by now), M36 | Roles, profiles in use, the context broker, grants and revocation. The product runs for one owner | The Roles and Grants entries are hidden. How a case gets its `workspaceId` with no workspace set-up is to confirm in M09 | W08, W18, W19, W20 | M09 |
| 12 | M15 Case templates and further calculations and M22 Template components and case screens (together: M22 needs M15) | M24, M26 and M30 need M22, M25 needs M15 (all deferred in steps 2, 5 and 7), M36 | The other six templates in the UI, the screens every workspace shares, and the further calculations | Only the repair or replace case can be opened. Whether M15's data is also read by the first case is to confirm in M16 | W08 (with M21), W16 | M22 |
| 13 | M37 Release pipeline for every platform | M36 only | Installers, packages and checksums built from a tag in CI | Nothing in the app changes. The README says what was run by a person, in CI, or only built. Apps run from source | S13 (CI side) | M37 |
| 14 | M20 Mobile apps for Android and iOS | M34 (step 3), M37 (step 13), M36 | The phone apps and their own encrypted vaults | The phone is not offered. Desktop and the browser host remain | S14, S15, T03 and T22 on a phone | M20 |

Further steps are not listed. After step 14 only the modules of the next section remain, plus M18 and a trimmed M36.

## Never deferred

The first case depends on these. Deferring any of them leaves a built module without something it needs.

| Modules | Why |
|---|---|
| M00 Repo scaffold | Everything depends on it |
| M01 Contracts | Every module that reads a shared type |
| M02 Real-source checks | M14 needs it |
| M03 Money and engine | M09, M10, M11 and M15 need it. The engine vectors A to F |
| M04 Component library and validator | M06 and M10 need it |
| M05 Storage and vaults | M09 and M13 need it |
| M06 Model client and screen generation | M16 needs it. OpenUI does real work here |
| M07 Monid client and broker | M09 and M13 need it. The only outside call path for Monid |
| M08 App shell and fixed views | M10 and M14 need it |
| M09 Application core and HTTP host | M16 needs it |
| M10 First case screens | M16 needs it |
| M11 Opinions and case description | M16 needs it. Mirror, Advisor, Challenger |
| M12 Invoice reading worker | M16 needs it (capture) |
| M13 Price watch and scheduler | M16 needs it |
| M14 Desktop app | M16 needs it (the tray, the key store, T29). It is a dependency of M16 in `module-index.md`, so it joins the list M00 to M13 |
| M16 First case, end to end | The entry (M18) depends on it |

M18 (the event entry) is not a product feature. It depends only on M16 and nothing depends on it.

## M36 under deferral

M36 is the whole-product integration module. It is never deferred as a module, but its scope shrinks with every step above. It runs only the W tests carried by modules that were built, as the tables above show. A W test whose carrying modules are all deferred is not run, and no claim is made for it. `docs/PROVEN.md` lists only what was run.

## Gate note for step 3

M34 holds the vault review. Plan section 31 says the Family, Finance and Health workspaces need a passed vault review before real records go in. If M34 is deferred while those workspaces are built, the review cannot be run. The owner then chooses one of two honest options, and the agent does not choose for them:

1. Defer those workspaces too (they sit in M24 and M26, steps 5 and 7), or
2. Keep M33 and M34.

This is a dependency by gate, not by module, so `module-index.md` does not show it.
