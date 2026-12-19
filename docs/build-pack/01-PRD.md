# Life OS | Product requirements

This document says what Life OS must do and for whom. The full reasoning and every source are in `00-context/00-full-plan.md` (the plan). How it is built is in `02-TDD.md`. Who builds which part is in `WORK-SPLIT.md`.

**Status.** Nothing is built. Every requirement here is planned work. A requirement counts as met only when its test passes on the real path and the result is recorded in `docs/PROVEN.md`.

## 1. Summary

One application for a person with many roles. When something changes in one part of life, Life OS shows what each option does to the plans the owner has protected elsewhere, keeps the case open until the outcome is verified, and remembers the decision.

The first case: the washing machine breaks nine days before a family trip. The price of a replacement has just dropped. The rule of thumb says replace, the price watch says the price is good, and the trip budget says replacing now leaves a shortfall. Life OS shows all three together, with repair, replace and wait compared against the locked trip.

There is no chat window. Each screen is composed with OpenUI from the state of the case. All numbers, permissions and stances are computed by code.

## 2. The problem

- A good price can still be the wrong time to buy, because another goal is protected. Price trackers, budget apps and chat assistants each see one side.
- People reconstruct a case from an inbox, a bank statement and memory every time they come back to it.
- Assistants that "act" for a person hide what they sent out and where their numbers came from.

Evidence and similar products are in `00-context/03-research-evidence.md`. Of the 255 entries listed in the event on 18 December 2026, none joined a live market price to a ring-fenced budget (limits of that finding are in the research report).

## 3. Users

| Persona | Situation | What they need |
|---|---|---|
| Household planner | Runs the family budget and a trip fund | See whether an unplanned expense fits without touching the trip |
| Many-role owner | Parent, employee, founder, landlord, investor at once | One Today screen; each role's records kept apart |
| Family member | Adds a wish or answers an invitation | See only what they are allowed to see |
| Approver | Signs off a cost or an engineering fit | The exact item, terms and evidence, nothing more |
| Careful owner | Does not trust assistants with private data | A receipt of everything that left the device |

## 4. Goals and non-goals

### Goals

1. Handle a disruption from discovery to a verified outcome, in seventeen workspaces, each with a working first case.
2. Show the consequence of each option on protected goals before anything is saved.
3. Give three separate opinions (Mirror, Advisor, Challenger), each able to say it has not enough evidence.
4. Work on real input only: the owner's files, typed entries and permitted live lookups.
5. Keep every private value on the device, and show a receipt of every outside call.
6. Survive a restart, a sleep and an offline period without losing or repeating anything.
7. Run as desktop apps on Windows, Linux and macOS and as mobile apps on Android and iOS, from one codebase.

### Non-goals

These are outside for reasons of authority and safety. None is replaced by a simulated version.

- The app never trades, transfers money, signs a legal document, makes a medical decision or controls a machine.
- The app does not send, buy, book or cancel by itself. It prepares the exact request and hands it to the owner's own app or the provider's own page.
- No provider account connection (mail, bank feed, calendar account) until that connection passes its own check. The owner's files are the working path.
- No trained personal model. The learning engine records and measures; the gates for training are checked, not passed, by this pack.
- No live sync between devices and no hosted multi-user service. A vault moves between devices by encrypted backup file.
- No chat interface. No Tamil or other language in this version; English only.
- No 3D view. Physical fit is a numeric clearance check.

## 5. Principles

| Principle | Requirement |
|---|---|
| Working, not staged | The shipped app holds no sample data, no recorded mode and no canned result. A missing key or source reads "not set up" and offers manual entry |
| Code owns numbers | Money is integer minor units. A model never produces or changes an amount |
| Labels everywhere | Every value is observed, owner-entered, estimated, missing or stale, shown with text and an icon |
| Honest unknowns | A total with a missing part is incomplete and is not ranked |
| Abstention | Any opinion can abstain and says what it would need |
| Visible boundary | Every outside call appears on the Receipt with what was sent and what was not |
| Reversible first | Preview and decision have no outside effect. Undo returns the saved plan exactly |
| Silence is not success | A case stays open until an independent source or the owner confirms the outcome |

## 6. Platforms

| Platform | Form | Notes |
|---|---|---|
| Windows, Linux, macOS | Desktop app, runs in the tray | Background checks and notifications with the window closed |
| Android, iOS | Mobile app | Own encrypted vaults. Background checks only as often as the system allows; the Watchlist shows the last check and the next attempt |
| Browser | Local page talking to a local service | For development and tests, and for an optional hosted link |

