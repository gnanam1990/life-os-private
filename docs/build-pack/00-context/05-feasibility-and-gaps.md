# Feasibility and gaps

What is known, what is not known yet, and what the build does in each case.

- A finding here is a design input. This file does not say whether anything can be built or finished by a date.
- ⚠ marks an item that is not confirmed. The check ID next to it (S1 to S16) is the check that settles it. Checks are listed in `08-reference/module-index.md` and in section 5 below.
- Every unconfirmed source has a manual path that is real and complete. No rung of any ladder is a canned value, a sample or a recorded run.
- Section numbers in this file are cited by the module specs. Do not renumber them.
- Results go to `docs/PROVEN.md`. Choices go to `docs/DECISIONS.md` under the decision IDs in `02-TDD.md` section 14.

## 1. Verified facts

"Verified" means: read on a public page on the date shown. It does not mean tried. Nothing in this table was run. Full detail and exact strings are in `02-sponsor-docs-digest.md`.

### Event

| Fact | Source | Date read |
|---|---|---|
| Submissions close at `2026-12-21T07:59:00Z`. Late entries are not accepted | https://www.burnthechat.com/ and `/api/campaign` | 19 Dec 2026 |
| An entry needs a name, one line, a track, a repo or package link and a video of about a minute. A public post that tags the organizer is required | https://www.burnthechat.com/ | 19 Dec 2026 |
| OpenUI must do real work in the build. AI coding tools and open-source code are allowed | https://www.burnthechat.com/ | 19 Dec 2026 |
| The OpenUI credit pool is full. Voting needs sign-in | `/api/campaign` | 19 Dec 2026 |
| A review of the 255 entries then listed found none that joined a live market price to a protected budget, and none that kept a price watch. The review read descriptions, not videos | `existing_submissions.md` (research notes) | 18 Dec 2026 |

### OpenUI

| Fact | Source | Date read |
|---|---|---|
| `@openuidev/react-lang` 1.3.1, `@openuidev/lang-core` 1.3.1, `@openuidev/cli` 0.6.6 (bin `openui`), `@openuidev/react-ui` 0.20.6 | npm registry | 19 Dec 2026 |
| Peer dependency zod `^3.25.0 \|\| ^4.0.0`. No package declares `engines` | npm registry | 19 Dec 2026 |
| A server-side parser is made with `createParser(library.toJSONSchema(), library.root)`. Without the second argument a program with no `root` reports `no-root` | https://www.openui.com/docs/openui-lang/whats-new | 19 Dec 2026 |
| `library.extend({ components: { add, override, remove }, functions: { add }, actions: { add } })` exists. The derived library has no `id` | Same page | 19 Dec 2026 |
| `generateSystemPrompt` and `LibrarySpec` are imported from `@openuidev/lang-core` | https://www.openui.com/docs/openui-lang/system-prompts | 19 Dec 2026 |
| The CLI has `--spec`, `-o, --out`, `--json-schema`, `--export`, `--prompt-options`, `--no-interactive` | https://www.openui.com/docs/api-reference/cli | 19 Dec 2026 |
| `Renderer` is imported from `@openuidev/react-lang`. Props include `response`, `library`, `isStreaming`, `onAction`, `onError`, `onParseResult` | https://www.openui.com/docs/openui-lang/renderer | 19 Dec 2026 |
| Issue #1978 is open with no fix: prose before the program can empty the reply with no error | https://github.com/thesysdev/openui/issues/1978 | 19 Dec 2026 |
| Issues #1980, #1944, #1955 and #1967 were open | GitHub issue pages | 18 Dec 2026 |
| Installing `@openuidev/lang-core` sends an install ID unless `DO_NOT_TRACK=1` is set | OpenUI telemetry page | 18 Dec 2026 |
| On the vendor's model board (70 components, no retry, an older parser), structural validity was 78.8% to 87.0% for Qwen3.8 27B, 85.8% for DeepSeek V4 Flash, and under 50% for the small local models listed | https://www.openui.com/benchmarks/agent.md | 18 Dec 2026 |

### Monid

