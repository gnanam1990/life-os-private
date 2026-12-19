# Prompt: M22 Template components and case screens (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M22, "Template components and case screens", and nothing else.

**Goal.** Extend the component library to all seven case templates and build the screens every workspace shares.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M22-template-components-and-case-screens.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/04-UIUX-SPEC.md` §5 and §6
5. `docs/build-pack/02-TDD.md` §8
6. `docs/build-pack/00-context/00-full-plan.md`, sections §22, §23.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M15 (Devin), M16 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m22-template-components-and-case-screens`
- You may edit only these paths:
  - `packages/openui-lib/src/groups/**`, `apps/web/src/features/cases/**`, `apps/web/src/features/decisions/**`, `apps/web/src/features/planner/**`, `apps/web/src/features/assets/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- Every example program of every group parses with zero errors. Component names equal the canonical list.
- Cases counts exclude hidden workspaces (W08 in the UI).
- A locked planner day stays put when a generated suggestion tries to move it.
- A second case type (buy_or_wait) renders end to end.

## 4. Implement

1. One extension per template with `library.extend`. Names from plan §23: `AssetCard`, `DowntimeCard`, `FitCheck`, `RenewalCard`, `CostTimeline`, `OfficialLink`, `LedgerMatch`, `OpenAmount`, `FollowUpDraft`, `ItineraryBoard`, `RefundTerms`, `ConflictCard`, `BusyBlocks`, `DiffSummary`, `Contradictions`, `ThesisCard`, `CashScenario`.
2. Each generation sees the core group and one extension. One generated prompt per group, with parsed examples.
3. Cases (fixed): filter by role and state. A case from a workspace the role cannot see is absent, including from counts.
4. Case (generated): timeline, alternatives, constraints, source chips, open questions. Correcting one field refreshes only what depends on it.
5. Decisions (fixed): first choice and final choice kept apart, outcome, "this was an exception", review date.
6. Planner (generated placement, coded contents): a locked day cannot be moved by a suggestion. Asset view (generated).

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] Each new view has its four states and passes axe.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M22 component groups for seven templates and the case screens`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m22-template-components-and-case-screens`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M22 component groups for seven templates and the case screens" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
