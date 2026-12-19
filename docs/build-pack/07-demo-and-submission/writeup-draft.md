# Entry text draft

Drafts for the Burn the Chat entry form. The owner chooses and edits. Nothing here is submitted by an agent.

Limits (event facts, verified 19 December 2026): the title is at most 80 characters. The one line is 30 to 400 characters. Counts below were measured on the exact text shown.

Every claim below needs a row in `docs/PROVEN.md` on the day of submission. A claim with no row is cut or reworded. Nothing in the shipped app is mocked.

## Title options

| # | Title | Characters |
|---|---|---:|
| T1 | Life OS | 7 |
| T2 | Life OS: check a deal against the plans you protect | 51 |
| T3 | Life OS: repair or replace without breaking the trip budget | 59 |
| T4 | Life OS: no chat box, screens built from the state of your case | 63 |

Note: "Today" and "Decision Desk" are each already used by two other entries (plan section 35). "Life OS" is the working name. Whether it stays is the owner's choice.

## One-line options

| # | One line | Characters | Needs in PROVEN |
|---|---|---:|---|
| L1 | Life OS checks a deal against the plans you have protected. When the washing machine breaks before a trip, it shows what repair or replacement does to your budget, gives three separate opinions, and follows up on the choice you make. | 233 | T01, T07, T18, T20 |
| L2 | A decision app with no chat box. OpenUI composes each screen from the state of your case, code computes the money, Monid supplies public prices, and every outside call is listed on a Receipt. | 191 | T10 to T12, T13, T24 |
| L3 | Repair or replace a broken appliance without breaking a trip budget: live prices, a slider that recalculates with no model call, three separate opinions, a saved decision and a price watch. | 189 | T03, T13, T18, T20, T21 |

## Longer description

Life OS is a personal decision app that runs from one TypeScript codebase as desktop apps (Windows, Linux, macOS) and mobile apps (Android, iOS). It has no chat window. The owner never types a question into a box. Screens appear from the state of a case.

The first case is an unplanned expense set against a protected goal. A washing machine breaks before a family trip. The owner drops in the invoice, confirms the model number, and enters the repair quote, the budget envelope and the trip. Life OS looks up the live price and nearby repair shops, then shows repair, replace and wait side by side. A good price can still be the wrong time to buy, because the trip is protected, and the screen shows both facts together.

All money is computed by code, in integer minor units. The slider and the toggles recalculate in the page with no model call. Three separate opinions (Mirror, Advisor, Challenger) are shown, and each can say it does not know. The Mirror abstains until the owner has real history. Saving a decision buys nothing and sends nothing. A saved price watch survives a restart and raises one alert when its target is crossed.

Every outside call is written to a Receipt at the moment it is made: provider, endpoint, fields sent, time, cost, and a list of what was not sent. The owner's budget, trip, names and invoice are never part of a lookup or of a model call.

The same engine serves seventeen workspaces (home, shopping, finance, travel and others), each with its own vault, roles and grants. Each workspace works first on the owner's own files and typed entries, with no account needed.

(Cut any sentence about a platform or a workspace that has no row in `docs/PROVEN.md`.)

## How OpenUI does real work

OpenUI composes every case screen. This is the core of the build, not a decoration.

- A custom component library is defined with `@openuidev/react-lang` (Screen, OpinionColumns, Opinion, EvidenceChip, DecisionBar, OfferCard, RepairShopCard, BudgetEnvelope, TripCostCard, WatchCard and others).
- A system prompt is generated from that library with `@openuidev/lang-core`. The model receives the prompt and a strict, amount-free description of the case, and writes an OpenUI Lang program: which blocks appear, in what order, which opinions and which evidence.
- The program is validated before it is shown: known components only, only IDs the server supplied, each opinion's stance equal to the stance computed in code, no amount in any argument. One retry with the errors, then the Standard view. A screen is never blank.
- The official `Renderer` renders the program. Only five actions are accepted (`decide`, `open_evidence`, `mark_opinion_not_useful`, `refresh_lookup`, `exclude_offer`).
- The model writes IDs and labels. A view loads its own figures through code, so an amount on screen always comes from code.
- Moving a slider never triggers generation. That arithmetic runs in the page.

Fixed views (Today, Decide, Receipt, Approvals, the Standard view) are never generated, so the final confirmation and the record of what left the device can never be written by a model.

## How Monid is used

All public lookups go through one door, the lookup broker, to the Monid API.

- Price lookups for the exact model (shopping and marketplace listings), nearby repair shops, trip prices, review themes, and sold listings for resale context. The endpoints actually in use are those recorded in `docs/PROVEN.md` after checks S1 to S3.
- Every run has a cost cap. A watch has limits on calls per day, total spend and an end date. A repeated click is one run, by idempotency key.
- Only the model number and the market leave for a price lookup. For a repair-shop lookup, the appliance type and the city. For trip prices, dates, a city pair and party size. Budget, names, invoice and quote never leave.
- Each call is a row on the Receipt with endpoint, time, latency and billed cost.
- Recorded responses exist only in automated tests, never in the app.

Tick "Best Use of Monid" only if a real Monid call is visible in the video (HUMAN-10).

## Honesty

Nothing in the shipped app is mocked, sampled, replayed or simulated. There is no sample household, no seeded data and no canned screen. When a key or a source is missing, the screen says "not set up" and offers manual entry. Recorded responses are used only inside automated tests.

### Proven

Copy the rows from `docs/PROVEN.md` at submission time. Claim nothing that is not there. A thing that was only built, or only tested against a recorded response, is written as exactly that.

| What | How it was checked | Result | Evidence | Platform | Date | Module |
|---|---|---|---|---|---|---|
| (copy from `docs/PROVEN.md`) | | | | | | |

### Not yet proven

Everything not in the table above. These are the known open items of the design, each settled by the named check. Leave a line out only if `docs/PROVEN.md` has a row for it.

| Item | Settled by |
|---|---|
| The workaround for OpenUI issue #1978 (prose before the program empties the reply) | T10, S4 |
| How often the chosen model produces a valid screen | S4 |
| Encrypted database and key store on each platform | S6, S14 |
| Desktop notification with the window closed | S7, T29 |
| Invoice reading on a real invoice | S8 |
| Speech recognition of amounts and dates | S9 |
| Statement PDF and CSV, mail and calendar files | S10, S11 |
| Local model against a hosted model for drafts | S12 |
| Desktop installers on three systems | S13 |
| Phone build: encrypted database, notification, background interval | S14, S15 |
| Moving a vault between desktop and phone by backup file | S16 |
| Any platform that was only built in CI and not run on a device | Release evidence |
| Any workspace or test (W01 to W26) with no evidence | M36 |

### Trust assumptions

What the owner must trust for the product to behave as described.

- Monid returns the listings, prices and ratings it says it does. Life OS labels each value observed and dated, and does not verify a price at the seller.
- A hosted or self-hosted model endpoint sees case states, IDs and labels for screen composition. It does not see amounts or names. The owner picks the endpoint and trusts its handling of that text.
- The operating system key store protects the vault key. On a system without one, the owner's passphrase does.
- The OpenUI packages and the other open-source dependencies behave as documented. Their versions are pinned.
- The owner's own entries are correct. The app marks a value the owner typed as owner-entered.
- The device is not already compromised.
- Public listing and review text is untrusted. It is shown as text and never followed.
