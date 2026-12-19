# Prompt: M06 Model client, routes and screen generation (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M06, "Model client, routes and screen generation", and nothing else.

**Goal.** Call any OpenAI-compatible model to compose a screen, validate the result, and fall back to the fixed view when it does not pass.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M06-model-layer.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §8 (generated UI), §9 (model calls)
5. `docs/build-pack/08-reference/schemas/case-description.json`
6. `docs/build-pack/00-context/00-full-plan.md`, sections §06, §07, §24.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M01 (Devin), M04 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m06-model-layer`
- You may edit only these paths:
  - `packages/model/**`, `tools/spikes/s4-model-validity.ts`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-5] Choose the model endpoint and put its key in `.env.local` yourself. If it is Nebius Token Factory, switch on Zero Data Retention before any call.

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- A case description carrying a planted marker amount cannot be built (schema), and a marker stored in case data never appears in the request body (T25 at unit level).
- T10, T11 and T12 through the whole pipeline against an in-test HTTP server.
- Endpoint unreachable gives `fallback` with reason `endpoint_unreachable`. No key gives `not_set_up` with no network call (T23).
- A case in a workspace with route `none` makes no request (W17 at unit level).
- The log line contains no case content.

## 5. Implement

1. Client over the `HttpClient` port: `OPENAI_BASE_URL`, `OPENAI_MODEL`, `OPENAI_API_KEY`, with a timeout. No vendor SDK.
2. Model routes enforced in code: `states_only`, `text_with_preview`, `local`, `none`. `assertRouteAllows(payload, route)` runs before every call.
3. `generateScreen({ caseDescription, group })`: build the messages from the generated system prompt and the case description, call, `filterStatements`, `validateProgram`, retry once with the formatted errors, otherwise return `{ fallback: true, reason }`.
4. Log only `{ model, promptRevision, passed, retries, ms }`. Never log a prompt or a reply.
5. Write one outbound-call row per model call through the receipt log: endpoint, and that the request carried no amounts.
6. S4: run `tools/spikes/s4-model-validity.ts`: about 10 case descriptions with 20 runs each. Record valid screens, retries and time per model option in docs/PROVEN.md and write decision `D-model`.

Notes:

- A hosted model is called "hosted" or "self-hosted" in every string, never "on-device".

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] `D-model` is recorded with the measured numbers. The plan's suggested pass mark (9 of 10 complete screens after one retry, within about 10 seconds) is reported as met or not met.
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `feat: M06 model client, model routes and screen generation`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m06-model-layer`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M06 model client, model routes and screen generation" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
