# M31 | Learning engine

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m31-learning-engine` |
| Depends on | M11 (Devin), M21 (Devin) |
| Unblocks | M30 |
| Plan sections | §25, §31 (learning lane) of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/16-M31-learning-engine.md` |

## Goal

Record decisions as episodes under separate permissions and measure prediction against the owner's first choice without leakage.

## Paths you own

Only these may be edited in this module.

- `packages/core/src/learning/**`, `packages/app-core/src/routes/decisions*`, `.../routes/episodes*`, `.../routes/memory*`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §7.8 (learning)

## Tests to write first

Write these, run them and see them fail before implementing.

- W02 (revealed first or imported later: no sealed-fidelity credit).
- W03 (duplicate approvals raise raw counts but not the effective count).
- W09 (revoking a document used for learning).
- A leakage test: any path that reads the prediction before the first choice fails.

## Steps

1. The ten-step memory lifecycle of plan §25 as states. An episode keeps first intention, final choice, why it changed, expected result and observed outcome.
2. Permissions per use: retrieval, evaluation, training, export, action evidence.
3. Evaluation mode: commit a hash of the prediction before the Decide screen, reveal after the first choice. A skipped, late or leaked prediction is excluded and counted separately. A human action is never delayed.
4. Clusters with a definition frozen before evaluation; effective count; routine approvals kept apart from judgement.
5. Weekly scorecard metrics and the three baselines, on the same examples in time order.
6. The adapter stage is not built. The code holds only its gate check (400 eligible effective cases and a later held-out 100) and the versioning record.
7. Revoking an episode removes derived indexes, marks affected adapter records as tainted and returns a report.
8. Health data, credentials, children's records and identity documents are never eligible.

## Definition of done

- [ ] 100% branch coverage of eligibility and sealing.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m31-learning-engine`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M31 episodes, sealed predictions and the scorecard" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
