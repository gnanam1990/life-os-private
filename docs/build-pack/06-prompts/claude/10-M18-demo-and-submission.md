# Prompt: M18 Video and event entry (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M18, "Video and event entry", and nothing else.

**Goal.** Prepare the event entry from the working first case. The owner records, posts and submits.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M18-demo-and-submission.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/07-demo-and-submission/*` (all five files)
5. `docs/build-pack/00-context/01-hackathon-brief.md`
6. `docs/build-pack/00-context/00-full-plan.md`, sections §19, §33.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M16 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m18-demo-and-submission`
- You may edit only these paths:
  - `docs/submission/**`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-9] Record the video of the real app, upload it, publish the public post, and submit the form. The agent does none of these.
- [HUMAN-10] Tick "Best Use of Monid" only if a real Monid call is visible in the video.

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- A clean clone builds and starts with the README steps.
- Link check of every URL in the README and the post draft.

## 5. Implement

1. Dry run of the form fields against 07-demo-and-submission/submission-checklist.md.
2. Prepare the title (80 characters at most), the one line (30 to 400 characters), the repo link and the post text for the owner to review.
3. Check that the README setup steps work from a clean clone.
4. If the repo was created private, make it public only after the owner confirms what stays in it.

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] Every row of the submission checklist is ticked or marked as the owner's.
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `docs: M18 submission materials`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m18-demo-and-submission`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "docs: M18 submission materials" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
