# Prompt: M34 Recovery screens and the vault review (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M34, "Recovery screens and the vault review", and nothing else.

**Goal.** Give the owner the lock, backup and restore controls on every device, and run the vault review that must pass before real family, finance or health records go in.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M34-recovery-and-vault-review.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §10
5. `docs/build-pack/03-TEST-PLAN.md` §Vault review
6. `docs/build-pack/00-context/00-full-plan.md`, sections §30, §31.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M14 (Claude), M20 (Claude), M33 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m34-recovery-and-vault-review`
- You may edit only these paths:
  - `apps/web/src/features/recovery/**`, `tools/vault-review/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W13 (private display, screen recording and exports show no secret, identifier, private link or inbox preview).
- W14 in the UI. W15 end to end.
- The vault review fails when any of its four checks fails.

## 4. Implement

1. Panic lock control, reachable from every screen.
2. Backup and restore flows. The recovery key is shown once. Restore runs into a new profile.
3. S16: move a vault from the desktop app to the phone app with the backup file, and back.
4. Private display hardening for exports, screenshots, file names and links.
5. `tools/vault-review`: for a named vault, check encryption at rest, grants and revocation, restore into a new profile, and a clean outbound inspection. Write the result to docs/PROVEN.md.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] The vault review has passed for Family, Finance and Health, or each is listed as not yet passed.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M34 recovery screens, device transfer and vault review`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m34-recovery-and-vault-review`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M34 recovery screens, device transfer and vault review" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
