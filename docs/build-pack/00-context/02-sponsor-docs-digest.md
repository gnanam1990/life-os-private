# Sponsor docs digest

Exact names, routes, fields and listed prices for the outside pieces Life OS touches: OpenUI, Monid, Nebius, the organizer cookbook and Devin.

How to use this file:

- Everything here was read from public pages on 19 December 2026, unless a line says "18 Dec research". The source URL is next to each group.
- Nothing here was tried. No account was created, no key was used and no call was made.
- ⚠ marks an item that is not confirmed. The check ID after it (S1 to S16, from `08-reference/module-index.md`) says which check settles it. Where no S check exists, the module or owner step is named.
- Do not write a call from memory. Copy the name from here, then check it against the installed package or a recorded inspect result. `docs/PROVEN.md` records what was confirmed.
- Where this file and `02-TDD.md` differ on product behaviour, `02-TDD.md` wins. Where plan sections 09 and 10 differ from this file on a route or field, this file is newer.

Open items at a glance:

| Item | Settled by |
|---|---|
| ⚠ Input keys of each Monid endpoint, and the real shape of the inspect response | S1 (Amazon), S2 (eBay), S3 (the rest) |
| ⚠ Endpoint names, inputs and prices for repair shops, flights, hotels and Google Shopping | S3 |
| ⚠ That `maxCost` and `Idempotency-Key` are accepted on a real run, and that `cost` is present | S1 |
| ⚠ How often the chosen model returns a valid screen with our small library | S4 |
| ⚠ The `filterStatements` workaround for OpenUI issue #1978 | M04, test T10 |
| ⚠ Which package exports `createParser`, and the exact parse result and action event shapes | M04 (recorded in `docs/PROVEN.md`) |
| ⚠ Nebius price per model, and whether the owner's card is accepted | HUMAN-5 |
| ⚠ Whether Devin can merge its own pull request on this repo | First Devin pull request (M01) |

## OpenUI

Sources: the npm registry pages for each package; https://www.openui.com/docs/openui-lang/whats-new ; https://www.openui.com/docs/openui-lang/system-prompts ; https://www.openui.com/docs/api-reference/cli ; https://www.openui.com/docs/openui-lang/renderer ; https://www.openui.com/docs/openui-lang/specification ; https://github.com/thesysdev/openui/issues/1978 .

### Packages

| Package | Version | Used by Life OS | Peer dependencies |
|---|---|---|---|
| `@openuidev/react-lang` | 1.3.1 (published 2026-12-17) | Yes | zod `^3.25.0 \|\| ^4.0.0`; react `*`; react-dom and react-native optional; `@modelcontextprotocol/sdk` `>=1.0.0` optional |
| `@openuidev/lang-core` | 1.3.1 | Yes | zod; `@modelcontextprotocol/sdk` optional |
| `@openuidev/cli` | 0.6.6 | Yes, as a dev dependency. Its bin is `openui` | |
| `@openuidev/react-ui` | 0.20.6 | **No** | react `^18.3.1 \|\| ^19.0.0`; zustand `^4.5.5`; `@openuidev/react-lang` `>=1.2.0 <2.0.0`; `@openuidev/react-headless` `>=0.18.2 <0.21.0` |

- None of the four declares `engines`. The organizer cookbook asks for Node `>=22.13.0`.
- Pin exact versions and commit the lockfile. Do not run `@latest`. The packages shipped six parser releases between 4 November and 17 December 2026 (18 Dec research). ⚠ Re-check the versions when M04 starts.
- `@openuidev/lang-core` runs an install script. At install time it sends an install ID and tool versions unless `DO_NOT_TRACK=1` (or `OPENUI_TELEMETRY_DISABLED=1`) is set (18 Dec research, OpenUI telemetry page). `02-TDD.md` section 12 sets `DO_NOT_TRACK` to 1.
- Licence: MIT (18 Dec research).

### Define the library

```ts
import { defineComponent, createLibrary } from "@openuidev/react-lang";
import { z } from "zod/v4";
```

