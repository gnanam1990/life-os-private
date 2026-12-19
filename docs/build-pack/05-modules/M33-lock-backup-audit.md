# M33 | Panic lock, backup, restore and the audit journal

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m33-lock-backup-audit` |
| Depends on | M05 (Devin), M21 (Devin) |
| Unblocks | M34 |
| Plan sections | §29, §30 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/17-M33-lock-backup-audit.md` |

## Goal

Let the owner stop everything at once, move or recover a vault through an encrypted file, and keep an audit trail nobody can edit.

## Paths you own

Only these may be edited in this module.

- `packages/core/src/recovery/**`, `packages/core/src/audit/**`, `packages/app-core/src/routes/lock*`, `.../routes/backup*`, `.../routes/restore*`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §10

## Tests to write first

Write these, run them and see them fail before implementing.

- W14 through the API.
- W15 through the API (empty install, encrypted restore, permissions correct, owners isolated).
- A backup without its key cannot be read. A changed journal entry breaks the chain and is detected.

## Steps

1. `POST /v1/lock`: new grants, outside operations and learning stop. In-flight operations are journaled for later reconciliation. Restore needs local sign-in.
2. `POST /v1/backup` and `POST /v1/restore`: an encrypted backup file (AES-256-GCM through Web Crypto) whose key is not in the file. The same file restores on a desktop or a phone.
3. On restore, revocations are applied before any connector is enabled.
4. Audit journal: append-only, hash-chained. There is no delete or update method.
5. Error traces and exports are redacted.

## Definition of done

- [ ] The backup format is documented in 02-TDD.md §10 terms and versioned.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m33-lock-backup-audit`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M33 panic lock, encrypted backup and audit journal" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
