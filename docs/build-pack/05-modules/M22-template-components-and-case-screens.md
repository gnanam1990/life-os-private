# M22 | Template components and case screens

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m22-template-components-and-case-screens` |
| Depends on | M15 (Devin), M16 (Claude) |
| Unblocks | M24, M26, M30 |
| Plan sections | §22, §23 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/12-M22-template-components-and-case-screens.md` |

## Goal

Extend the component library to all seven case templates and build the screens every workspace shares.

## Paths you own

Only these may be edited in this module.

- `packages/openui-lib/src/groups/**`, `apps/web/src/features/cases/**`, `apps/web/src/features/decisions/**`, `apps/web/src/features/planner/**`, `apps/web/src/features/assets/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/04-UIUX-SPEC.md` §5 and §6
- `docs/build-pack/02-TDD.md` §8

## Tests to write first

Write these, run them and see them fail before implementing.

- Every example program of every group parses with zero errors. Component names equal the canonical list.
- Cases counts exclude hidden workspaces (W08 in the UI).
- A locked planner day stays put when a generated suggestion tries to move it.
- A second case type (buy_or_wait) renders end to end.

## Steps

1. One extension per template with `library.extend`. Names from plan §23: `AssetCard`, `DowntimeCard`, `FitCheck`, `RenewalCard`, `CostTimeline`, `OfficialLink`, `LedgerMatch`, `OpenAmount`, `FollowUpDraft`, `ItineraryBoard`, `RefundTerms`, `ConflictCard`, `BusyBlocks`, `DiffSummary`, `Contradictions`, `ThesisCard`, `CashScenario`.
2. Each generation sees the core group and one extension. One generated prompt per group, with parsed examples.
3. Cases (fixed): filter by role and state. A case from a workspace the role cannot see is absent, including from counts.
4. Case (generated): timeline, alternatives, constraints, source chips, open questions. Correcting one field refreshes only what depends on it.
5. Decisions (fixed): first choice and final choice kept apart, outcome, "this was an exception", review date.
6. Planner (generated placement, coded contents): a locked day cannot be moved by a suggestion. Asset view (generated).

## Definition of done

- [ ] Each new view has its four states and passes axe.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m22-template-components-and-case-screens`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M22 component groups for seven templates and the case screens" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