| Fact | Source | Date read |
|---|---|---|
| Base URL `https://api.monid.ai`. Bearer key. Routes `POST /v1/discover/endpoints`, `POST /v1/inspect`, `POST /v1/run`, `GET /v1/runs`, `GET /v1/runs/:runId`, `GET /v1/wallet/balance` | https://monid.ai/openapi.json and https://docs.monid.ai | 19 Dec 2026 |
| `POST /v1/discover` is deprecated. The replacement takes the body key `q` | https://monid.ai/openapi.json | 19 Dec 2026 |
| A run takes `provider`, `endpoint`, `input` (`body`, `queryParams`, `pathParams`), `maxCost` and `tag` | https://monid.ai/openapi.json | 19 Dec 2026 |
| `maxCost` is checked against the estimated cost. Above it, the call fails with HTTP 400 and `MAX_COST_EXCEEDED`. Metered and per-result endpoints can be billed above it | https://monid.ai/openapi.json | 19 Dec 2026 |
| An `Idempotency-Key` header is supported: per workspace, kept 7 days, with errors 409 and 422 | https://monid.ai/openapi.json and https://monid.ai/docs/api-reference/runs/start-an-endpoint-run.md | 19 Dec 2026 |
| Run status is one of `READY`, `RUNNING`, `STOPPING`, `COMPLETED`, `FAILED`, `BLOCKED`, `STOPPED`, `TIMED_OUT` | https://monid.ai/openapi.json | 19 Dec 2026 |
| Run responses carry `cost` `{ value, currency: "USD" }`. `billing` is deprecated, with removal on or after 2027-03-22 | https://monid.ai/openapi.json | 19 Dec 2026 |
| Listed prices: `anyapi /amazon.search` $0.00075 to $0.0021; `serpapi /amazon/search` $0.0150 per call; `anyapi /amazon.offers` $0.00085 to $0.0016; `anyapi /amazon.product` varies | https://monid.ai/tools/amazon.md (updated 24 Nov 2026) | 19 Dec 2026 |
| Listed price: `anyapi /ebay.sold_listings` $0.0030 to $0.0135 | https://monid.ai/tools/ebay.md (updated 24 Nov 2026) | 19 Dec 2026 |
| Discover and inspect are free. Only a run is billed. A new account starts with 1 US dollar and needs no card | https://monid.ai/tools/amazon.md | 19 Dec 2026 |

### Organizer cookbook, Nebius, Devin

| Fact | Source | Date read |
|---|---|---|
| The cookbook has two recipes. Its Monid recipe pins OpenUI 1.3.0, asks for Node `>=22.13.0`, and calls `POST /v1/run` with `maxCost` 0.002 and no idempotency header | https://github.com/thesysdev/burn-the-chat-cookbook | 19 Dec 2026 |
| Nebius Token Factory is OpenAI-compatible at `https://api.tokenfactory.nebius.com/v1/` | https://docs.tokenfactory.nebius.com/quickstart.md | 19 Dec 2026 |
| `Qwen/Qwen3.8-27B` and `deepseek-ai/DeepSeek-V4.1-Flash-1017` are active and are not on the 21 December 2026 removal list | https://docs.tokenfactory.nebius.com/model-deprecations-december-2026.md | 19 Dec 2026 |
| Nebius sign-up needs a bank card. Prompts are retained unless Zero Data Retention is switched on | Nebius Token Factory docs | 19 Dec 2026 |
| Devin reads the first 16 KiB (16,384 bytes) of each `AGENTS.md`. It opens pull requests and reads CI through the GitHub App | https://docs.devin.ai | 19 Dec 2026 |

### Text recognition

| Fact | Source | Date read |
|---|---|---|
| In one third-party test of 18 invoices (dated 9 December 2026), PaddleOCR 3.3.2 with PP-OCRv5 read the invoice number on 12 of 18 and the gross total on 16 of 18. Tesseract read 4 of 18 and 12 of 18. PaddleOCR took a median 4.46 seconds a page and about 1,304 MiB of memory. Both read a letter O as a zero in an ID | https://www.hivenet.com/post/paddleocr-vs-tesseract-invoice-ocr | 18 Dec 2026 |
| PaddleOCR v3.8.0 was released on 3 December 2026 | https://github.com/PaddlePaddle/PaddleOCR/releases | 18 Dec 2026 |
| The newer Windows text recognition API runs only on devices with a neural processing unit | https://learn.microsoft.com/en-us/windows/ai/apis/text-recognition | 18 Dec 2026 |

