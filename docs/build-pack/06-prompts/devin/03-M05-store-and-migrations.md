# Prompt: M05 Storage, vaults and migrations (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M05, "Storage, vaults and migrations", and nothing else.

**Goal.** Persist every record in one encrypted database per vault behind the promise-based `Db` port, with revisions and idempotent writes.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M05-store-and-migrations.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §5 (data model), §10 (security)
5. docs/DECISIONS.md `D-storage` (written by M02; if it is not there yet, build against the `Db` port and the plain test driver only)
6. `docs/build-pack/00-context/00-full-plan.md`, sections §12, §29.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M01 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m05-store-and-migrations`
- You may edit only these paths:
  - `packages/store/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- A record written through vault A cannot be read through vault B.
- A stale revision is rejected. A repeated request ID returns the first result and writes nothing.
- A changed migration checksum aborts start-up.
- Close and reopen restores a case with its offers, scenarios and decision (T20 at storage level).
- With the encrypted driver: the wrong key fails to open the file.

## 4. Implement

1. `Db` port usage only. Drivers live in `src/drivers/`: `node.ts` (the driver chosen in `D-storage`) and a `memory.ts` driver used only by tests. The mobile driver is added by M20.
2. One database per vault at `<DATA_DIR>/vaults/<vaultId>.db`, plus `meta.db` holding only the vault list, profiles and schema versions.
3. Forward-only numbered SQL migrations with a checksum table.
4. Repositories for the records of 02-TDD.md §5 with `findAll`, `findById`, `create`, `update`, `delete`. They return new objects and never mutate their input.
5. Every update takes `expectedRevision` and returns `CONFLICT_STALE_REVISION` on a mismatch. A request ID table makes a repeated write return the first result.
6. Attachments are stored as encrypted blobs with their own key and a content digest. Full-text search is scoped to one vault.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] 80% line coverage or more.
- [ ] Application packages import the `Db` port, never a driver.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M05 vault storage, repositories and migrations`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m05-store-and-migrations`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M05 vault storage, repositories and migrations" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
