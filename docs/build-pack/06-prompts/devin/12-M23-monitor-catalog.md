# Prompt: M23 Monitor catalog (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M23, "Monitor catalog", and nothing else.

**Goal.** Add the eleven monitors beyond the price watch as rules on the scheduler, each with a clear trigger and a clear stop.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M23-monitor-catalog.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §7.5
5. `docs/build-pack/00-context/00-full-plan.md`, sections §26.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M13 (Devin), M19 (Devin), M21 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m23-monitor-catalog`
- You may edit only these paths:
  - `packages/monitors/src/rules/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- One table test per monitor for its trigger and its stop.
- W26 (an old import: the import date is shown and a new file is requested).
- A portfolio alert carries the source time and the thesis and exposes no order action (W21 data path).
- Ten items with two searches every six hours gives 80 searches a day in the estimate.

## 4. Implement

1. Rules for: charge mismatch, refund, renewal, receivables, household, trip, asset, factory, office, portfolio, other roles. Triggers, actions and stop conditions from plan §26.
2. File-freshness rule: a monitor that depends on imported files shows the date of the last import and asks for a new file once the import is older than the owner's interval. It never reports "all clear" from an old file.
3. Defaults: outside calls off, local alerts on, one alert per crossing, a cool-down, no amounts on the lock screen.
4. Going offline, losing authorisation, a changed price or an expired quote invalidates the approvals that depended on them.
5. Planned-spend estimate shown before a monitor is enabled.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] No monitor contains its own timer or its own network call.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M23 eleven monitors on the shared scheduler`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m23-monitor-catalog`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M23 eleven monitors on the shared scheduler" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