iOS and macOS builds need an Apple developer account and a Mac or a macOS build runner. Those are owner steps.

## 7. User stories and acceptance criteria

Each story lists the tests that prove it. T-numbers are the first-case tests (plan section 18); W-numbers are the whole-product tests (plan section 32). `08-reference/module-index.md` shows which modules carry each test.

### First case

| ID | Story | Accepted when |
|---|---|---|
| US-01 | As an owner, I drop an invoice and confirm what was read | Fields appear beside their highlighted regions; a low-confidence digit blocks everything downstream until I confirm it (T09); typed entry always works |
| US-02 | As an owner, I enter my envelope, trip components and repair quote | Locked components cannot be removed by any option (T05); one currency per case; another currency gives a clear error (vector F) |
| US-03 | As an owner, I see live offers for the exact model | Each offer shows source, time, match (exact or possible) and label; a lookup with no key reads "not set up" and makes no network call (T23); a failed lookup tries the next endpoint and never shows a canned price (T14) |
| US-04 | As an owner, I see what each option leaves me | Vector A gives free 550.00, repair 130.00, replace −150.00, replace without the upgrade 70.00 (T01, T02); a missing delivery fee makes replace incomplete and unranked (T04); an expired quote makes repair stale (T06) |
| US-05 | As an owner, I move a price slider and toggle the upgrade | Numbers change at once with no model call; undo restores the saved plan (T03) |
| US-06 | As an owner, I read three opinions | Advisor says repair in the reference case; Challenger asks about the highest-ranked missing fact; Mirror abstains with no history (T18) and later shows how many real decisions it used (T30) |
| US-07 | As an owner, I always get a screen | A model reply with prose first, a truncated reply or an unknown component never gives a blank screen (T10, T11, T12); after two invalid replies the Standard view shows the same data |
| US-08 | As an owner, I save a decision | Saving has no outside effect; a quote request is a draft I copy or open in my own mail app; the case moves to Waiting |
| US-09 | As an owner, I set a price watch | I see the estimated cost and limits before enabling; one alert per crossing; "target met" and "shortfall" are shown together (T07) |
| US-10 | As an owner, I close the laptop lid for a day | On wake there is one catch-up check, the gap is shown and limits hold (T21); a notification arrives with the window closed and carries no amounts or names (T29) |
| US-11 | As an owner, I restart the app | The case, offers, scenarios and decision return; no outside call repeats (T20) |
| US-12 | As an owner, I work offline | Capture, saved cases, arithmetic and fixed views work; lookups read unavailable (T22) |
| US-13 | As an owner, I check what left my device | The Receipt lists every call with endpoint, fields sent, time and billed cost, and the list of what was not sent; a planted private value appears in no outbound request (T25) |
| US-14 | As an owner, I share my screen | Private display hides amounts and names everywhere (T26) |
| US-15 | As any user, I use keyboard or phone | All screens work at 375, 768 and 1440 px and by keyboard, with no accessibility violations (T27) |
| US-16 | As a reviewer, I inspect the build | No sample or canned data exists outside tests (T31) |

### Whole product

| ID | Story | Accepted when |
|---|---|---|
| US-20 | As an owner, I import my own files | A statement, receipt, mail file or calendar file is parsed; I confirm currency and debit direction; importing the same file twice adds nothing (W22); the same invoice as PDF and mail file gives one asset with two sources (W01) |
| US-21 | As an owner, I recover money owed | 5,000 due with a 2,000 credit and a repeated bank row leaves exactly 3,000 open (W04); a reply pauses the queued follow-up (W05) |
| US-22 | As an owner, I keep roles apart | A family member asking for payroll, trading or private mail is denied before retrieval, with no leak through search, counts or notifications (W08); a new workspace starts empty with nothing granted (W18) |
| US-23 | As an owner, I grant one fact | Family receives one "available for the trip" amount with an expiry, or busy intervals with no titles (W20); revoking lists and invalidates what was derived (W19) |
| US-24 | As an owner, I approve an exact action | If price, merchant, message or account changes, the old approval fails and the new preview is shown (W06); a timeout gives Unknown and is reconciled without a duplicate (W07) |
| US-25 | As an owner, I hand off a draft | The case records "handed off", not "sent", and stays in Waiting (W23); declining the text preview sends nothing and the editor still works (W24); an identity number is masked (W25) |
| US-26 | As an owner, I protect health data | No health field appears in any model request (W17) |
| US-27 | As an investor, I review a thesis | An alert shows source time and thesis; there is no order path and no buy or sell wording (W21) |
| US-28 | As an operator, I log a machine reading | A stale time or wrong unit is marked uncertain; no actuation path exists (W11) |
| US-29 | As a family, we plan a trip | Editing dates after an approval invalidates only the changed commitments (W12); promised money does not raise available funds (W16) |
| US-30 | As an owner, I see how well the app predicts me | A prediction revealed first earns no credit (W02); duplicates do not inflate the effective count (W03); revoking an episode removes what was derived from it (W09) |
| US-31 | As an owner, I ask one spoken question | An ambiguous amount is read back and confirmed; nothing is authorised by voice (W10) |
| US-32 | As an owner, I stop everything | Panic lock blocks further requests and isolates pending state (W14) |
| US-33 | As an owner, I move to a new device | An empty install plus my encrypted backup reproduces setup and permissions (W15); the same file restores on a phone (check S16) |
| US-34 | As an owner, I trust file-based monitors | A monitor with an old import shows the import date and asks for a new file; it never reports "all clear" (W26) |
| US-35 | As an owner, I record or export safely | No secret, identifier, private link or inbox preview on any shared surface (W13) |

