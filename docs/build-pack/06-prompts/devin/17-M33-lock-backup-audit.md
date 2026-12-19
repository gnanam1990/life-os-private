# Prompt: M33 Panic lock, backup, restore and the audit journal (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M33, "Panic lock, backup, restore and the audit journal", and nothing else.

**Goal.** Let the owner stop everything at once, move or recover a vault through an encrypted file, and keep an audit trail nobody can edit.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M33-lock-backup-audit.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §10
5. `docs/build-pack/00-context/00-full-plan.md`, sections §29, §30.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M05 (Devin), M21 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m33-lock-backup-audit`
- You may edit only these paths:
  - `packages/core/src/recovery/**`, `packages/core/src/audit/**`, `packages/app-core/src/routes/lock*`, `.../routes/backup*`, `.../routes/restore*`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W14 through the API.
- W15 through the API (empty install, encrypted restore, permissions correct, owners isolated).
- A backup without its key cannot be read. A changed journal entry breaks the chain and is detected.

## 4. Implement

1. `POST /v1/lock`: new grants, outside operations and learning stop. In-flight operations are journaled for later reconciliation. Restore needs local sign-in.
2. `POST /v1/backup` and `POST /v1/restore`: an encrypted backup file (AES-256-GCM through Web Crypto) whose key is not in the file. The same file restores on a desktop or a phone.
3. On restore, revocations are applied before any connector is enabled.
4. Audit journal: append-only, hash-chained. There is no delete or update method.
5. Error traces and exports are redacted.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] The backup format is documented in 02-TDD.md §10 terms and versioned.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M33 panic lock, encrypted backup and audit journal`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m33-lock-backup-audit`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M33 panic lock, encrypted backup and audit journal" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