## 2. Gaps and how each is resolved

Each gap names what is unknown, who settles it, and what the product does until then or if the answer is no.

### Monid

| # | Gap | Settled by | Until then, or if not confirmed |
|---|---|---|---|
| G1 | ⚠ The `input` keys of each endpoint. Two public descriptions of the inspect response disagree (`input` against `inputSchema` and `usage.api`) | S1, S2, S3. Decision `D-monid-input-shape` | M07 builds requests only from recorded inspect results. A lookup kind with no confirmed endpoint uses rung F3 in section 3.1 |
| G2 | ⚠ `maxCost` and `Idempotency-Key` are documented only in `openapi.json` and one reference page | S1 sends both on one real run | If `maxCost` is refused, no run is made without a cap: the lookup kind stays on rung F3 until the owner decides. If the idempotency header is refused, the client still allows one run per key on its own side (T16) |
| G3 | ⚠ `maxCost` caps the estimate. A metered or per-result endpoint can bill more | S1, S2 record `cost.value` beside the cap | The broker compares the billed cost with the cap after every run and shows both on the receipt. Per-result endpoints are not first choices |
| G4 | ⚠ Whether a run with no data (provider 404) is billed | S1 or S2 records `cost` on such a run, if one occurs | The receipt shows whatever `cost` says. The plan's "not charged" is not assumed |
| G5 | ⚠ `anyapi /ebay.accepted_offers` is named in plan section 09 but is not on the eBay tools page. `anyapi /ebay.sold_listings_thin` is | S2 | `sold_listings` uses `anyapi /ebay.sold_listings` first. The other name is used only if inspect returns it |
| G6 | ⚠ Endpoint names, inputs and prices for `repair_shops`, `trip_flights`, `trip_hotels` and `shopping` | S3 (free inspect calls) | The owner types the repair quote, the trip cost and any shop price, each with its source. This is the expected path for the repair quote in every case |
| G7 | ⚠ Which endpoints answer at once and which answer 202. Numeric rate limits are not published | S1, S2 record it per endpoint | The client polls on 202 (T13), waits on 429 (T15), and keeps the last dated value as stale |
| G8 | Some results carry no currency key | S1 records whether a currency is present | The currency is taken from the requested domain. A price with no known currency is not compared (`CURRENCY_MISMATCH`, T28) |
| G9 | There is no price history endpoint for Amazon | Not a check: a known limit | A watch builds its own history from its own checks. `sold_listings` gives a second-hand reference where S2 confirms it |

### OpenUI and the model

| # | Gap | Settled by | Until then, or if not confirmed |
|---|---|---|---|
| G10 | ⚠ The `filterStatements` workaround for issue #1978 is untested | M04, test T10 | "No errors" is never success. A program with zero statements fails validation, is retried once, then the Standard view is shown |
| G11 | ⚠ The import line for `createParser` and the exact shapes of the parse result and the action event are not shown on the pages read | M04 reads the installed packages and records them in `docs/PROVEN.md` | Nothing is written from memory |
| G12 | Issues #1980, #1944, #1955 and #1967 are open | T11, T12; guards in M04 and M06 | Unresolved references are rejected before rendering. A cut-off reply is a failure. Only finished, validated text is rendered. The model writes no numbers |
| G13 | ⚠ How often the chosen model returns a valid screen with our library. The vendor numbers are for 70 components and an older parser | S4. Decision `D-model` | One retry with the errors, then the Standard view (section 3.4) |
| G14 | OpenUI packages change often | M04 pins exact versions and re-checks them | A version change is its own pull request |
| G15 | ⚠ Nebius price per model, and whether the owner's card is accepted | Owner step HUMAN-5 | Any OpenAI-compatible endpoint can be used. With none set, every screen is the Standard view (`not_set_up`) |
| G16 | A hosted model can be removed by its provider | Not a check: a known limit | The model ID is the setting `OPENAI_MODEL`. An unreachable endpoint gives the Standard view (`endpoint_unreachable`) |
| G17 | ⚠ Whether a model the owner hosts drafts private text well enough | S12, judged by the owner (HUMAN-12). Decision `D-private-text-route` | The draft editor always works with no model: it opens empty and the owner writes |

