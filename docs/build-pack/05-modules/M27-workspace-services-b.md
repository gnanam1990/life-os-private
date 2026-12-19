# M27 | Workspace services: work, assets and the rest

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m27-workspace-services-b` |
| Depends on | M25 (Devin) |
| Unblocks | M26 |
| Plan sections | §21 (workspaces 1, 7, 8, 9, 10, 12 to 17), §27 B, D and E of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/14-M27-workspace-services-b.md` |

## Goal

Provide the routes and rules behind the remaining eleven workspaces.

## Paths you own

Only these may be edited in this module.

- `packages/app-core/src/workspaces/{personal,office,startup,industry,trading,property,vehicles,health,education,events,developer}/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §6.2 and §7

## Tests to write first

Write these, run them and see them fail before implementing.

- W11, W17 and W21 through the API.
- W20 through the API.
- Outstanding invoices are not counted as cash.

## Steps

1. Case creation, lookups and closure rules for each workspace, from plan §21.
2. Health: an isolated vault, model route `none` enforced here: a screen-generation request for a health case returns `MODEL_ROUTE_NONE`. Health episodes are never eligible for learning.
3. Trading: holdings from a read-only CSV, owner-set thresholds, thesis journal. No action type for an order exists in the contracts.
4. Industry: downtime low, base and high from the operator's daily figure; fit check; a sign-off record. No actuation path exists.
5. Startup: receivables, cash scenarios, runway with the period and its rows.
6. Office: imported mail and calendar files, reimbursement tracker, meeting conflicts.
7. Developer: read-only local repositories and explicit capture of a proposal before the owner's verdict, labelled manual.

## Definition of done

- [ ] Each workspace limit in plan §21 has a test.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m27-workspace-services-b`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M27 services for the remaining eleven workspaces" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
