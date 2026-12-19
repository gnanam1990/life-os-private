# Prompt: M10 First case screens (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M10, "First case screens", and nothing else.

**Goal.** Build Capture, Compare, Plan impact, Opinions, Decide and Watchlist for the repair-or-replace case.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M10-first-case-screens.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/04-UIUX-SPEC.md` §6 (screens 2 to 7)
5. `docs/build-pack/02-TDD.md` §8
6. `docs/build-pack/00-context/00-full-plan.md`, sections §03, §04, §06.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M03 (Devin), M04 (Claude), M08 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m10-first-case-screens`
- You may edit only these paths:
  - `apps/web/src/features/first-case/**`, `packages/openui-lib/src/views/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- T03 (slider and toggle recalculate with no model call; undo restores the saved plan).
- T04, T05, T06, T07, T08, T09, T17, T18 at component level with contract-typed data.
- A failed parse shows the standard view. The screen is never blank.
- The Decide screen tree contains no `Renderer`.

## 4. Implement

1. Capture: file drop or camera, the read regions over the image, editable fields. Nothing downstream runs until the model number is confirmed. Typed entry is always available.
2. Compare: generated. `<Renderer>` with the library and an `onAction` allow-list. Controls: open source, exclude an offer, refresh a price, mark a different variant.
3. Plan impact: `BudgetEnvelope` with the price slider, the upgrade toggle, the trip-date lock and undo. Arithmetic comes from `@lifeos/core` in the page. No model call.
4. Opinions: three columns from the generated program. Each can abstain.
5. Decide: fixed, never inside a generated layout. Save, create a draft quote request (copy, or open in the owner's mail app), set the watch to pause, keep or stop.
6. Watchlist: only real observations are plotted. First day reads "tracking since today". A target met by editing the threshold is labelled a manual change.
7. `TripMap` with `maplibre-gl`. Tile requests are written to the receipt log.
8. Generation triggers of plan §06. Moving the slider or the toggle never triggers generation.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] Every screen has its empty, loading, error and success state from 04-UIUX-SPEC.md.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M10 first case screens`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m10-first-case-screens`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M10 first case screens" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