### Storage, background work and desktop

| # | Gap | Settled by | Until then, or if not confirmed |
|---|---|---|---|
| G18 | ⚠ Whether the proposed encrypted SQLite driver builds and runs inside the desktop shell on all three systems | S6, then S13. Decision `D-storage` | The storage ladder in section 3.2. The `Db` port does not change |
| G19 | ⚠ Some Linux systems have no key store | S6 on `ubuntu-latest`, then S13 | Rung F3: a passphrase the owner types |
| G20 | ⚠ How the background process starts at login and raises a notification with the window closed, on each system | S7. Decision `D-notify`. Owner step HUMAN-7 for T29 | The Watchlist shows "last checked" and "next attempt". When the app next runs it makes one catch-up check (T21) |
| G21 | ⚠ Signing: Windows code signing, Apple signing and notarising, the Android upload key | Owner step HUMAN-16. S13 | A job with no signing secret builds an artifact labelled "unsigned". The README says, per platform, what a person ran, what CI ran and what was only built |

### Reading files and speech

| # | Gap | Settled by | Until then, or if not confirmed |
|---|---|---|---|
| G22 | ⚠ Reading accuracy on the owner's real invoice. The one third-party test shows wrong characters in IDs | S8 (HUMAN-6) | Low-confidence characters are highlighted, and nothing downstream runs until the owner confirms (T09). Typed entry always works |
| G23 | ⚠ How the Python worker and its model files ship inside each installer | M12, then S13. Decision `D-ocr` | The ladder in section 3.3 |
| G24 | ⚠ No speech engine was researched | S9 (HUMAN-13). Decision `D-speech` | The ladder in section 3.5. A typed question is always available |
| G25 | ⚠ Statement layouts differ by bank | S10 (HUMAN-14) | A mapping profile that the owner confirms. Only the owner's own files are claimed. Rows can be typed |
| G26 | ⚠ Real `.eml` and `.ics` files vary | S11 (HUMAN-14) | A file that cannot be parsed is reported as such. The fields can be typed |

### Process and event

| # | Gap | Settled by | Until then, or if not confirmed |
|---|---|---|---|
| G27 | ⚠ Whether Devin can merge its own pull request. How Devin treats an uploaded zip is not documented | HUMAN-2 and the first Devin pull request | Devin comments `READY TO MERGE` and the owner merges. The pack is read from `docs/build-pack/` in the repo, not from an upload |
| G28 | ⚠ Whether the entry form has a field for a "try it" link. The form's video label said "2 min" where the rules say about a minute | M18 dry run (plan check 10) | The video and the repo link are the required items |
| G29 | The cookbook shows no licence file | Not a check | It is read as a reference. Its code is not copied |
| G30 | No provider connector was researched (`02-TDD.md` section 6.4) | M35 ships the contract and the conformance kit, and no connector | Imports are by file. An outside commitment is a hand-off to the owner's own app |
| G31 | Monid's terms limit some uses of its data. Rules on personal financial guidance were not researched for any country | Not settled in this pack. An owner matter | Life OS compares the owner's own numbers with public listings, resells nothing and never buys. The owner decides |

Mobile gaps are in section 4.

## 3. Fallback ladders

How a ladder is used:

- Start at rung F1. When a check does not confirm it on a platform, move one rung down for that platform.
- Write the rung in use to `docs/DECISIONS.md` under its decision ID, and the evidence to `docs/PROVEN.md`.
- A lower rung changes an implementation behind a port. It never changes a port, a route or a contract.
- The last rung is always a real, working path that needs no outside service. It is never a canned value.
- The manual path is always offered in the app, whichever rung is in use. It is not hidden until something fails.

### 3.1 Monid lookups

Decision: `D-monid-input-shape`. Checks: S1, S2, S3. Built in M07.

| Rung | Mechanism |
|---|---|
| F1 | The documented endpoint for the lookup kind, with the input shape recorded from a real inspect call |
| F2 | An alternate Monid endpoint for the same lookup kind, also with a recorded input shape |
| F3 | A quote entered by the owner, with its source. This is a complete working path |

