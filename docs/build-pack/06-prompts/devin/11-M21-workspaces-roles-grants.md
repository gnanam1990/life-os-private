# Prompt: M21 Workspaces, roles and grants (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M21, "Workspaces, roles and grants", and nothing else.

**Goal.** Make each role of the owner a separate access boundary, and let facts cross only through an explicit grant.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M21-workspaces-roles-grants.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §10 (security), §6.2 (routes)
5. `docs/build-pack/00-context/00-full-plan.md`, sections §21, §24, §29.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M05 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m21-workspaces-roles-grants`
- You may edit only these paths:
  - `packages/core/src/access/**`, `packages/store/src/repos/access*`, `packages/store/migrations/*access*`, `packages/app-core/src/routes/workspaces*`, `packages/app-core/src/routes/grants*`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W08 (a family member asks for payroll, trading or private mail: denied before retrieval, nothing leaks through search, counts or notifications).
- W18 (a custom workspace starts empty; no grant without acceptance; generated text is never executed).
- W19 (revoking a grant invalidates and lists what was derived).
- W20 (the Office calendar shared with Family: busy intervals only).
- An expired grant behaves like no grant.

## 4. Implement

1. Create a workspace from one of the seventeen templates or as a custom workspace built from a fixed set of field types validated in code. It starts empty with nothing granted.
2. Local profiles with a sign-in on the device. Roles: Owner, Member, Approver, Operator, Viewer, Auditor, as a permission matrix.
3. Context broker: issues a short-lived context holding only the granted fields, for example one "available for the trip" amount with currency and expiry, or busy intervals.
4. Denial happens before retrieval and covers search, counts and notifications.
5. Grants name the source workspace, the target, one field, a purpose and an expiry. Revoking invalidates the plans and alerts derived from it and returns the list.
6. A family approval and a business approval are never combined. A child profile has no financial credentials and no provider actions.
7. Routes `POST /v1/workspaces`, `POST /v1/grants`, `DELETE /v1/grants/{id}`.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] Every repository read takes a scope argument; a test fails if one does not.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M21 workspaces, roles, grants and the context broker`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m21-workspaces-roles-grants`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M21 workspaces, roles, grants and the context broker" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
