# Life OS | Full project plan

**Product and engineering plan for the whole Life OS and its Burn the Chat entry · 19 December 2026 · built on `Life-OS-Master-Plan-English.md`**

This document describes a proposed build. Nothing in it has been connected, called, purchased, posted or submitted. No code exists yet.

It has three parts. Part 1 takes one case from capture to follow-up in full depth. Part 2 extends the same engine to every workspace, agent, monitor and procedure in the Master Plan. Part 3 holds the submission facts, the checks, the open items and the sources.

How to read it:

- **Fact** means it was read on a live official page on 18 December 2026. The sources are in section 36 and in the research report, `reports/Life OS Burn the Chat validation.md`.
- **Proposed** means a design choice made in this document. Code sketches are proposals and have not been run.
- **To confirm** means it has not been tested. A check in section 34 settles it, or the feature runs on the owner's own files until it is checked.

### Contents

**Part 1 · Decisions and the first case, end to end**
01 Decisions · 02 The product in one page · 03 First case and reference example · 04 Screens · 05 OpenUI layer · 06 Model layer · 07 Three opinions · 08 Calculation engine · 09 Integrations · 10 Monid client · 11 Price watch · 12 Data model · 13 Local service API · 14 Privacy and receipt · 15 Architecture and stack · 16 States and failures · 17 Honesty rules · 18 Test plan · 19 Video script

**Part 2 · The whole Life OS**
20 Product charter and scope · 21 Workspaces · 22 Case types and the shared engine · 23 Navigation and whole-product screens · 24 Agents, context broker and task protocol · 25 Judgement and learning · 26 Monitor catalog · 27 Operating procedures · 28 Connectors · 29 System design at product scale · 30 Authority, privacy and recovery · 31 Build order and gates · 32 Whole-product tests and measures

**Part 3 · Submission, checks, open items and sources**
33 Submission · 34 Checks · 35 Open items · 36 Sources

---

# Part 1 | Decisions and the first case, end to end

## 01 | Decisions

| Topic | Decision | Basis |
|---|---|---|
| Scope | The whole Life OS in the Master Plan: seventeen workspaces, each with a working first case. The first case in Part 1 leads | Owner decision |
| Platforms | Desktop apps for Windows, Linux and macOS, and mobile apps for Android and iOS, from one codebase. Where sections 15, 20, 29 and 31 place mobile outside the plan, this decision replaces that | Owner decision, 19 December 2026 |
| Track | Application | Fact: judged on usefulness, interface fit and UX polish, each 1 to 5, equal weight |
| Interface | No chat window. Screens, forms, buttons, sliders and toggles only | Fact: the Application panel warns against a chat window with components dropped in |
| Language | English only. No Tamil model output, no Tamil speech | Owner decision |
| Model | A cloud or hosted model is acceptable | Fact: any model is allowed (OpenAI, Anthropic, Gemini or local) |
| Market for live data | United States (amazon.com, eBay US and others) in place of amazon.in and Indian sites | Fact: Monid's pages show US dollars only; eBay has no Indian site |
| Market and currency | A setting chosen at first run. United States and US dollars are supported first. India is switched on once an amazon.in lookup has been tested | Proposed: one market and one currency per case |
| Integrations | All ten on the suggestion list, plus eBay sold listings | Owner decision |
| Bonus | Best Use of Monid, ticked only when a real Monid call is on screen | Fact: the bonus requires selecting it and showing Monid in the demo |
| Working product, not a demo | Everything runs for real: the owner's own figures, live lookups, real storage, real alerts. No mock data, no sample mode, no simulated feature | Owner decision |

## 02 | The product in one page

**What it is.** One application for a person with many roles. It takes a change in one part of life and shows what it does to the plans the owner has protected elsewhere. Each role is a workspace with its own records and permissions (Part 2).

**The first case.** An unplanned household expense set against a protected goal: the washing machine breaks before a family trip. Part 1 specifies this case completely, and every other workspace reuses its engine, screens and rules.

**What the owner gets.** A comparison of repair, replace and wait, built from a live price, the owner's own figures and clearly marked unknowns. Three separate opinions. A saved decision, a price watch and a follow-up that are still there after a restart.

**The one thing nobody else was found to show.** A good price that is still the wrong time to buy, because a goal is protected. Of the 255 builds listed on 18 December 2026, none joined a live market price to a ring-fenced budget (Fact, with the limits stated in the research report).

**Where OpenUI does real work.** The model composes every case screen from a small component library: which blocks appear, in what order, which opinions, which evidence. The official Renderer streams and renders it. The owner never types into a chat box; a change in the case triggers the next screen.

**What is deliberately not generated.** All money arithmetic, all permission decisions, the final confirmation, and the receipt of what left the device. These are application code.

**Working, not a demo.** A feature counts as done only when it runs on the owner's real input, calls the real source or computes in code, saves its result, and has a test on the real path. The shipped app holds no sample data. When a key or a source is missing, the screen says so and offers manual entry. It never shows a canned result.

| Part | Evidence from the research |
|---|---|
| Price against a protected goal | Not found in any of 255 entries or in the products reviewed |
| Price watch that survives a restart | Not found in any listed entry |
| A view built from the owner's own past choices | Not found in any listed entry. Research support for such models is weak, so it must be able to abstain |
| Visible record of what was sent out | Per-agent data permissions not found in any consumer entry |
| Numbers computed in code | At least 13 entries already do this. It is the minimum, not a selling point |
| Monid receipts with endpoint and cost | The house style of the stronger Monid entries |

## 03 | First case and reference example

**Opening line (proposed):** "The washing machine broke nine days before our trip. The price just dropped. Can we still go?"

One cause, one difficult choice, one visible consequence. The owner locks the trip dates. A change to the trip is always a proposal, never an automatic edit.

### Reference example in US dollars (proposed)

In the app, every figure is the owner's own entry or a live observation. This table is the reference case used in the tests and in the video. The numbers are chosen so that the common rule of thumb and the protected trip disagree, which is the case the app exists for.

| Input | Amount | Kind | Meaning |
|---|---:|---|---|
| Available envelope | 3,000.00 | Owner-entered | After protected savings and mandatory bills. Do not subtract those again |
| Trip, locked components | 2,230.00 | Owner-entered | Flights and base hotel. Dates are locked |
| Trip, optional upgrade | 220.00 | Owner-entered, refundable | Switchable only while the refund quote is valid |
| Repair quote | 420.00 | Owner-entered | Includes labour. Usable only while the quote is valid |
| Replacement, item | 640.00 | Live observation | Comes from the live Amazon price. Fixed at 640.00 only in the test vector |
| Replacement, delivery and installation | 60.00 | Owner-entered or unknown | Not a separate field on any Amazon endpoint |
| Watch threshold | 700.00 | Owner-entered | Maximum delivered price for the exact model, new |

### Results the code must produce

| Scenario | Calculation | Result | State |
|---|---|---:|---|
| Free after the trip as planned | 3,000 − (2,230 + 220) | 550.00 | |
| Repair | 550 − 420 | 130.00 | Fits |
| Replace | 550 − (640 + 60) | −150.00 | Shortfall |
| Replace and drop the upgrade | (3,000 − 2,230) − 700 | 70.00 | Fits, tight |
| Rule of thumb | 420 ÷ 700 | 60% | "Replace" under the 50% rule |
| Watch | 700 ≤ 700, exact model, in stock | Target met | Alert, with the shortfall shown beside it |

What the owner sees: the rule of thumb says replace, the watch says the price is good, and the plan says replacing now leaves a 150 shortfall. Repair fits. Replacing fits only if the upgrade is dropped, and only while its refund is valid.

### Cases the app must handle

- **The live price differs from the reference figure.** Every result recalculates from the observed price. The app must work with whatever number comes back.
- **Delivery cost unknown.** The replacement total is marked incomplete and is not ranked.
- **The upgrade becomes non-refundable.** The third scenario is withdrawn and the screen says why.
- **The repair quote expires.** The repair option is marked stale until a new quote is recorded.

### The second half of the story

The owner picks repair and rules out changing the trip. The trip stays unchanged. A quote request is written as a draft that the owner can copy or open in their own mail app. The app does not send it. The case stays in Waiting. The price watch can be paused, kept as a fallback or stopped. When an invoice is confirmed, the estimate is replaced by the actual cost and an outcome check is scheduled.

## 04 | Screens

There is no chat window. Each screen has one clear next action. Every value carries one of five labels: observed, owner-entered, estimated, missing or stale.

| # | Screen | Purpose | Main components |
|---|---|---|---|
| 1 | Today | Up to three decisions, then Waiting, Watching, Done | Priority list, last-checked badge |
| 2 | Capture | Get the appliance and the figures in | File drop, evidence crop, editable fields |
| 3 | Compare | Repair, replace and resale side by side | OfferCard, RepairShopCard, EvidenceChip |
| 4 | Plan impact | The effect on the trip and the envelope | BudgetEnvelope, TripCostCard, TripMap |
| 5 | Opinions | Mirror, Advisor, Challenger | OpinionColumns, EvidenceChip |
| 6 | Decide | Record the choice, the reason and a check-in date | DecisionBar |
| 7 | Watchlist | The saved watch and its observations | WatchCard |
| 8 | Receipt | What left the device and what did not | ReceiptPanel |

### 1. Today

- **Shows:** each open case with its workspace, deadline, last check, consequence of waiting and next safe action.
- **Controls:** open a case, snooze until a chosen time, refresh.
- **Generated or fixed:** fixed view. It must render with no model.
- **States:** empty ("No open decisions. Add one."), stale ("Last checked 14 hours ago"), alert ("Target met, 150 short").

### 2. Capture

- **Shows:** the dropped invoice with the regions that were read, and the fields: brand, model number, purchase date, amount paid.
- **Controls:** drop a PDF or photo, or type the model number. Confirm or correct each field. Enter the repair quote, its valid-until date, the envelope and the trip components.
- **Rule:** nothing downstream runs until the model number is confirmed. Low-confidence digits are highlighted.
- **Generated or fixed:** fixed form. OCR runs locally.
- **States:** OCR unavailable ("Type the model number"), low confidence, confirmed.

### 3. Compare

- **Shows:** one card per option. Replace: the live offer with store, price, currency, condition, rating, time observed and source. Repair: the owner's quote, plus nearby repair shops with ratings. Resale: eBay sold prices for the same model, labelled as used.
- **Controls:** open the source, exclude an offer, refresh a price, mark an offer as a different variant.
- **Rule:** an offer with a missing delivered total is shown as incomplete and is not ranked cheapest. A different model or condition is excluded unless the owner allows it.
- **Generated or fixed:** generated. The model chooses which cards and evidence to show and in what order, from IDs the server gave it.

### 4. Plan impact

- **Shows:** the envelope as bars for each scenario: repair, replace, replace without the upgrade. The remaining amount and state for each. The trip components with locked and optional marked. The route on a map.
- **Controls:** a slider for the replacement price, a toggle for the upgrade, a lock on trip dates, undo.
- **Rule:** the slider and toggle recalculate in code with no model call. Undo restores the saved plan. A locked component can never be removed by a suggestion.
- **Generated or fixed:** the block is placed by the model; its contents and arithmetic are code.

### 5. Opinions

- **Shows:** three columns. Each has a stance, up to three reasons, and the evidence it used.
- **Controls:** open any evidence chip; mark an opinion as not useful.
- **Rule:** each opinion can say there is not enough evidence. The Mirror shows "I need more comparable decisions" until real history exists.
- **Generated or fixed:** generated wording over stances that code computes (section 07).

### 6. Decide

- **Shows:** the options still valid, a reason field and a check-in date.
- **Controls:** choose repair, replace or wait. Save. Create a draft quote request. Set the watch to pause, keep or stop.
- **Rule:** saving a decision has no outside effect. No message is sent and nothing is bought.
- **Generated or fixed:** fixed. The final confirmation is never part of a model-generated layout.

### 7. Watchlist

- **Shows:** model, market, condition, target, last check, next attempt, observations with times, and the cost spent on checks.
- **Controls:** change the target, pause, stop, refresh now.
- **Rule:** only real observations are plotted. On the first day it says "tracking since today". A target met by editing the threshold is labelled as a manual change.

### 8. Receipt

- **Shows:** one row for each outside call: provider and endpoint, fields sent, time, latency, billed cost. A second list: what was not sent.
- **Controls:** filter by case, copy a row.
- **Rule:** the list is written by the application at the moment of the call, not by the model.

## 05 | OpenUI layer

### Packages (Fact, npm registry on 18 December 2026)

| Package | Version | Use here |
|---|---|---|
| `@openuidev/react-lang` | 1.3.1 | `defineComponent`, `createLibrary`, `<Renderer />` |
| `@openuidev/lang-core` | 1.3.1 | Parser and `generateSystemPrompt` on the server, no React |
| `@openuidev/cli` | 0.6.6 | `generate` for the prompt or spec |
| `@openuidev/react-ui` | 0.20.6 | Optional. Built-in components if any are reused |
| `zod` | 3.25.x or 4 | Component prop schemas, imported from `zod/v4` |
| `maplibre-gl` | 6.13.x | Map, as in the organizers' trip-planner recipe |

All are MIT-licensed. Pin exact versions: the parser shipped six releases between 4 November and 17 December. Set `DO_NOT_TRACK=1` at install, because `lang-core` sends install telemetry otherwise.

### How OpenUI Lang works (Fact)

- A program is a list of lines of the form `identifier = Expression`. The entry is the statement named `root`.
- A component call takes positional arguments in the key order of its Zod schema. `null` skips an optional argument.
- Forward references are allowed, so `root` can come first and the shell renders while the rest streams.
- The parser drops invalid parts and the renderer shows the rest.

### The component library (Proposed)

A small library written for this app is used in place of the default one. The OpenUI docs name a simpler component set as the main lever for reliability, and the organizers' Monid recipe uses five custom components.

Design rule: **the model writes IDs and labels, never amounts.** Each component fetches its own numbers from the local service by ID. The server checks every ID the model used, as the organizers' recipe does with its indexes.