The endpoints for F1 and F2, per lookup kind, are in `02-sponsor-docs-digest.md` under "Lookup kinds, endpoints and listed prices".

Moving from F1 to F2 at run time: the broker tries the next endpoint when one returns nothing (`no_result`, test T14) and records which endpoint answered. The digest proposes the same for `endpoint_retired` and for a failure on the provider's side. It does not move on a cap or credit signal (`blocked_cap`, `above_cost_cap`, `credit_used_up`) or on `not_set_up`. Those are shown to the owner as they are, because a second endpoint must not be a way around a cap.

What rung F3 is:

- The owner types the amount, the currency, where it came from (a shop name or a link) and the date seen.
- It is stored as a `Labeled` value with the label `owner_entered`, with an `Evidence` record of kind `owner_quote` or `manual`.
- The engine treats it like any other value. The screen shows its label and its date.
- No outside call is made, so no receipt row is written.
- It works with no key, with no network and with no credit (T22, T23).

A lookup kind whose endpoints are all unconfirmed after S3 ships on rung F3 alone. The app then offers manual entry for it and nothing else. It shows no placeholder result.

### 3.2 Storage

Decision: `D-storage`. Checks: S6 (desktop), S14 (phone). Reproduced from `02-TDD.md` section 10.2, which is the authority.

| Rung | Mechanism |
|---|---|
| F1 | SQLite with page-level encryption (a SQLCipher-compatible build), key from the OS key store |
| F2 | Plain SQLite with every sensitive column and every attachment encrypted in the app with AES-256-GCM (Web Crypto), key from the OS key store |
| F3 | Rung F1 or F2 with the key derived from an owner passphrase, for systems with no key store |

Notes:

- There is no rung with an unencrypted vault.
- The rung can differ by platform. `D-storage` names the rung for each one.
- Proposed drivers (`02-TDD.md` section 13.1): `better-sqlite3-multiple-ciphers` and `@napi-rs/keyring` on desktop; `@capacitor-community/sqlite` with encryption on phones. ⚠ S6 and S14 confirm or replace each.
- S6 counts as confirmed when the database opens with the key and fails to open without it, and the key is stored and read through the OS key store.
- On rung F3 the owner types the passphrase at unlock. The vault cannot be opened without it.

### 3.3 Invoice reading on desktop

Decision: `D-ocr`. Checks: S8 (accuracy), S13 (packaging). Built in M12, packaged in M14.

| Rung | Mechanism |
|---|---|
| F1 | The worker is shipped inside the installer and started by the app |
| F2 | The worker is installed on first run by a script the owner starts |
| F3 | PDF text layer plus typed entry only. No worker |

Notes:

- The worker is `workers/ocr`: a Python process bound to 127.0.0.1, with PaddleOCR PP-OCRv5 for scans and photos, and the PDF text layer first (`02-TDD.md` section 11).
- On every rung the owner can type the brand, model number, purchase date and amount. When the worker is absent the `OcrClient` returns `NOT_SET_UP` and the form says so.
- On every rung a low-confidence character is highlighted, and nothing downstream runs until the owner confirms it (T09).
- The worker makes no outbound request when it runs. ⚠ S8 records how the recognition model files arrive: inside the package, or fetched once at install time. On rung F2 the install script is the only step that uses the network, and the owner starts it.
- ⚠ On rung F3 there is no worker, so a PDF text layer has to be read in the app itself. Which reader does that is part of `D-ocr`. The PDF reader proposed for M17 (`pdfjs-dist`) is the candidate.
- ⚠ S13 confirms the rung on Windows, Linux and macOS. The rung can differ by system.
- Phones do not run this worker. See section 4.

### 3.4 Model

Decision: `D-model` for screens, `D-private-text-route` for drafts. Checks: S4, S12. Built in M06 and M28.

| Rung | Mechanism |
|---|---|
| F1 | A hosted endpoint: any OpenAI-compatible endpoint, set with `OPENAI_BASE_URL` and `OPENAI_MODEL`, key in the `SecretStore` |
| F2 | A self-hosted endpoint: the same client pointed at an endpoint the owner runs |
| F3 | The fixed Standard view. No model |

Notes:

