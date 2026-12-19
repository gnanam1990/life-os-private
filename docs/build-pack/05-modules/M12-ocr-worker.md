# M12 | Invoice reading worker

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m12-ocr-worker` |
| Depends on | M01 (Devin) |
| Unblocks | M16, M32 |
| Plan sections | §09 (6), §27 F of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/07-M12-ocr-worker.md` |

## Goal

Read an invoice on the device and return fields with their regions and confidence, so the owner confirms instead of typing.

## Paths you own

Only these may be edited in this module.

- `workers/ocr/**`, `packages/ocr-client/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §11 (workers)
- `docs/build-pack/00-context/05-feasibility-and-gaps.md` §3 (OCR ladder)

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-6] Pick one real invoice file for check S8. It stays on the machine and is never committed.

## Tests to write first

Write these, run them and see them fail before implementing.

- pytest: images generated inside the test (text rendered to an image) for model number, date and amount, including one blurred digit that must come back low-confidence (T09 data path).
- Client: worker down gives `NOT_SET_UP`; the app still accepts typed entry.
- The worker makes no outbound network request.

## Steps

1. Python worker with PaddleOCR PP-OCRv5, bound to 127.0.0.1. PDF text layer first; OCR only for scans and photos.
2. Output: brand, model number, purchase date, amount paid, each with page region and per-character confidence.
3. `@lifeos/ocr-client` implements the `OcrClient` port. A timeout or a missing worker returns `NOT_SET_UP`.
4. S8: run on the real invoice. Record per-field accuracy in docs/PROVEN.md without recording the invoice content.
5. Decide how the worker ships inside the desktop installers (00-context/05 §3) and write `D-ocr`.

## Definition of done

- [ ] `D-ocr` names the rung used. Pinned Python dependencies.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Notes

- Phones do not run this worker. M20 adds on-device text recognition behind the same `OcrClient` port.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m12-ocr-worker`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M12 local invoice reading worker and client" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
