# Prompt: M26 Workspace screens: work, assets and the rest (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M26, "Workspace screens: work, assets and the rest", and nothing else.

**Goal.** Build the screens of the remaining eleven workspaces, the custom workspace set-up and the Vaults screen.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M26-workspace-screens-b.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/04-UIUX-SPEC.md` §7
5. `docs/build-pack/00-context/00-full-plan.md`, sections §21 (workspaces 1, 7, 8, 9, 10, 12 to 17), §27 B, D and E.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M22 (Claude), M27 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m26-workspace-screens-b`
- You may edit only these paths:
  - `apps/web/src/features/workspaces/{personal,office,startup,industry,trading,property,vehicles,health,education,events,developer}/**`, `apps/web/src/features/vaults/**`, `apps/web/src/features/workspace-setup/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W17 in the UI (a health screen triggers no generate call).
- W18 in the UI (nothing is granted by default).
- W21 in the UI (source time and thesis shown; no order control; no buy or sell text).
- W11 in the UI (a reading with a stale time or wrong unit is shown as uncertain).

## 4. Implement

1. One feature folder per workspace with the screens and actions of plan §21.
2. Health: fixed views only. No generated screen and no model call exists on any health route.
3. Trading: the Advisor column shows which of the owner's own written conditions are met, with the source time of each price. No buy or sell wording anywhere.
4. Industry: parts shortlist, quote request draft, downtime calculator, numeric fit check, service schedule, sign-off by a qualified person.
5. Workspace set-up: proposed schema, monitors, shared fields and retention; each grant is accepted or refused one at a time.
6. Vaults: each vault, its grants, connectors, last successful check and stored fields. Revoking shows which copies have already left the device.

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

Commit message: `feat: M26 screens for the remaining eleven workspaces`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m26-workspace-screens-b`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M26 screens for the remaining eleven workspaces" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