- `defineComponent({ name, props, description, component })`. `props` is a `z.object(...)`. **The key order of the object is the positional order of the arguments.** Changing the order without regenerating the prompt maps arguments to the wrong props.
- Import zod from `zod/v4`. A schema from the zod 3 entry point is refused.
- Children are typed with `.ref`, for example `z.array(Opinion.ref)`, and rendered with `renderNode`.
- `createLibrary({ root, components, functions, actions, componentGroups })`. Life OS uses `root: "Screen"`.
- `library.extend({ components: { add, override, remove }, functions: { add }, actions: { add } })` derives a library. The derived library has no `id`. Create it once at module scope.
- `defineAction({ name, description, params })`. The renderer does not run a custom action. It sends an event to `onAction`, and the app decides what happens.
- An action slot is not enforced at runtime: the slot accepts any action. So `onAction` must allow-list the action types itself. The list is in `02-TDD.md` section 8.5: `decide`, `open_evidence`, `mark_opinion_not_useful`, `refresh_lookup`, `exclude_offer`.

### Generate the spec and the system prompt

| What | Exact form | Source |
|---|---|---|
| Spec file | `openui generate src/library.tsx --spec --out src/generated/spec.json` | The cookbook's `generate` script; the flags are on the CLI reference page |
| CLI flags | `--spec` (write only the serialized library spec), `-o, --out <file>`, `--json-schema`, `--export <name>`, `--prompt-options <name>`, `--no-interactive` | https://www.openui.com/docs/api-reference/cli |
| Prompt from the CLI | `npx @openuidev/cli@latest generate ./src/library.ts --out system-prompt.txt` (that page shows `--out`, `--json-schema`, `--prompt-options`) | https://www.openui.com/docs/openui-lang/system-prompts . In this repo use the pinned `openui`, not `@latest` |
| Prompt in code | `import { generateSystemPrompt, type LibrarySpec } from "@openuidev/lang-core";` | Same page |

- Prompt options named in the docs (18 Dec research): `tools`, `toolExamples`, `toolCalls`, `bindings`, `editMode`, `inlineMode`, `builtinFunctions`, `preamble`, `additionalRules`, `examples`. Life OS turns tool calls off and bindings off (`02-TDD.md` section 8.2). ⚠ The exact option object is read from the installed types in M04.
- Since lang-core 1.3.1, passing prompt options both in the spec and in the option throws (18 Dec research, release notes). Pass them in one place.
- Every example in the prompt must itself parse with zero errors. The docs report that one wrong example lowered results by double digits (18 Dec research). M04 tests each example.

### Validate on the server, with no React

```ts
const parser = createParser(library.toJSONSchema(), library.root);
```