- F1 and F2 use the same client and the same validation. Only the settings differ. For private text the self-hosted route reads `LOCAL_MODEL_BASE_URL` and `LOCAL_MODEL_NAME` (route `local`).
- ⚠ S4 measures valid screens, retries and time for each candidate, and `D-model` records the choice. The vendor's numbers for small local models are low (section 1), so a self-hosted model is measured before it is chosen.
- F3 is also what happens at run time whenever a screen cannot be generated. The `FallbackReason` values are `generator_unavailable`, `not_set_up`, `endpoint_unreachable`, `invalid_twice` and `route_none`.
- The Standard view is a real view of the same data. Every figure on it is computed in code, as on a generated screen. It is not a placeholder.
- The other model calls have their own floor (`02-TDD.md` section 9): an opinion shows its coded reason text, a Mirror note shows a coded sentence with the count, and the draft editor opens empty.
- Workspaces set to route `none` (health, identity documents) are always on F3 by design.

### 3.5 Speech

Decision: `D-speech`. Checks: S9 (desktop), S15 (phone). Built in M32.

| Rung | Mechanism |
|---|---|
| F1 | The desktop engine: `POST /transcribe` on `workers/ocr`, English only, with the engine chosen in S9 |
| F2 | The platform recogniser behind the `SpeechClient` port. This is the normal path on phones |
| F3 | A typed question |

Notes:

- ⚠ No speech engine is named anywhere in the research. S9 chooses one from twenty spoken questions with amounts and dates.
- ⚠ Whether a desktop system's own recogniser is usable was not researched. It is an option for `D-speech`, not an assumption.
- ⚠ S15 records whether the phone's recogniser works with the network off. If it needs the network, speech would leave the device, so the phone uses rung F3.
- On every rung the recognised question is shown for confirmation, and an unclear amount or date is read back (W10). A spoken question is one question. It is never an approval.
- Rung F3 gives the same answer card as a spoken question.

## 4. Mobile and platform gaps

How the phone app is built (`02-TDD.md` section 13): a Capacitor shell around the same web bundle. The core runs in the web view through `InProcessTransport`. The platform ports are implemented on plugins in `@lifeos/platform-mobile`. Built in M20.

### 4.1 Phones

| Topic | What is known | Gap | Settled by | If not confirmed |
|---|---|---|---|---|
| Core in the web view | The TypeScript core runs in the same JavaScript context as the UI. It may use no Node API (`pnpm check:isomorphic`) | There is no process boundary between the UI and the core, as there is on desktop. The rule "the UI can only ask whether a key is set" is held by code structure and by test | M20 test: no key is readable from web storage | There is no lower rung. A readable key is a defect to fix |
| Outbound calls | The `HttpClient` port uses a native HTTP plugin | ⚠ A web view's own `fetch` is subject to cross-origin rules. Whether Monid and the model endpoint can be reached without the native plugin is not known, so the plugin is required | S14 | Lookups are unavailable on the phone. Manual entry and the Standard view work |
| Encrypted database | Proposed: `@capacitor-community/sqlite` with encryption | ⚠ Not tried on Android or iOS | S14. `D-storage` | Rung F2 (column encryption with Web Crypto), then F3 |
| Secure storage | `KeyProvider` and `SecretStore` on the iOS Keychain and the Android Keystore | ⚠ The plugin is not chosen | S14 | Rung F3: a passphrase the owner types |
| Notifications | `Notifier` on a local notification plugin | ⚠ Both systems ask the user for permission. Behaviour when it is refused is not tried | S14 | The Watchlist and Today show the event in the app |
| Background interval on Android | `BackgroundTrigger` on the system's background task. `capabilities()` reports `minIntervalMinutes` and `runsWhenAppClosed` | ⚠ General platform knowledge, not re-read for this pack: periodic background work has a minimum interval of about 15 minutes, and battery saving can delay it further | S14 measures the real interval. `D-mobile-background` | One catch-up check when the app opens (T21). The Watchlist shows "last checked" and "next attempt" |
| Background interval on iOS | The same port | ⚠ General platform knowledge, not re-read for this pack: the system decides when a background refresh runs. There is no fixed interval, and it may not run at all for an app the user has closed | S14 on iOS, where a device or simulator exists | The same as Android |
| Core in a background slot | A watch check needs the core, and the core lives in the web view | ⚠ When the system wakes the app in the background, the web view may not be loaded. Whether a watch check can run in that slot is not known | S14. `D-mobile-background` | Checks run when the app is open. The catch-up rule covers the gap |
| On-device text recognition | `OcrClient` on an on-device text recognition plugin. Phones do not run `workers/ocr` | ⚠ The plugin is not chosen. Accuracy on a photographed invoice is not known. Whether it works with the network off is not known | S15 | `NOT_SET_UP`: the owner types the fields. T09 still applies to whatever is read |
| Speech | `SpeechClient` on the platform recogniser | ⚠ See section 3.5 | S15 | A typed question |
| iOS build and signing | The build runs on `macos-latest` | An iOS build needs a Mac or a macOS runner. Signing and installing on a device need an Apple developer account | Owner step HUMAN-11. HUMAN-16 for signing material | iOS is stated as "built in CI, not run on a device", exactly as observed |
| Android build and signing | The build runs on `ubuntu-latest`. A debug build needs nothing from the owner | A store build needs an upload key | HUMAN-11 (install and run once). HUMAN-16 | The build is labelled "unsigned" |
| No live sync | A phone is its own install with its own vaults | A vault moves between devices only as an encrypted backup file (`02-TDD.md` section 10.7) | S16 moves a vault from desktop to phone and back | Each device keeps its own vaults |

