# Prompt: M16 First case, end to end (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M16, "First case, end to end", and nothing else.

**Goal.** Wire both lanes together and prove the first case on real input, real lookups and real storage.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M16-integration-first-case.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/03-TEST-PLAN.md` §First case (T01 to T31)
5. `docs/build-pack/07-demo-and-submission/demo-script.md`
6. `docs/build-pack/00-context/00-full-plan.md`, sections §18, §34.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M03 (Devin), M05 (Devin), M06 (Claude), M07 (Devin), M09 (Devin), M10 (Claude), M11 (Devin), M12 (Claude), M13 (Devin), M14 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m16-integration-first-case`
- You may edit only these paths:
  - `apps/service/src/main.ts`, `apps/desktop/src/compose.ts`, `e2e/**`, `tools/outbound-inspect/**`, `README.md`, `docs/PROVEN.md`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-8] Enter your own first case in the app: the real appliance, the real quote, the real envelope and trip. Nothing you enter is committed.

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- T01 to T31. Each has evidence in docs/PROVEN.md, or is listed as not passed with the reason.
- `test:live` for Monid passes with the owner's key.

## 5. Implement

1. Wire the real ports in both composition roots. `pnpm dev` starts the HTTP host, the web app and the OCR worker; `pnpm desktop` starts the desktop app.
2. Playwright journeys for T01 to T31 on the real path: a capped live Monid run and the chosen model endpoint.
3. `tools/outbound-inspect`: a local proxy that records every outbound request while a planted marker amount and name sit in the case (T25).
4. Run the restart (T20), offline (T22), not-set-up (T23), private display (T26), widths and keyboard (T27) and no-sample (T31) checks.
5. README honesty section: what is proven, what is not, the trust assumptions, and "nothing in the shipped app is mocked".

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] No test is marked passed without evidence. Release blockers of plan §18 are checked and listed.
- [ ] Tag `first-case` after merge.
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `test: M16 first case end to end on the real path`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m16-integration-first-case`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "test: M16 first case end to end on the real path" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
