# Prompt: M17 File importers (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M17, "File importers", and nothing else.

**Goal.** Read the owner's own files in every workspace without any account: statements, receipts, mail files, calendars and registers.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M17-importers.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §7.6 (importers)
5. `docs/build-pack/00-context/00-full-plan.md`, sections §21, §27 A, §28.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M01 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m17-importers`
- You may edit only these paths:
  - `packages/importers/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W01 (the same invoice as a PDF and as a mail file: one asset, one obligation, two source references).
- W20 (calendar import keeps busy intervals only).
- W22 (the same statement twice: no duplicate entries).
- W25 (an identity number is masked).
- A malformed row is reported, never dropped silently. A reading with a stale time or the wrong unit is marked uncertain (W11 data path).

## 4. Implement

1. Statement CSV with column-mapping profiles. The decimal separator, the currency and the debit direction are returned as fields the owner must confirm.
2. Statement PDF: text layer through format-specific parsers in a registry. A scan is passed to the `OcrClient` port.
3. Receipts and invoices (PDF, CSV). `.eml` (headers, text body, attachment list; no link is followed). `.ics` (busy blocks only: titles and attendees are dropped at parse time).
4. CSV registers: assets, stock, holdings, readings with time and unit, issued invoices.
5. De-duplication by content digest and by provider reference.
6. Secret and identity-number scan. Matches are masked before anything reaches a prompt, a log or an export.
7. Inputs arrive as bytes. No file-system call inside this package.

Notes:

- The owner's real statements never go to Devin. They are checked by the Claude lane in M36 (S10, S11).

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] The package passes `check:isomorphic`. Test files are generated inside the tests.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M17 file importers and masking`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m17-importers`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M17 file importers and masking" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
