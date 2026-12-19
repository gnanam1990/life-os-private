# Prompt: M24 Workspace screens: money and family (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M24, "Workspace screens: money and family", and nothing else.

**Goal.** Build the screens of the five workspaces that deal with household money and travel.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M24-workspace-screens-a.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/04-UIUX-SPEC.md` §7 (workspace screens)
5. `docs/build-pack/00-context/00-full-plan.md`, sections §21 (workspaces 2, 3, 4, 5, 11), §27 A and C.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M22 (Claude), M25 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m24-workspace-screens-a`
- You may edit only these paths:
  - `apps/web/src/features/workspaces/shopping/**`, `.../subscriptions/**`, `.../finance/**`, `.../family/**`, `.../travel/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W12 (travel dates edited after a household approval: only the changed commitments are invalidated, and the screen says which).
- W16 in the UI (promised money is shown apart and does not raise the available figure).
- W26 in the UI (old import: date shown, new file requested).
- Statement import cannot continue until the debit direction and currency are confirmed.

## 4. Implement

1. Shopping: compare offers, wait, watch, request a quote, open the merchant's own checkout in the browser.
2. Subscriptions: cost timeline, alternatives, reminder, the official cancellation link supplied by the owner.
3. Finance and recovery: statement import with column-mapping confirmation, evidence match, timeline, duplicate review, follow-up draft, reconciliation.
4. Family: needs against wants, contribution plan showing promised and received apart, per-person visibility, shopping shortlist.
5. Travel: map, draggable itinerary, budget split, leave request draft, cancellation checklist.
6. Every file-based monitor chip shows the date of its last import.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] Each screen has its four states, passes axe, and works at 375 px.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M24 screens for Shopping, Subscriptions, Finance, Family and Travel`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m24-workspace-screens-a`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M24 screens for Shopping, Subscriptions, Finance, Family and Travel" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
