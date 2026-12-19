# M00 | Repo scaffold, CI and agent rules

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m00-scaffold` |
| Depends on | None |
| Unblocks | M01, M02 |
| Plan sections | §15, §29 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/01-M00-scaffold.md` |

## Goal

Create the GitHub repo, the pnpm monorepo skeleton, CI, the PR template, a protected main branch and the agent rule files, so both lanes start from the same base.

## Paths you own

Only these may be edited in this module.

- This module only: root config, `.github/**`, `docs/**`, empty `packages/*`, `apps/*`, `workers/*`, `e2e/`, `tools/scan-no-sample.mjs`, `tools/check-isomorphic.mjs`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §3 (repo tree), §12 (configuration), §14 (project records)
- `docs/build-pack/08-reference/env.example`

For this first module the pack is not in a repo yet. Read every `docs/build-pack/<path>` below as `<path>` in the folder where the pack was unzipped, and read `AGENTS.md` there too. Step 1 creates the repo; copy the whole pack into it at `docs/build-pack/` in this module's pull request.

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-1] Confirm the repo owner and name (`gnanam1990/life-os`), that it is public, and that `docs/build-pack/` (plan, PRD, design) may be public. If not, create it with `--private` and record in docs/DECISIONS.md that it becomes public in M18.
- [HUMAN-2] Install the Devin GitHub app on the repo and confirm Devin can push a branch and open a pull request.

## Tests to write first

Write these, run them and see them fail before implementing.

- One smoke test per package runs in CI.
- `scan:no-sample` self-test: a planted file in a temp folder is caught; a file under `fixtures/` is not.
- `check:isomorphic` self-test: a planted `node:fs` import in a temp entry fails the check.

## Steps

1. After HUMAN-1: `gh repo create gnanam1990/life-os --public --add-readme --clone`, then `git switch -c m00-scaffold`.
2. Node 22.13 or newer (`.nvmrc`), `corepack enable`, pnpm workspaces (`packages/*`, `apps/*`, `tools/*`). Set `DO_NOT_TRACK=1` in `.npmrc` and in CI before the first install.
3. Root scripts: `lint`, `typecheck`, `test`, `test:live`, `e2e`, `build`, `scan:no-sample`, `check:isomorphic`. TypeScript strict with `noUncheckedIndexedAccess`. ESLint, Prettier, Vitest workspace.
4. Create every workspace folder of the repo tree with `package.json` (`@lifeos/<name>`), `src/index.ts` and one smoke test. No logic yet.
5. ESLint `no-restricted-imports` for `node:*` and Node built-ins in the isomorphic packages (contracts, core, store outside `drivers/`, monid, importers, monitors, app-core, model, the `server` entry of openui-lib).
6. `tools/check-isomorphic.mjs`: bundle `@lifeos/app-core` with esbuild for `--platform=browser`; fail on any Node import.
7. `tools/scan-no-sample.mjs`: fail when case-like data (sample, mock, demo, lorem, placeholder, fake household, canned result) exists outside `**/__tests__/**`, `**/fixtures/**`, `e2e/**` and `docs/**`.
8. `.github/workflows/ci.yml` on pull_request and push to main. Job `ci` on ubuntu-latest: frozen install, lint, typecheck, test, build, scan:no-sample, check:isomorphic. Job `platform` on windows-latest and macos-latest: tests of `platform-desktop` only.
9. `.github/pull_request_template.md`: Module, Lane, What changed, Evidence, Definition of Done checklist, Paths touched, Contracts changed (yes or no), Handoff (Goal, Progress, Next, Status).
10. Copy the whole unzipped pack into the repo at `docs/build-pack/`, unchanged. Then copy `docs/build-pack/AGENTS.md` and `docs/build-pack/CLAUDE.md` to the repo root. Create `docs/DECISIONS.md`, `docs/PROVEN.md` and `docs/STATUS.md` with the headings in 02-TDD.md §14.
11. Root `README.md`: what the project is, how to install and run, and a section "What is proven" that says nothing is proven yet and that nothing in the shipped app is mocked. M16 and M36 fill it in.
12. After the scaffold pull request is merged (the `ci` check must have run once): protect main with pull request required, status check `ci` required, no direct push, linear history. Confirm by trying a direct push, which must be rejected.

## Definition of done

- [ ] The repo exists and the scaffold PR is merged with green CI.
- [ ] The whole pack is in the repo at `docs/build-pack/`.
- [ ] main is protected: a direct push is rejected.
- [ ] `AGENTS.md` and `CLAUDE.md` are at the repo root, and `AGENTS.md` is under 16,384 bytes (Devin reads only that much).
- [ ] HUMAN-2 is confirmed in docs/STATUS.md.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on the branch `m00-scaffold` in the repo that step 1 created. Do not commit to `main`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "chore: M00 repo scaffold, CI and agent rules" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
