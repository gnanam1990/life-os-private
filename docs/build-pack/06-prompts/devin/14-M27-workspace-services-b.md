# Prompt: M27 Workspace services: work, assets and the rest (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M27, "Workspace services: work, assets and the rest", and nothing else.

**Goal.** Provide the routes and rules behind the remaining eleven workspaces.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M27-workspace-services-b.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §6.2 and §7
5. `docs/build-pack/00-context/00-full-plan.md`, sections §21 (workspaces 1, 7, 8, 9, 10, 12 to 17), §27 B, D and E.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M25 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m27-workspace-services-b`
- You may edit only these paths:
  - `packages/app-core/src/workspaces/{personal,office,startup,industry,trading,property,vehicles,health,education,events,developer}/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W11, W17 and W21 through the API.
- W20 through the API.
- Outstanding invoices are not counted as cash.

## 4. Implement

1. Case creation, lookups and closure rules for each workspace, from plan §21.
2. Health: an isolated vault, model route `none` enforced here: a screen-generation request for a health case returns `MODEL_ROUTE_NONE`. Health episodes are never eligible for learning.
3. Trading: holdings from a read-only CSV, owner-set thresholds, thesis journal. No action type for an order exists in the contracts.
4. Industry: downtime low, base and high from the operator's daily figure; fit check; a sign-off record. No actuation path exists.
5. Startup: receivables, cash scenarios, runway with the period and its rows.
6. Office: imported mail and calendar files, reimbursement tracker, meeting conflicts.
7. Developer: read-only local repositories and explicit capture of a proposal before the owner's verdict, labelled manual.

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

Commit message: `feat: M27 services for the remaining eleven workspaces`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m27-workspace-services-b`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M27 services for the remaining eleven workspaces" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
