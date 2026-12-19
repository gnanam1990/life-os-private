# Prompt: M12 Invoice reading worker (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M12, "Invoice reading worker", and nothing else.

**Goal.** Read an invoice on the device and return fields with their regions and confidence, so the owner confirms instead of typing.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M12-ocr-worker.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §11 (workers)
5. `docs/build-pack/00-context/05-feasibility-and-gaps.md` §3 (OCR ladder)
6. `docs/build-pack/00-context/00-full-plan.md`, sections §09 (6), §27 F.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M01 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m12-ocr-worker`
- You may edit only these paths:
  - `workers/ocr/**`, `packages/ocr-client/**`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-6] Pick one real invoice file for check S8. It stays on the machine and is never committed.

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- pytest: images generated inside the test (text rendered to an image) for model number, date and amount, including one blurred digit that must come back low-confidence (T09 data path).
- Client: worker down gives `NOT_SET_UP`; the app still accepts typed entry.
- The worker makes no outbound network request.

## 5. Implement

1. Python worker with PaddleOCR PP-OCRv5, bound to 127.0.0.1. PDF text layer first; OCR only for scans and photos.
2. Output: brand, model number, purchase date, amount paid, each with page region and per-character confidence.
3. `@lifeos/ocr-client` implements the `OcrClient` port. A timeout or a missing worker returns `NOT_SET_UP`.
4. S8: run on the real invoice. Record per-field accuracy in docs/PROVEN.md without recording the invoice content.
5. Decide how the worker ships inside the desktop installers (00-context/05 §3) and write `D-ocr`.

Notes:

- Phones do not run this worker. M20 adds on-device text recognition behind the same `OcrClient` port.

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] `D-ocr` names the rung used. Pinned Python dependencies.
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `feat: M12 local invoice reading worker and client`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m12-ocr-worker`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M12 local invoice reading worker and client" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
