# Prompt: M28 Drafts, text preview and the local model route (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M28, "Drafts, text preview and the local model route", and nothing else.

**Goal.** Let the owner draft a reply, a reminder or a notice with a model only after seeing exactly what will be sent, and hand the result to their own app.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M28-drafts-and-text-preview.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §9
5. `docs/build-pack/00-context/00-full-plan.md`, sections §24, §27, §30.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M06 (Claude), M24 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m28-drafts-and-text-preview`
- You may edit only these paths:
  - `packages/model/src/drafts/**`, `apps/web/src/features/drafts/**`, `tools/spikes/s12-local-drafting.ts`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-12] Judge the ten drafts of check S12 (local model against hosted) and choose the default route for private text.

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- W23 (handed off, not sent; the case stays in Waiting).
- W24 (preview declined: a network spy sees no request; the editor works).
- W25 (an identity number is masked in the request).

## 5. Implement

1. `text_with_preview` route: the preview names the endpoint and shows the exact text. Declining sends nothing and the editor still works.
2. `local` route to `LOCAL_MODEL_BASE_URL`. S12 compares it with the hosted route on ten real replies.
3. Identity numbers and secrets are masked before any prompt.
4. Hand-off: copy, a `mailto:` link, or an exported `.eml` file. The case records "handed off", not "sent", and stays in Waiting.
5. Text that came from a message or a listing is untrusted and cannot change a recipient or a rule.

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] `D-private-text-route` is recorded from S12.
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `feat: M28 drafts with preview, hand-off and the local model route`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m28-drafts-and-text-preview`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M28 drafts with preview, hand-off and the local model route" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