### 4.2 Desktop

| Topic | What is known | Gap | Settled by | If not confirmed |
|---|---|---|---|---|
| Native database module | Proposed: `better-sqlite3-multiple-ciphers` | ⚠ A native module has to be built for the desktop shell on each system | S6, S13 | Storage ladder, section 3.2 |
| Key store | Proposed: `@napi-rs/keyring` | ⚠ Some Linux systems have no secret service | S6, S13 | Rung F3 |
| Background and notification | A tray process started at login (`SERVICE_AUTOSTART`) | ⚠ The mechanism differs on Windows, Linux and macOS | S7 on Windows (HUMAN-7 for T29). S13 for the other two | The catch-up check when the app next runs |
| Worker packaging | A Python worker beside a TypeScript app | ⚠ Size, start-up and install behaviour per system | S13. `D-ocr` | Section 3.3 |
| Windows text recognition | The newer Windows API needs a neural processing unit | Not used. The worker is the same on all three systems | None | None |
| macOS | The build runs on `macos-latest` | Signing and notarising need an Apple developer account | HUMAN-16 | An "unsigned" artifact |
| Windows | The build runs on the owner's machine and on `windows-latest` | A code-signing certificate is optional. Its absence is stated in the README | HUMAN-16 | An "unsigned" artifact |
| Linux | The build runs on `ubuntu-latest` | Nothing is needed from the owner | S13 | None |

## 5. Checks in order

The order below is by risk: how much is unknown, and how many modules depend on the answer. It is not a schedule. Each check runs inside its module, and modules follow the dependency order in `WORK-SPLIT.md`.

A check is a real run, not an automated test. Its result is written to `docs/PROVEN.md` as "confirmed", "not confirmed" or "replaced by" something named.

