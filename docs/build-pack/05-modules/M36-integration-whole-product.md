# M36 | Whole product, end to end, on every platform

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m36-integration-whole-product` |
| Depends on | M24 (Claude), M26 (Claude), M28 (Claude), M30 (Claude), M32 (Claude), M34 (Claude), M35 (Devin), M37 (Devin) |
| Unblocks | None |
| Plan sections | §32, §34 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/19-M36-integration-whole-product.md` |

## Goal

Prove the whole product on real files and real lookups on each platform, and cut the release.

## Paths you own

Only these may be edited in this module.

- `apps/service/src/main.ts`, `apps/desktop/src/compose.ts`, `apps/mobile/src/compose.ts`, `e2e/**`, `README.md`, `docs/PROVEN.md`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/03-TEST-PLAN.md` §Whole product (W01 to W26) and §Release evidence

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-14] Provide your own files for S10 and S11: one statement PDF, one statement CSV, one `.eml`, one `.ics`. They stay on your machine.
- [HUMAN-15] Confirm each release blocker is clear before the tag.

## Tests to write first

Write these, run them and see them fail before implementing.

- W01 to W26. Each has evidence, or is listed as not passed with the reason.
- T01 to T31 pass again on the release build.

## Steps

1. Wire everything in the three composition roots.
2. Playwright journeys for W01 to W26 on the real path.
3. S10: compare every parsed statement row with the original. S11: import the real mail and calendar files.
4. Run the first-case journeys on each platform build: Windows, Linux, macOS, Android, iOS.
5. Collect the release evidence of plan §32 and check the release blockers.
6. Tag `v1.0.0` and let the release workflow of M37 build the installers.

## Definition of done

- [ ] The README states, per platform, what was run by a person, what was run in CI and what was only built.
- [ ] No release blocker is open.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m36-integration-whole-product`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "test: M36 whole product end to end and release" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
