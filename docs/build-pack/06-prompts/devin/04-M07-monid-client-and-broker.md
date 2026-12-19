# Prompt: M07 Monid client, lookup broker and receipts (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M07, "Monid client, lookup broker and receipts", and nothing else.

**Goal.** Look up public listings through Monid with a cost cap on every run, and record every outside call at the moment it is made.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M07-monid-client-and-broker.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/00-context/02-sponsor-docs-digest.md` §Monid
5. `fixtures/monid/recorded/` (from M02)
6. `docs/build-pack/00-context/00-full-plan.md`, sections §09, §10, §14.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M01 (Devin), M02 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m07-monid-client-and-broker`
- You may edit only these paths:
  - `packages/monid/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- T13 (202 then polled to completion, one receipt row), T14 (provider 404: no result, next endpoint tried), T15 (429 or BLOCKED), T16 (same lookup twice quickly: one run), against an in-test HTTP server that replays the recorded fixtures.
- The broker rejects a request that carries a planted amount or name (T25).
- No key: `not_set_up` and no network call (T23).
- `test:live` suite, skipped without `MONID_API_KEY`: one free inspect and one capped run.

## 4. Implement

1. Typed client over the `HttpClient` port: `discoverEndpoints`, `inspect`, `run`, `getRun`, `walletBalance`. `maxCost` is a required parameter of `run`.
2. `Idempotency-Key` header on every run. Handle 409 `IDEMPOTENCY_KEY_IN_USE` and 422 `IDEMPOTENCY_KEY_REUSED`.
3. Poll `GET /v1/runs/:runId` with back-off on 202 or `RUNNING`. Map every signal of plan §10 to a domain result: `no_result`, `blocked_cap`, `above_cost_cap`, `not_set_up`, `credit_used_up`, `timeout_stale`, `rate_limited`, `endpoint_retired`, `failed`.
4. On 429 wait for `Retry-After`, then retry once. Read the billed amount from `cost.value` (US dollars); fall back to `price` only if `cost` is absent. `billing` is deprecated.
5. Cache each result for one hour. A cached value keeps its original observation time.
6. Endpoint ladder per lookup kind: when one endpoint returns nothing, try the next and record which one answered.
7. Normalisers to `Offer`, `RepairShop`, `TripQuote`, `ReviewTheme` and `SoldListing`. For endpoints that return no currency, take it from the requested domain. Mark a model-number match as exact or possible.
8. `LookupBroker`: each lookup kind has an allow-list of outgoing fields. Any other field is rejected before the call. One `OutboundCall` row is written at call time.
9. Text from reviews and posts is flagged untrusted and is never interpreted.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] 80% coverage or more. No secret is needed to run the default test suite.
- [ ] The input shape of each endpoint comes from the recorded request files, not from memory.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M07 Monid client, lookup broker and receipt log`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m07-monid-client-and-broker`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M07 Monid client, lookup broker and receipt log" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
