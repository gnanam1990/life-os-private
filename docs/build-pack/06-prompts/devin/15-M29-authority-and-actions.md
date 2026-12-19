# Prompt: M29 Authority levels and the action state machine (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M29, "Authority levels and the action state machine", and nothing else.

**Goal.** Decide in code what may happen without the owner, and track any external commitment from preparation to verified outcome.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M29-authority-and-actions.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §10 and §6.2
5. `docs/build-pack/00-context/00-full-plan.md`, sections §30.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M21 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m29-authority-and-actions`
- You may edit only these paths:
  - `packages/core/src/policy/**`, `packages/core/src/actions/**`, `packages/app-core/src/routes/actions*`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- A transition table test: every legal transition works and every other is rejected.
- W06 (price, merchant, message or account changes after approval: the old approval fails).
- W07 (provider times out after accepting: Unknown, reconciled by reference, no duplicate).
- W14 (panic lock or grant expiry during work: further requests blocked, pending state isolated).

## 4. Implement

1. Authority levels: observe, suggest, limited_delegation, external_commitment, restricted. No function takes model output as an authority input.
2. Restricted kinds (trades, transfers, legal signatures, medical decisions, machine control) have no executor and no action type.
3. The state machine of plan §30, exactly: Prepared, AwaitingApproval, Expired, Rejected, Authorized, Sending, Unknown, Verifying, HumanReview, Verified, OutcomeDue, Closed.
4. `prepare` returns an immutable preview with a hash and an expiry. `approve` checks approver, revision and target and issues a one-use authorisation. An edit invalidates the approval and shows before and after.
5. Hand-off: the action records `handed_off` and waits for evidence. In-app sending stays off for every connector until a Gate C record exists.
6. A timeout after sending saves `Unknown`, reconciles by reference, and otherwise moves to human review. A repeated click reuses the idempotency key.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] 100% branch coverage of the state machine and the policy.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M29 authority policy and action state machine`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m29-authority-and-actions`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M29 authority policy and action state machine" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
