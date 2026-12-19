# M15 | Case templates and further calculations

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m15-case-templates-and-calculations` |
| Depends on | M03 (Devin) |
| Unblocks | M22, M25 |
| Plan sections | §22 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/08-M15-case-templates-and-calculations.md` |

## Goal

Describe the seven case templates as data, and add the calculations the other workspaces need, under the same money rules.

## Paths you own

Only these may be edited in this module.

- `packages/core/src/templates/**`, `packages/core/src/calc/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §7.2 and §7.3

## Tests to write first

Write these, run them and see them fail before implementing.

- One table test per formula, including: 5,000 due with 2,000 posted leaves 3,000 open; an unknown measurement gives `unknown_fit`; allocations cannot exceed their entry.
- A `buy_or_wait` case runs end to end using only its template and the shared engine (exit test of stage P3).
- Pending income and promised contributions never raise available cash (W16 at unit level).

## Steps

1. Templates as typed data: repair_or_replace, buy_or_wait, renew_or_cancel, recover_money, book_or_hold, resolve_conflict, review_judgement. Each fixes required fields, options, the calculation and the end states.
2. The map from the seventeen workspaces to templates.
3. Calculations of plan §22: landed cost, open amount, available cash, runway, downtime cost (low, base, high), horizon comparison, subscription cost, running cost, contribution plan, exposure and result, fit check.
4. Cross-workspace invariants of plan §22.

## Definition of done

- [ ] No template contains code; templates are data read by the engine.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m15-case-templates-and-calculations`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M15 seven case templates and their calculations" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
