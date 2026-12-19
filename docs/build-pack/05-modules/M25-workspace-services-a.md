# M25 | Workspace services: money and family

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m25-workspace-services-a` |
| Depends on | M15 (Devin), M19 (Devin), M21 (Devin), M23 (Devin) |
| Unblocks | M24, M27 |
| Plan sections | §21 (workspaces 2, 3, 4, 5, 11), §27 A and C of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/13-M25-workspace-services-a.md` |

## Goal

Provide the routes and rules behind the five household-money workspaces.

## Paths you own

Only these may be edited in this module.

- `packages/app-core/src/workspaces/shopping/**`, `.../subscriptions/**`, `.../finance/**`, `.../family/**`, `.../travel/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §6.2 and §7

## Tests to write first

Write these, run them and see them fail before implementing.

- A renewal found in an imported statement opens a case, and an attached provider confirmation closes it (exit test of stage P4).
- W04 and W22 through the API (stage P5).
- W12 and W16 through the API.
- A locked booking is never repriced.

## Steps

1. Case creation per template for each workspace, with its required fields and its "closes when" rule from plan §21.
2. Lookups each workspace may run, as broker allow-lists.
3. Subscriptions: find recurring rows in imported statements and open a renewal case.
4. Finance: the money-recovery procedure of plan §27 A, steps 1 to 6.
5. Family: goals, contributions, wishlist entries by members, visibility by role.
6. Travel: components with refund terms, quote validity, repricing only of permitted options, confirmed bookings protected.

## Definition of done

- [ ] Each workspace limit in plan §21 has a test.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m25-workspace-services-a`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M25 services for Shopping, Subscriptions, Finance, Family and Travel" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