## 8. Features by module

| Feature | Modules (C = Claude, D = Devin) |
|---|---|
| Repo, CI, rules, contracts | M00 C, M01 D |
| Real-source checks and recorded fixtures | M02 C |
| Money and the calculation engine | M03 D |
| OpenUI component library, prompt and validator | M04 C, M22 C |
| Storage, vaults, migrations | M05 D |
| Model client, routes, screen generation | M06 C |
| Monid client, lookup broker, receipt log | M07 D |
| App shell, design tokens, fixed views | M08 C |
| Application core and HTTP host | M09 D |
| First case screens | M10 C |
| Opinions and case description | M11 D |
| Invoice reading | M12 C |
| Price watch and scheduler | M13 D |
| Desktop app | M14 C |
| Seven case templates and further calculations | M15 D |
| First case end to end | M16 C |
| File importers | M17 D |
| Event entry | M18 C |
| Ledger and reconciliation | M19 D |
| Mobile apps | M20 C |
| Workspaces, roles, grants | M21 D |
| Monitor catalog | M23 D |
| Workspace screens | M24 C, M26 C |
| Workspace services | M25 D, M27 D |
| Drafts, preview, local model route | M28 C |
| Authority and actions | M29 D |
| Memory, evaluation mode, scorecard | M30 C, M31 D |
| Approval inbox, progress, voice question | M32 C |
| Lock, backup, restore, audit | M33 D, M34 C |
| Connector contract and local tool server | M35 D |
| Whole product end to end and release | M36 C, M37 D |

## 9. Workspaces

Each workspace is an access boundary with its own records. Each has one first working case on real input with no account needed. Screens, monitors and limits per workspace are in the plan, section 21.

| # | Workspace | First working case | Template | Model route |
|---|---|---|---|---|
| 1 | Personal and documents | A document is about to expire | Renew or cancel | States only; identity documents: none |
| 2 | Family | A wish or a fee against the trip fund | Buy or wait; Resolve a conflict | States only |
| 3 | Finance and recovery | A promised refund has not arrived | Recover money | States only |
| 4 | Subscriptions | A plan renews tomorrow | Renew or cancel | States only |
| 5 | Shopping and procurement | Buy now or wait | Buy or wait | States only |
| 6 | Home assets and repair | Repair or replace before the trip | Repair or replace | States only |
| 7 | Office | A reimbursement is overdue; two meetings clash | Recover money; Resolve a conflict | Text with preview for drafts |
| 8 | Startup and founder | A client is late paying | Recover money; Review a judgement | States only; text with preview for reminders |
| 9 | Industry | A machine is down | Repair or replace | States only |
| 10 | Trading and investments | A thesis review at an owner-set threshold | Review a judgement | States only |
| 11 | Travel | Keep or change a booking | Book or hold; Resolve a conflict | States only |
| 12 | Property | Rent received or not; a repair request | Repair or replace; Renew or cancel | States only; text with preview for notices |
| 13 | Vehicles | Service now or later; insurance renewal | Repair or replace; Renew or cancel | States only |
| 14 | Health | Appointment and prescription reminders | Resolve a conflict | None |
| 15 | Education | A fee due against a funding plan | Book or hold | States only |
| 16 | Events and long-term plans | A vendor quote against the event budget | Buy or wait; Book or hold | States only |
| 17 | Developer and research | A proposal decision captured before the verdict | Review a judgement | Text with preview, or local |

