# M05 | Storage, vaults and migrations

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m05-store-and-migrations` |
| Depends on | M01 (Devin) |
| Unblocks | M09, M13, M16, M19, M21, M33 |
| Plan sections | §12, §29 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/03-M05-store-and-migrations.md` |

## Goal

Persist every record in one encrypted database per vault behind the promise-based `Db` port, with revisions and idempotent writes.

## Paths you own

Only these may be edited in this module.

- `packages/store/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §5 (data model), §10 (security)
- docs/DECISIONS.md `D-storage` (written by M02; if it is not there yet, build against the `Db` port and the plain test driver only)

## Tests to write first

Write these, run them and see them fail before implementing.

- A record written through vault A cannot be read through vault B.
- A stale revision is rejected. A repeated request ID returns the first result and writes nothing.
- A changed migration checksum aborts start-up.
- Close and reopen restores a case with its offers, scenarios and decision (T20 at storage level).
- With the encrypted driver: the wrong key fails to open the file.

## Steps

1. `Db` port usage only. Drivers live in `src/drivers/`: `node.ts` (the driver chosen in `D-storage`) and a `memory.ts` driver used only by tests. The mobile driver is added by M20.
2. One database per vault at `<DATA_DIR>/vaults/<vaultId>.db`, plus `meta.db` holding only the vault list, profiles and schema versions.
3. Forward-only numbered SQL migrations with a checksum table.
4. Repositories for the records of 02-TDD.md §5 with `findAll`, `findById`, `create`, `update`, `delete`. They return new objects and never mutate their input.
5. Every update takes `expectedRevision` and returns `CONFLICT_STALE_REVISION` on a mismatch. A request ID table makes a repeated write return the first result.
6. Attachments are stored as encrypted blobs with their own key and a content digest. Full-text search is scoped to one vault.

## Definition of done

- [ ] 80% line coverage or more.
- [ ] Application packages import the `Db` port, never a driver.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m05-store-and-migrations`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M05 vault storage, repositories and migrations" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
