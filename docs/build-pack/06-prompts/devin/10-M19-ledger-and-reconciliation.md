# Prompt: M19 Ledger and reconciliation (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M19, "Ledger and reconciliation", and nothing else.

**Goal.** Match money that was promised against money that arrived, without double counting and without calling anything fraud.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M19-ledger-and-reconciliation.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §7.7 (ledger)
5. `docs/build-pack/00-context/00-full-plan.md`, sections §22, §27 A.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M05 (Devin), M17 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m19-ledger-and-reconciliation`
- You may edit only these paths:
  - `packages/core/src/ledger/**`, `packages/store/src/repos/ledger*`, `packages/store/migrations/*ledger*`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W04 (5,000 due, a 2,000 credit and a repeated bank row: exactly 3,000 open, no duplicate allocation).
- W05 (a reply arrives after a follow-up was queued: the draft is paused).
- W16 (a promised contribution does not raise available cash).
- A transfer between the owner's own accounts is not counted twice.

## 4. Implement

1. Ledger entries keep pending, posted, reversed and refunded apart.
2. Allocations: each credit is allocated once and allocations of an entry never exceed it.
3. Matching order: provider reference first, then amount, currency, time window and receipt. A similar charge is a candidate.
4. Merchant alias clean-up that keeps where each alias came from.
5. Closure states: verified, owner_reported, denied, withdrawn, unresolved. A matching amount alone cannot close a case.
6. Follow-up data: one follow-up, paused on any reply.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] 100% branch coverage of allocation and matching.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M19 ledger, allocations and reconciliation`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m19-ledger-and-reconciliation`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M19 ledger, allocations and reconciliation" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
