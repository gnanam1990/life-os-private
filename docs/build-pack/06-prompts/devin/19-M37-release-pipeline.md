# Prompt: M37 Release pipeline for every platform (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M37, "Release pipeline for every platform", and nothing else.

**Goal.** Build every installer and app package from a tag, in CI, with checksums.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M37-release-pipeline.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §13 (platforms)
5. `docs/build-pack/00-context/00-full-plan.md`, sections §32.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M14 (Claude), M20 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m37-release-pipeline`
- You may edit only these paths:
  - `.github/workflows/release.yml`, `tools/release/**`, `docs/RELEASING.md`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-16] Signing material is the owner's: a Windows code-signing certificate, an Apple developer account, an Android upload key. Add each as a repository secret yourself, or leave that platform unsigned.

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- A dry run on a pre-release tag builds every artifact the available secrets allow.
- The Linux install-and-start check passes in CI.
- The checksum file matches every artifact.

## 5. Implement

1. Workflow on a `v*` tag with a matrix: Windows installer, Linux AppImage and deb, macOS dmg, Android bundle and APK, iOS archive.
2. Each job runs the unit tests, builds, and uploads the artifact with a SHA-256 checksum.
3. A job without its signing secret still builds and labels the artifact "unsigned".
4. Verify the Linux packages by installing them in the job and starting the app headless.
5. `docs/RELEASING.md`: how to cut a release and what each secret is for.

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] docs/PROVEN.md lists, per platform, whether the artifact was built, signed and started.
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `ci: M37 release pipeline for desktop and mobile builds`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m37-release-pipeline`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "ci: M37 release pipeline for desktop and mobile builds" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
