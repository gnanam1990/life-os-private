# Prompt: M04 OpenUI component library and validator (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M04, "OpenUI component library and validator", and nothing else.

**Goal.** Define the custom component library the model composes screens from, generate its prompt and spec, and build the validator that decides whether a generated program may be shown.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M04-openui-library.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/00-context/02-sponsor-docs-digest.md` §OpenUI
5. `docs/build-pack/02-TDD.md` §8 (generated UI)
6. `docs/build-pack/04-UIUX-SPEC.md` §5 (components)
7. `docs/build-pack/00-context/00-full-plan.md`, sections §05, §06, §23.
8. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M01 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m04-openui-library`
- You may edit only these paths:
  - `packages/openui-lib/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- T10: a reply that starts with a prose sentence still validates after filtering, or is rejected. It is never blank.
- T11: a reply cut off mid-line is rejected with a formatted error list.
- T12: an unknown component or an ID the server did not supply is rejected.
- Every example program parses with zero errors. The component name list equals the canonical list in 08-reference/module-index.md.
- An `Opinion` whose stance differs from the computed stance is rejected. A program containing `$640` or `640.00` as an argument is rejected.

## 4. Implement

1. Pin `@openuidev/react-lang` 1.3.1, `@openuidev/lang-core` 1.3.1 and `@openuidev/cli` 0.6.6 exactly. Import zod from `zod/v4`.
2. `src/schemas.ts`: prop schemas with no React import. Core group: `Screen` (root), `OpinionColumns`, `Opinion`, `EvidenceChip`, `DecisionBar`, `Timeline`, `OpenQuestion`. Repair-or-replace group: `BudgetEnvelope`, `OfferCard`, `RepairShopCard`, `TripCostCard`, `TripMap`, `WatchCard`.
3. Rule for every component: the model writes IDs and labels, never amounts. A view loads its own figures by ID through a `DataClient` taken from React context.
4. `src/library.tsx`: `defineComponent` and `createLibrary({ root: "Screen", ... })`. Actions with `defineAction`: `decide`, `open_evidence`, `mark_opinion_not_useful`, `refresh_lookup`, `exclude_offer`. `ReceiptPanel` and the final confirmation are not in the library.
5. `pnpm openui:generate`: `openui generate src/library.tsx --spec --out src/generated/spec.json`, and the system prompt with `generateSystemPrompt` (tool calls off, bindings off; rules: program only, only IDs from the input, never amounts). Three examples, each parsed in a test.
6. `src/server.ts` (no React): `filterStatements(text)` keeps statement lines (`^\$?[A-Za-z_]\w*\s*=`) and their continuation lines; `validateProgram(text, allowedIds, expectedStances)` uses `createParser(spec, "Screen")`.
7. A program passes only if: statement count above zero, a root exists, no errors, nothing unresolved, every ID is in `allowedIds`, each `Opinion` stance equals the stance computed in code, and no argument looks like an amount.

Notes:

- OpenUI issue #1978 (prose before the program empties the reply) is open with no fix. `filterStatements` is the workaround and T10 is its test.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] The `server` entry passes `check:isomorphic`.
- [ ] docs/PROVEN.md records the exact OpenUI API names used (`createParser`, `toJSONSchema`, the `onAction` event shape) as read from the installed packages.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M04 OpenUI component library, prompt and validator`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m04-openui-library`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M04 OpenUI component library, prompt and validator" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
