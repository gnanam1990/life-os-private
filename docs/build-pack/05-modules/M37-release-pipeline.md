# M37 | Release pipeline for every platform

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m37-release-pipeline` |
| Depends on | M14 (Claude), M20 (Claude) |
| Unblocks | M36 |
| Plan sections | §32 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/19-M37-release-pipeline.md` |

## Goal

Build every installer and app package from a tag, in CI, with checksums.

## Paths you own

Only these may be edited in this module.

- `.github/workflows/release.yml`, `tools/release/**`, `docs/RELEASING.md`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §13 (platforms)

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-16] Signing material is the owner's: a Windows code-signing certificate, an Apple developer account, an Android upload key. Add each as a repository secret yourself, or leave that platform unsigned.

## Tests to write first

Write these, run them and see them fail before implementing.

- A dry run on a pre-release tag builds every artifact the available secrets allow.
- The Linux install-and-start check passes in CI.
- The checksum file matches every artifact.

## Steps

1. Workflow on a `v*` tag with a matrix: Windows installer, Linux AppImage and deb, macOS dmg, Android bundle and APK, iOS archive.
2. Each job runs the unit tests, builds, and uploads the artifact with a SHA-256 checksum.
3. A job without its signing secret still builds and labels the artifact "unsigned".
4. Verify the Linux packages by installing them in the job and starting the app headless.
5. `docs/RELEASING.md`: how to cut a release and what each secret is for.

## Definition of done

- [ ] docs/PROVEN.md lists, per platform, whether the artifact was built, signed and started.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m37-release-pipeline`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "ci: M37 release pipeline for desktop and mobile builds" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
