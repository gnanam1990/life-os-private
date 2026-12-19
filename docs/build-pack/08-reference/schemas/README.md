# JSON Schemas

One JSON Schema (draft 2020-12, `additionalProperties: false` on every object) for each record and shared shape of `02-TDD.md`. There are 45 schemas and 45 examples. The four chat-thread schemas (`thread`, `message`, `thread-link`, `thread-event`) are generated from the zod exports in `packages/contracts` (docs/DECISIONS.md D-thread-contract).

Nothing here is app data. The files in `examples/` are automated test fixtures only (see `examples/README.md`).

## The schemas

### Records of the first case (02-TDD.md section 5.1)

`case`, `asset`, `evidence`, `quote`, `offer`, `repair-shop`, `envelope`, `trip-component`, `scenario`, `opinion`, `decision`, `watch`, `observation`, `outbound-call`

### Records of the whole product (section 5.2)

`vault`, `profile`, `workspace`, `membership`, `grant`, `source`, `ledger-entry`, `allocation`, `obligation`, `monitor`, `alert`, `episode`, `prediction`, `action`, `authorization`, `audit-entry`, `model-version`

### Chat thread (docs/design/CHAT-UI.md section 3)

`thread`, `message` (with its typed parts), `thread-link`, `thread-event`

### Shared shapes and interfaces

| File | Source | What it is |
|---|---|---|
| `money.json` | 5 | `{ amountMinor: integer, currency: ISO 4217 }` |
| `labeled-money.json` | 5 | `Labeled<Money>`: value or null, one of the five labels, optional `observedAt`, `evidenceId` |
| `case-description.json` | 7.4 | The only thing a model receives. Strict. No numeric type anywhere |
| `api-envelope.json` | 6 | `{ success, data, error, meta }` as a success or an error shape |
| `error.json` | 6.3 | The error object. The 13 codes |
| `lookup-result.json` | 4 | What the lookup broker returns |
| `ocr-reading.json` | 11 | What `POST /read` of the invoice worker returns |
| `backup-header.json` | 10.7 | Header of backup file version 1 |
| `connector-manifest.json` | 6.4 | What a connector declares |
| `settings.json` | 12 | Settings only. No secret and no fixed value |

## Rules

1. File names are kebab-case: `trip-component.json`, `outbound-call.json`.
2. IDs are a prefix, an underscore and a 26-character ULID (Crockford base 32, no `I`, `L`, `O`, `U`). Prefixes are those of section 5: `case_`, `asset_`, `ev_`, `quote_`, `offer_`, `shop_`, `comp_`, `scn_`, `dec_`, `watch_`, `obs_`, `call_`, `vault_`, `ws_`, `prof_`, `grant_`, `src_`, `led_`, `alloc_`, `obl_`, `ep_`, `pred_`, `act_`, `auth_`, `mon_`, `alert_`, `aud_`.
3. Money is `{ amountMinor, currency }`. No floating point. Times are ISO 8601 UTC with a `Z`. Dates without a time are `YYYY-MM-DD`.
4. Every record carries `vaultId`. A mutable record also has `revision` (starts at 1), `createdAt` and `updatedAt`. Records of the whole product also carry `workspaceId`. The exceptions are listed under "To confirm" below.
5. A field that may be absent in the source is typed `null` or left out of `required`. A field the source calls a Money is a `Money`, never a bare number.
6. `case-description.json` has no `number` or `integer` type at all, so no amount can pass it. Evidence text may not contain a currency symbol.
7. `settings.json` holds no secret. `MONID_API_KEY`, `OPENAI_API_KEY` and `LOCAL_MODEL_API_KEY` are not in it, and neither is the fixed `DO_NOT_TRACK`.
8. Every schema has an `$id` of the form `https://schemas.life-os.example/<name>.json`, and cross-file references (`money.json`, `labeled-money.json`, `error.json`) are relative to it. A loader must register all files before it validates.

## How module M01 uses them

M01 (Devin) builds `packages/contracts` as zod schemas. These files are its second source of truth, next to `02-TDD.md`.

| M01 step | Use of these files |
|---|---|
| Round-trip test | Every `examples/<schema>.example.json` parses against its zod schema and re-serialises unchanged |
| JSON Schema export | zod's JSON Schema export is compared with these files, field by field |
| `CaseDescription` property test | The zod schema rejects `amount`, `price`, `total`, `amountMinor` or any number under a money-like key, as this schema does |
| Envelope test | A success without `data` and an error without `error.code` both fail |

Where zod and these files disagree, M01 stops, decides in `docs/DECISIONS.md` which is right, and changes the other. After tag `contracts-v1`, a change follows the contract change rule of `WORK-SPLIT.md` section 5.

## To confirm

`02-TDD.md` fixes the field names of each record but not every type. These points are proposals in the schemas. The named module decides.

| Point | Decided by |
|---|---|
| Which records are mutable (carry `revision`, `createdAt`, `updatedAt`). Here: case, asset, evidence, quote, offer, envelope, trip-component, scenario, decision, watch, workspace, membership, grant, monitor, alert, episode, action, ledger-entry, obligation, model-version, prediction. Not: repair-shop, opinion, observation, outbound-call, vault, profile, source, allocation, authorization, audit-entry | M01 |
| `vault`, `profile` and `audit-entry` carry no `vaultId` (a vault is its own id, profiles live in `meta.db`, the audit row is exactly the fields of section 10.8) | M01, M33 |
| The spelling of action states (here snake case: `awaiting_approval`, `human_review`) and where the `handed_off` record sits | M01, M29 |
| `monitor.rule`, `monitor.state`, `alert.state` are plain strings | M23 |
| `workspace.fields` (custom workspaces only) is a list of names | M21, M26 |
| `model-version.id`, `model-version.testResults` forms | M31 |
| The `kdf` field names of the backup header | M33 |
| Model route defaults named for `GET /v1/settings` are not in `settings.json` because section 12 does not list them | M09 |
| `case-description` states for `watch` include `target_met` (from the example in section 7.4) | M11 |
