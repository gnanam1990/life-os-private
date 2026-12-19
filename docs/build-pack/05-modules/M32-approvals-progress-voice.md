# M32 | Approval inbox, agent progress and voice question

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m32-approvals-progress-voice` |
| Depends on | M12 (Claude), M29 (Devin) |
| Unblocks | M36 |
| Plan sections | §23, §27 F, §30 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/17-M32-approvals-progress-voice.md` |

## Goal

Build the screens where the owner approves an exact action, follows progress, and asks one spoken question.

## Paths you own

Only these may be edited in this module.

- `apps/web/src/features/approvals/**`, `apps/web/src/features/progress/**`, `apps/web/src/features/voice/**`, `workers/ocr/speech/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/04-UIUX-SPEC.md` §6 (Approval inbox, Agent progress, Voice question)

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-13] Speak the twenty questions of check S9 so recognition of amounts and dates can be measured.

## Tests to write first

Write these, run them and see them fail before implementing.

- W06 in the UI (after a change the old approval cannot be used and the new preview is shown).
- W10 (an ambiguous spoken amount is confirmed; no approval is inferred from speech).
- The approval inbox tree contains no `Renderer`.
- The voice screen holds one question and one answer card, with no thread.

## Steps

1. Approval inbox (fixed, never generated): recipient, item, quantity, amount, exact message, permissions, validity. Approve, reject, edit. An edit invalidates the approval.
2. Agent progress (fixed): step, owner, source, checked time, cost, blocked reason. Retry a safe read. No model scratch work.
3. Voice question: English only. Show the recognised question for confirmation, preview the document region, answer on one card with its source, read back any ambiguous amount or date. Audio is deleted unless the owner keeps it.
4. S9 chooses the speech engine on desktop; phones use the platform recogniser behind the `SpeechClient` port.

## Definition of done

- [ ] `D-speech` is recorded from S9.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m32-approvals-progress-voice`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M32 approval inbox, agent progress and voice question" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
