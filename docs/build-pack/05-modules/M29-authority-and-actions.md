# M29 | Authority levels and the action state machine

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m29-authority-and-actions` |
| Depends on | M21 (Devin) |
| Unblocks | M32, M35 |
| Plan sections | §30 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/15-M29-authority-and-actions.md` |

## Goal

Decide in code what may happen without the owner, and track any external commitment from preparation to verified outcome.

## Paths you own

Only these may be edited in this module.

- `packages/core/src/policy/**`, `packages/core/src/actions/**`, `packages/app-core/src/routes/actions*`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §10 and §6.2

## Tests to write first

Write these, run them and see them fail before implementing.

- A transition table test: every legal transition works and every other is rejected.
- W06 (price, merchant, message or account changes after approval: the old approval fails).
- W07 (provider times out after accepting: Unknown, reconciled by reference, no duplicate).
- W14 (panic lock or grant expiry during work: further requests blocked, pending state isolated).

## Steps

1. Authority levels: observe, suggest, limited_delegation, external_commitment, restricted. No function takes model output as an authority input.
2. Restricted kinds (trades, transfers, legal signatures, medical decisions, machine control) have no executor and no action type.
3. The state machine of plan §30, exactly: Prepared, AwaitingApproval, Expired, Rejected, Authorized, Sending, Unknown, Verifying, HumanReview, Verified, OutcomeDue, Closed.
4. `prepare` returns an immutable preview with a hash and an expiry. `approve` checks approver, revision and target and issues a one-use authorisation. An edit invalidates the approval and shows before and after.
5. Hand-off: the action records `handed_off` and waits for evidence. In-app sending stays off for every connector until a Gate C record exists.
6. A timeout after sending saves `Unknown`, reconciles by reference, and otherwise moves to human review. A repeated click reuses the idempotency key.

## Definition of done

- [ ] 100% branch coverage of the state machine and the policy.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m29-authority-and-actions`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M29 authority policy and action state machine" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