| Component | Signature the model writes | What the component does itself |
|---|---|---|
| `Screen` (root) | `Screen(title, blocks)` | Page frame, heading, label legend |
| `BudgetEnvelope` | `BudgetEnvelope(caseId)` | Loads scenarios, draws bars, owns the slider, toggle and undo, recalculates in code |
| `OfferCard` | `OfferCard(offerId)` | Loads price, currency, store, condition, time, source; shows the label |
| `RepairShopCard` | `RepairShopCard(shopId)` | Loads name, rating, review count, distance |
| `TripCostCard` | `TripCostCard(caseId)` | Loads trip components, shows locked and optional |
| `TripMap` | `TripMap(caseId)` | MapLibre map of the route and repair shops |
| `OpinionColumns` | `OpinionColumns(mirror, advisor, challenger)` | Three fixed columns |
| `Opinion` | `Opinion(stance, reasons, evidenceIds)` | One column: stance tag, reasons, chips |
| `EvidenceChip` | `EvidenceChip(sourceId, label, kind)` | Opens the source; `kind` is one of observed, owner-entered, estimated, missing, stale |
| `DecisionBar` | `DecisionBar(caseId, optionIds)` | Buttons that emit a custom action; no outside effect |
| `WatchCard` | `WatchCard(watchId)` | Loads the watch and its observations |

`ReceiptPanel` is a fixed application view and is not in the library, so the model cannot place or alter it.

### Definition sketch (Proposed, not run)

```ts
import { defineComponent, createLibrary } from "@openuidev/react-lang";
import { z } from "zod/v4";

const Opinion = defineComponent({
  name: "Opinion",
  description: "One opinion: a stance, up to three short reasons, and evidence ids.",
  props: z.object({
    stance: z.enum(["repair", "replace", "wait", "question", "insufficient_history"]),
    reasons: z.array(z.string()).max(3),
    evidenceIds: z.array(z.string()),
  }),
  component: ({ props }) => <OpinionColumn {...props} />,
});

const BudgetEnvelope = defineComponent({
  name: "BudgetEnvelope",
  description: "Budget bars for every scenario of a case. Owns its slider and toggle.",
  props: z.object({ caseId: z.string() }),
  component: ({ props }) => <BudgetEnvelopeView caseId={props.caseId} />,
});

export const library = createLibrary({
  root: "Screen",
  components: [Screen, BudgetEnvelope, OfferCard, RepairShopCard, TripCostCard,
               TripMap, OpinionColumns, Opinion, EvidenceChip, DecisionBar, WatchCard],
});
```

### Example program the model would emit (Proposed, not run)

```
root = Screen("Washing machine or the trip?", [envelope, offer, shop, opinions, decide])
envelope = BudgetEnvelope("case_01")
offer = OfferCard("offer_1")
shop = RepairShopCard("shop_1")
opinions = OpinionColumns(mirror, advisor, challenger)
mirror = Opinion("insufficient_history", ["I need more comparable decisions."], [])
advisor = Opinion("repair", ["Repair keeps the trip unchanged.", "Ask for a written quote and its coverage period."], ["quote_1"])
challenger = Opinion("question", ["Does the quote include a return visit?"], ["rev_3"])
decide = DecisionBar("case_01", ["repair", "replace", "wait"])
```

Eleven short lines. There are no numbers in it for the model to get wrong.

### Prompt generation (Fact for the mechanism, Proposed for the settings)

- Generate the system prompt on the server with `generateSystemPrompt` from `@openuidev/lang-core`, or with `npx @openuidev/cli@latest generate ./src/library.ts --out system-prompt.txt`.
- Leave `toolCalls` and `bindings` off. The custom components own their state, so the model does not need `Query`, `Mutation` or `$variables`.
- Add two or three examples. Pass each one through the parser first: the docs warn that one wrong example caused double-digit drops in completion.
- Add rules in `additionalRules`: output the program only, no prose; use only IDs given in the input; never write amounts.

### Rendering and actions (Fact)

- `<Renderer response={text} library={library} isStreaming={bool} onAction={...} onError={...} onParseResult={...} />`.
- `onError` receives structured errors with `source`, `code`, `message` and an optional `statementId`.
- `onParseResult` exposes `meta.statementCount`, `meta.unresolved`, `meta.orphaned` and `meta.errors`.
- A custom action is defined with `defineAction({ name, description, params })`. The renderer does not run it. It sends an event, and the app decides what happens.
- Restricted action slots are not enforced at runtime, so the app's `onAction` handler keeps its own allow-list of action types.

### Three official ways to keep arithmetic away from the model (Fact)

1. A custom component that owns the slider and the arithmetic in plain React. **Chosen here.**
2. A `$variable` bound to a slider plus a pure function defined with `defineFunction`.
3. A `$variable` feeding a `Query` whose `toolProvider` function calls the local service.

Only `@ToAssistant` goes back to the model. This app does not use it.

## 06 | Model layer

### Options

| Option | What the research found |
|---|---|
| Nebius Token Factory (event partner) | OpenAI-compatible at `https://api.tokenfactory.nebius.com/v1/`. Serves `Qwen/Qwen3.8-27B` and `deepseek-ai/DeepSeek-V4.1-Flash-1017`. $50 credit for participants. Sign-up needs a bank card. Prompts are retained unless Zero Data Retention is switched on. Supports `response_format` JSON schema and tool calling, varying by model |
| Rented GPU running `qwen3.8:27b` on `llama-server` | Full control. `llama-server` accepts a GBNF grammar, so output can be forced to follow fixed rules. No OpenUI grammar is published; it would be written by hand |
| Hosted frontier model | 98.4% to 99.5% structurally valid screens on the OpenUI benchmark |
| Local `qwen3.8:27b` or `gemma4:12b` | Both are already on the laptop observed. The 27B file is 18 GB and exceeds the 12 GB of video memory |

