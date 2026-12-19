# M03 | Money and the calculation engine

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m03-core-money-and-engine` |
| Depends on | M01 (Devin) |
| Unblocks | M09, M10, M11, M15, M16 |
| Plan sections | §08, §16 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/02-M03-core-money-and-engine.md` |

## Goal

Build the deterministic arithmetic of the first case as pure functions with no I/O.

## Paths you own

Only these may be edited in this module.

- `packages/core/src/money/**`, `packages/core/src/labels/**`, `packages/core/src/engine/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §7 (engine)
- `docs/build-pack/03-TEST-PLAN.md` §M03

## Tests to write first

Write these, run them and see them fail before implementing.

- Vectors A to F from plan §08 as a table test with exact expected numbers (T01, T02, T04, T06, T28).
- Property tests: different currencies always error; remaining equals free minus cost; no generated scenario removes a locked component (T05); an incomplete total is never ranked.
- A stale quote makes the repair option stale. An expired refund withdraws its scenario with a reason.

## Steps

1. `Money`: integer minor units plus currency. `add`, `subtract`, `compare` return a `CURRENCY_MISMATCH` error for two currencies. No floating point. Rounding only in `formatMoney`.
2. `Labeled<T>` with the five labels. A total that includes a missing part is `incomplete`.
3. Formulas of plan §08: trip total, free, repair cost, replacement delivered, remaining, rule-of-thumb ratio (integer basis points), watch met.
4. States: fits, fits_tight, shortfall, incomplete, stale, with the owner-set tight margin (default 100.00 in the case currency).
5. Scenarios: every option combined with each optional component whose refund is still valid. A locked component is never removed.
6. `preview(inputs, overrides)` is pure. `undo` returns exactly the saved plan.

## Definition of done

- [ ] 100% branch coverage of `money` and `engine`.
- [ ] A test greps the package for arithmetic on raw numbers named like amounts outside `money/`.
- [ ] The package imports nothing from Node and passes `check:isomorphic`.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m03-core-money-and-engine`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M03 money type and calculation engine" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
