# M21 | Workspaces, roles and grants

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m21-workspaces-roles-grants` |
| Depends on | M05 (Devin) |
| Unblocks | M23, M25, M29, M31, M33 |
| Plan sections | §21, §24, §29 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/11-M21-workspaces-roles-grants.md` |

## Goal

Make each role of the owner a separate access boundary, and let facts cross only through an explicit grant.

## Paths you own

Only these may be edited in this module.

- `packages/core/src/access/**`, `packages/store/src/repos/access*`, `packages/store/migrations/*access*`, `packages/app-core/src/routes/workspaces*`, `packages/app-core/src/routes/grants*`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §10 (security), §6.2 (routes)

## Tests to write first

Write these, run them and see them fail before implementing.

- W08 (a family member asks for payroll, trading or private mail: denied before retrieval, nothing leaks through search, counts or notifications).
- W18 (a custom workspace starts empty; no grant without acceptance; generated text is never executed).
- W19 (revoking a grant invalidates and lists what was derived).
- W20 (the Office calendar shared with Family: busy intervals only).
- An expired grant behaves like no grant.

## Steps

1. Create a workspace from one of the seventeen templates or as a custom workspace built from a fixed set of field types validated in code. It starts empty with nothing granted.
2. Local profiles with a sign-in on the device. Roles: Owner, Member, Approver, Operator, Viewer, Auditor, as a permission matrix.
3. Context broker: issues a short-lived context holding only the granted fields, for example one "available for the trip" amount with currency and expiry, or busy intervals.
4. Denial happens before retrieval and covers search, counts and notifications.
5. Grants name the source workspace, the target, one field, a purpose and an expiry. Revoking invalidates the plans and alerts derived from it and returns the list.
6. A family approval and a business approval are never combined. A child profile has no financial credentials and no provider actions.
7. Routes `POST /v1/workspaces`, `POST /v1/grants`, `DELETE /v1/grants/{id}`.

## Definition of done

- [ ] Every repository read takes a scope argument; a test fails if one does not.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m21-workspaces-roles-grants`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M21 workspaces, roles, grants and the context broker" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
