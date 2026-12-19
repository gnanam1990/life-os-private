# Prompt: M09 Application core and the HTTP host (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M09, "Application core and the HTTP host", and nothing else.

**Goal.** Implement the service contract once as host-independent code, and expose it over HTTP for the browser and for tests.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M09-app-core-and-service-api.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §4 (ports), §6 (API contract)
5. `docs/build-pack/00-context/00-full-plan.md`, sections §13, §16.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M03 (Devin), M05 (Devin), M07 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m09-app-core-and-service-api`
- You may edit only these paths:
  - `packages/app-core/**`, `apps/service/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- Contract test for every route: valid request, validation error, stale revision conflict, unavailable source.
- Preview and decision make no broker call and no outside write.
- Restart: create a case, dispose the instance, create a new one on the same data folder; the case returns and no outside call repeats (T20).
- A repeated request ID returns the first result.
- Saving a key with a planted marker value leaves the marker in no log, no journal row, no request ID row and no response.
- The HTTP host listens on 127.0.0.1 only and rejects an origin outside the allow-list.

## 4. Implement

1. `createLifeOs(ports)` returns `handle(request)` where a request is `{ method, path, body, context }` and the response is the envelope. Routes of 02-TDD.md §6.1.
2. Every state change needs the expected revision and a request ID.
3. `POST /v1/cases/{id}/screen` calls the `ScreenGenerator` port. Without one it returns `{ fallback: true, reason: "generator_unavailable" }`.
4. `POST /v1/imports` calls the `OcrClient` port. Without one it returns `NOT_SET_UP` and typed entry still works.
5. `POST /v1/cases/{id}/preview` and `/decision` have no outside effect.
6. `PUT` and `DELETE /v1/connections/{service}` pass the typed key to the `SecretStore` port and keep nothing. The body of this route is never written to a log, the journal or the request ID table.
7. `apps/service`: Hono on Node, bound to 127.0.0.1 only, origin allow-list, per-install session token, server-sent events for `GET /v1/cases/{id}/events`. `src/main.ts` is the composition root.
8. A scope error never reveals whether another vault's record exists.

Notes:

- After this module, `apps/service/src/main.ts` is edited only in the integration modules M16 and M36.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] `@lifeos/app-core` passes `check:isomorphic`.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M09 application core and HTTP host for the first case`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m09-app-core-and-service-api`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M09 application core and HTTP host for the first case" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
