# M18 | Video and event entry

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m18-demo-and-submission` |
| Depends on | M16 (Claude) |
| Unblocks | None |
| Plan sections | §19, §33 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/10-M18-demo-and-submission.md` |

## Goal

Prepare the event entry from the working first case. The owner records, posts and submits.

## Paths you own

Only these may be edited in this module.

- `docs/submission/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/07-demo-and-submission/*` (all five files)
- `docs/build-pack/00-context/01-hackathon-brief.md`

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-9] Record the video of the real app, upload it, publish the public post, and submit the form. The agent does none of these.
- [HUMAN-10] Tick "Best Use of Monid" only if a real Monid call is visible in the video.

## Tests to write first

Write these, run them and see them fail before implementing.

- A clean clone builds and starts with the README steps.
- Link check of every URL in the README and the post draft.

## Steps

1. Dry run of the form fields against 07-demo-and-submission/submission-checklist.md.
2. Prepare the title (80 characters at most), the one line (30 to 400 characters), the repo link and the post text for the owner to review.
3. Check that the README setup steps work from a clean clone.
4. If the repo was created private, make it public only after the owner confirms what stays in it.

## Definition of done

- [ ] Every row of the submission checklist is ticked or marked as the owner's.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m18-demo-and-submission`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "docs: M18 submission materials" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
