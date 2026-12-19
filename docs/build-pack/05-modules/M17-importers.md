# M17 | File importers

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m17-importers` |
| Depends on | M01 (Devin) |
| Unblocks | M19 |
| Plan sections | §21, §27 A, §28 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/09-M17-importers.md` |

## Goal

Read the owner's own files in every workspace without any account: statements, receipts, mail files, calendars and registers.

## Paths you own

Only these may be edited in this module.

- `packages/importers/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §7.6 (importers)

## Tests to write first

Write these, run them and see them fail before implementing.

- W01 (the same invoice as a PDF and as a mail file: one asset, one obligation, two source references).
- W20 (calendar import keeps busy intervals only).
- W22 (the same statement twice: no duplicate entries).
- W25 (an identity number is masked).
- A malformed row is reported, never dropped silently. A reading with a stale time or the wrong unit is marked uncertain (W11 data path).

## Steps

1. Statement CSV with column-mapping profiles. The decimal separator, the currency and the debit direction are returned as fields the owner must confirm.
2. Statement PDF: text layer through format-specific parsers in a registry. A scan is passed to the `OcrClient` port.
3. Receipts and invoices (PDF, CSV). `.eml` (headers, text body, attachment list; no link is followed). `.ics` (busy blocks only: titles and attendees are dropped at parse time).
4. CSV registers: assets, stock, holdings, readings with time and unit, issued invoices.
5. De-duplication by content digest and by provider reference.
6. Secret and identity-number scan. Matches are masked before anything reaches a prompt, a log or an export.
7. Inputs arrive as bytes. No file-system call inside this package.

## Definition of done

- [ ] The package passes `check:isomorphic`. Test files are generated inside the tests.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Notes

- The owner's real statements never go to Devin. They are checked by the Claude lane in M36 (S10, S11).

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m17-importers`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M17 file importers and masking" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
