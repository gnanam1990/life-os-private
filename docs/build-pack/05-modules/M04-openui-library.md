# M04 | OpenUI component library and validator

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m04-openui-library` |
| Depends on | M01 (Devin) |
| Unblocks | M06, M10 |
| Plan sections | §05, §06, §23 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/03-M04-openui-library.md` |

## Goal

Define the custom component library the model composes screens from, generate its prompt and spec, and build the validator that decides whether a generated program may be shown.

## Paths you own

Only these may be edited in this module.

- `packages/openui-lib/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/00-context/02-sponsor-docs-digest.md` §OpenUI
- `docs/build-pack/02-TDD.md` §8 (generated UI)
- `docs/build-pack/04-UIUX-SPEC.md` §5 (components)

## Tests to write first

Write these, run them and see them fail before implementing.

- T10: a reply that starts with a prose sentence still validates after filtering, or is rejected. It is never blank.
- T11: a reply cut off mid-line is rejected with a formatted error list.
- T12: an unknown component or an ID the server did not supply is rejected.
- Every example program parses with zero errors. The component name list equals the canonical list in 08-reference/module-index.md.
- An `Opinion` whose stance differs from the computed stance is rejected. A program containing `$640` or `640.00` as an argument is rejected.

## Steps

1. Pin `@openuidev/react-lang` 1.3.1, `@openuidev/lang-core` 1.3.1 and `@openuidev/cli` 0.6.6 exactly. Import zod from `zod/v4`.
2. `src/schemas.ts`: prop schemas with no React import. Core group: `Screen` (root), `OpinionColumns`, `Opinion`, `EvidenceChip`, `DecisionBar`, `Timeline`, `OpenQuestion`. Repair-or-replace group: `BudgetEnvelope`, `OfferCard`, `RepairShopCard`, `TripCostCard`, `TripMap`, `WatchCard`.
3. Rule for every component: the model writes IDs and labels, never amounts. A view loads its own figures by ID through a `DataClient` taken from React context.
4. `src/library.tsx`: `defineComponent` and `createLibrary({ root: "Screen", ... })`. Actions with `defineAction`: `decide`, `open_evidence`, `mark_opinion_not_useful`, `refresh_lookup`, `exclude_offer`. `ReceiptPanel` and the final confirmation are not in the library.
5. `pnpm openui:generate`: `openui generate src/library.tsx --spec --out src/generated/spec.json`, and the system prompt with `generateSystemPrompt` (tool calls off, bindings off; rules: program only, only IDs from the input, never amounts). Three examples, each parsed in a test.
6. `src/server.ts` (no React): `filterStatements(text)` keeps statement lines (`^\$?[A-Za-z_]\w*\s*=`) and their continuation lines; `validateProgram(text, allowedIds, expectedStances)` uses `createParser(spec, "Screen")`.
7. A program passes only if: statement count above zero, a root exists, no errors, nothing unresolved, every ID is in `allowedIds`, each `Opinion` stance equals the stance computed in code, and no argument looks like an amount.

## Definition of done

- [ ] The `server` entry passes `check:isomorphic`.
- [ ] docs/PROVEN.md records the exact OpenUI API names used (`createParser`, `toJSONSchema`, the `onAction` event shape) as read from the installed packages.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Notes

- OpenUI issue #1978 (prose before the program empties the reply) is open with no fix. `filterStatements` is the workaround and T10 is its test.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m04-openui-library`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M04 OpenUI component library, prompt and validator" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
