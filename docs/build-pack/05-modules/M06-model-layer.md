# M06 | Model client, routes and screen generation

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m06-model-layer` |
| Depends on | M01 (Devin), M04 (Claude) |
| Unblocks | M16, M28 |
| Plan sections | §06, §07, §24 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/04-M06-model-layer.md` |

## Goal

Call any OpenAI-compatible model to compose a screen, validate the result, and fall back to the fixed view when it does not pass.

## Paths you own

Only these may be edited in this module.

- `packages/model/**`, `tools/spikes/s4-model-validity.ts`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §8 (generated UI), §9 (model calls)
- `docs/build-pack/08-reference/schemas/case-description.json`

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-5] Choose the model endpoint and put its key in `.env.local` yourself. If it is Nebius Token Factory, switch on Zero Data Retention before any call.

## Tests to write first

Write these, run them and see them fail before implementing.

- A case description carrying a planted marker amount cannot be built (schema), and a marker stored in case data never appears in the request body (T25 at unit level).
- T10, T11 and T12 through the whole pipeline against an in-test HTTP server.
- Endpoint unreachable gives `fallback` with reason `endpoint_unreachable`. No key gives `not_set_up` with no network call (T23).
- A case in a workspace with route `none` makes no request (W17 at unit level).
- The log line contains no case content.

## Steps

1. Client over the `HttpClient` port: `OPENAI_BASE_URL`, `OPENAI_MODEL`, `OPENAI_API_KEY`, with a timeout. No vendor SDK.
2. Model routes enforced in code: `states_only`, `text_with_preview`, `local`, `none`. `assertRouteAllows(payload, route)` runs before every call.
3. `generateScreen({ caseDescription, group })`: build the messages from the generated system prompt and the case description, call, `filterStatements`, `validateProgram`, retry once with the formatted errors, otherwise return `{ fallback: true, reason }`.
4. Log only `{ model, promptRevision, passed, retries, ms }`. Never log a prompt or a reply.
5. Write one outbound-call row per model call through the receipt log: endpoint, and that the request carried no amounts.
6. S4: run `tools/spikes/s4-model-validity.ts`: about 10 case descriptions with 20 runs each. Record valid screens, retries and time per model option in docs/PROVEN.md and write decision `D-model`.

## Definition of done

- [ ] `D-model` is recorded with the measured numbers. The plan's suggested pass mark (9 of 10 complete screens after one retry, within about 10 seconds) is reported as met or not met.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Notes

- A hosted model is called "hosted" or "self-hosted" in every string, never "on-device".

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m06-model-layer`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M06 model client, model routes and screen generation" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
