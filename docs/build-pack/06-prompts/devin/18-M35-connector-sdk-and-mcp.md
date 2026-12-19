# Prompt: M35 Connector contract and local tool server (Devin lane)

Paste everything below the line into a new Devin session on the repo.

---

You are the Devin lane of the Life OS build. Build module M35, "Connector contract and local tool server", and nothing else.

**Goal.** Define how a provider connection is added safely, without adding any provider connection that was not researched.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M35-connector-sdk-and-mcp.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §6.4 (interfaces)
5. `docs/build-pack/00-context/00-full-plan.md`, sections §28, §29.
6. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M29 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m35-connector-sdk-and-mcp`
- You may edit only these paths:
  - `packages/connector-sdk/**`, `docs/connectors/**`

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- A manifest with an undeclared outgoing field fails. A replayed webhook is rejected.
- Tool discovery returns only allow-listed tools.

## 4. Implement

1. A typed connector contract and a manifest: organisation, scopes, outgoing fields, stored fields, cost, how to revoke.
2. A conformance kit that every connector must pass: it rejects a connector that sends an undeclared field.
3. Webhook helpers: signature, timestamp and replay checks.
4. A local MCP server with narrow named tools (`search_offers`, `read_case_summary`), allow-listed by version.
5. `docs/connectors/CHECK-TEMPLATE.md`: the check a provider connection must pass before a module is written for it.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] No provider connector ships in this module. Each one in plan §28 that reads "Not researched" stays on its file path until its own check and module exist.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M35 connector contract, conformance kit and local tool server`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m35-connector-sdk-and-mcp`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M35 connector contract, conformance kit and local tool server" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
