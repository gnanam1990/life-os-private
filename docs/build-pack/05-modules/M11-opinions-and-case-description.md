# M11 | Opinions and the case description

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m11-opinions-and-case-description` |
| Depends on | M03 (Devin) |
| Unblocks | M16, M31 |
| Plan sections | §06, §07 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/06-M11-opinions-and-case-description.md` |

## Goal

Compute the Mirror, Advisor and Challenger stances in code, and build the amount-free description that is the only thing a model receives.

## Paths you own

Only these may be edited in this module.

- `packages/core/src/opinions/**`, `packages/core/src/case-description/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §7.4 (opinions)
- `docs/build-pack/08-reference/schemas/case-description.json`

## Tests to write first

Write these, run them and see them fail before implementing.

- The worked example gives Advisor stance `repair`.
- A stale quote drops repair. With nothing left the stance is `wait` with the reason.
- The Challenger picks the missing delivery fee first. With nothing missing and no conflict it abstains.
- The Mirror abstains with no history (T18) and uses real decisions once the threshold is met, returning the count (T30).
- A deep scan of the builder output finds no number under a money-like key and no planted owner name.

## Steps

1. Advisor: rules 1 to 5 of plan §07.
2. Challenger: ranking 1 to 4 of plan §07. It uses only the missing list and stored evidence. It never invents a fee. An unverified concern is a question.
3. Mirror: retrieval over confirmed past decisions that match on type, urgency band and price-relative-to-budget band. Below `MIRROR_MIN_COMPARABLE` (owner setting, default 3) it returns `insufficient_history`. It returns the count it used.
4. Each opinion is built from its own inputs. No opinion reads another opinion.
5. `buildCaseDescription(case)`: states, IDs, labels, rating bands and review themes flagged untrusted. No amounts, names or account data.

## Definition of done

- [ ] 100% branch coverage of the Advisor rules.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m11-opinions-and-case-description`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M11 opinions and case description builder" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