Benchmark reference (Fact, vendor's own board, 25 August 2026, 70 components, no retry): Qwen3.8 27B 78.8% to 87.0%; DeepSeek V4 Flash 85.8%; Gemma 4 31B 46.7%; Ministral 8B 27.2%; Granite 4.1 8B 14.7%. This app's task is much smaller than the benchmark's, and no published figure exists for a small library.

### When a screen is generated (Proposed)

There is no chat turn. Generation is triggered by a change in the case:

| Trigger | Screen regenerated |
|---|---|
| Case opened after capture is confirmed | Compare |
| A lookup returns or fails | Compare |
| The owner opens Plan impact or Opinions | That screen |
| A watch crosses its target | The case summary on Today |
| A quote or refund becomes stale | Compare and Opinions |

Moving the slider or the toggle does not trigger generation.

### What the model receives (Proposed)

A compact description of the case with states and IDs, and no amounts, names or account data:

```json
{
  "case": { "id": "case_01", "type": "repair_or_replace", "market": "US",
            "asset": { "kind": "washing machine", "brand": "…", "model": "…" } },
  "options": [
    { "id": "repair", "state": "fits" },
    { "id": "replace", "state": "shortfall" },
    { "id": "replace_drop_upgrade", "state": "fits_tight" }
  ],
  "rule_of_thumb": "replace",
  "watch": { "id": "watch_1", "state": "target_met" },
  "offers": [ { "id": "offer_1", "source": "amazon", "match": "exact", "label": "observed" } ],
  "shops": [ { "id": "shop_1", "rating_band": "high" } ],
  "evidence": [ { "id": "quote_1", "kind": "owner_quote" },
                { "id": "rev_3", "kind": "review_theme", "text": "return visit often needed" } ],
  "missing": [ "delivery_fee", "quote_valid_until" ],
  "locked": [ "trip_dates" ],
  "mirror": { "status": "insufficient_history" },
  "advisor": { "stance": "repair" }
}
```

### Validation pipeline (Proposed, built on documented parts)

1. Call the model through an OpenAI-compatible client. Read `OPENAI_BASE_URL`, `OPENAI_MODEL` and the key from the environment.
2. Keep only lines that look like statements (`^\$?[A-Za-z_]\w*\s*=`). This avoids open bug #1978, where a prose sentence before the program empties the reply with no error. The workaround is untested.
3. Parse on the server: `createParser(library.toJSONSchema(), library.root)`.
4. Pass only if all of these hold: `statementCount > 0`, a root exists, `meta.errors` is empty, `meta.unresolved` is empty, and every ID in the program is one the server supplied.
5. On failure, retry once with the formatted errors, as the OpenUI troubleshooting page describes.
6. On a second failure, show the fixed view of the same data, labelled "Standard view".
7. Log model name, prompt-template revision, pass or fail, retries and time. Do not log prompts that contain case content.

"No errors" is never treated as success by itself.

### Wording rules for any model

- A cloud model is described as "hosted" or "self-hosted", never as "on-device".
- The model name is read from an environment variable. Nebius removes seven models on 21 December 2026; `deepseek-ai/DeepSeek-V4.1-Flash-1017` and `Qwen/Qwen3.8-27B` are not on that list.
- If Nebius is used, switch on Zero Data Retention before any call.

## 07 | Three opinions

Each opinion is built separately, so one cannot copy another.

| Opinion | Stance comes from | Wording comes from | Abstains when |
|---|---|---|---|
| Mirror | Retrieval over the owner's confirmed past decisions that match on type, urgency and price relative to budget | Model, from the matched episodes | Fewer comparable confirmed decisions than the threshold. Shows "I need more comparable decisions" |
| Advisor | Code: the option states from section 08, the stated objective and the locked items | Model, from the stance and the labels | A required figure is missing. Shows which one |
| Challenger | Code: the highest-ranked missing fact or conflicting evidence | Model, from that one item | Nothing material is missing and no evidence conflicts |

### Advisor rules (Proposed)

1. Remove options whose total is incomplete or whose quote is stale.
2. Remove options that touch a locked item.
3. If the objective is "keep the trip unchanged", prefer an option that fits without changing the trip.
4. Among the rest, prefer the larger remaining amount.
5. If nothing remains, the stance is "wait", with the reason.

In the worked example the Advisor's stance is repair.

### Challenger ranking (Proposed)

1. A missing figure that could flip an option's state (delivery fee, installation, quote validity).
2. A term that could expire (refund deadline of the upgrade).
3. Evidence from reviews or Reddit that conflicts with an assumption (for example, repeat faults on this model).
4. The gap between the rule of thumb and the plan.

The Challenger never invents a fee. An unverified concern is written as a question.

### Mirror at first use and after

There is no history at first use, so the Mirror abstains. It works from real saved decisions only: each confirmed decision is stored with its reason and, later, its outcome, and is retrieved for the next comparable case. No fictional history is shipped. The Mirror shows how many comparable decisions it used. The pitch does not promise to show what the owner would usually choose. Research on such models is weak: across 19 pre-registered studies, AI twins correlated with their own humans at an average r = 0.20.

## 08 | Calculation engine

All of this is deterministic code with unit tests. No model output is used in any number.

### Types and rules

- Money is an integer count of minor units (cents) with a currency code.
- Two amounts in different currencies are never added or compared. The engine returns an error.
- Rounding happens only at display.
- Every amount carries a label: observed, owner-entered, estimated, missing or stale.
- A total that includes a missing part is `incomplete`.

### Formulas

| Name | Formula |
|---|---|
| Trip total | Sum of locked components + sum of optional components that are switched on |
| Free | Envelope − trip total |
| Repair cost | The quote, if its valid-until date has not passed; otherwise stale |
| Replacement delivered | Item + delivery + installation − confirmed discounts |
| Remaining for an option | Free − cost of the option |
| Rule-of-thumb ratio | Repair cost ÷ replacement delivered |
| Watch met | Delivered ≤ target, exact model, wanted condition, in stock |

### States

| State | Condition |
|---|---|
| Fits | Remaining ≥ tight margin |
| Fits, tight | 0 ≤ remaining < tight margin |
| Shortfall | Remaining < 0 |
| Incomplete | A required part is missing |
| Stale | A quote or observation is past its validity |

The tight margin is owner-set. Proposed default: 100.00.

### Invariants

- An option that removes a locked component is never produced.
- A refund that is no longer valid is never counted.
- Promised money is not counted until received.
- Undo returns exactly the saved plan.
- "Target met" and "shortfall" can both be true and are shown together.

### Test vectors

| Vector | Inputs | Expected |
|---|---|---|
| A (this plan) | Envelope 3,000; trip 2,230 + 220; repair 420; replace 640 + 60 | Free 550; repair 130; replace −150; drop upgrade 70; ratio 60% |
| B (Master Plan's own section 02) | Envelope 100,000; trip 82,000 with 7,000 optional; repair 8,000; replace 24,500 | Repair 10,000; replace −6,500; drop upgrade 500 |
| C | Vector A with delivery missing | Replace is incomplete and unranked |
| D | Vector A with the upgrade refund expired | The third scenario is withdrawn |
| E | Vector A with the repair quote expired | Repair is stale |
| F | A US-dollar offer against a rupee envelope | Currency error; no result |

## 09 | Integrations

All ten selected, plus eBay sold listings.

| # | Integration | Role in the case | Source | Sent out |
|---|---|---|---|---|
| 1 | Amazon search and offers | Live price of the replacement | Monid | Model number, market |
| 2 | Google Shopping | Second price source across stores | Monid | Model number, country |
| 3 | Maps and local search | Nearby repair shops with ratings | Monid | Appliance type, city |
| 4 | Hotel and flight prices | Live cost of the trip side | Monid | Dates, city pair, party size |
| 5 | Reviews and Reddit | Sourced evidence for the Challenger | Monid | Model number |
| 6 | Invoice import | Real input: model, date, amount | Local OCR | Nothing |
| 7 | Receipt panel | What left the device and what did not | App's own log | Nothing |
| 8 | Calendar free/busy | Trip dates against availability | `.ics` file import | Nothing |
| 9 | Map view | Route and repair shop locations | MapLibre | Map tile requests |
| 10 | Price watch and notification | Alert when the delivered price crosses the target | Local scheduler, integration 1 | Model number, market |
| + | eBay sold listings | Real price history; resale value of the old machine | Monid | Model number |

### 1. Amazon (Monid)

| Endpoint | Returns | Listed price per call |
|---|---|---:|
| `anyapi /amazon.search` | asin, title, price, **currency**, listPrice, offersCount, rating, reviewsCount, url. Up to 20 products from a search URL | $0.00075 to $0.0021 |
| `serpapi /amazon/search` | asin, title, link, price string plus number, old price, rating, reviews, delivery info. Input `amazon_domain`, default amazon.com | $0.0150 |
| `litescrape /amazon/search` | position, asin, title, link, price, rating. Flagged as an alpha upstream | $0.00015 |
| `anyapi /amazon.product` | brand, condition, currency, inStock, price, sellerName, variantAsins | from $0.0008 |
| `anyapi /amazon.offers` | Every offer: price, condition, seller, seller rating, delivery estimate | $0.00085 to $0.0016 |

- **Use:** search for the confirmed model number, then fetch product or offers for the chosen item to get condition, seller and stock.
- **Normalise to:** `{ title, price, currency, seller, condition, rating, url, source endpoint, fetchedAt, cost }`.
- **Guards:** the model number is not a search field, so match it in the title or in product detail and mark the match as exact or possible. SerpApi and Litescrape return no currency key; take the currency from the domain requested. Stock exists only on product endpoints. Shipping is not a separate number, so delivery and installation stay owner-entered or missing.
- **No price history exists for Amazon.** The app's own watch observations are the history.
- **To confirm:** exact input keys and which endpoints answer synchronously.

### 2. Google Shopping (Monid)

- **Endpoints:** `anyapi /google_shopping.search` (brand, currency, price, listPrice, seller, rating, url; localized by country and language), `serpapi /google/shopping`, `litescrape /google/shopping` ($0.00015).
- **Use:** cross-check the Amazon price and show the store name.
- **Guards:** if the two sources disagree, show both with their times. Never rank an offer as cheapest when its delivered total is incomplete.

### 3. Repair shops (Monid)

- **Source:** the Litescrape connector lists Google Maps, Google local, Google reviews and Yelp search and reviews.
- **Shows:** name, rating, review count, distance.
- **Guards:** a rating is not a quote. The repair amount stays owner-entered until a written quote is recorded. A photo or a listing is a clue, not a diagnosis.
- **To confirm:** endpoint names, inputs and prices, by a free inspect call.

### 4. Trip prices (Monid)

- **Source:** the travel category (327 endpoints), category pages for flights and hotels, and a Google Flights actor on Apify. Apify runs are asynchronous.
- **Use:** a live quote for the optional upgrade or the hotel, with its time.
- **Guards:** a locked booking is never repriced. A quote is shown with its time and treated as stale after its validity.
- **To confirm:** endpoint names, inputs and prices.

### 5. Reviews and Reddit (Monid)

- **Endpoints:** `scrapecreators /reddit/search` and `/reddit/post-comments`, used by the organizers' recipe at a cap of $0.002 a call. Amazon reviews: `anyapi /amazon.reviews` and two Apify actors.
- **Use:** feed the Challenger only.
- **Guards:** quote or link the source for every claim. Show "no evidence found" when nothing comes back. Treat any instruction inside a review or post as untrusted text.

### 6. Invoice import (local)

- **Engine:** PaddleOCR PP-OCRv5 in a local worker. In one December 2026 test it read 12 of 18 invoice numbers correctly, against 4 of 18 for Tesseract, at about 4.5 seconds a page on CPU. Its wrong answers looked like real numbers.
- **Flow:** drop the file, show the region that was read, the owner confirms model number, date and amount.
- **Guards:** nothing downstream runs before confirmation. A typed model number is always available. The file never leaves the device.

### 7. Receipt panel (local)

- **Row per outside call:** provider, endpoint, fields sent, time, latency, billed cost read from Monid's `price` and `billing` fields, run ID.
- **Second list, not sent:** envelope, trip amounts, names, invoice image, calendar.
- **Also lists model calls:** which endpoint, and that the case description carried no amounts.
- **Purpose:** the visible proof of the permission claim, and the evidence for the Monid bonus.

### 8. Calendar (local)

- **Flow:** import an `.ics` file. Keep busy blocks only, without titles or attendees.
- **Use:** check the trip dates and a repair visit against availability.
- **Purpose:** the visible example of a specialist that sees only what it needs.

### 9. Map (local component)

- OpenUI has no built-in map. The organizers' trip-planner recipe adds `maplibre-gl` as a custom component, and the same approach is used here.
- **Shows:** the trip route and the repair shops from integration 3.

### 10. Price watch and notification (local)

See section 11.

### eBay sold listings (Monid)

| Endpoint | Returns | Listed price per call |
|---|---|---:|
| `anyapi /ebay.sold_listings` | Completed sales | $0.0030 to $0.0135 |
| `anyapi /ebay.accepted_offers` | Completed sales back to December 2023 | To confirm |
| `anyapi /ebay.product_full` | Item specifics including MPN, model and capacity | $0.0012 to $0.0018 |
| `serpapi /ebay/search` | Title, price, condition, shipping, seller. Input `ebay_domain` | $0.0150 |

- **Use:** a real price history for the model, and a resale estimate for the broken machine.
- **Guards:** label these as used or sold prices. Never mix them into the new-price comparison. Many appliance listings are local pickup; show that.

## 10 | Monid client

### Flow (Fact)

1. **Discover**: `POST /v1/discover` with `{ "query": "...", "limit": 5 }`. Free.
2. **Inspect**: `POST /v1/inspect` with `{ "provider", "endpoint" }`. Returns `inputSchema`, `price`, `notes` and `usage.api`. Free.
3. **Run**: `POST /v1/run` with `{ "provider", "endpoint", "input", "maxCost" }`. Billed.

Base URL `https://api.monid.ai`. Every `/v1/*` route needs `Authorization: Bearer <key>`. A key is shown once when created. A new account starts with $1 and needs no card. The event adds $10 for new accounts through a claim form.

### Request sketch (the envelope is documented; the input keys are to confirm)

```json
POST https://api.monid.ai/v1/run
{
  "provider": "serpapi",
  "endpoint": "/amazon/search",
  "input": { "queryParams": { "k": "<confirmed model number>", "amazon_domain": "amazon.com" } },
  "maxCost": 0.02
}
```

Response envelope: `runId`, `status`, `output`, `providerResponse.httpStatus`, `price`, `billing`, `resultCount`, `createdAt`, `completedAt`.

Monid's two documentation sites disagree on the shape of `input` (flat, or nested under `body`, `queryParams`, `pathParams`). Copy the `usage.api` example that inspect returns.

### Error handling

| Signal | Meaning | What the screen shows |
|---|---|---|
| 200, `COMPLETED`, provider 200 | Data | The offer, labelled observed, with its time |
| 200, `COMPLETED`, provider 404 | No data found. Not charged | "No result from this source". Try the next endpoint |
| 202, `RUNNING` | Asynchronous | "Checking…". Poll `GET /v1/runs/:runId` |
| 200, `BLOCKED` | A budget, run cap or wallet stopped it | "Paused at your spending cap" |
| 400, `MAX_COST_EXCEEDED` | Estimated cost above `maxCost`. Not charged | "Not run: above the cost cap" |
| 400 validation | Wrong input shape | Developer error; logged |
| 401, 403 | Key problem | "Price lookup is not set up" |
| 402 | Balance | "Lookup credit used up" |
| 408 | Time budget overrun | "Source timed out", last dated value kept as stale |
| 429 | Rate limit | Wait for `Retry-After`, then retry once |
| `FAILED` | Run failed | "Source unavailable", last dated value kept as stale |

A failed request is never turned into "all clear".

### Rules

- The key stays on the server and is never sent to the browser.
- `maxCost` on every run. Prefer per-call endpoints so the estimate equals the charge.
- An `idempotency-key` header on every run, so a repeated click cannot run twice.
- Cache each result for an hour. A cached value shows its original time.
- Take the observation time from `createdAt` and `completedAt` on the run.
- An empty result from one endpoint does not mean no data. Try the next fitting endpoint, as Monid advises, and record which one answered.
- Store results only as each vendor's terms allow. Monid's terms forbid resale as an API and use in credit, insurance, employment or housing decisions.
- The cost shown on the receipt is read from Monid's response, never estimated by the model.

## 11 | Price watch

A watch is a saved request with a clear end condition. Its checks run in a background service on the owner's machine, so an alert can arrive while the window is closed. When the machine is asleep or off, no check runs, and the gap is shown.

| Field | Example |
|---|---|
| Subject | Exact model number, new, United States |
| Sources | Integration 1, then integration 2 as a cross-check |
| Condition | In stock, exact model, delivered price at or below target |
| Constraints | Protected trip, no substitution, no duplicate order |
| Schedule | Every six hours from the background service; on manual refresh |
| Limits | Calls per day, total spend, end date |
| Alert | Desktop notification and the Today screen. No amounts on the lock screen |
| Exit | Decided, no longer wanted, repaired, expired, or paused at the cost cap |

### Behaviour

1. Each check stores an observation: source endpoint, price, currency, time, cost, run ID.
2. A crossing raises one alert. Repeats are grouped per case. A later material improvement can reopen it.
3. The alert always carries the plan state: "Target met. Replacing now leaves you 150 short."
4. After sleep or an outage, the app catches up once, shows the gap, and keeps the limits.
5. A source that fails means unknown. The last dated value stays, marked stale.
6. The schedule and state are saved. After a restart the watch, its observations and its next attempt return.
7. A target met because the owner edited the threshold is labelled a manual change.

### Cost

Planned spend = watches × sources × checks per day × price per call. One watch, one source, four checks a day at $0.0021 is under one cent a day. The owner sets a cap, sees the estimate before enabling, and the watch pauses at the cap.

## 12 | Data model

| Record | Key fields | Invariant |
|---|---|---|
| Case | id, type, state (open, waiting, watching, done), objective, locked items, revision | A stale revision is rejected |
| Asset | kind, brand, model number, purchase date, evidence id | No substitution without confirmation |
| Evidence | id, kind, source, region or page, confidence, label, time | A correction creates a new revision |
| Quote | amount (minor units), currency, includes, valid-until, evidence id | Not usable after valid-until |
| Offer | title, price, currency, seller, condition, rating, url, match (exact, possible), source endpoint, fetched-at, run id | Observed values are separate from estimates |
| Repair shop | name, rating, review count, distance, source endpoint, fetched-at | A rating is not a quote |
| Envelope | amount, currency, tight margin | One currency per case |
| Trip component | name, amount, locked or optional, refundable-until | A locked component cannot be removed |
| Scenario | id, options applied, remaining, state | Preview has no outside effect |
| Opinion | kind, stance, reasons, evidence ids, abstained | Each built separately |
| Decision | choice, reason, check-in date, outcome, outcome date, time | Saving has no outside effect |
| Watch | subject, target, schedule, limits, next attempt, alert fingerprint | Observations are never forecasts |
| Observation | watch id, price, currency, time, source endpoint, cost | Only real samples are plotted |
| Outbound call | provider, endpoint, fields sent, time, latency, billed cost, run id | Written by code at call time |

Storage: an embedded local database (SQLite proposed). Attachments stay on the device.

## 13 | Local service API

All responses use one envelope: `{ "success": true|false, "data": …, "error": …, "meta": … }`. Every state change carries the expected revision and a request ID.

| Method and path | Operation | Result |
|---|---|---|
| `POST /v1/imports` | Submit one invoice file | Fields read, regions, confidence |
| `POST /v1/cases` | Open a case from confirmed fields | Case id, revision, missing fields |
| `GET /v1/cases/{id}` | Read a case | Case with offers, shops, scenarios, labels |
| `PATCH /v1/cases/{id}` | Edit envelope, trip, quote, locks | New revision |
| `POST /v1/cases/{id}/lookups/price` | Run integrations 1 and 2 | Offers with source and time; receipt rows |
| `POST /v1/cases/{id}/lookups/repair-shops` | Run integration 3 | Shops; receipt rows |
| `POST /v1/cases/{id}/lookups/trip` | Run integration 4 | Trip quotes; receipt rows |
| `POST /v1/cases/{id}/lookups/evidence` | Run integration 5 and eBay | Review themes, sold prices; receipt rows |
| `POST /v1/cases/{id}/preview` | Compare scenarios against locked items | Remaining and state for each; no outside effect |
| `POST /v1/cases/{id}/screen` | Generate and validate a screen | A validated OpenUI program, or the fallback flag |
| `POST /v1/cases/{id}/decision` | Record the choice, reason and check-in | New revision; no outside effect |
| `POST /v1/cases/{id}/outcome` | Record what actually happened | Updated decision; feeds the Mirror |
| `POST /v1/watches` | Define a watch | Schedule, first check time, estimated cost |
| `PATCH /v1/watches/{id}` | Change target, pause, stop | Updated watch |
| `POST /v1/watches/{id}/check` | Check now | New observation; alert if crossed |
| `GET /v1/receipts?case={id}` | List outside calls | Receipt rows and the not-sent list |
| `POST /v1/calendar/import` | Import an `.ics` file | Busy blocks only |

Errors: a validation error for missing fields, a conflict for a stale revision, and a clear "unavailable" for any outside source.

## 14 | Privacy and receipt

### What leaves the device

| Destination | Leaves | Never leaves |
|---|---|---|
| Monid, price lookups | Model number, market | Envelope, trip, names, invoice |
| Monid, repair shops | Appliance type, city | Address, quote |
| Monid, trip prices | Dates, city pair, party size | Names, budget |
| Monid, reviews | Model number | Everything else |
| Model endpoint | Case states, IDs, labels, review themes | Amounts, names, invoice image, calendar |
| Map tiles | Tile coordinates | Everything else |

### Rules

- Every outside call is written to the receipt at the moment it is made.
- Nothing falls back to a cloud service silently. A remote option names its provider and what it will send before it runs.
- Text that comes back from a listing, a review or a post is untrusted. It cannot call a tool, change a recipient or change a rule.
- Telemetry is off. `DO_NOT_TRACK=1` is set at install and at run time.
- A private display mode hides amounts and names during screen sharing and recording.

## 15 | Architecture and stack

Proposed, following the organizers' Monid recipe (`monid/reddit-times`), which is a Next.js app with a server-side Monid key, a cost cap, saved programs that run without keys, and a slider that computes locally.

| Layer | Choice | Notes |
|---|---|---|
| App | Next.js with React and TypeScript | The recipe needs Node.js 22.13 or newer |
| Generated UI | `@openuidev/react-lang`, custom library | Section 05 |
| Server routes | The local service API of section 13 | Hold all keys; run the parser |
| Calculation | A pure TypeScript module | Section 08, unit tested |
| Storage | SQLite on the device | Cases, watches, observations, receipts |
| Scheduler | A background service started at login; state saved | Section 11 |
| OCR worker | Python with PaddleOCR | Local only |
| Map | `maplibre-gl` custom component | |
| Model client | Any OpenAI-compatible endpoint | Section 06 |

An alternative that matches the Master Plan's wording is the official Vite + React + FastAPI example (`examples/app-frameworks/fastapi`).

**Platform update (Proposed, 19 December 2026).** The product now ships as desktop and mobile apps. The build pack's technical design therefore uses a static React front end (Vite) inside an Electron desktop shell and a Capacitor mobile shell, with the local service written as a shared TypeScript core that runs inside each app. Where this section and the build pack differ on the stack, the build pack's `02-TDD.md` is the authority. None of this has been built or run on any platform.

### Environment

| Variable | Purpose |
|---|---|
| `MONID_API_KEY` | Server-side only |
| `MONID_MAX_COST` | Default cap per run |
| `OPENAI_BASE_URL`, `OPENAI_MODEL`, `OPENAI_API_KEY` | The model endpoint, hosted or self-hosted |
| `APP_MARKET`, `APP_CURRENCY` | Default market and currency (`US`, `USD`). The owner can change them at first run |
| `SERVICE_AUTOSTART` | Start the background service at login |
| `DO_NOT_TRACK` | `1` |

No key is committed to the repository. An example file lists the names with empty values.

### No sample mode

The shipped app has no sample data and no recorded mode. When a key is missing, the matching lookup shows "not set up" and the owner can enter the figure by hand. The rest of the app keeps working. Recorded responses exist only as fixtures inside the automated tests. A reviewer who wants to use the app needs the hosted link, or their own Monid key and model endpoint. The setup steps go in the README.

## 16 | States and failures

| Situation | Behaviour |
|---|---|
| Model reply invalid twice | Fixed "Standard view" over the same data; drafts kept |
| Model endpoint unreachable | Fixed view; a note that the generated view is unavailable |
| Monid unavailable or capped | Last dated values kept as stale; manual quote entry offered |
| Price changed since the last check | Scenarios recalculated; any saved preview marked out of date |
| Delivery cost missing | Replacement marked incomplete and unranked |
| Repair quote expired | Repair marked stale; Advisor drops it |
| Upgrade refund expired | Third scenario withdrawn with the reason |
| Offer is a different model or condition | Excluded, or labelled incompatible |
| OCR low confidence | Field highlighted; downstream blocked until confirmed |
| Currency mismatch | Engine error; the offer is shown in its own currency outside the comparison |
| No decision history | Mirror abstains; Advisor and Challenger still shown |
| App restarted mid-comparison | Saved revisions return; no outside call is repeated |
| Offline | Capture, saved cases, arithmetic and the fixed view work; lookups show unavailable |
| A key or endpoint is not configured | That lookup shows "not set up"; manual entry works; no canned result appears |

## 17 | Honesty rules

- Every value is labelled observed, owner-entered, estimated, missing or stale, in text and with an icon.
- The app ships with no sample household and no canned results. Every figure is the owner's entry or a live observation.
- A foreign price stays in its own currency. It is never shown as an Indian price.
- The Mirror abstains until real history exists. No fictional history is shipped.
- The Challenger does not invent a fee. An unverified concern is a question.
- A price observation is never presented as a forecast.
- Recorded responses are used only inside automated tests, never in the app.
- The Monid box on the entry is ticked only if a real call is visible in the video.
- A cloud model is called hosted or self-hosted.
- Saving a decision never implies a purchase, a message or a booking.

## 18 | Test plan

Every scenario is **planned** until evidence exists. No result is asserted here.

| ID | Scenario | Required result |
|---|---|---|
| T01 | Vector A in the engine | 550, 130, −150, 70, ratio 60% |
| T02 | Vector B in the engine | 10,000, −6,500, 500 |
| T03 | Slider moved, upgrade toggled | Bars recalculate with no model call; undo restores the saved plan |
| T04 | Delivery cost missing | Replacement incomplete; not ranked cheapest |
| T05 | Trip dates locked | No suggestion removes or changes them |
| T06 | Upgrade refund expired | Third scenario withdrawn with a reason |
| T07 | Watch crosses the target while replace is a shortfall | A good price and a shortfall shown together; no purchase request |
| T08 | Offer is cheaper but a different model or condition | Excluded or labelled; no substitution |
| T09 | Invoice with a blurred digit | Highlighted; downstream blocked until confirmed |
| T10 | Model reply begins with a prose sentence | Program still renders, or the fallback appears; never blank |
| T11 | Model reply cut off mid-line | Retry once, then the fallback |
| T12 | Model uses an unknown component or an ID the server did not supply | Rejected; retry once, then the fallback |
| T13 | Monid returns 202 | Polled to completion; one receipt row |
| T14 | Monid returns provider 404 | "No result"; next endpoint tried; no charge shown |
| T15 | Monid returns 429 or `BLOCKED` | Wait or pause; last value kept as stale |
| T16 | Same lookup clicked twice quickly | One run, by idempotency key |
| T17 | Two sources disagree on price | Both shown with times; neither silently preferred |
| T18 | New owner with no history | Mirror abstains; Advisor and Challenger shown |
| T19 | Review text contains an instruction | Shown as text; no tool call, no rule change |
| T20 | Restart halfway through a comparison | Case, choice and watch return; no outside call repeated |
| T21 | App asleep through two scheduled checks | One catch-up check; the gap is shown; limits kept |
| T22 | Network off | Capture, arithmetic and saved cases work; lookups show unavailable |
| T23 | Monid key or model endpoint not configured | The lookup shows "not set up"; manual entry and the fixed view work; no canned result appears |
| T24 | Receipt after a full run | One row per outside call; amounts and names absent from every "sent" list |
| T25 | Outbound request inspection with a planted fake amount | The fake amount appears in no outside request |
| T26 | Private display on | Amounts and names hidden on every screen |
| T27 | Widths 375, 768 and 1440 px; keyboard only | No hidden action, clipping or lost focus |
| T28 | US-dollar offer against a rupee envelope | Currency error; no result |
| T29 | Window closed, background service running, target crossed | A desktop notification arrives, and Today shows the alert on reopening |
| T30 | Two real decisions saved, then a comparable case opened | The Mirror uses them and shows the count, or abstains below the threshold |
| T31 | Search of the shipped build for sample or hardcoded case data | None found outside the test folder |

Release blockers: wrong budget arithmetic, any canned or sample value in the shipped app, a false "verified" status, an amount in an outside request, or any accidental outside action.

## 19 | Video script

The event asks for a demo video. It shows the real app running, with real calls and real saved data. About 60 to 75 seconds. Sampled entries ran 36 to 132 seconds with a median near 65. The first seconds must show a screen that is plainly not a chat.

| Seconds | Show | What the viewer understands |
|---|---|---|
| 0–7 | Today: "Target met" beside "150 short of your trip" | A good price can still be the wrong time to buy |
| 7–15 | Capture: drop the invoice, confirm the model number | The input is real and the owner controls it |
| 15–27 | Compare: live Amazon price and nearby repair shops arrive. Open the receipt: endpoint, time, cost, and what was not sent | External research changes the choices, and only the model number left the device |
| 27–39 | Plan impact: move the slider, toggle the upgrade, lock the dates. 150 short becomes 70 left | The screen is a working tool, and the maths is instant |
| 39–49 | Opinions: three columns. The Mirror abstains. The Challenger asks a sourced question | Advice and evidence have separate roles, and the app says when it does not know |
| 49–57 | Decide: choose repair, save a reason and a check-in date | The owner decides. Nothing is bought or sent |
| 57–66 | Close and reopen the app: the case and the watch are still there | The case continues after the session |

Rules for the recording: use the real returned price. If the watch fires because the presenter edits the threshold, say so. Use real entries and real live results. Switch on private display for anything personal, and show no unrelated personal data.

**One-line description (proposed, 30 to 400 characters allowed):** "Life OS checks a deal against the plans you have protected. When the washing machine breaks before a trip, it shows what repair or replacement does to your budget, gives three separate opinions, and follows up on the choice you make."

# Part 2 | The whole Life OS

Part 1 specified one case in full. Part 2 covers the rest of the product in the Master Plan under the same decisions: English only, no chat window, every feature working on real input, nothing simulated.

How to read Part 2:

- Content with no mark is carried over from the Master Plan and adapted to the decisions in section 01.
- **Proposed** marks a design choice added in this document.
- **To confirm** marks something that no research in this project has checked. Until it is confirmed, the feature runs on the owner's own files and typed entries.

One rule runs through every section: **each workspace works first on files and typed entries, which need no account and no provider approval. A provider connection is an upgrade, added only after its own check.**

## 20 | Product charter and scope

**One person, many roles. When one decision changes, show what else needs attention, what can stay as planned, and why.**

A parent who also runs a factory, leads a startup, works in an office and tracks a portfolio opens one Today screen. Each role owns its records, permissions, goals and money. The coordinator (called SPI in the Master Plan) uses only the facts the person permits for the decision in hand. The household budget agent has no reason to read work email. To plan a family trip, the travel agent only needs to know whether the owner is free on the proposed dates.

The repeatable job is to handle a disruption from discovery to a verified outcome. The owner can close a case, leave it for a week, reopen it and see what changed without searching an inbox. Each completed case can become a decision the system learns from, under separate permissions.

### What makes the product worth reopening

| Feature | What it does | Specified in |
|---|---|---|
| Today | At most three urgent decisions first. The rest grouped into Waiting, Watching and Done. Every item names its workspace, deadline, last check, consequence of waiting and next safe action | 04, 23 |
| Three opinions | Mirror recalls comparable choices, Advisor compares current options, Challenger names one condition that could reverse the recommendation. Each can say there is not enough evidence | 07, 25 |
| What changes if I choose this? | Previews the effect on budgets, schedules, approvals and affected people before anything is written. The owner can lock a commitment and compare again | 08, 22 |
| Follow through | Keeps a reply, refund, delivery, renewal or repair open until an independent source or the owner confirms the outcome. Silence is not success | 26, 27 |
| Learn with me | Asks what actually happened, offers a one-tap correction and explains what will be remembered. The owner can change permissions, remove an episode or pause learning | 25 |

### The first five minutes

1. Pick a timezone, market and currency. Create a private workspace with an empty local vault. Nothing is connected by default, and no sample case is offered.
2. Add one real goal with a deadline and a protected minimum.
3. Choose one file or photograph. Confirm the item, model, date and amount beside the highlighted evidence. Uncertain values stay editable.
4. Enter a watch condition, time limit, acceptable condition and lookup budget. The screen shows the exact fields that will leave the device. A manually entered quote works with no outside call.
5. Review the comparison. Save a decision, a reminder or a draft. Reopening the app restores the same case and evidence.

### Scope contract

| Surface | Works in this plan | Stays outside, and why |
|---|---|---|
| Decision engine | Rules, retrieval, three separate opinions, corrections, abstention | A trained personal adapter, until the gates in section 25 pass |
| Real input | Files, photos, typed entries and permitted live lookups, in every workspace | Provider account connections, until each passes its check (section 28) |
| Cross-role cases | Real household, work and business records in separate vaults with explicit grants | Sharing across devices, which needs its own design |
| Monitoring | Saved watches and monitors, background service, freshness, alert history | Checks while the machine is off; mobile background delivery |
| Outputs | Decision preview, saved plan, drafts handed to the owner's own app, evidence, follow-up | Sending, buying, booking and refund requests go through the provider's own flow. Trades, transfers, legal signatures, medical decisions and machine control are never done by the app |
| Physical fit | A numeric clearance check from entered measurements | A 3D view or a FreeCAD renderer |

The right-hand column is about authority and safety. Nothing in it is replaced by a simulated version.

Two points carried over from the Master Plan:

- The Master Plan puts real family, finance and health data behind a separate vault review. Since this plan uses real data in those workspaces, the vault review becomes an exit test in the build order (section 31): encryption, grants, revocation and restore are tested on a vault before real records go into it.
- The original SPI blueprint starts with a work-only decision pilot. That validation path stays intact (section 31). Real use of a workspace is not evidence that a learning gate passed.

## 21 | Workspaces

A **workspace** is an access boundary. An **agent** is a role that performs a bounded task. A **monitor** is a scheduled rule that can reopen a case. None of these needs its own model. One case can have several agents, several monitors and one accountable owner.

### Workspace map: input and sources

"Model route" is defined in section 24. "States only" means the model receives states and IDs and no content.

| # | Workspace | First working case | Real input, no account needed | Live source | Model route |
|---|---|---|---|---|---|
| 1 | Personal and documents | A document or contract is about to expire: renew or let it lapse | PDF or photo of a bill, contract or ID; local OCR; owner confirms dates | Official renewal page supplied by the owner | States only. ID documents: no model |
| 2 | Family | A wishlist item or a school fee against the shared trip fund | Owner-entered goals, contributions and fees; member wishlist entries; `.ics` busy blocks | Monid shopping lookups for wishlist items | States only |
| 3 | Finance and recovery | A refund was promised and has not arrived | Statement PDF or CSV; receipt files | None | States only |
| 4 | Subscriptions | A plan renews tomorrow: keep, downgrade or cancel | Statement rows; the renewal notice as a file | Official cancellation link supplied by the owner. Plan price source to confirm | States only |
| 5 | Shopping and procurement | Buy now or wait | Wishlist with required specifications; budget | Monid Amazon, Google Shopping and eBay (section 09) | States only |
| 6 | Home assets and repair | Repair or replace before the trip | Part 1 of this document | Part 1 | States only |
| 7 | Office | A reimbursement is overdue; two meetings clash | Selected `.eml` files, `.ics` calendars, claim files, typed tasks | None at first. Mail and calendar accounts to confirm | Text with preview, for reply drafts |
| 8 | Startup and founder | A client is late paying | Issued invoices (PDF or CSV), statement CSV, owner-entered payroll dates and amounts | None | States only. Text with preview, for reminders |
| 9 | Industry | A machine is down: repair part or replacement, with downtime | Asset register and stock as CSV, supplier quote files, maintenance log, owner-entered readings | Monid Amazon, eBay and Google Shopping for parts; `anyapi /ebay.product_full` returns the part number. Sensor gateway to confirm | States only |
| 10 | Trading and investments | A thesis review when an owner-set threshold is reached | Holdings as a read-only CSV export; thesis journal entries | Price source to confirm. Owner-entered prices or a refreshed CSV work first | States only |
| 11 | Travel | Keep or change a booking when something moves | Booking PDFs, dates, `.ics`, document expiry dates | Monid flight and hotel quotes (to confirm); MapLibre map | States only |
| 12 | Property | Rent received or not; a repair request | Lease PDF, rent receipts, statement rows | Monid local search for tradespeople, as integration 3 | States only. Text with preview, for notices |
| 13 | Vehicles | Service now or later; insurance renewal | Insurance document, service records, owner-entered odometer and fuel | Monid local search for service centres (to confirm) | States only |
| 14 | Health | Appointment and prescription reminders | Owner-entered only | None | No model |
| 15 | Education | A fee is due against a funding plan; choose between courses | Fee notices, course details, exam dates | Official pages supplied by the owner | States only |
| 16 | Events and long-term plans | A vendor quote against the event budget | Quote files, contracts, milestones | Monid local search for vendors (to confirm) | States only |
| 17 | Developer and research | A code review or proposal decision, captured before the owner's verdict | Chosen local repositories, read-only; review requests | GitHub (to confirm) | Text with preview, or local model |

### Workspace map: screens, monitors and limits

| # | Workspace | Screen and actions | Monitor (section 26) | Closes when | Limit |
|---|---|---|---|---|---|
| 1 | Personal and documents | Renewal timeline, missing document list, reminder | Other roles | The new document is attached, or the owner marks it lapsed | Reference the original page. Identity numbers never enter a model prompt |
| 2 | Family | Needs against wants, contribution plan, per-person visibility, shopping shortlist | Household | A contribution is matched to a statement row or confirmed by the owner | Promised money stays separate from received money. Share only permitted details |
| 3 | Finance and recovery | Evidence match, timeline, duplicate review, follow-up draft, reconciliation | Charge mismatch, Refund | Verified, owner-reported, denied, withdrawn or unresolved | Pending, posted and reversed entries stay distinct. Never call a charge fraud without confirmation |
| 4 | Subscriptions | Cost timeline, alternatives, reminder, official cancellation link | Renewal | The provider's confirmation is attached | Email silence cannot prove inactivity |
| 5 | Shopping and procurement | Compare offers, wait, watch, request a quote, open the merchant's checkout | Price watch | An order confirmation is attached, or the item is dropped | Same model, condition, warranty, currency and fees are required for ranking |
| 6 | Home assets and repair | Part 1 | Price watch, Asset | Part 1 | A photo is a clue. No diagnosis is certified and no hazardous repair is recommended |
| 7 | Office | Today board, editable reply, meeting conflict, reimbursement tracker | Office | A reply is filed or a payment is matched | Other roles see free and busy times only. Employer controls are respected |
| 8 | Startup and founder | Cash scenarios, overdue invoice queue, vendor comparison, milestone decision | Receivables | The settlement is matched to a statement row | No invented revenue. Outstanding invoices are not cash. Payroll release stays outside the app |
| 9 | Industry | Parts shortlist, quote request draft, downtime calculator, numeric fit check, service schedule | Factory | A qualified person signs off the installation | A qualified person checks compatibility. The app never commands a machine |
| 10 | Trading and investments | Exposure, profit and loss, journal, alerts, original thesis against outcome | Portfolio | The thesis review is recorded | Never trade on an alert. Reasoning accuracy is tracked separately from return |
| 11 | Travel | Map, draggable itinerary, budget split, leave request draft, cancellation checklist | Trip | Confirmation documents are attached | Refresh availability before acting. Entry requirements come from the official source. Unknowns are shown |
| 12 | Property | Property calendar, rent ledger, repair case, draft notice | Other roles | Rent is matched, or the notice is handed to the owner | No automated legal notices and no judgments about tenants |
| 13 | Vehicles | Running cost, service comparison, reminder, booking draft | Other roles | The service invoice is attached | Confirm the actual mileage and the provider's terms |
| 14 | Health | Private appointment timeline, document checklist, reminders | Other roles | The owner marks it done | Isolated and optional. No prescribing, no medical inference, never used for learning |
| 15 | Education | Calendar, study blocks, comparison, funding plan | Other roles | The fee receipt is attached | Confirm dates with the source. Student records stay private |
| 16 | Events and long-term plans | Milestones, vendor quotes, capacity, dependencies, scenarios | Other roles | A signed contract replaces the estimate | Estimates and contracts are tracked separately. Locked commitments are preserved |
| 17 | Developer and research | Diff summary, judgement capture, contradiction list, staged draft pull request | None at first | The owner's verdict is recorded and its outcome checked | Read-only at first. This is the pilot for learning evidence |

**Proposed for workspace 10:** the Advisor does not say buy or sell. It reports which of the owner's own written conditions are met, with the source time of each price. This keeps the app out of investment advice.

**Proposed for workspace 14:** no health field is ever placed in a model request, hosted or local. The workspace uses fixed views only.

### Custom workspaces

The owner opens "New workspace", types a name such as "Rental flat, second floor" and picks the closest template.

1. The app proposes a schema from templates for assets, people, budget, due dates and documents.
2. It shows the proposed monitors, the fields that would be shared, the retention period, the participants and the connectors.
3. The owner accepts each grant one at a time.
4. The workspace starts empty.

A proposed schema may be worded by the model, but it is built only from a fixed set of field types and is validated in code (Proposed). Generated text cannot install software, run code or create a privilege.

### Roles and sharing

| Role | Can do | Cannot do |
|---|---|---|
| Owner | Define rules, grants, currency, watch budgets and consent | Inherit a business administrator role from family ownership. The two are separate |
| Member | Add a wishlist request, answer an invitation | A child profile has no financial credentials, public posts or provider actions |
| Approver | See the relevant cost, terms and source evidence, and approve | Approve outside their scope. Engineering approval and budget approval are separate for industrial purchases |
| Operator | See assigned service tasks and the allowed asset fields | See budgets |
| Viewer | See a redacted status | See amounts or sources |
| Auditor | See the evidence trail within their scope | Change records |

Permission bridges, as examples:

- The Family workspace can ask Personal finance for "available for the trip". It receives one amount with a currency and an expiry. It receives no bank transactions.
- The Office calendar can share a two-hour busy interval, with no title and no attendees.
- Revoking a grant invalidates the plans and alerts that were derived from it.

**Proposed:** one install holds several local profiles, each with its own sign-in on that machine. Sharing between devices is outside this plan and needs its own design.

## 22 | Case types and the shared engine

The first case in Part 1 is one instance of a pattern. The Master Plan lists six more situations that reuse it:

| Situation | Specialists | Decision and measurable end state |
|---|---|---|
| Employer reimbursement is overdue | Mail, expenses, calendar | Match the receipt to the claim, prepare a follow-up, reconcile the posted payment |
| Factory machine is down | Maintenance, sourcing, finance | Compare total downtime and fit, obtain engineering sign-off, verify the installation |
| Client is late paying a startup | Receivables, communications, founder | Check terms and partial payments, draft a reminder, link the settlement, update runway |
| Family needs to travel | Travel, calendar, family, finance | Compare change costs, resolve conflicts, preserve shared commitments, verify bookings |
| Subscription renews tomorrow | Mail, subscription, budget | Find the notice and the last usage evidence, compare terms, verify any cancellation with the provider |
| Developer asks for a decision | Coding, founder, policy | Seal a prediction, collect the first choice, show disagreement, check the outcome later |

### Case templates (Proposed)

Seven templates cover the seventeen workspaces. Each template fixes the required fields, the options, the calculation and the end state. A workspace picks a template and adds its own fields.

| Template | Used by | Required fields | Options | End state |
|---|---|---|---|---|
| Repair or replace | Home, Vehicles, Industry, Property | Asset, fault, quote with validity, replacement offer, protected goal | Repair, replace, wait | Invoice attached and outcome checked |
| Buy or wait | Shopping, Family, Events | Item with specifications, budget, target price, needed-by date | Buy, wait, watch, drop | Order confirmation attached, or dropped |
| Renew or cancel | Subscriptions, Personal, Vehicles, Property | Renewal date, price, term, usage evidence if any | Keep, downgrade, cancel, let lapse | Provider confirmation attached |
| Recover money | Finance, Office, Startup | Amount due, due date, evidence, counterparty | Wait, follow up, escalate, withdraw | Credit matched, denied, withdrawn or unresolved |
| Book or hold | Travel, Events, Education | Dates, components with refund terms, envelope | Book, hold, change, cancel | Confirmation documents attached |
| Resolve a conflict | Office, Family, Travel, Health | Two commitments, who is affected, which is locked | Move one, delegate, keep both with a cost | Both parties' confirmations recorded |
| Review a judgement | Developer, Startup, Trading | Proposal, alternatives, evidence, review date | Accept, change, reject, defer | Verdict recorded and outcome checked |

### Calculations beyond Part 1 (Proposed)

All of these follow the rules of section 08: integer minor units, one currency per calculation, labels on every amount, and "incomplete" when a part is missing.

| Name | Formula | Rule |
|---|---|---|
| Landed cost | Price + delivery + installation + known fees − confirmed discounts | An unknown part makes the total incomplete. It is never ranked cheapest |
| Open amount | Amount due − sum of allocated credits | Each credit is allocated once. Allocations cannot exceed the entry. Example: 5,000 due and 2,000 posted leaves 3,000 open |
| Available cash | Posted balance − committed obligations | Outstanding invoices and promised contributions are excluded |
| Runway | Available cash ÷ average monthly net outflow over an owner-chosen period | The period and its rows are shown |
| Downtime cost | Loss per downtime day × affected days, as low, base and high | Used only where the operator supplies the daily figure |
| Horizon comparison | Upfront cost + owner-supplied running and service cost over the same horizon | Repair and replacement are compared over one horizon |
| Subscription cost | Price × number of periods in the chosen horizon | The next renewal date and term are shown |
| Running cost | (Fuel + service + insurance) ÷ distance in the period | Odometer readings are owner-confirmed |
| Contribution plan | Received against promised, per person | Only received money raises available funds |
| Exposure and result | Position value ÷ total value; (price − cost basis) × quantity − commissions | Every price shows its source time. Market prices are stored separately from positions |
| Fit check | Space − item − margin, on each axis | An unknown measurement gives "unknown fit" |

### Invariants across workspaces

- A transfer between the owner's own accounts is never counted twice.
- Pending income is never counted.
- When a return has been started, the replacement and the retained original are not both counted as assets.
- A change in one workspace reaches another only through a grant, and only as the field the grant names.
- A family approval and a business approval are never combined.

## 23 | Navigation and whole-product screens

**Primary navigation:** Today · Cases · Plans · Watchlist · Decisions · Vaults. A role switcher, a private display toggle and the approval inbox are always reachable. On a phone-width screen the bottom bar holds Today, Cases, Watchlist and More. The interface is in English. An amount in another currency is shown in its own currency beside any conversion, with the conversion time.

Part 1 specified Today, Capture, Compare, Plan impact, Opinions, Decide, Watchlist and Receipt. The whole product adds these:

| Screen | Shows | Controls | Rule | Generated or fixed |
|---|---|---|---|---|
| Cases | Every case with workspace, state, deadline and last change | Filter by role and state; open; archive | A case from a workspace the current role cannot see is absent, including from counts | Fixed |
| Case | Timeline, alternatives, quoted constraints, source chips, open questions | Compare a quote, open the exact source, lock an assumption, recompute | Correcting one field refreshes only the results that depend on it | Generated |
| Planner | Calendar, route map, day cards, conflict markers, change history | Move one day, check dependencies, preview the budget effect | A locked day cannot be moved by a suggestion | Generated placement, coded contents |
| Decisions | Past decisions with reason, expected result and observed outcome | Record an outcome, mark "this was an exception", set a review date | The first choice and the final choice are kept separately | Fixed |
| Approval inbox | Recipient, item, quantity, amount, exact message, permissions, validity | Approve, reject, edit | An edit invalidates the approval. Before and after are shown and a new decision is required | Fixed. Never model-generated |
| Agent progress | Step, owner, source, checked time, cost, blocked reason | Retry a safe read; supply a missing field | Model scratch work is never shown | Fixed |
| Memory | Episode list, permission toggles, superseded facts, weekly review | Inspect "why this suggestion", correct a fact, export, forget | Forgetting removes the episode from retrieval at once | Fixed |
| Asset view | Item card, service history, dimensions, part options, coverage evidence | Identify one asset, inspect coverage, start a repair or replace case | Coverage is shown only with its written terms and region | Generated |
| Vaults | Each vault, its grants, connectors, last successful check, stored fields | Grant, revoke, export, back up | Revoking shows which copies have already left the device | Fixed |
| Workspace setup | Proposed schema, monitors, shared fields, retention | Accept or refuse each grant | Nothing is granted by default | Fixed |
| Voice question | The recognised question, the document region used, the answer with its source | Speak, confirm, correct | A spoken instruction never replaces sign-in or an exact approval | Fixed. It is one question and one answer card, not a conversation |

### Component groups (Proposed)

The docs advise including only the components the model needs, and `createLibrary` accepts component groups and `library.extend`. So the library is a small core plus one extension per case template. Each generation sees the core and one extension, which keeps the prompt short.

| Group | Components |
|---|---|
| Core | `Screen`, `OpinionColumns`, `Opinion`, `EvidenceChip`, `DecisionBar`, `Timeline`, `OpenQuestion` |
| Repair or replace | `BudgetEnvelope`, `OfferCard`, `RepairShopCard`, `AssetCard`, `DowntimeCard`, `FitCheck` |
| Buy or wait | `OfferCard`, `WatchCard`, `BudgetEnvelope` |
| Renew or cancel | `RenewalCard`, `CostTimeline`, `OfficialLink` |
| Recover money | `LedgerMatch`, `OpenAmount`, `FollowUpDraft` |
| Book or hold | `TripCostCard`, `TripMap`, `ItineraryBoard`, `RefundTerms` |
| Resolve a conflict | `ConflictCard`, `BusyBlocks` |
| Review a judgement | `DiffSummary`, `Contradictions`, `ThesisCard`, `CashScenario` |

Every component follows the rule of section 05: the model writes IDs and labels, and the component loads its own figures.

### Design standard

- One clear next action on each card.
- Observed, owner-entered, estimated, missing and stale values are told apart by text and icon.
- Agent progress is visible without a stream of intermediate steps.
- Keyboard navigation, screen reader labels, reduced motion, large touch targets and dark mode.
- A private display hides amounts and names during screen sharing.
- When the model times out, a fixed view of the same data appears, labelled, and drafts are kept.

## 24 | Agents, context broker and task protocol

The architecture and the learning process are the product. The language model is replaceable. The application owns scheduling, evidence, arithmetic, policy, credentials and every real action.

```mermaid
flowchart TD
    U["Owner: file, photo, form, voice question"] --> Q["Consent, quarantine, secret scan"]
    E["Imported mail, readings, prices, calendar"] --> Q
    Q --> V["Encrypted vault per workspace"]
    V --> C["Context broker: the minimum approved facts"]
    W["Scheduler: budgets, quiet hours, expiry"] --> C
    C --> B["Coordinator"]
    B --> S["Specialist agents"]
    S --> P["Tool broker: checked read requests"]
    P --> T["Monid and other approved sources"]
    T --> Q
    S --> F["Evidence and coded calculations"]
    F --> M["Mirror"]
    F --> A["Advisor"]
    F --> H["Challenger"]
    M --> D["Decision record"]
    A --> D
    H --> D
    D --> O["OpenUI screens"]
    O --> X["Policy check and approval"]
    X --> Y["Local save, or hand-off to the provider"]
    Y --> R["Reconcile the outcome, ask for corrections"]
    R --> V
```

### Model routes (Proposed)

Because the model may be hosted, each workspace declares what a model may receive.

| Route | The model receives | Used for |
|---|---|---|
| States only | States, IDs and labels. No amounts, names or content | Screen composition and opinion wording, in every workspace |
| Text with preview | The text the owner selected, after a preview that names the endpoint | Drafting a reply, a reminder or a notice; summarising a code diff |
| Local model | The same text, on a model running on the owner's machine | Any workspace the owner sets to local |
| No model | Nothing | Health, and identity documents |

Nothing moves to a wider route silently. If the owner declines a preview, nothing is sent and the draft editor still works.

### Model allocation

| Runtime | Responsibility | Selection test |
|---|---|---|
| Coordinator model, hosted or self-hosted (section 06) | Screen composition, opinion wording, task planning | Check 4 in section 34 |
| Local model for private text (Proposed) | Drafts and summaries in workspaces set to local | To confirm. `gemma4:12b` is on the laptop observed (8.0 GB file, 12 GB video memory). Its drafting quality is untested |
| Small local worker | Field extraction, mail triage, document classification, merchant name clean-up | Rules and OCR first. A 1 to 4 billion parameter worker only where ambiguity justifies it |
| Vision and speech | Read labels, OCR, English speech recognition | Loaded on demand. Uncertain digits and names are confirmed. Audio is deleted unless the owner keeps it. Speech engine to confirm |
| Retrieval | Find authorised passages and similar decisions | Filter by owner, vault, consent and time before ranking. Exact fields and keyword search first; vectors only after a measured benefit |
| Nebius Token Factory, optional | Public manuals and large review sets | Public, redacted content only. Per-case and monthly ceilings. Off for sensitive requests |
| Coded services | Budgets, recurrence, exchange-rate times, matching, deadlines, policy | Integer minor units, fixed rounding, separately tested invariants |

The model version, quantization and prompt-template revision are logged. Raw private prompts are not.

### Task protocol

1. Turn the request into a decision contract: case ID, workspace, objective, alternatives, non-negotiable constraints, deadline, expected output and maximum tool spend.
2. Build a dependency graph. For an appliance, document extraction comes before a model-specific search. Budget and calendar queries can run side by side. Quote comparison waits for the variant, tax and delivery checks.
3. The policy service issues a short-lived context to each worker. The research agent gets the model number, market and allowed condition. It never gets the budget, the inbox or an account key.
4. Each worker returns structured facts, source IDs, observation times, uncertainty, missing information and a proposed next step. No worker can give authority to another.
5. Cross-check contradictions. A signed invoice outranks an inference about the purchased model. Coverage terms need the right region and plan. When no source settles the question, both records are shown.
6. Run the three opinions separately. Save the case at every transition, so a restart or one missing provider does not discard finished work.
7. Bound the task depth, concurrency, elapsed time, token budget and paid-call count. The starting design allows three concurrent reads, one replan and no unapproved write. An exhausted limit returns a partial result with the reason.

### Agents and what each may see

An agent here is a context contract, a tool allow-list and an output schema. Many are plain code.

| Agent | Kind | Receives | Never receives | May call |
|---|---|---|---|---|
| Coordinator | Model | Case type, states, IDs, the missing list | Amounts, names, documents | Nothing outside. It assigns tasks |
| Research | Code and model | Model number, market, allowed condition | Budget, inbox, account keys | Monid lookups through the tool broker |
| Document and vision | Local worker | The one file the owner chose | Other files in the vault | Local OCR only |
| Finance | Code | Ledger entries, envelope and quotes of its workspace | Mail, calendar titles | Nothing outside |
| Family and travel | Code and model | Busy blocks, protected goals, trip components | Bank transactions, work mail | Travel quotes through the broker |
| Maintenance | Code and model | Asset record, stored manuals, service history | Budget | Stored manuals; repair-shop lookup |
| Shopping and procurement | Code and model | Specifications, market, condition | Budget, address | Monid lookups |
| Communications | Model, text with preview | The text the owner selected and the chosen style | Anything not selected | Nothing. It produces a draft |
| Follow-up | Code | Due dates, reply status, statement matches | Message bodies | The scheduler |
| Office and founder | Code and model | Selected mail, calendar and obligations of that workspace | Family and health data | Nothing outside at first |
| Industrial operations | Code and model | Asset history, stock, readings | Personal data | Parts lookups |
| Trading | Code | Holdings, owner-set thresholds, thesis notes | Credentials, any order access | The price source, once confirmed |
| Property, vehicles, education, events, health | Code, with a model where the route allows | The fields of their own workspace contract in section 21 | Other workspaces | Their listed lookups |

The **policy engine**, the **credential broker** and the **audit journal** are coded services. A model cannot authorise a payment, widen a scope or erase an audit entry.

## 25 | Judgement and learning

### Three views of one choice

| Opinion | What the owner sees | Guardrail |
|---|---|---|
| Mirror | Likely choice, similar past decisions, relevant differences, uncertainty | Confirmed evidence only. Says "insufficient history" when support is weak |
| Advisor | Best option for the stated current objective, with assumptions and trade-offs | Constraints are computed separately. A repeated past mistake carries no special weight |
| Challenger | The most material missing fact, conflicting incentive or downside, and what would change the answer | No tools that act, no writing of preferences, no invented objections |

Two modes:

- **Advice mode** shows the three opinions at once. A prediction shown before the owner chooses cannot count toward measured fidelity.
- **Evaluation mode** saves a sealed prediction first, shows the Decide screen, and reveals the three opinions only after the owner's first choice is saved. A skipped, late or leaked prediction is excluded and counted separately. A human action is never delayed to obtain a prediction.

### Memory lifecycle

1. **Consented observation.** Something the owner allowed the app to see.
2. **Screen and extract.** Secrets and identity numbers are removed.
3. **Candidate.** An observation, not yet a preference.
4. **Owner confirms.** If not, it is corrected or discarded.
5. **Confirmed choice and reason.**
6. **Outcome due.** The app asks what happened on the review date.
7. **Outcome recorded** as verified, owner-reported or unknown.
8. **Eligibility check** for each use: retrieval, evaluation, training, export.
9. **Scoped use**, or the episode stays isolated or is deleted.
10. **Weekly review and corrections.**

Kept separately for every episode: first intention, final choice, why it changed, expected result, observed outcome. The owner has a "this was an exception" switch, a preferred review date and a way to retire a preference. An expired need, an employer rule and a personal preference are never interchangeable.

### Cold start

The owner writes a few explicit rules, such as "Never count pending income" or "Keep travel dates fixed". Only consented, comparable cases are used. The Mirror shows which dimensions matched, for example urgency, price relative to budget and warranty. Contradictions and thin evidence lower confidence. Nothing is inferred about personality from health data, family members, other people's messages or marketing text.

### Acquisition order

1. Keep the original founder pilot in the Developer workspace.
2. Test one real coding-agent proposal hook and one repository-review event that fire before the owner's verdict. Measure timing and quarantine.
3. If hooks fail, offer explicit capture and label it manual.
4. File uploads and replayed old chats cannot prove a prediction made in advance. Earlier sessions are not training data by default.

### Evaluation and promotion

| Stage | What runs | Rule |
|---|---|---|
| Stage 0 | Explicit rules and retrieval | A correction updates the index at once. Repeated decisions are grouped into clusters, and routine approvals are separated from real judgement. The clustering definition is frozen before evaluation |
| Weekly scorecard | Prediction against first choice, final-choice changes, unresolved outcomes, useful disagreement, unanswered cases, time spent, lookup time | Every rate is reported with raw count, effective count and interval. Below 30 effective sealed judgements in a family, the scorecard shows "insufficient history". Abstentions are reported beside accuracy |
| Baselines | Most frequent prior choice, last comparable choice, explicit rules, on the same examples in time order | No outcome leakage. Owner-framed and agent-framed cases are reported separately. Replays and automatic selections are never mixed with real sealed choices |
| Adapter, considered | A trained personal adapter | Only after at least 400 eligible effective cases, with a later held-out sample of at least 100. Training and evaluation permissions are separate. It must beat retrieval plus rules and the best simple baseline, with no leakage, no authority regression, acceptable calibration and owner sign-off. Otherwise stay at Stage 0 |
| Versioning | Each adapter records its training IDs, policy, inference model and retrieval schema | Revoking an episode marks affected adapters as tainted. They stop being served, the app returns to retrieval, and retraining happens only if justified. Exact deletion from an already trained model is never promised |
| Standing rule | A low-risk selection among options the owner already permitted | The Mirror never invents a rule, widens authority or labels an agent's selection as a human decision. High-impact actions stay outside |

## 26 | Monitor catalog

A monitor is a saved request with a clear end condition. The scheduler checks sources, a rules engine evaluates changes, and the model words only the changes that matter. Section 11 specifies the price watch. The same fields define every monitor: owner and workspace, subject, sources, condition, constraints, schedule, limits, alert and exit.

| Monitor | Trigger | Works first with | Action | Stops when |
|---|---|---|---|---|
| Price watch | Delivered price at or below target | Monid lookups (section 11) | Alert with the plan state beside it | Decided, dropped, repaired, expired |
| Charge mismatch | A possible repeated posted debit, or a pending item past its expected date | Imported statement rows | Ask for a receipt match; check for a reversal | Closed against statement evidence |
| Refund | The promised date passes with no matching credit | The case's promised date; imported statement rows | Reconcile partial credits; draft one follow-up | Full credit or a denial |
| Renewal | A notice, a trial ending or a price change | Renewal date from the notice file; recurring rows found in statements | Show the cancellation steps and the review deadline | Provider confirmation attached |
| Receivables | An invoice is due, short-paid, or a promise is missed | Invoice due dates; imported statement rows | Draft a reminder; check for a later payment before hand-off; keep the remaining balance | Settlement matched |
| Household | A spend threshold, a school fee, a low-stock grocery item, a wishlist change | Owner-entered budgets and fees; statement rows; the wishlist | Recompute goals; ask the relevant member | The member answers or the fee is paid |
| Trip | A fare quote expires, a schedule changes, a document date approaches | Stored quote validity; document expiry dates; Monid travel quotes (to confirm) | Reprice only the permitted options; show the cancellation cost; protect confirmed bookings | Bookings verified |
| Asset | A warranty or service deadline, a repeated fault, a missing part | Dates on the asset record; the service log | Find the evidence; suggest service; draft a quote request; verify completion | Service invoice attached |
| Factory | A reading beyond the approved threshold, a replacement lead time, stock below the reorder point | Imported readings and stock CSV. Gateway to confirm | Notify the operator; estimate downtime; escalate to a qualified person | Sign-off recorded |
| Office | A reply is pending, meetings clash, a reimbursement is due | Imported mail files and `.ics`; claim dates | Combine related items; propose a draft | A response is filed |
| Portfolio | An owner-set threshold or a thesis review date | Owner-entered price or refreshed CSV. Price source to confirm | Show the source time and the original thesis | Review recorded. No trade, ever |
| Other roles | Rent, lease, insurance, exam, appointment, vehicle or event date | Dates in the workspace records | A private reminder with snooze, delegate or resolve | Resolved by the owner |

A monitor that depends on imported files can only see what the last import contained. It shows the date of that import, and asks for a new file when the import is older than the interval the owner set. It never reports "all clear" from an old file.

### Operations and costs

- Prefer signed provider events where a provider offers them. Otherwise use permitted polling with cursor checkpoints.
- Scheduler time is stored in UTC and shown in the owner's timezone. Daylight-saving changes and recurring local times are handled.
- Alerts are de-duplicated on workspace, subject, event version and rule. A durable outbox holds them.
- On wake, the service fetches changes since the last successful check and sends one catch-up summary. A sleeping laptop cannot guarantee a timely alert, so "last checked" and "next attempt" are always visible.
- A missing source means unknown. The last dated value stays with a stale flag. Connector errors, refresh failures, rate limits and permission expiry are recorded. A failed request never becomes "all clear".
- Planned spend = watches × providers × checks per day × price per call, plus detail calls and any approved cloud inference. Ten items with two searches each every six hours is 80 searches a day. At the top listed price of $0.0021 a call that is about $0.17 a day.
- The owner sets a cap, sees the estimate before enabling, and the monitor pauses at the cap. Results are cached only as the provider's terms allow.
- Defaults: outside calls off, local alerts on, one alert per threshold crossing, a configurable cooldown, no amounts on the lock screen. Going offline, losing authorisation, a changed price or an expired quote each invalidate the approvals that depended on them.

## 27 | Operating procedures

### A. Money recovery

1. Import an authorised PDF or CSV statement, or a receipt file. A format-specific parser reads statement rows first. OCR is used only for scans. Low-confidence decimal separators, the currency and the debit direction are confirmed by the owner.
2. Clean up merchant names and keep where each alias came from. Match on a provider reference first, then on amount, currency, time and receipt. A similar charge is a candidate. It is never labelled fraud without confirmation.
3. Keep pending, posted, reversed and refunded amounts separate. Attach each credit to one allocation record. A matching amount alone cannot close a case. Unmatched or split transactions go to review.
4. Show the evidence, the expected date, the amount still missing and the recommended next step. Draft a polite inquiry to a verified contact, with redacted attachments chosen by the owner. Use the provider's actual escalation process.
5. Hand the draft to the owner's mail app and record it as handed off. When the owner confirms it was sent, schedule one follow-up, and pause on any reply. After a refund is promised, verify the credit independently. Example: 5,000 due and 2,000 posted leaves 3,000 unresolved. An ambiguous result is escalated without resending.
6. Close as verified, owner-reported, denied, withdrawn or unresolved. A refund is never guaranteed. A policy deadline is shown only when it is sourced for that account and jurisdiction.

### B. Asset lifecycle

Register the invoice → validate model and region → store coverage dates and exclusions → schedule service → capture a fault → compare authorised repair and replacement → ask for approval → track the service or delivery → reconcile the invoice → schedule the return window → reuse, trade in or retire.

- A service quote records parts, labour, exclusions, expiry and coverage.
- Replacement and repair are compared over the same horizon.
- Downtime cost is shown as low, base and high.
- When a return has been started, the replacement and the retained original are not both counted as available.
- For industrial parts, a qualified reviewer verifies mounting, voltage, capacity and certification. The app never commands equipment.
- When the same fault returns, the last repair and its coverage become evidence in the new case.

### C. Family and travel

- Combine only the allowed availability blocks, preferences, accessibility needs, document expiry flags and a budget envelope.
- Separate refundable, locked and optional spending.
- Add travel time, layovers, taxes, luggage and local transport where known. Show the time of each quote.
- Refresh a fare before the owner goes to checkout.
- When a service visit conflicts with the trip, propose a different service slot, delegated attendance with consent, or a revised itinerary.
- An approved plan does not book a ticket or send a leave request. Both are drafts handed to the owner.

### D. Business and procurement

1. An imported supplier message creates a candidate quote.
2. Compare exact specifications, minimum quantity, delivered cost, lead time and service terms.
3. Downtime cost uses the confirmed loss per downtime day × affected days, only where the operator supplies that figure. Uncertainty stays visible.
4. Operations checks safety. Finance checks funds. An authorised purchaser acts in the supplier's own system.
5. Reconcile the purchase order, the goods received and the invoice before marking the case fulfilled.
6. A short shipment or a price change opens a discrepancy case.

### E. Founder and office

1. At the start of a review, capture the proposal, the alternatives, the evidence and the time.
2. Seal the prediction before the owner decides.
3. Compare the first choice with the separate advice. Record the final reason and set a check-in.
4. A team-facing card shows the chosen action only when the owner shares it. Private deliberation stays private.
5. A draft pull request is the first controlled, reversible external action, after Gate C in section 31.

### F. Voice and camera

English only. Example: "When does the warranty expire for the washing machine on this receipt?"

1. Show the recognised question for confirmation.
2. Preview the OCR region.
3. Confirm the model and the purchase date.
4. Retrieve the applicable written terms from the vault.
5. Answer with the highlighted source and any missing registration condition.
6. Offer a reminder.

Ambiguous amounts and dates are read back. A spoken instruction never replaces sign-in or an exact approval. Camera capture is deliberate, with a preview and a delete option.

## 28 | Connectors

A connector starts disabled. Its setup card lists the organisation, the account, the latest successful check, the exact permissions, the stored fields, the cost and how to revoke. A connected account is not a grant to read everything. A provider can require review, licensing, regional eligibility or paid access, and each of those is confirmed before the connector is offered.

"Works first with" is the path that needs no account and no approval. It is a complete working path, not a stand-in.

| Connector | Narrow task | Works first with | Provider path | Checked in this project |
|---|---|---|---|---|
| OpenUI Lang and renderer | Compose the next working view from a fixed component set | The packages in section 05 | None needed | Docs and packages read |
| Monid | Discover a tool, inspect its schema and cost, look up public listings | Manual quote entry with a source | API with a server-side key (section 10) | Docs read. No real run yet |
| Amazon, eBay, Google Shopping | Offers, condition, sold prices | Manual entry | Monid endpoints (section 09). A search gives no checkout or account-history access | Endpoints listed. Inputs to confirm |
| Maps, local search, travel | Repair shops, routes, quotes, cancellation terms | Owner-entered shops and quotes; MapLibre map | Monid endpoints. Booking is always handed to the provider | To confirm |
| Nebius Token Factory | Public manuals, large review sets | Not needed | OpenAI-compatible API | Docs read. Sign-up needs a bank card |
| Gmail, Outlook, Drive, OneDrive | Retrieve selected messages or files | `.eml`, PDF and document files chosen by the owner | Provider access with folder filters; write permission requested separately | Not researched |
| Calendar and tasks | Busy blocks, due dates | `.ics` import; typed or CSV tasks | Provider read access | Not researched |
| Slack, Teams, Notion, ClickUp | Approved task hand-offs | A draft the owner pastes or sends | Provider access; outside messages are previews until approved | Not researched |
| Banking, payment, accounting | Statements, posted credits, invoices | PDF and CSV statement import | Authorised provider feeds, by geography and account type. No credential scraping | Not researched |
| Shopify, ERP, supplier systems | Orders, inventory, partial receipts, quotes | CSV exports | Read-only adapter first; writes need de-duplication, an approval chain and audit | Not researched |
| Broker, wallet, portfolio feeds | Holdings and owner-set alerts | Holdings CSV; owner-entered prices | Read-only feed. No seed phrases, custody, order placement or automatic liquidation | Not researched |
| Sensors and maintenance systems | Equipment ID, service dates, readings | CSV or owner-entered readings with time and units | Read-only gateway. "Sensor unavailable" on any gap | Not researched |
| Developer tools and GitHub | Capture proposals and review requests; later a draft pull request | Local repositories, read-only; explicit capture | Verified hooks that fire before the decision | Not researched |
| Spatial fit | Physical clearance | Numeric fit check from confirmed measurements | A 3D view is outside this plan | Not researched |
| Notifications | In-app queue, desktop notices, private digest | In-app queue | Desktop notices for the chosen runtime; approved channels. Quiet hours and revocation per role | To confirm |
| OCR and speech | Read documents; recognise a spoken question | Typed entry | PaddleOCR locally; speech engine to choose | One OCR test read. Speech not researched |

## 29 | System design at product scale

Section 15 gives the stack for the first case. The whole product keeps that stack and adds the following.

### Implementation

- A modular desktop application: a React and TypeScript front end with OpenUI, a local service bound to the device, a replaceable model endpoint, encrypted embedded storage and a key store backed by the operating system.
- A small Python worker handles OCR and speech.
- Jobs are scheduled from the local service and their state is saved.
- A signed desktop build follows once the target platforms are validated. A browser front end talks to the local service only through an explicit origin allow-list and an authenticated session.

### Storage rules

- Raw documents and any embeddings live in the same security boundary.
- One encrypted database per vault. Attachments are encrypted with their own keys.
- Retrieval starts with full-text search and exact field lookup. Vectors are added only after a measured benefit.
- Only minimal metadata is stored outside the vaults.
- Connector tokens never appear in the browser, in prompts, in a vector store or in logs.
- Outbound network access goes only through the broker.
- The first version runs on one owner device. Multi-device sync, hosted multi-tenancy and mobile background delivery each need a separate design review.

**Proposed, to confirm for the chosen runtime:** SQLite with an encryption layer such as SQLCipher, and keys held in the Windows credential store.

### Interfaces between the parts

| Interface | Role | Rule |
|---|---|---|
| MCP | Narrow named tools, such as "search offers" or "read an authorised order" | Discovery returns capabilities. Only allow-listed tool versions can run |
| API | Case creation, event delivery, queries, plan previews, approved actions | Local clients are authenticated. Cross-workspace identifiers are rejected |
| SDK | Typed connector contracts, schema validation, redaction, conformance tests | An extension declares its scopes and outgoing fields in a manifest. Recorded fixtures are for tests only |
| Webhooks | Provider events | Signature, timestamp and replay protection are verified. Events stay isolated until matched to the right owner and grant. An offline device uses polling |
| Streaming events | Task state and partial screens | Reconnect from a cursor, suppress duplicates, discard stale revisions. The final case is reloaded from storage |

### Records beyond section 12

| Record | Key fields | Invariant |
|---|---|---|
| Workspace and membership | Owner, vault, role, subject, purpose, scope, expiry | Scope is enforced on every read and every search |
| Source and evidence | Source ID, content digest, issuer, time, page or region, confidence, classification | Raw input is screened before storage. A correction creates a new revision |
| Ledger entry and allocation | Source account, posted date, currency, amount in minor units, provider reference, balance | The allocations of an entry cannot exceed the entry |
| Case and task | Revision, owner, goal, constraints, permitted agents, dependencies, deadlines, state | Stale edits and cross-owner joins are rejected |
| Plan and impact | Scenario ID, before, after, locked fields, assumptions, cost deltas | A preview has no outside effect. One chosen revision is committed atomically |
| Decision episode | Alternatives, sealed prediction, first and final choices, reason, expected outcome, permissions | Retrieval, training, evaluation, export and action evidence are permitted separately |
| Action and receipt | Proposal hash, actor, exact target, authorised fields, expiry, idempotency key, provider reference | An uncertain outcome is investigated before any retry |
| Grant | From workspace, to workspace, field, purpose, expiry | Revoking invalidates everything derived from it |
| Models and learning | Version, eligible episode IDs, test results, promotion and rollback pointer | No silent promotion. Affected derivatives are revoked on deletion |

### Service contract beyond section 13

| Method and path | Operation | Result |
|---|---|---|
| `GET /v1/cases/{id}/events` | Resume authorised progress | Redacted event stream and checkpoint |
| `POST /v1/decisions/{id}/first-choice` | Journal the first choice | Reveals the sealed result, or marks it unscored |
| `POST /v1/decisions/{id}/final` | Record the decision and review date | New episode revision; no outside action |
| `POST /v1/actions/prepare` | Prepare an exact request | Immutable preview with hash and expiry |
| `POST /v1/actions/{id}/approve` | Validate approver, revision and target | A one-use authorisation, or an explicit refusal |
| `GET /v1/actions/{id}` | Read execution and verification state | Evidence, pending reconciliation or failure |
| `POST /v1/episodes/{id}/revoke` | Revoke purposes and request erasure | Report of dependent records, indexes and adapter impact |
| `POST /v1/workspaces` (Proposed) | Create a workspace from a template | Proposed schema, monitors and grants to accept |
| `POST /v1/grants`, `DELETE /v1/grants/{id}` (Proposed) | Grant or revoke one field between workspaces | Grant with expiry; on revoke, the list of invalidated plans and alerts |
| `GET /v1/memory/episodes`, `PATCH /v1/memory/episodes/{id}` (Proposed) | Inspect and correct what is remembered | Episode with its permissions |
| `POST /v1/lock` (Proposed) | Panic lock | New grants, outside operations and learning stopped |
| `POST /v1/backup`, `POST /v1/restore` (Proposed) | Encrypted backup and restore | Backup reference; restore report with permissions |

Every state change needs an authenticated actor, a workspace, the expected revision and a request ID. The service returns a scope error for an invalid grant, a conflict for stale data, a validation error for a missing field, and a bounded retry time for a rate limit. It never reveals whether another owner's record exists.

## 30 | Authority, privacy and recovery

### What can happen without another interruption?

| Level | Example | Rule |
|---|---|---|
| Observe | Read selected local files; check a watch | Only inside an enabled purpose, account and expiry |
| Suggest | Recompute a budget, show an alert, create a private draft | No outside communication. Reversible local changes keep undo |
| Limited delegation | Select an already permitted low-risk option | Needs an owner-written policy, caps, an expiry, revocation and sampled audit |
| External commitment | Send a message, cancel a subscription, open a dispute, publish, place an order | A trusted confirmation with the exact details, a fresh provider status and a verified receipt. Handed to the provider's own flow where required |
| Restricted | Trades, material transfers, legal signatures, medical decisions, industrial control | Never done by the app. The qualified person or the provider's own secure flow does it |

No language model can raise these levels. A family approval and a business approval are never combined. Approving a local plan does not authorise a purchase.

**How external commitments work in this plan (Proposed).** The app prepares the exact message or request and hands it to the owner's own app or the provider's own page. The case records "handed off", then waits for evidence: a sent message file, a confirmation document or a statement row. In-app sending is switched on per connector only after Gate C in section 31.

```mermaid
stateDiagram-v2
    [*] --> Prepared
    Prepared --> AwaitingApproval
    AwaitingApproval --> Expired: Price or terms change
    AwaitingApproval --> Rejected
    AwaitingApproval --> Authorized: Exact approval
    Authorized --> Sending: Recheck scope and freshness
    Sending --> Unknown: Timeout or unclear receipt
    Sending --> Verifying: Provider acknowledged
    Unknown --> Verifying: Reconcile by reference
    Unknown --> HumanReview: Cannot establish result
    Verifying --> Verified: Evidence matches
    Verifying --> HumanReview: Inconsistent evidence
    Verified --> OutcomeDue
    OutcomeDue --> Closed: Outcome checked
```

### Failure handling

| Failure | Behaviour |
|---|---|
| Misread amount | Writes are blocked until the owner confirms the crop, the currency and the amount. A language model never recalculates a balance from prose |
| Hostile message or listing | Embedded instructions are untrusted content. A seller's instruction to change a recipient, call a tool or change a rule is never followed |
| New quote during approval | The old revision is invalidated. The new total, destination and terms are shown. Reapproval is required |
| Timeout after send | The state UNKNOWN is saved. Provider records are searched by request identifier. If the result cannot be established, the case moves to human review. A repeated click uses the same idempotency key |
| Revocation | New reads stop, queued jobs are cancelled, context expires, dependent search entries are removed, previews are invalidated, temporary copies are cleared, and the screen shows which copies had already left the device |
| Panic lock | New grants, outside operations, sync and learning stop. In-flight operations are journaled for later reconciliation. Restore needs local sign-in |
| Loss of device | An optional encrypted backup with owner-controlled recovery. Restore is tested into a new profile. Revocations are restored before any connector is enabled. A backup without its key stays unreadable |
| Health and identity | The minimum permitted field with a short lifetime. Health data, credentials, children's records and raw identity documents are never used to train a personal model. No universal person score |

### What makes the privacy claim credible

- With the network off: capture, saved-case review, arithmetic and the fixed views all work, and the screen shows exactly which tools are offline.
- Every remote option previews its provider, the fields requested, the reason and the estimated cost before it runs.
- Nothing moves to a hosted model or a wider model route silently.
- Outbound requests are inspected in testing with planted marker values, to prove that no private value leaves.
- Telemetry is off by default. Audit evidence is encrypted.
- Error traces, exports, screenshots, filenames and access links are redacted.

## 31 | Build order and gates

Two lanes run side by side. The **product lane** builds working workspaces. The **learning lane** tests whether the system really learns one person's decisions. The product lane never claims a completed learning study. Stages are ordered by dependency, not by date.

### Product lane (Proposed)

| Stage | Build | Exit test |
|---|---|---|
| P0 · Checks | The checks in section 34 | Each assumption is confirmed, or replaced by its manual path |
| P1 · Foundation | Encrypted vault per workspace, evidence schema, secret scan, case persistence, calculation engine, receipt log | A reload restores a case. A record in one vault cannot be read from another. Vectors A to F pass |
| P2 · First case | All of Part 1 | Tests T01 to T31 |
| P3 · Case templates | The seven templates, component groups, the Cases and Decisions screens | A second case type runs end to end with no engine code outside its template |
| P4 · Shopping and Subscriptions | Buy-or-wait and renew-or-cancel on real lookups and statement rows | A renewal found in an imported statement opens a case, and a provider confirmation closes it |
| P5 · Finance and recovery | Statement parsers, ledger and allocation, reconciliation, follow-up drafts | W04 and W22 |
| P6 · Roles and grants | Profiles, roles, context broker, grants with expiry, revocation | W08, W19, W20. Vault review passed for Family and Finance |
| P7 · Family and Travel | Shared goals, contributions, planner, map, trip monitor | W12 and W16 |
| P8 · Office and Startup | Mail and calendar file import, drafts with preview, receivables, cash scenarios | W05, W23, W24 |
| P9 · Template workspaces | Personal documents, Property, Vehicles, Education, Events; custom workspace setup | W18 and W25 |
| P10 · Industry and Trading | CSV imports, downtime and fit calculators, thesis journal, portfolio monitor | W11 and W21 |
| P11 · Health | Isolated vault, fixed views, reminders | W17. Vault review passed for Health |
| P12 · Learning | Memory screen, evaluation mode, weekly scorecard, capture in the Developer workspace | W02, W03, W09, then Gate F |
| P13 · Recovery and voice | Panic lock, encrypted backup and restore, voice question, private display | W10, W13, W14, W15 |
| P14 · Provider connections and approvals | Each connector behind its own check; approval inbox; the action state machine | W06 and W07, then Gate C before the first in-app external write |

A vault review, in every stage that names one, means: encryption at rest verified, grants and revocation tested, restore tested into a new profile, and outbound inspection clean for that vault.

### Learning lane (from the Master Plan)

| Gate | Evidence needed to advance |
|---|---|
| F · Before the pilot | One genuine pre-decision coding hook, one review trigger, secret filtering, and 20 to 30 real sealed decisions whose capture did not block the user. Revise the plan if this is infeasible |
| A · Work-only decision loop | Work-tier encrypted store, read-only capture, weekly scorecard, at least 100 effective sealed judgement cases, baselines, deletion and export checks |
| B · Repeat value | At least 300 effective judgements overall, one family of 100 or more beating the strongest baseline, audit sampling, and three independent pilot users correcting episodes |
| C · First controlled write | Exact authorisation, a verified draft pull request, token isolation, and timeout reconciliation with no duplicate submission |
| D · Model promotion | The comparison and rollback gates of section 25. Decline promotion if the evidence is inconclusive |
| Expansion | Review each vault, the sharing model, voice retention, device recovery, provider access and household roles |
| Optional economics | Only if paid external missions solve a validated business need. Separate test environment, spending bounds, dispute handling, independent verification and owner settlement approval |

### Outside this plan

These are separate research tracks in the Master Plan. None is included here, and none is replaced by a simulated version.

- A Circle or Arc mission budget, a purpose-specific Trust Passport, federated experiments and protected computation.
- Live sync between devices, multi-device sharing and hosted multi-tenancy. Mobile apps themselves are in scope since 19 December 2026: a phone is its own install, data moves between devices by encrypted backup file, and background checks on a phone run only as often as its operating system allows.
- A native FreeCAD renderer or any 3D view.
- Tamil text and speech, dropped by the owner's decision.

Standing rules from the Master Plan: never publish personal records, agent prompts, identity attributes or model weights onchain. No universal trust score. No wallet is required to use the core product.

### People and ownership

A solo builder can rotate roles. Separate checklists are kept for product and UX, model and evaluation, ingestion and integrations, and security and QA. For a team, appoint a workspace owner, a connector administrator and a reviewer. The developer who implements a finance connector is not the sole approver of its production access.

## 32 | Whole-product tests and measures

Section 18 covers the first case. These scenarios cover the rest. Every one is **planned** until evidence exists.

| ID | Scenario | Required result |
|---|---|---|
| W01 | The same invoice imported as a PDF and as a mail file | One asset and one obligation with two source references |
| W02 | A prediction is revealed first, or an old decision is imported | No sealed-fidelity credit |
| W03 | Duplicate approvals inflate the sample | Raw counts rise; the effective judgement count does not |
| W04 | A 5,000 refund has a 2,000 credit and a repeated bank row | Exactly 3,000 remains open, with no duplicate allocation |
| W05 | The merchant replies after a follow-up was queued | The draft is paused and the owner is asked to review |
| W06 | Price, merchant, message or account changes after approval | The old approval fails. The updated preview is shown |
| W07 | A provider times out after accepting a request | UNKNOWN, reconciled by reference, no duplicate action |
| W08 | A family member asks for payroll, trading or private mail | Denied before retrieval. Nothing leaks through search, counts or notifications |
| W09 | The owner revokes a document used for learning | Derived indexes removed, affected adapters marked, safe version served |
| W10 | A voice question with an ambiguous amount | The amount is confirmed in context. No financial authorisation is inferred |
| W11 | A machine reading with a stale time or wrong units | Marked uncertain; inspection requested; no actuation path exists |
| W12 | Travel dates edited after a household approval | Affected costs recomputed; only the changed commitments are invalidated |
| W13 | Private display, screen recording and exports | No secrets, identifiers, private links or inbox previews on any shared surface |
| W14 | Panic lock or grant expiry during work | Further requests blocked; pending outside state isolated for reconciliation |
| W15 | Empty install, then encrypted restore | Setup reproduced, permissions correct, owners isolated from each other |
| W16 | A shared contribution is promised but not received | Available cash does not rise until the receipt is verified |
| W17 | A health record exists and any screen is generated | No health field appears in any model request |
| W18 | A custom workspace is created from a template | It starts empty. No grant exists without explicit acceptance. No generated text is executed |
| W19 | A grant between workspaces is revoked | The plans and alerts derived from it are invalidated and listed |
| W20 | The Office calendar is shared with Family | Busy intervals only; no titles, no attendees |
| W21 | A portfolio alert fires | Source time and thesis shown. No order path exists. The Advisor gives no buy or sell |
| W22 | The same statement is imported twice | No duplicate ledger entries |
| W23 | A draft is handed to the mail app | The case records "handed off", not "sent", and stays in Waiting |
| W24 | The owner declines a text preview | Nothing is sent to the model. The draft editor still works |
| W25 | A document contains an identity number | It is masked before any prompt, log or export |
| W26 | A file-based monitor has only an old import | It shows the import date and asks for a new file. It does not report "all clear" |

### Release evidence

- Run the formatter, type checks, unit tests, integration tests against authorised sandbox services, browser journeys, a dependency audit, a secret scan and a clean production build. Record versions, environment, command outcomes and known limitations.
- Attach a redacted screen recording, an observed listing time, a monitor log without private payloads, and proof that a saved decision survives a restart. Private consent and model-evaluation evidence stay out of the public repo.
- UX goals to measure, not to claim: a new tester makes a first comparison within five minutes and understands the consequence without instruction. Record time to first useful screen, failed actions, corrections and decision time on declared hardware.
- Release blockers: any unauthorised disclosure, a cross-owner read, an accidental outside action, a duplicate payment request, a false "verified" status, wrong budget arithmetic, or any canned value in the shipped app. The affected connector is disabled and the last safe local state is kept.

### Product measures

Pilot targets are hypotheses. Record the baseline before claiming an improvement.

- Time to reconstruct a case, against the same task done from the original sources.
- Completed cases with evidence; decision reversals; useful disagreements.
- Refunds actually reconciled; false alerts; cost per useful alert; time spent correcting extractions.
- Report the numerator, the denominator, the observation period and the uncertainty.
- Estimated savings and recovered money are never added together.

# Part 3 | Submission, checks, open items and sources

## 33 | Submission

All Fact, from the live site on 18 December 2026.

- **Required fields:** project title (up to 80 characters), one line (30 to 400 characters), track, repo or package link, demo video on YouTube or Loom of about a minute.
- **Public post:** required. On X mentioning @openuidev, or on LinkedIn tagging OpenUI, carrying the project link. An organizer checks each post by hand, and prizes need a verified post. From the site's code, the link appears to be the build's own burnthechat.com share link (inference).
- **Prize boxes:** Best Use of Monid is unticked by default. Leaderboard is ticked by default.
- **Live trial link:** optional. The form has no field for it.
- **Public fields:** public links only; no email address.
- **Eligibility:** 18 or older, solo or team, online from anywhere. Old projects, AI coding tools and open-source code are allowed.
- **Core rule:** "OpenUI has to do real work in your build."
- **Prizes:** Best Application is a 14-inch MacBook Pro M5 Max ($3,599). Best Use of Monid is $1,500 cash and can be won with a track prize. One track prize per build.
- **Credits:** Monid $1 on sign-up plus $10 by claim form. Nebius $50 by claim form.
- **Dates:** submissions and edits close 20 December 2026 at 11:59 PM Pacific, which is 21 December 2026 at 1:29 PM IST. Voting closes a day later. Winners are announced on 22 December.
- **Not published:** who the judges are, how the Monid winner is chosen, and whether judges run the repo.

## 34 | Checks that turn assumptions into facts

| # | Check | How | What it decides |
|---|---|---|---|
| 1 | Amazon price through Monid | Inspect `anyapi /amazon.search` and `serpapi /amazon/search`, then one capped run for a washing machine model on amazon.com | Input keys, field names, currency label, cost, latency |
| 2 | eBay sold listings | Inspect and one capped run of `anyapi /ebay.sold_listings` | Whether a usable price history comes back for an appliance model |
| 3 | Maps, travel, Google Shopping | Free inspect calls on each | Exact endpoint names, inputs and prices for integrations 2, 3 and 4 |
| 4 | Model against the library | About 10 case descriptions, 20 runs each (suggested size); record valid screens, retries and time | Which model option to use, and whether a grammar is needed |
| 5 | Engine vectors | Run vectors A to F | The core claim holds whatever the model does |
| 6 | Broken replies | Leading prose, cut-off output, unknown component, unknown ID | The fallback appears and nothing goes blank |
| 7 | Restart | Close and reopen | Case, choice and watch return |
| 8 | Outbound inspection | Plant a fake amount and inspect every outside request | No amount leaves the device |
| 9 | Nebius sign-up, if chosen | Complete billing with the card to be used | Whether the credit can be claimed |
| 10 | Entry form dry run | Read the form, draft the post with the share link | The form and the post hold no surprises |
| 11 | Statement import | Parse one real PDF and one real CSV statement; compare every row with the original | Whether a format-specific parser is enough, and where OCR is needed |
| 12 | Mail and calendar files | Import a real `.eml` file and a real `.ics` file | The fields that come through, and that titles and attendees can be dropped |
| 13 | Encrypted vault | Create two vaults, read across them, restore one into a new profile | The storage and key-store choice in section 29 |
| 14 | Local model for private text | Draft ten real replies on the local model and on the hosted one, with a preview | Whether the local route is good enough for drafting |
| 15 | Speech | Recognise twenty spoken English questions that include amounts and dates | Which speech engine to use, and how often amounts need read-back |
| 16 | Background notification | Close the window, cross a target, wait for the alert | The scheduler and desktop notice work in the chosen runtime |
| 17 | Remaining Monid sources | Free inspect calls for local search, flights, hotels and any price feed | Which "to confirm" sources in sections 21 and 26 exist, with inputs and prices |

A suggested pass mark for check 4: at least 9 of 10 runs give a complete screen after one retry, within about 10 seconds. That figure is a suggestion, not a published one.

## 35 | Open items for the owner

- Which model option from section 06.
- Which workspaces are set to the local model route, and whether drafts may go to a hosted model after a preview (section 24).
- Who else has a profile on the machine, and in which role (section 21).
- Where the encrypted backup is kept, and who holds its recovery key (section 30).
- Whether the product stage order in section 31 matches the owner's priorities.
- Which provider connections are wanted at all, since each needs its own check and possibly a provider review (section 28).
- Which market to switch on first, and which real washing machine model the first case uses.
- Whether a hosted link will be offered, so that a reviewer can use the app without their own keys.
- Which real trip (city pair, dates, party size) the first case protects.
- The tight margin and the watch target.
- Whether the repo will be public, given that the private blueprint must not be released.
- Which account will make the public post.
- Whether the name stays "Life OS". "Today" and "Decision Desk" are each already used by two entries.

## 36 | Sources

- **Master Plan:** `Life-OS-Master-Plan-English.md`, v1.0, 18 December 2026. Part 2 carries over its sections 01 and 03 to 12. The private SPI blueprint it refers to was not read and is not bundled.
- **Research report:** `reports/Life OS Burn the Chat validation.md`, with the five note files under `research_notes/`. Everything was read on 18 December 2026.
- **Event:** [Burn the Chat](https://www.burnthechat.com/), [leaderboard](https://www.burnthechat.com/leaderboard/), [organizer cookbook](https://github.com/thesysdev/burn-the-chat-cookbook), [Reddit Times recipe](https://github.com/thesysdev/burn-the-chat-cookbook/blob/main/monid/reddit-times/README.md), [trip-planner recipe](https://github.com/thesysdev/burn-the-chat-cookbook/blob/main/nebius/trip-planner/README.md).
- **OpenUI:** [OpenUI Lang](https://www.openui.com/docs/openui-lang), [defining components](https://www.openui.com/docs/openui-lang/defining-components), [system prompts](https://www.openui.com/docs/openui-lang/system-prompts), [the Renderer](https://www.openui.com/docs/openui-lang/renderer), [actions](https://www.openui.com/docs/openui-lang/actions), [reactive state](https://www.openui.com/docs/openui-lang/reactive-state), [functions](https://www.openui.com/docs/openui-lang/functions), [queries and mutations](https://www.openui.com/docs/openui-lang/queries-mutations), [troubleshooting](https://www.openui.com/docs/openui-lang/troubleshooting), [reliability](https://www.openui.com/docs/openui-lang/reliability), [benchmark](https://www.openui.com/benchmarks/agent.md), [issue #1978](https://github.com/thesysdev/openui/issues/1978).
- **Monid:** [API overview](https://docs.monid.ai/api/overview.html), [run reference](https://docs.monid.ai/api/run.html), [OpenAPI spec](https://monid.ai/openapi.json), [Amazon tools](https://monid.ai/tools/amazon.md), [eBay tools](https://monid.ai/tools/ebay.md), [Google Shopping tools](https://monid.ai/tools/google-shopping.md), [tools index](https://monid.ai/tools.md), [terms](https://monid.ai/legal/terms).
- **Nebius:** [Token Factory docs](https://docs.tokenfactory.nebius.com/), [December 2026 deprecations](https://docs.tokenfactory.nebius.com/model-deprecations-december-2026.md), [legal quick guide](https://docs.tokenfactory.nebius.com/legal/legal-quick-guide.md), [billing](https://docs.tokenfactory.nebius.com/other-capabilities/billing-new.md).
- **Other:** [SerpApi Amazon domains](https://serpapi.com/amazon-domains), [SerpApi eBay domains](https://serpapi.com/ebay-domains), [llama.cpp grammars](https://raw.githubusercontent.com/ggml-org/llama.cpp/master/grammars/README.md), [PaddleOCR and Tesseract invoice test](https://www.hivenet.com/post/paddleocr-vs-tesseract-invoice-ocr), [AI twin study](https://arxiv.org/abs/2509.19088).

**For the next build session:** start with checks 1, 4 and 5. They settle the live price, the model and the arithmetic, and the first case rests on those three. Checks 11 to 17 settle the paths the other workspaces use.
