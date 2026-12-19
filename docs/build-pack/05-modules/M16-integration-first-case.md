# M16 | First case, end to end

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m16-integration-first-case` |
| Depends on | M03 (Devin), M05 (Devin), M06 (Claude), M07 (Devin), M09 (Devin), M10 (Claude), M11 (Devin), M12 (Claude), M13 (Devin), M14 (Claude) |
| Unblocks | M18, M20, M22 |
| Plan sections | §18, §34 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/09-M16-integration-first-case.md` |

## Goal

Wire both lanes together and prove the first case on real input, real lookups and real storage.

## Paths you own

Only these may be edited in this module.

- `apps/service/src/main.ts`, `apps/desktop/src/compose.ts`, `e2e/**`, `tools/outbound-inspect/**`, `README.md`, `docs/PROVEN.md`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/03-TEST-PLAN.md` §First case (T01 to T31)
- `docs/build-pack/07-demo-and-submission/demo-script.md`

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-8] Enter your own first case in the app: the real appliance, the real quote, the real envelope and trip. Nothing you enter is committed.

## Tests to write first

Write these, run them and see them fail before implementing.

- T01 to T31. Each has evidence in docs/PROVEN.md, or is listed as not passed with the reason.
- `test:live` for Monid passes with the owner's key.

## Steps

1. Wire the real ports in both composition roots. `pnpm dev` starts the HTTP host, the web app and the OCR worker; `pnpm desktop` starts the desktop app.
2. Playwright journeys for T01 to T31 on the real path: a capped live Monid run and the chosen model endpoint.
3. `tools/outbound-inspect`: a local proxy that records every outbound request while a planted marker amount and name sit in the case (T25).
4. Run the restart (T20), offline (T22), not-set-up (T23), private display (T26), widths and keyboard (T27) and no-sample (T31) checks.
5. README honesty section: what is proven, what is not, the trust assumptions, and "nothing in the shipped app is mocked".

## Definition of done

- [ ] No test is marked passed without evidence. Release blockers of plan §18 are checked and listed.
- [ ] Tag `first-case` after merge.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m16-integration-first-case`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "test: M16 first case end to end on the real path" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