Custom workspaces are built from a fixed set of field types validated in code. They start empty with nothing granted.

## 10. Authority

| Level | Example | Rule |
|---|---|---|
| Observe | Read a chosen file; check a watch | Inside an enabled purpose and expiry |
| Suggest | Recompute a budget, show an alert, create a private draft | No outside communication |
| Limited delegation | Pick an already permitted low-risk option | Owner-written policy, caps, expiry, sampled audit |
| External commitment | Send a message, cancel, dispute, order | Exact confirmation; handed to the owner's own app or the provider's own page; evidence required |
| Restricted | Trades, transfers, legal signatures, medical decisions, machine control | Never done by the app |

No model can raise a level. A family approval and a business approval are never combined.

## 11. Revenue model

Proposed and not researched. No pricing study was done for this pack, so treat this as an open item for the owner.

- The app is local and the owner brings their own Monid key and model endpoint, so there is no per-user running cost for a publisher.
- A plausible model is a one-time or yearly licence for the desktop and mobile apps, with the source public for the event.
- Estimated savings and recovered money are never presented as revenue or as a promise.

## 12. Measures

Targets are hypotheses. Record a baseline before claiming an improvement. Report numerator, denominator, period and uncertainty.

- A new tester makes a first comparison within five minutes and understands the consequence without instruction (to measure, not to claim).
- Time to reconstruct a case, against the same task done from the original sources.
- Completed cases with evidence; decision reversals; useful disagreements between opinions.
- Refunds actually reconciled; false alerts; cost per useful alert; time spent correcting extractions.
- Valid generated screens after one retry, per model option (check S4).

Release blockers: any unauthorised disclosure, a cross-owner read, an accidental outside action, a duplicate payment request, a false "verified" status, wrong budget arithmetic, or any canned value in the shipped app.

## 13. Fit with the event

Track: Application. Judged on usefulness, interface fit and UX polish. The event's rule: "OpenUI has to do real work in your build."

| Criterion | What a judge sees | Delivered by |
|---|---|---|
| Usefulness | A real price set against a protected goal, with a decision that survives a restart | M03, M07, M10, M13, M16 |
| Interface fit | No chat. Screens composed by OpenUI from the case state; opinions, evidence and options arranged per case | M04, M06, M10 |
| UX polish | Labels on every value, a screen that is never blank, private display, keyboard and phone layouts | M08, M10, M14, M20 |
| Best Use of Monid (optional box) | The Receipt showing the real Monid call, endpoint and cost | M07, M16 |

Event facts, submission fields and the closing time are in `00-context/01-hackathon-brief.md`. The entry needs only the first case (module M18 depends only on M16).

## 14. Order of work

The order is by dependency and is in `WORK-SPLIT.md` section 6 and `08-reference/day-plan.md`. No date is attached to any module. If the owner chooses to leave something out, `08-reference/cut-list.md` gives the order; a module is built for real or left out whole.

## 15. Risks

Risks are design inputs. Each has a check or a test that settles it. See `08-reference/risk-register.md` and `00-context/05-feasibility-and-gaps.md`. The main ones:

| Risk | Settled by |
|---|---|
| Monid input shapes and missing currency fields | S1, S2, S3 |
| A model that often returns an invalid screen | S4; the Standard view is always available |
| OpenUI issue #1978 (prose before the program) | T10 |
| Encrypted storage and key store differ per platform | S6, S14 |
| Phones limit background work | S14; honest "last checked" on the Watchlist |
| Statement formats vary | S10; column mapping with owner confirmation |
| Two agents drift on shared types | The contract change rule in `WORK-SPLIT.md` section 5 |

## 16. Open items for the owner

1. Repo name and visibility, and whether the pack may sit in a public repo (HUMAN-1).
2. Monid account, key, spend cap, and whether to tick "Best Use of Monid" (HUMAN-3, HUMAN-4, HUMAN-10).
3. Model endpoint for screen composition, and the route for private text (HUMAN-5, HUMAN-12).
4. Apple developer account and a Mac or macOS runner for iOS and macOS; signing material for Windows and Android (HUMAN-11, HUMAN-16).
5. Default market and currency (proposed `US`, `USD`).
6. The items in the plan, section 35: model route per workspace, profiles, backup location, stage order, provider connections.
7. Revenue model (section 11).
