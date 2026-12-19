# M34 | Recovery screens and the vault review

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m34-recovery-and-vault-review` |
| Depends on | M14 (Claude), M20 (Claude), M33 (Devin) |
| Unblocks | M36 |
| Plan sections | §30, §31 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/18-M34-recovery-and-vault-review.md` |

## Goal

Give the owner the lock, backup and restore controls on every device, and run the vault review that must pass before real family, finance or health records go in.

## Paths you own

Only these may be edited in this module.

- `apps/web/src/features/recovery/**`, `tools/vault-review/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §10
- `docs/build-pack/03-TEST-PLAN.md` §Vault review

## Tests to write first

Write these, run them and see them fail before implementing.

- W13 (private display, screen recording and exports show no secret, identifier, private link or inbox preview).
- W14 in the UI. W15 end to end.
- The vault review fails when any of its four checks fails.

## Steps

1. Panic lock control, reachable from every screen.
2. Backup and restore flows. The recovery key is shown once. Restore runs into a new profile.
3. S16: move a vault from the desktop app to the phone app with the backup file, and back.
4. Private display hardening for exports, screenshots, file names and links.
5. `tools/vault-review`: for a named vault, check encryption at rest, grants and revocation, restore into a new profile, and a clean outbound inspection. Write the result to docs/PROVEN.md.

## Definition of done

- [ ] The vault review has passed for Family, Finance and Health, or each is listed as not yet passed.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m34-recovery-and-vault-review`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M34 recovery screens, device transfer and vault review" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
