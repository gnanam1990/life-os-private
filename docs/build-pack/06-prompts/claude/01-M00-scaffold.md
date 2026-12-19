# Prompt: M00 Repo scaffold, CI and agent rules (Claude lane)

Paste everything below the line into a new Claude Code session opened in the folder where the pack was unzipped.

---

You are the Claude lane of the Life OS build. Build module M00, "Repo scaffold, CI and agent rules", and nothing else.

**Goal.** Create the GitHub repo, the pnpm monorepo skeleton, CI, the PR template, a protected main branch and the agent rule files, so both lanes start from the same base.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M00-scaffold.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §3 (repo tree), §12 (configuration), §14 (project records)
5. `docs/build-pack/08-reference/env.example`
6. `docs/build-pack/00-context/00-full-plan.md`, sections §15, §29.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- For this first module the pack is not in a repo yet. Read every `docs/build-pack/<path>` below as `<path>` in the folder where the pack was unzipped, and read `AGENTS.md` there too. Step 1 creates the repo; copy the whole pack into it at `docs/build-pack/` in this module's pull request.
- After step 1 has created the repo: `git switch -c m00-scaffold`
- You may edit only these paths:
  - This module only: root config, `.github/**`, `docs/**`, empty `packages/*`, `apps/*`, `workers/*`, `e2e/`, `tools/scan-no-sample.mjs`, `tools/check-isomorphic.mjs`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-1] Confirm the repo owner and name (`gnanam1990/life-os`), that it is public, and that `docs/build-pack/` (plan, PRD, design) may be public. If not, create it with `--private` and record in docs/DECISIONS.md that it becomes public in M18.
- [HUMAN-2] Install the Devin GitHub app on the repo and confirm Devin can push a branch and open a pull request.

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- One smoke test per package runs in CI.
- `scan:no-sample` self-test: a planted file in a temp folder is caught; a file under `fixtures/` is not.
- `check:isomorphic` self-test: a planted `node:fs` import in a temp entry fails the check.

## 5. Implement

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

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] The repo exists and the scaffold PR is merged with green CI.
- [ ] The whole pack is in the repo at `docs/build-pack/`.
- [ ] main is protected: a direct push is rejected.
- [ ] `AGENTS.md` and `CLAUDE.md` are at the repo root, and `AGENTS.md` is under 16,384 bytes (Devin reads only that much).
- [ ] HUMAN-2 is confirmed in docs/STATUS.md.
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `chore: M00 repo scaffold, CI and agent rules`

1. Work on the branch `m00-scaffold` in the repo that step 1 created. Do not commit to `main`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "chore: M00 repo scaffold, CI and agent rules" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
