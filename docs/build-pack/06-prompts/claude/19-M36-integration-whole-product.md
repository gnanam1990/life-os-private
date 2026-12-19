# Prompt: M36 Whole product, end to end, on every platform (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M36, "Whole product, end to end, on every platform", and nothing else.

**Goal.** Prove the whole product on real files and real lookups on each platform, and cut the release.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M36-integration-whole-product.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/03-TEST-PLAN.md` §Whole product (W01 to W26) and §Release evidence
5. `docs/build-pack/00-context/00-full-plan.md`, sections §32, §34.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M24 (Claude), M26 (Claude), M28 (Claude), M30 (Claude), M32 (Claude), M34 (Claude), M35 (Devin), M37 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m36-integration-whole-product`
- You may edit only these paths:
  - `apps/service/src/main.ts`, `apps/desktop/src/compose.ts`, `apps/mobile/src/compose.ts`, `e2e/**`, `README.md`, `docs/PROVEN.md`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-14] Provide your own files for S10 and S11: one statement PDF, one statement CSV, one `.eml`, one `.ics`. They stay on your machine.
- [HUMAN-15] Confirm each release blocker is clear before the tag.

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W01 to W26. Each has evidence, or is listed as not passed with the reason.
- T01 to T31 pass again on the release build.

## 5. Implement

1. Wire everything in the three composition roots.
2. Playwright journeys for W01 to W26 on the real path.
3. S10: compare every parsed statement row with the original. S11: import the real mail and calendar files.
4. Run the first-case journeys on each platform build: Windows, Linux, macOS, Android, iOS.
5. Collect the release evidence of plan §32 and check the release blockers.
6. Tag `v1.0.0` and let the release workflow of M37 build the installers.

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] The README states, per platform, what was run by a person, what was run in CI and what was only built.
- [ ] No release blocker is open.
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `test: M36 whole product end to end and release`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m36-integration-whole-product`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "test: M36 whole product end to end and release" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
