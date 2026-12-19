# Prompt: M11 Opinions and the case description (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M11, "Opinions and the case description", and nothing else.

**Goal.** Compute the Mirror, Advisor and Challenger stances in code, and build the amount-free description that is the only thing a model receives.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M11-opinions-and-case-description.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §7.4 (opinions)
5. `docs/build-pack/08-reference/schemas/case-description.json`
6. `docs/build-pack/00-context/00-full-plan.md`, sections §06, §07.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M03 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m11-opinions-and-case-description`
- You may edit only these paths:
  - `packages/core/src/opinions/**`, `packages/core/src/case-description/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- The worked example gives Advisor stance `repair`.
- A stale quote drops repair. With nothing left the stance is `wait` with the reason.
- The Challenger picks the missing delivery fee first. With nothing missing and no conflict it abstains.
- The Mirror abstains with no history (T18) and uses real decisions once the threshold is met, returning the count (T30).
- A deep scan of the builder output finds no number under a money-like key and no planted owner name.

## 4. Implement

1. Advisor: rules 1 to 5 of plan §07.
2. Challenger: ranking 1 to 4 of plan §07. It uses only the missing list and stored evidence. It never invents a fee. An unverified concern is a question.
3. Mirror: retrieval over confirmed past decisions that match on type, urgency band and price-relative-to-budget band. Below `MIRROR_MIN_COMPARABLE` (owner setting, default 3) it returns `insufficient_history`. It returns the count it used.
4. Each opinion is built from its own inputs. No opinion reads another opinion.
5. `buildCaseDescription(case)`: states, IDs, labels, rating bands and review themes flagged untrusted. No amounts, names or account data.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] 100% branch coverage of the Advisor rules.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M11 opinions and case description builder`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m11-opinions-and-case-description`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M11 opinions and case description builder" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
