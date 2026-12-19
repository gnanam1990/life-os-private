# Prompt: M32 Approval inbox, agent progress and voice question (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M32, "Approval inbox, agent progress and voice question", and nothing else.

**Goal.** Build the screens where the owner approves an exact action, follows progress, and asks one spoken question.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M32-approvals-progress-voice.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/04-UIUX-SPEC.md` §6 (Approval inbox, Agent progress, Voice question)
5. `docs/build-pack/00-context/00-full-plan.md`, sections §23, §27 F, §30.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M12 (Claude), M29 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m32-approvals-progress-voice`
- You may edit only these paths:
  - `apps/web/src/features/approvals/**`, `apps/web/src/features/progress/**`, `apps/web/src/features/voice/**`, `workers/ocr/speech/**`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-13] Speak the twenty questions of check S9 so recognition of amounts and dates can be measured.

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W06 in the UI (after a change the old approval cannot be used and the new preview is shown).
- W10 (an ambiguous spoken amount is confirmed; no approval is inferred from speech).
- The approval inbox tree contains no `Renderer`.
- The voice screen holds one question and one answer card, with no thread.

## 5. Implement

1. Approval inbox (fixed, never generated): recipient, item, quantity, amount, exact message, permissions, validity. Approve, reject, edit. An edit invalidates the approval.
2. Agent progress (fixed): step, owner, source, checked time, cost, blocked reason. Retry a safe read. No model scratch work.
3. Voice question: English only. Show the recognised question for confirmation, preview the document region, answer on one card with its source, read back any ambiguous amount or date. Audio is deleted unless the owner keeps it.
4. S9 chooses the speech engine on desktop; phones use the platform recogniser behind the `SpeechClient` port.

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] `D-speech` is recorded from S9.
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `feat: M32 approval inbox, agent progress and voice question`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m32-approvals-progress-voice`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M32 approval inbox, agent progress and voice question" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
