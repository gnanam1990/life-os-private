# Prompt: M30 Memory, evaluation mode and scorecard screens (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M30, "Memory, evaluation mode and scorecard screens", and nothing else.

**Goal.** Show the owner what the app remembers and how well it predicts, and let them correct or forget any of it.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M30-memory-and-learning-ui.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/04-UIUX-SPEC.md` §6 (Memory, Decisions)
5. `docs/build-pack/00-context/00-full-plan.md`, sections §25.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M22 (Claude), M31 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m30-memory-and-learning-ui`
- You may edit only these paths:
  - `apps/web/src/features/memory/**`, `apps/web/src/features/evaluation/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W02 in the UI (a prediction revealed first earns no credit, and the screen says so).
- Forgetting an episode removes it from the next Mirror result at once.
- The scorecard never shows a rate without its counts.

## 4. Implement

1. Memory: episode list, permission toggles per use, superseded facts, weekly review, "why this suggestion", correct, export, forget.
2. Evaluation mode: the sealed prediction is saved first, then Decide is shown, and the three opinions appear only after the first choice is saved.
3. Scorecard: every rate with raw count, effective count and interval. Under 30 effective sealed judgements in a family it reads "insufficient history". Abstentions are shown beside accuracy.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] Each screen has its four states and passes axe.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M30 memory screen, evaluation mode and weekly scorecard`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m30-memory-and-learning-ui`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M30 memory screen, evaluation mode and weekly scorecard" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