| Order | Check | What it settles | Module | Decision | Owner step | If it does not confirm |
|---|---|---|---|---|---|---|
| 1 | S1 | Monid Amazon lookup: inspect, then one capped run. The input shape, the response fields, whether a currency is present, `cost` and `price`, sync or 202, and that `maxCost` and the idempotency key are accepted | M02 | `D-monid-input-shape` | HUMAN-3, HUMAN-4 | Section 3.1: F2, then F3 |
| 2 | S6 | Encrypted database and key store on desktop, on all three systems | M02 | `D-storage` | None | Section 3.2 |
| 3 | S4 | Model validity against the component library: valid screens, retries and time | M06 | `D-model` | HUMAN-5 | Section 3.4 |
| 4 | S7 | A background process started at login raises a desktop notification with the window closed | M02, M14 | `D-notify` | HUMAN-7 (T29) | Catch-up check on next start. "Last checked" is shown |
| 5 | S3 | Free inspect of the remaining Monid sources: shopping, local search or maps, flights, hotels, Reddit, and the Amazon product, offers and reviews endpoints | M02 | `D-monid-input-shape` | HUMAN-3 | Each unconfirmed lookup kind ships on rung F3 |
| 6 | S2 | eBay sold listings: inspect, then one capped run. Whether a usable price history comes back, and which sold-listings endpoint exists | M02 | `D-monid-input-shape` | HUMAN-3, HUMAN-4 | Section 3.1. A watch still builds its own history |
| 7 | S8 | Invoice reading on a real invoice: accuracy per field. The invoice content is not recorded | M12 | `D-ocr` | HUMAN-6 | Section 3.3 |
| 8 | S14 | Phone build: encrypted database, secure storage, a local notification, and how often the background task really runs | M20 | `D-storage`, `D-mobile-background` | HUMAN-11 | Sections 3.2 and 4.1 |
| 9 | S13 | Desktop installers build on three systems, with the native modules and the worker | M14, M37 | Updates `D-ocr` or `D-storage` if a system needs a lower rung | HUMAN-16 | A lower rung on that system. An "unsigned" label where there is no signing secret |
| 10 | S15 | On-device text and speech recognition on a phone, with the network off | M20, M32 | `D-speech` | HUMAN-11 | Typed entry and a typed question |
| 11 | S16 | Move a vault between desktop and phone by backup file, and back | M34 | None | HUMAN-11 | Written as "not confirmed". Each device keeps its own vaults. Restore on one platform is tested on its own (W15) |
| 12 | S5 | Engine vectors A to F give the expected results | M03 | None | None | The engine is fixed until they pass. There is no lower rung for arithmetic |
| 13 | S9 | Speech recognition on twenty spoken questions with amounts and dates | M32 | `D-speech` | HUMAN-13 | Section 3.5 |
| 14 | S10 | A real statement PDF and CSV, compared row by row with the original | M36 (parser in M17) | None | HUMAN-14 | The mapping profile is corrected. Rows can be typed |
| 15 | S11 | A real `.eml` and a real `.ics` import | M36 (parser in M17) | None | HUMAN-14 | The file is reported as unreadable. Fields can be typed |
| 16 | S12 | Local model drafting against hosted, on ten real replies, judged by the owner | M28 | `D-private-text-route` | HUMAN-12 | The draft editor with no model |

How the plan's own check numbers map (from `08-reference/module-index.md`): plan checks 6, 7 and 8 are tests T10 to T12, T20 and T25. Plan check 9 (Nebius sign-up) is owner step HUMAN-5. Plan check 10 (the entry form dry run) is module M18.

Spend in the checks: S1 and S2 are the only checks that make a billed Monid run. The owner sets one cap for them (HUMAN-4), and the total spent is recorded. S4 and S12 call the model endpoint the owner chose, so that spend is the owner's to limit (HUMAN-5).

## 6. What was and was not verified

What was done for this pack:

- Public documentation pages were read: the event site and its data feed, the npm registry pages, the OpenUI docs and issue pages, the Monid OpenAPI file and tools pages, the Nebius docs, the organizer cookbook on GitHub, and the Devin docs. Dates are in section 1.
- Research notes written on 18 December 2026 were read.
- A summary file about the owner's earlier repos was read.

What was not done:

- No account was created, on Monid, Nebius or anywhere else.
- No key was used. No key was seen.
- No call was made to Monid, to a model endpoint or to any other API. No discover, inspect or run call. No money and no credit was spent.
- No package was installed. No code was written or run. Nothing was built.
- Nothing was run on Windows, Linux, macOS, Android or iOS. No installer was built. No phone build exists.
- No model was measured against the component library.
- No invoice, statement, mail file or calendar file was read by any tool.
- No speech engine was researched or tried.
- No text recognition was run. The accuracy figures in section 1 are from one third-party test.
- The owner's earlier repos were not opened.
- The entry form was not filled in or submitted. Nothing was posted. No vote was cast. No credit was claimed.
- Devin was not started. Whether it can merge on this repo is not known.
- Entry videos were not watched. Entries listed after 18 December 2026 were not reviewed.
- No legal review was made of the Monid terms, the event rules or any rule on financial guidance.

What this means for the build: every ⚠ in this pack stays "to confirm" until its check writes a result to `docs/PROVEN.md`. A thing that was only built, or only tested against a recorded response, is written as exactly that.
