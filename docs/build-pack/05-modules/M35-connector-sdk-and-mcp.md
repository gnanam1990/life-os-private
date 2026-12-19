# M35 | Connector contract and local tool server

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m35-connector-sdk-and-mcp` |
| Depends on | M29 (Devin) |
| Unblocks | M36 |
| Plan sections | §28, §29 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/18-M35-connector-sdk-and-mcp.md` |

## Goal

Define how a provider connection is added safely, without adding any provider connection that was not researched.

## Paths you own

Only these may be edited in this module.

- `packages/connector-sdk/**`, `docs/connectors/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §6.4 (interfaces)

## Tests to write first

Write these, run them and see them fail before implementing.

- A manifest with an undeclared outgoing field fails. A replayed webhook is rejected.
- Tool discovery returns only allow-listed tools.

## Steps

1. A typed connector contract and a manifest: organisation, scopes, outgoing fields, stored fields, cost, how to revoke.
2. A conformance kit that every connector must pass: it rejects a connector that sends an undeclared field.
3. Webhook helpers: signature, timestamp and replay checks.
4. A local MCP server with narrow named tools (`search_offers`, `read_case_summary`), allow-listed by version.
5. `docs/connectors/CHECK-TEMPLATE.md`: the check a provider connection must pass before a module is written for it.

## Definition of done

- [ ] No provider connector ships in this module. Each one in plan §28 that reads "Not researched" stays on its file path until its own check and module exist.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m35-connector-sdk-and-mcp`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M35 connector contract, conformance kit and local tool server" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
