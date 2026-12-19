# Glossary

Plain definitions of the terms used across the pack. Section numbers point to `02-TDD.md` (TDD) or `00-context/00-full-plan.md` (plan).

## The product

| Term | Meaning |
|---|---|
| Case | One decision the owner is working on, such as "repair or replace the washing machine". It has a template, a state (`open`, `waiting`, `watching`, `done`), one currency and an objective. TDD 5.1 |
| Template | A case type described as data: required fields, options, the calculation and the end state. There are seven (`repair_or_replace`, `buy_or_wait`, `renew_or_cancel`, `recover_money`, `book_or_hold`, `resolve_conflict`, `review_judgement`). TDD 7.2 |
| Workspace | One role of the owner (home, finance, travel and so on) with its own records and permissions. There are 17 templates plus `custom`. A workspace starts empty and nothing is granted. TDD 5.2 |
| Vault | One encrypted database on the device. Each vault has its own key. TDD 10.2 |
| Grant | Permission to move one named field from one workspace to another, for one purpose, until an expiry. Revoking it invalidates everything derived from it. TDD 10.4 |
| Envelope | The money the owner has set aside for a case. Not the same thing as the API envelope. TDD 5.1 |
| API envelope | The shape every route answers with: `{ success, data, error, meta }`. TDD 6 |
| Locked component | A part of the protected trip that no suggestion may remove or change. TDD 5.1 |
| Scenario | One computed option for a case, such as "repair" or "replace without the upgrade", with its remaining amount and state. Previewing has no outside effect |
| The five labels | How every value says where it came from: `observed`, `owner_entered`, `estimated`, `missing`, `stale`. Shown in text and with an icon |
| The five scenario states | `fits`, `fits_tight`, `shortfall`, `incomplete`, `stale`. TDD 7.1 |
| Standard view | The fixed screen shown whenever a generated screen is not available or does not pass validation. It never needs a model and is never blank |
| Private display | A mode that hides amounts and names on every screen, for screen sharing and recording |
| Panic lock | One action that stops new grants, outside operations and learning. Every route except local reads then answers `LOCKED`. TDD 10.6 |

## Opinions and the model

| Term | Meaning |
|---|---|
| Mirror | The opinion built from the owner's own confirmed past decisions. It abstains when fewer comparable decisions exist than the owner's threshold (default 3) |
| Advisor | The opinion computed by fixed rules over the scenarios. It abstains and names the missing figure when one is missing |
| Challenger | The opinion that asks the most important open question, or points to conflicting evidence. It never invents a fee |
| Case description | The strict, amount-free object that is the only thing a model receives. TDD 7.4 |
| Model route | What a workspace allows a model to receive: `states_only`, `text_with_preview`, `local` or `none`. Enforced in code. TDD 9 |
| Hosted, self-hosted | The words used for a model reached over the network. Never "on-device" |

## Outside calls and trust

| Term | Meaning |
|---|---|
| Lookup broker | The single code path for every request to Monid. It checks an allow-list of fields, a cost cap and an idempotency key, and writes a receipt row. TDD 4 |
| Receipt | The screen and the log of every outside call: provider, endpoint, fields sent, time, latency, billed cost, and a list of what was not sent. Written by code at call time. Never edited |
| Handed off | The word for passing a prepared message to the owner's own app (copy, `mailto:`, a saved `.eml`, the share sheet). The app does not send it |
| Authority level | How much the app may do without the owner: `observe`, `suggest`, `limited_delegation`, `external_commitment`, `restricted`. Restricted kinds have no executor. TDD 10.5 |
| Action | An external commitment tracked from preparation to a verified outcome. In this pack it is a hand-off |
| Hand-off | The step in which an action is passed to the owner's own app and the action waits for evidence |

## Watching and learning

| Term | Meaning |
|---|---|
| Watch | A saved check of a price for one exact model, market and condition, on a schedule, with a target and limits on calls and spend. Observations are real samples, never forecasts |
| Monitor | A rule on the scheduler that watches one kind of change (12 kinds). The price watch is the first |
| Episode | One decision kept as memory, with the alternatives, the first choice, the final choice and separate permissions (retrieval, evaluation, training, export, action evidence) |
| Sealed prediction | A prediction stored as `SHA-256(prediction ‖ nonce)` before the Decide screen is built, and revealed only after the owner saves the first choice. TDD 7.8 |

## Code structure

| Term | Meaning |
|---|---|
| Port | A TypeScript interface for something a host supplies: storage, keys, HTTP, notifications, background wake-ups, files. TDD 4 |
| Host | Where the core runs: the HTTP service (browser and tests), the desktop app (Electron) or the mobile app (Capacitor) |
| Transport | How the screens talk to the core: `HttpTransport`, `IpcTransport` or `InProcessTransport`. The contract is the same for all |
| Composition root | The one file per host where real implementations are wired to ports: `apps/service/src/main.ts`, `apps/desktop/src/compose.ts`, `apps/mobile/src/compose.ts` |
| Isomorphic package | A package that imports nothing from Node, so it runs in Node, Electron and a phone's web view. `pnpm check:isomorphic` enforces it |

## Process

| Term | Meaning |
|---|---|
| Lane | One of the two coding agents' sets of modules: Claude (even numbers) and Devin (odd numbers) |
| Sync point | A moment at which named modules from both lanes are merged and a joint step runs. SP0 to SP8 |
| Check (S-number) | A real-source or real-machine check, S1 to S16, that turns an assumption into a fact. Results go to `docs/PROVEN.md` |
