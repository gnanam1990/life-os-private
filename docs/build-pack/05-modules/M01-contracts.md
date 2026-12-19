# M01 | Shared contracts

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m01-contracts` |
| Depends on | M00 (Claude) |
| Unblocks | M03, M04, M05, M06, M07, M08, M12, M14, M17 |
| Plan sections | §12, §13, §29, §30 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/01-M01-contracts.md` |

## Goal

Put every shared type into `packages/contracts` as zod schemas and TypeScript port interfaces, so both lanes code against one source of truth.

## Paths you own

Only these may be edited in this module.

- `packages/contracts/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §4 (ports), §5 (data model), §6 (API contract)
- `docs/build-pack/08-reference/schemas/*.json`

## Tests to write first

Write these, run them and see them fail before implementing.

- Round trip: every example in `08-reference/schemas/examples/` parses and re-serialises unchanged.
- `CaseDescription` rejects an object that carries `amount`, `price`, `total`, `amountMinor` or any number under a money-like key (property test with fast-check).
- Envelope: a success response without `data` and an error response without `error.code` both fail.
- Every route in 02-TDD.md §6 has both a request and a response schema (a test walks the route table).

## Steps

1. Money (`amountMinor` integer, `currency` ISO 4217), the five labels (observed, owner_entered, estimated, missing, stale), branded string IDs (`case_`, `offer_`, `shop_`, `watch_`, `ev_`, `quote_`, `ws_`, `vault_`, `grant_`, `ep_`, `act_`).
2. One schema per record in 02-TDD.md §5. Enums: case states, option states, case templates (7), workspace templates (17), monitor kinds (12), opinion stances, model routes (4), authority levels (5), action states, roles (6).
3. API envelope `{ success, data, error, meta }`, the error codes of 02-TDD.md §6.3, and a request and response schema for every route in §6.
4. `CaseDescription` schema as a strict object with no numeric money field (the model input).
5. Port interfaces from 02-TDD.md §4: `Clock`, `Db`, `KeyProvider`, `SecretStore`, `HttpClient`, `Notifier`, `OcrClient`, `SpeechClient`, `ScreenGenerator`, `DraftWriter`, `LookupBroker`, `BackgroundTrigger`, `FileStore`, `Transport`. `Db` is promise-based so that desktop and mobile drivers both fit.
6. Export JSON Schema for every record with zod's JSON Schema export and compare with `docs/build-pack/08-reference/schemas/`.

## Definition of done

- [ ] zod is the only runtime dependency.
- [ ] After merge, tag `contracts-v1` and note it in docs/STATUS.md. Both lanes start from that tag.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Notes

- Later changes to this package follow the contract change rule in WORK-SPLIT.md §5: additive, in a dedicated `contracts/<change>` PR.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m01-contracts`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M01 shared contracts" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
