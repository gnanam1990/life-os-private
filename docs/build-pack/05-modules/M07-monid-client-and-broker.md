# M07 | Monid client, lookup broker and receipts

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m07-monid-client-and-broker` |
| Depends on | M01 (Devin), M02 (Claude) |
| Unblocks | M09, M13, M16 |
| Plan sections | §09, §10, §14 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/04-M07-monid-client-and-broker.md` |

## Goal

Look up public listings through Monid with a cost cap on every run, and record every outside call at the moment it is made.

## Paths you own

Only these may be edited in this module.

- `packages/monid/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/00-context/02-sponsor-docs-digest.md` §Monid
- `fixtures/monid/recorded/` (from M02)

## Tests to write first

Write these, run them and see them fail before implementing.

- T13 (202 then polled to completion, one receipt row), T14 (provider 404: no result, next endpoint tried), T15 (429 or BLOCKED), T16 (same lookup twice quickly: one run), against an in-test HTTP server that replays the recorded fixtures.
- The broker rejects a request that carries a planted amount or name (T25).
- No key: `not_set_up` and no network call (T23).
- `test:live` suite, skipped without `MONID_API_KEY`: one free inspect and one capped run.

## Steps

1. Typed client over the `HttpClient` port: `discoverEndpoints`, `inspect`, `run`, `getRun`, `walletBalance`. `maxCost` is a required parameter of `run`.
2. `Idempotency-Key` header on every run. Handle 409 `IDEMPOTENCY_KEY_IN_USE` and 422 `IDEMPOTENCY_KEY_REUSED`.
3. Poll `GET /v1/runs/:runId` with back-off on 202 or `RUNNING`. Map every signal of plan §10 to a domain result: `no_result`, `blocked_cap`, `above_cost_cap`, `not_set_up`, `credit_used_up`, `timeout_stale`, `rate_limited`, `endpoint_retired`, `failed`.
4. On 429 wait for `Retry-After`, then retry once. Read the billed amount from `cost.value` (US dollars); fall back to `price` only if `cost` is absent. `billing` is deprecated.
5. Cache each result for one hour. A cached value keeps its original observation time.
6. Endpoint ladder per lookup kind: when one endpoint returns nothing, try the next and record which one answered.
7. Normalisers to `Offer`, `RepairShop`, `TripQuote`, `ReviewTheme` and `SoldListing`. For endpoints that return no currency, take it from the requested domain. Mark a model-number match as exact or possible.
8. `LookupBroker`: each lookup kind has an allow-list of outgoing fields. Any other field is rejected before the call. One `OutboundCall` row is written at call time.
9. Text from reviews and posts is flagged untrusted and is never interpreted.

## Definition of done

- [ ] 80% coverage or more. No secret is needed to run the default test suite.
- [ ] The input shape of each endpoint comes from the recorded request files, not from memory.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m07-monid-client-and-broker`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M07 Monid client, lookup broker and receipt log" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
