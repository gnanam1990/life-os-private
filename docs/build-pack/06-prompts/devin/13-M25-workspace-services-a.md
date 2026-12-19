# Prompt: M25 Workspace services: money and family (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M25, "Workspace services: money and family", and nothing else.

**Goal.** Provide the routes and rules behind the five household-money workspaces.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M25-workspace-services-a.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §6.2 and §7
5. `docs/build-pack/00-context/00-full-plan.md`, sections §21 (workspaces 2, 3, 4, 5, 11), §27 A and C.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M15 (Devin), M19 (Devin), M21 (Devin), M23 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m25-workspace-services-a`
- You may edit only these paths:
  - `packages/app-core/src/workspaces/shopping/**`, `.../subscriptions/**`, `.../finance/**`, `.../family/**`, `.../travel/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- A renewal found in an imported statement opens a case, and an attached provider confirmation closes it (exit test of stage P4).
- W04 and W22 through the API (stage P5).
- W12 and W16 through the API.
- A locked booking is never repriced.

## 4. Implement

1. Case creation per template for each workspace, with its required fields and its "closes when" rule from plan §21.
2. Lookups each workspace may run, as broker allow-lists.
3. Subscriptions: find recurring rows in imported statements and open a renewal case.
4. Finance: the money-recovery procedure of plan §27 A, steps 1 to 6.
5. Family: goals, contributions, wishlist entries by members, visibility by role.
6. Travel: components with refund terms, quote validity, repricing only of permitted options, confirmed bookings protected.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] Each workspace limit in plan §21 has a test.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M25 services for Shopping, Subscriptions, Finance, Family and Travel`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m25-workspace-services-a`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M25 services for Shopping, Subscriptions, Finance, Family and Travel" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
