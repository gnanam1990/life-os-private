# Prompt: M15 Case templates and further calculations (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M15, "Case templates and further calculations", and nothing else.

**Goal.** Describe the seven case templates as data, and add the calculations the other workspaces need, under the same money rules.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M15-case-templates-and-calculations.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §7.2 and §7.3
5. `docs/build-pack/00-context/00-full-plan.md`, sections §22.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M03 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m15-case-templates-and-calculations`
- You may edit only these paths:
  - `packages/core/src/templates/**`, `packages/core/src/calc/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- One table test per formula, including: 5,000 due with 2,000 posted leaves 3,000 open; an unknown measurement gives `unknown_fit`; allocations cannot exceed their entry.
- A `buy_or_wait` case runs end to end using only its template and the shared engine (exit test of stage P3).
- Pending income and promised contributions never raise available cash (W16 at unit level).

## 4. Implement

1. Templates as typed data: repair_or_replace, buy_or_wait, renew_or_cancel, recover_money, book_or_hold, resolve_conflict, review_judgement. Each fixes required fields, options, the calculation and the end states.
2. The map from the seventeen workspaces to templates.
3. Calculations of plan §22: landed cost, open amount, available cash, runway, downtime cost (low, base, high), horizon comparison, subscription cost, running cost, contribution plan, exposure and result, fit check.
4. Cross-workspace invariants of plan §22.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] No template contains code; templates are data read by the engine.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M15 seven case templates and their calculations`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m15-case-templates-and-calculations`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M15 seven case templates and their calculations" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
