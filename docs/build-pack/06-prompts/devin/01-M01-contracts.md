# Prompt: M01 Shared contracts (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M01, "Shared contracts", and nothing else.

**Goal.** Put every shared type into `packages/contracts` as zod schemas and TypeScript port interfaces, so both lanes code against one source of truth.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M01-contracts.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §4 (ports), §5 (data model), §6 (API contract)
5. `docs/build-pack/08-reference/schemas/*.json`
6. `docs/build-pack/00-context/00-full-plan.md`, sections §12, §13, §29, §30.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M00 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m01-contracts`
- You may edit only these paths:
  - `packages/contracts/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- Round trip: every example in `08-reference/schemas/examples/` parses and re-serialises unchanged.
- `CaseDescription` rejects an object that carries `amount`, `price`, `total`, `amountMinor` or any number under a money-like key (property test with fast-check).
- Envelope: a success response without `data` and an error response without `error.code` both fail.
- Every route in 02-TDD.md §6 has both a request and a response schema (a test walks the route table).

## 4. Implement

1. Money (`amountMinor` integer, `currency` ISO 4217), the five labels (observed, owner_entered, estimated, missing, stale), branded string IDs (`case_`, `offer_`, `shop_`, `watch_`, `ev_`, `quote_`, `ws_`, `vault_`, `grant_`, `ep_`, `act_`).
2. One schema per record in 02-TDD.md §5. Enums: case states, option states, case templates (7), workspace templates (17), monitor kinds (12), opinion stances, model routes (4), authority levels (5), action states, roles (6).
3. API envelope `{ success, data, error, meta }`, the error codes of 02-TDD.md §6.3, and a request and response schema for every route in §6.
4. `CaseDescription` schema as a strict object with no numeric money field (the model input).
5. Port interfaces from 02-TDD.md §4: `Clock`, `Db`, `KeyProvider`, `SecretStore`, `HttpClient`, `Notifier`, `OcrClient`, `SpeechClient`, `ScreenGenerator`, `DraftWriter`, `LookupBroker`, `BackgroundTrigger`, `FileStore`, `Transport`. `Db` is promise-based so that desktop and mobile drivers both fit.
6. Export JSON Schema for every record with zod's JSON Schema export and compare with `docs/build-pack/08-reference/schemas/`.

Notes:

- Later changes to this package follow the contract change rule in WORK-SPLIT.md §5: additive, in a dedicated `contracts/<change>` PR.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] zod is the only runtime dependency.
- [ ] After merge, tag `contracts-v1` and note it in docs/STATUS.md. Both lanes start from that tag.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M01 shared contracts`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m01-contracts`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M01 shared contracts" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
