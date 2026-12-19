# M30 | Memory, evaluation mode and scorecard screens

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m30-memory-and-learning-ui` |
| Depends on | M22 (Claude), M31 (Devin) |
| Unblocks | M36 |
| Plan sections | §25 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/16-M30-memory-and-learning-ui.md` |

## Goal

Show the owner what the app remembers and how well it predicts, and let them correct or forget any of it.

## Paths you own

Only these may be edited in this module.

- `apps/web/src/features/memory/**`, `apps/web/src/features/evaluation/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/04-UIUX-SPEC.md` §6 (Memory, Decisions)

## Tests to write first

Write these, run them and see them fail before implementing.

- W02 in the UI (a prediction revealed first earns no credit, and the screen says so).
- Forgetting an episode removes it from the next Mirror result at once.
- The scorecard never shows a rate without its counts.

## Steps

1. Memory: episode list, permission toggles per use, superseded facts, weekly review, "why this suggestion", correct, export, forget.
2. Evaluation mode: the sealed prediction is saved first, then Decide is shown, and the three opinions appear only after the first choice is saved.
3. Scorecard: every rate with raw count, effective count and interval. Under 30 effective sealed judgements in a family it reads "insufficient history". Abstentions are shown beside accuracy.

## Definition of done

- [ ] Each screen has its four states and passes axe.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m30-memory-and-learning-ui`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M30 memory screen, evaluation mode and weekly scorecard" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
