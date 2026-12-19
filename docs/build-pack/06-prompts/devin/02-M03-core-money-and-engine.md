# Prompt: M03 Money and the calculation engine (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M03, "Money and the calculation engine", and nothing else.

**Goal.** Build the deterministic arithmetic of the first case as pure functions with no I/O.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M03-core-money-and-engine.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §7 (engine)
5. `docs/build-pack/03-TEST-PLAN.md` §M03
6. `docs/build-pack/00-context/00-full-plan.md`, sections §08, §16.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M01 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m03-core-money-and-engine`
- You may edit only these paths:
  - `packages/core/src/money/**`, `packages/core/src/labels/**`, `packages/core/src/engine/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- Vectors A to F from plan §08 as a table test with exact expected numbers (T01, T02, T04, T06, T28).
- Property tests: different currencies always error; remaining equals free minus cost; no generated scenario removes a locked component (T05); an incomplete total is never ranked.
- A stale quote makes the repair option stale. An expired refund withdraws its scenario with a reason.

## 4. Implement

1. `Money`: integer minor units plus currency. `add`, `subtract`, `compare` return a `CURRENCY_MISMATCH` error for two currencies. No floating point. Rounding only in `formatMoney`.
2. `Labeled<T>` with the five labels. A total that includes a missing part is `incomplete`.
3. Formulas of plan §08: trip total, free, repair cost, replacement delivered, remaining, rule-of-thumb ratio (integer basis points), watch met.
4. States: fits, fits_tight, shortfall, incomplete, stale, with the owner-set tight margin (default 100.00 in the case currency).
5. Scenarios: every option combined with each optional component whose refund is still valid. A locked component is never removed.
6. `preview(inputs, overrides)` is pure. `undo` returns exactly the saved plan.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] 100% branch coverage of `money` and `engine`.
- [ ] A test greps the package for arithmetic on raw numbers named like amounts outside `money/`.
- [ ] The package imports nothing from Node and passes `check:isomorphic`.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M03 money type and calculation engine`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m03-core-money-and-engine`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M03 money type and calculation engine" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