- Source: https://www.openui.com/docs/openui-lang/whats-new . `createStreamingParser` takes the same second argument. Without the second argument, a program with no `root` statement reports `no-root` and nothing renders.
- M04 calls it as `createParser(spec, "Screen")`.
- ⚠ The page does not show the import line for `createParser`. M04 reads it from the installed packages and records it in `docs/PROVEN.md`.
- What to check on the result (18 Dec research, troubleshooting page): `meta.statementCount`, `meta.unresolved`, `meta.orphaned`, `meta.errors`. ⚠ M04 confirms the exact shape.
- "No errors" is not success. A reply can parse to zero statements with no error (issue #1978). A program passes only if the statement count is above zero, a root exists, nothing is unresolved and there are no errors. The full pass rule is in `05-modules/M04-openui-library.md` step 7.

Parser error codes (18 Dec research, specification page):

| Code | What happens |
|---|---|
| `unknown-component` | The component is dropped |
| `missing-required`, `null-required` | The default is used if there is one; otherwise the component is dropped |
| `type-mismatch` | Default or dropped |
| `excess-args` | Extra arguments are dropped; the rest renders |
| `inline-reserved` | `Query` or `Mutation` used inside an argument |
| `unknown-function` | The call becomes `null` |
| `no-root` | A warning when a fallback root exists; otherwise fatal |
| `parse-failed` | Fatal: text with no statements |
| `runtime-error` | The prop or call becomes `null` |

Renderer-level codes: `parse-exception`, `tool-not-found`, `tool-error`, `mcp-error`, `render-error`.

### Render

```tsx
import { Renderer } from "@openuidev/react-lang";

<Renderer response={program} library={library} isStreaming={false}
          onAction={handle} onError={toStandardView} />
```

Source: https://www.openui.com/docs/openui-lang/renderer .

| Prop | Type |
|---|---|
| `response` | `string \| null` |
| `library` | the library |
| `isStreaming` | `boolean` |
| `onAction` | `(event: LibraryActionEvent<L>) => void` |
| `onError` | `(errors: OpenUIError[]) => void`. Called with an empty array when the errors are resolved |
| `onParseResult` | `(result: ParseResult \| null) => void` |
| Also | `onStateUpdate`, `initialState`, `toolProvider`, `queryLoader`, `children` |

- An error carries `source`, `code`, `message`, and sometimes `statementId` and `hint`.
- An action event carries `type`, `params`, `humanFriendlyMessage`, `formState` and `formName` (18 Dec research). ⚠ M04 records the exact event shape in `docs/PROVEN.md`.
- Without an `onAction` handler, buttons do nothing.
- Life OS validates the finished text on the server first and renders with `isStreaming={false}`.

### Language rules that matter here

- One statement per line: `identifier = Expression`. The entry is the statement named `root`.
- Arguments are positional. `null` skips an optional argument.
- A forward reference is allowed. If two statements share a name, the later one wins.
- `Query` and `Mutation` must be top-level statements. Life OS does not use them in generated screens (tool calls off).

### Known open issues

All were open on 18 December 2026. #1978 was re-checked on 19 December: labels bug and lang-core, 0 comments, no assignee, no fix, reported against lang-core 1.3.0.

| Issue | What goes wrong | Guard in Life OS |
|---|---|---|
| #1978 | A prose sentence before the program can make the parser return zero statements and no error | `filterStatements` keeps lines that match `^\$?[A-Za-z_]\w*\s*=` and their continuation lines. ⚠ Untested until M04; test T10 |
| #1980 | An unresolved or cyclic reference can make parse time and memory grow very fast | Reject any program with an unresolved reference before it reaches the renderer. Put a time limit around server-side parsing |
| #1944 | A reply cut off mid-statement is handled differently by the streaming and the batch parser | Treat a reply that hit the length limit as a failure. Test T11 |
| #1955 | Render errors during streaming can be lost | Render only finished, validated text. Wrap the renderer in the app's own error boundary that shows the Standard view |
| #1967 | A union-typed array no longer type-checks its items | The model writes no numbers. Views load figures by ID |

### Hosted OpenUI services: not used

OpenUI Gateway, Autofix (`POST https://api.thesys.dev/v1/autofix`), `generateSystemPrompt({ cloud: true })` and `@openuidev/react-ui` are not used. With them, case content would leave the device. Validation, one retry and the Standard view are all local.

### Model validity reference

The vendor's model board (dated 25 August 2026; 70 components; no retry; scored with lang-core 0.2.16) gives structural validity of 78.8% to 87.0% for Qwen3.8 27B, 85.8% for DeepSeek V4 Flash, 46.7% for Gemma 4 31B, 27.2% for Ministral 8B, 14.7% for Granite 4.1 8B, and 98.4% to 99.5% for hosted frontier models (plan section 06). Those numbers are for a much larger library and an older parser. ⚠ S4 measures the chosen model against our library.

## Monid

Sources: https://monid.ai/openapi.json (title "Monid API", version 0.1.0); https://monid.ai/docs/api-reference/runs/start-an-endpoint-run.md ; the older docs site https://docs.monid.ai (`/api/overview.html`, `/api/discover.html`, `/api/inspect.html`, `/api/run.html`, `/api/runs.html`, `/api/wallet.html`); https://monid.ai/tools/amazon.md and https://monid.ai/tools/ebay.md (both marked "Updated: Nov 24, 2026").

### Basics

| Item | Value |
|---|---|
| Base URL | `https://api.monid.ai` |
| Auth header | `Authorization: Bearer <key>`. A key starts with `monid_live_` |
| Where the key lives | In the `SecretStore` under the name `MONID_API_KEY`. Never in the web bundle, a log, a fixture or a receipt |
| Tracing header | `x-request-id` |
| Error body | `{ code, message, errorCode }`, sometimes with `hints`. `errorCode` is on every error. Treat an unknown value as the plain meaning of the HTTP status |
| What is billed | Discover and inspect are free. Only a run is billed, from one Monid balance |
| New account | Starts with 1 US dollar and needs no card. The event adds 10 US dollars for new accounts through a claim form (owner step HUMAN-3) |
| Rate limit | HTTP 429 with a `Retry-After` header in seconds, and `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`. ⚠ No numbers are published; S1 records the headers seen |

### Routes

| Route | Use | Notes |
|---|---|---|
| `POST /v1/discover/endpoints` | Search the catalog by meaning | Body key `q` (1 to 1,000 characters). Optional: `limit` (default 5), `category`, `minScore`, `includeUnavailable`, `readonly`. Returns ranked endpoint cards. Send `readonly: true` |
| `POST /v1/discover` | Old search route | **Deprecated.** Plan section 10 still shows it with `{ query, limit }`. Use `POST /v1/discover/endpoints` |
| `POST /v1/inspect` | Input schema and price of one endpoint | Body `{ provider, endpoint }`. 404 when the endpoint is not found; 410 when it is retired |
| `POST /v1/run` | Run one endpoint | See below |
| `GET /v1/runs` | List runs | Filter with `?tag=` |
| `GET /v1/runs/:runId` | Read or poll one run | |
| `GET /v1/wallet/balance` | Live balance | Fields `balance`, `held`, `topup`. `balance` is what can be spent. 503 while the wallet is being set up |

A keyless public catalog also exists (18 Dec research): `GET https://api.monid.ai/public/v1/endpoints?q=<text>&provider=<slug>`. ⚠ Not re-read on 19 December; S3 may use it for a free look-up of names.

Monid also offers an MCP server at `https://mcp.monid.ai/v1` (18 Dec research). Life OS does not use it.

### The inspect response: two public descriptions

| Source | Fields that describe the input |
|---|---|
| `monid.ai/openapi.json`, schema `InspectResponse` | `input` with `pathParams`, `queryParams`, `body` (each a JSON Schema) and `bodyType` (`json`, `form`, `multipart`). Also `provider`, `providerName`, `endpoint`, `description`, `summary`, `method`, `price`, `docUrl`, `notes`, `tags`, `categories`, `metrics`, `deprecation`, `hints` |
| `docs.monid.ai/api/inspect.html` | `inputSchema`, `notes`, and `usage` with `usage.api` (an example call as a string) |

⚠ The two do not agree, so the exact `input` keys of each endpoint are not confirmed. S1 calls inspect for real, saves the response under `fixtures/monid/recorded/`, copies the input shape from it (from `usage.api` when present, else from `input`), and writes decision `D-monid-input-shape`. M07 builds its requests from those recorded files only.

### The run request

```http
POST https://api.monid.ai/v1/run
Authorization: Bearer <MONID_API_KEY>
Content-Type: application/json
Idempotency-Key: <1 to 255 printable ASCII characters>

{
  "provider": "<provider slug>",
  "endpoint": "<endpoint path>",
  "input": { "queryParams": {}, "body": {}, "pathParams": {} },
  "maxCost": 0.002,
  "tag": "<optional label>"
}
```

| Field | Rule |
|---|---|
| `provider`, `endpoint` | Required |
| `input` | An object with `body`, `queryParams` and `pathParams`. All three are optional. No other key is allowed |
| `maxCost` | US dollars, at most 6 decimals. `0` allows only free runs. If the estimated cost is higher, the call fails with HTTP 400 and `errorCode` `MAX_COST_EXCEEDED`; nothing is saved or charged |
| `tag` | Optional. 1 to 128 printable ASCII characters, no `#` |
| `Idempotency-Key` header | 1 to 255 printable ASCII characters. Per workspace. Kept 7 days. A repeat with the same key returns the first response instead of a new run and a new charge. After a failed run, send a new key |
| `output` query parameter | `inline` (default), `omit`, `slice`, `link`. Only needed for very large outputs |

Three things to know:

1. `maxCost` is compared with the **estimate**. The OpenAPI text says metered and per-result endpoints are billed on actual use and can end above it. So the broker also compares the billed `cost.value` with the cap after the run and records both on the receipt row.
2. `maxCost` and `Idempotency-Key` are documented only in `openapi.json` and on the start-an-endpoint-run page. The older page `docs.monid.ai/api/run.html` does not show them. The organizer cookbook sends `maxCost` and no idempotency header. ⚠ S1 confirms both on a real run.
3. Idempotency errors: HTTP 409 `IDEMPOTENCY_KEY_IN_USE` means the first request is still starting, so repeat shortly with the same key. HTTP 422 `IDEMPOTENCY_KEY_REUSED` means the key was used with a different request, so send a new key.

### The run response

Fields of a finished run: `runId`, `provider`, `endpoint`, `tag`, `status`, `output`, `outputSizeBytes`, `providerResponse` (`httpStatus`, `error`), `price`, `cost`, `billing`, `resultCount`, `billedUnits`, `createdAt`, `completedAt`, `deprecation`, `hints`.

- **Cost.** Read `cost.value`, in US dollars; `cost.currency` is `"USD"`. This field is new. `billing` is deprecated and is planned for removal on or after 2027-03-22; its `reportedCost.value` is in millionths of a dollar. `cost` is not in the schema's required list, so M07 falls back to `price` only when `cost` is absent. `price` is the rate, not the bill.
- **Status.** One of `READY`, `RUNNING`, `STOPPING`, `COMPLETED`, `FAILED`, `BLOCKED`, `STOPPED`, `TIMED_OUT`. Always upper case. Compare case-sensitively.
- **`COMPLETED` does not mean success.** It means the provider answered, with any HTTP status. Always read `providerResponse.httpStatus`.
- **A blocked run** comes back with HTTP 200, `status` `BLOCKED`, a `reason` written for the user, and `controls`.
- **An accepted run** (HTTP 202) carries `runId`, `status` and `price`. Poll `GET /v1/runs/:runId`.

### Signals and what the broker returns

`LookupResult.status` values are from `02-TDD.md`. The mapping follows plan section 10 and `05-modules/M07-monid-client-and-broker.md`.

| Signal | Meaning | `LookupResult.status` | Charged |
|---|---|---|---|
| No key stored | Monid is not set up | `not_set_up`. No network call (T23) | No |
| HTTP 200, `COMPLETED`, provider 200 | Data is in `output` | `ok` | Yes; read `cost` |
| `COMPLETED`, provider 404 | The provider has no data. Monid passes on the provider's status with the same body | `no_result`. Try the next endpoint (T14) | Plan section 10 says no. ⚠ S1 and S2 record `cost` on such a run |
| HTTP 202, or `READY` / `RUNNING` | The run is asynchronous | Poll with back-off (T13) | When it completes |
| HTTP 200, `BLOCKED` | A workspace budget, a run cap or the wallet refused the run | `blocked_cap` (T15) | No |
| HTTP 400, `MAX_COST_EXCEEDED` | The estimate is above `maxCost` | `above_cost_cap` | No |
| HTTP 400, other | The input failed validation; `message` names the field | `failed`. The input shape is wrong; go back to S1 | No |
| HTTP 401 or 403 | The key is missing, invalid, expired, revoked or lacks the scope | `not_set_up` | No |
| HTTP 402 | The wallet balance is too low | `credit_used_up` | No |
| HTTP 408, `TIMED_OUT` | The run went over its time budget | `timeout_stale`. Keep the last value, marked stale | No |
| HTTP 410, `ENDPOINT_RETIRED` | The endpoint was retired; `deprecation` says why | `endpoint_retired`. Try the next endpoint | No |
| HTTP 429, `RATE_LIMITED` | Rate limited | Wait for `Retry-After`, retry once, then `rate_limited` (T15) | No |
| HTTP 502 | The provider returned 402: a problem with the provider's own account, not the wallet | `failed`. Try the next endpoint | No |
| `FAILED`, `STOPPED`, HTTP 500 | Infrastructure failure or a stopped run | `failed`. Keep the last dated value, marked stale | Read `cost` |

Notes on this table:

- `05-modules/M07-monid-client-and-broker.md` requires the next endpoint to be tried when one returns nothing. Trying the next endpoint on 410 and on 502 is a proposal in the same spirit.
- A second endpoint is never a way around a cap. `blocked_cap`, `above_cost_cap` and `credit_used_up` are shown to the owner as they are.
- The billed amount goes into the `billedCostUsd` field of the `OutboundCall` row.

### Lookup kinds, endpoints and listed prices

The lookup kinds are the `LookupKind` values in `02-TDD.md`. Endpoints are written as `provider /path`. Prices are listed prices for one unit, from the tools pages read on 19 December 2026, unless marked. The inspect result carries the full rate card.

| Lookup kind | First endpoint (rung F1) | Listed price | Alternates (rung F2) | State |
|---|---|---|---|---|
| `price` | `anyapi /amazon.search` | $0.00075 to $0.0021, varies by options | `serpapi /amazon/search` at $0.0150 per call (input `amazon_domain`); `litescrape /amazon/search` at $0.00015 per call (plan section 09 notes its upstream is alpha) | Names and prices confirmed on the page. ⚠ Input keys: S1 |
| `product_detail` | `anyapi /amazon.product` | Varies; no figure is shown on the page | `serpapi /amazon/product` at $0.0150 per call; `litescrape /amazon/product` at $0.00015 per call | ⚠ Price and input keys: S1, S3 |
| `product_offers` | `anyapi /amazon.offers` | $0.00085 to $0.0016, varies by options | None named in the plan. ⚠ S3 picks one | ⚠ Input keys: S3 |
| `shopping` | `anyapi /google_shopping.search` | ⚠ to confirm | `serpapi /google/shopping`; `litescrape /google/shopping` ($0.00015, 18 Dec research) | ⚠ Names, inputs and prices: S3 |
| `repair_shops` | ⚠ to confirm. The `litescrape` connector lists Google Maps, Google local, Google reviews and Yelp | ⚠ to confirm | ⚠ to confirm | ⚠ Everything: S3 |
| `trip_flights` | ⚠ to confirm. Monid has a travel category with flights pages, and a Google Flights actor on Apify that runs asynchronously (202, then poll) | ⚠ to confirm | ⚠ to confirm | ⚠ Everything: S3 |
| `trip_hotels` | ⚠ to confirm. The travel category has hotels pages | ⚠ to confirm | ⚠ to confirm | ⚠ Everything: S3 |
| `reviews` | `scrapecreators /reddit/search` and `scrapecreators /reddit/post-comments` | The organizer recipe caps each call at `maxCost` 0.002 | `anyapi /amazon.reviews` (varies; no figure shown); the Amazon page also lists `apify /axesso_data/amazon-reviews-scraper` at $0.00090 per result and `apify /web_wanderer/amazon-reviews-extractor` at $0.00002 plus $0.00070 per result | The Reddit call shape is known from the cookbook source. ⚠ The rest: S3 |
| `sold_listings` | `anyapi /ebay.sold_listings` | $0.0030 to $0.0135, varies by options | `anyapi /ebay.sold_listings_thin` (varies; no figure shown); `serpapi /ebay/search` at $0.0150 per call for active listings (input `ebay_domain`) | Name and price confirmed on the page. ⚠ Input keys: S2 |

Also on the eBay page: `anyapi /ebay.product_full` at $0.0012 to $0.0018 (one listing with its full item specifics).

Notes on this table:

- ⚠ Plan section 09 names `anyapi /ebay.accepted_offers`. It is **not** on the eBay tools page read on 19 December. That page lists `anyapi /ebay.sold_listings_thin`, which reports whether a Best Offer was accepted. S2 settles which one exists.
- The tools page describes `anyapi /amazon.search` as taking a search or category URL and returning up to 20 products, `anyapi /amazon.offers` as taking an ASIN or a product URL, and `anyapi /amazon.product` as taking a product URL. These are descriptions, not input schemas. ⚠ S1.
- Endpoints priced per result (the Apify actors) can end above `maxCost`. See "The run request", point 1.
- Every lookup kind has a third rung that needs no endpoint: the owner types the quote and its source. See `05-feasibility-and-gaps.md` section 3.

Guards from plan section 09:

- A model number is not a search field. Search by text, then match the model number in the result. Mark the match exact or possible.
- SerpApi and Litescrape results carry no currency key. Take the currency from the requested domain.
- Stock status comes only from the product endpoints.
- Shipping is not a separate number in the results.
- There is no Amazon price history endpoint. A watch builds its own history from its own checks.
- Text from reviews and posts is untrusted. It is shown as text and is never interpreted (T19).

### Rules for the client

- The key stays server-side. `maxCost` on every run, from the setting `MONID_MAX_COST`. An idempotency key on every run. Cache each result for one hour; a cached value keeps its first observation time.
- One `OutboundCall` row is written at the moment of each call.
- The `LookupBroker` sends only allow-listed fields for each lookup kind. No amount from a vault and no name leaves the device (T24, T25).
- Monid's terms forbid reselling its data as an API, and forbid using it for credit, insurance, employment or housing decisions (18 Dec research; plan section 10). Life OS uses public listings for the owner's own purchase decisions and resells nothing.

## Nebius

Sources, read 19 December 2026: https://docs.tokenfactory.nebius.com/quickstart.md and https://docs.tokenfactory.nebius.com/model-deprecations-december-2026.md . From the 18 Dec research: the legal quick guide and billing pages on the same site, and the OpenUI cookbook page https://www.openui.com/cookbooks/nebius-token-factory .

| Item | Value |
|---|---|
| API style | OpenAI-compatible chat completions |
| Base URL | `https://api.tokenfactory.nebius.com/v1/` |
| Chat path | `https://api.tokenfactory.nebius.com/v1/chat/completions` |
| Key name in the Nebius docs | `NEBIUS_API_KEY`, sent as `Authorization: Bearer <key>` |
| Models checked | `Qwen/Qwen3.8-27B` and `deepseek-ai/DeepSeek-V4.1-Flash-1017`. Both were active on 19 December and are not on the 21 December 2026 removal list |

How Life OS names these (from `02-TDD.md` sections 9 and 12): the hosted route reads the settings `OPENAI_BASE_URL` and `OPENAI_MODEL` and the secret `OPENAI_API_KEY`. For Nebius, the owner sets the base URL above, one of the two model IDs, and stores the Nebius key under `OPENAI_API_KEY`. The self-hosted route reads `LOCAL_MODEL_BASE_URL`, `LOCAL_MODEL_NAME` and `LOCAL_MODEL_API_KEY`.

Other facts:

- Models being removed from the serverless service on 21 December 2026 (18 Dec research). Do not choose them: `google/gemma-3-27b-it`, `MiniMaxAI/MiniMax-M3`, `NousResearch/Hermes-4-405B`, `nvidia/nemotron-3-super-120b-a12b`, `nvidia/Nemotron-3-Ultra-550b-a55b`, `nvidia/NVIDIA-Nemotron-3-Nano-30B-A3B`, `zai-org/GLM-5.2`. Requests to a removed model are not rerouted. The model ID is therefore a setting (`OPENAI_MODEL`), never a constant in code.
- Sign-up needs a bank card. ⚠ Whether the owner's card is accepted is not known; owner step HUMAN-5.
- Prompts are retained unless Zero Data Retention is switched on. The owner switches it on before the first call (HUMAN-5).
- ⚠ No official price per model was confirmed. The owner reads the price and decides a spend limit when choosing the endpoint (HUMAN-5).
- Rate limits are dynamic. ⚠ No fixed number is published.
- `response_format` support (`json_schema`, `json_object`) varies by model (18 Dec research). Life OS does not need it for screens: the reply is OpenUI Lang text.
- ⚠ S4 measures how often each candidate model returns a valid screen against our library. Decision `D-model` records the choice.
- Any OpenAI-compatible endpoint can take the place of Nebius. Local servers seen in the research: Ollama at `http://localhost:11434/v1`, LM Studio at `http://localhost:1234/v1`, and the llama.cpp server at `/v1/chat/completions`.

## Organizer cookbook

Source: https://github.com/thesysdev/burn-the-chat-cookbook . Two recipes: `monid/reddit-times` and `nebius/trip-planner`. Last commit 14 December 2026. No licence file was shown (18 Dec research), so read it as a reference and do not copy its code.

### `monid/reddit-times`

`package.json` pins:

| Package | Version |
|---|---|
| `@openuidev/lang-core` | 1.3.0 |
| `@openuidev/react-lang` | 1.3.0 |
| `@openuidev/cli` (dev) | 0.6.4 |
| `next` | 16.4.6 |
| `openai` | ^6.49.0 |
| `react`, `react-dom` | 19.2.4 |
| `zod` | ^4.3.6 |

- `"engines": { "node": ">=22.13.0" }`.
- Script: `"generate": "openui generate src/library.tsx --spec --out src/generated/spec.json"`. It runs before `dev` and before `build`.
- It does not use `@openuidev/react-ui`.
- Its pnpm settings allow the install script of `@openuidev/lang-core`.
- Environment names: `MONID_API_KEY`, `OPENAI_API_KEY`, `EDITION_ORIGIN`.

Its Monid call, in file `monid/reddit-times/src/monid.ts`. The shape below is rewritten, not copied:

```ts
// POST https://api.monid.ai/v1/run
// headers: Authorization: Bearer <MONID_API_KEY>, Content-Type: application/json
const body = {
  provider: "scrapecreators",
  endpoint: "/reddit/search",            // or "/reddit/post-comments"
  input: { queryParams: { /* see below */ } },
  maxCost: 0.002,
};
```

| What | Detail |
|---|---|
| `queryParams` for `/reddit/search` | `query`, `filter` (`"posts"` or `"comments"`), `sort` (`"relevance"`) |
| `queryParams` for `/reddit/post-comments` | `url`, `sort` (`"confidence"`) |
| Fields it reads | `result.providerResponse.httpStatus`, `result.status` (`"COMPLETED"`, `"BLOCKED"`), `result.errorCode === "MAX_COST_EXCEEDED"`, `result.output` |
| Errors it handles | 429 from Monid or the provider: rate limit. 404: the thread cannot be read. 402, `BLOCKED` or `MAX_COST_EXCEEDED`: credit, budget or cap |
| What it does not do | It sends no idempotency header. It does not read `cost` or `billing` |
| Cache | Public output only, for one hour, keyed by a hash of provider, tool and query. It never caches headers or the Monid envelope |

Patterns worth following: a small custom library (five components); the model picks items by index and the server checks each index; arithmetic is done locally in cents.

One part Life OS does not follow: the recipe ships saved programs and fictional sample text so that it runs with no keys. Life OS ships no saved programs and no sample text (rule 1 in `README.md`).

### `nebius/trip-planner`

- Default model `deepseek-ai/DeepSeek-V4.1-Flash-1017`.
- It pins older versions (18 Dec research): `@openuidev/react-lang` 1.0.0, `@openuidev/react-ui` 0.18.1, `@openuidev/cli` 0.5.2, `maplibre-gl` ^6.13.0.
- Maps are custom components built on `maplibre-gl`. OpenUI has no built-in map.
- The two recipes pin different OpenUI versions. Do not move code between them without checking the API.

## Devin

Source: https://docs.devin.ai , read 19 December 2026.

| Topic | Fact | What the pack does with it |
|---|---|---|
| `AGENTS.md` | Devin reads `AGENTS.md` from the project root. It includes the first 16 KiB (16,384 bytes) of each `AGENTS.md` file automatically. A longer file gets a truncation notice and can be read on demand | `AGENTS.md` stays under 16,384 bytes, with the critical rules at the top (`WORK-SPLIT.md` section 8) |
| Skills | Skill files live at `.agents/skills/<name>/SKILL.md` | Optional. Longer guidance can move there |
| Knowledge and Playbooks | Knowledge is deprecated. Playbooks are becoming Skills | The pack uses neither |
| Secrets | Repo secrets are set under Settings > Environment > Blueprints > Secrets. Secrets are not exported into every shell, so a script must not assume a variable is already set | The Devin lane needs no key. Its default test suite runs with no secret |
| Environment | Set up through blueprints, with `initialize`, `maintenance` and `knowledge` sections | M00 and the Devin bootstrap prompt describe the commands |
| Pull requests | Devin opens pull requests, answers pull request comments and reads CI through the GitHub App. It is under the same branch protections as a person | One module, one branch, one pull request |
| Merging its own pull request | ⚠ Not documented as supported and not documented as blocked. The docs describe people reviewing Devin's pull requests before merging | Both cases are covered: Devin runs `gh pr merge --squash --delete-branch`; if that fails it comments `READY TO MERGE` and the owner merges. Settled at the first Devin pull request (M01) |
| Upload | A folder upload attaches a zip. A file can be up to 75 MB | ⚠ No page says how Devin treats an uploaded zip. So M00 copies this pack into the repo at `docs/build-pack/`, and Devin reads it from the repo |
