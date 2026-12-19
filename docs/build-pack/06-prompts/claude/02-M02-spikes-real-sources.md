# Prompt: M02 Real-source checks (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M02, "Real-source checks", and nothing else.

**Goal.** Turn the riskiest assumptions into facts with real calls and real machine tests, and hand the results to both lanes as recorded fixtures and written decisions.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M02-spikes-real-sources.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/00-context/02-sponsor-docs-digest.md`
5. `docs/build-pack/00-context/05-feasibility-and-gaps.md`
6. `docs/build-pack/00-context/00-full-plan.md`, sections §10, §34 (checks 1, 2, 3, 13, 16, 17).
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M00 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m02-spikes-real-sources`
- You may edit only these paths:
  - `tools/spikes/**`, `fixtures/monid/recorded/**`, `docs/PROVEN.md`, `docs/DECISIONS.md`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-3] Create the Monid account and key and put the key in `.env.local` yourself. The agent never types or prints a key. Decide whether to claim the event credit.
- [HUMAN-4] Name one real appliance model number to look up, and a spend cap for all checks in this module (suggested 0.25 USD).

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- A script test replays each recorded fixture through a schema check, so a broken fixture fails CI.
- A secret scan of `fixtures/` finds no key, token or personal name.

## 5. Implement

1. S1: inspect `anyapi /amazon.search` and `serpapi /amazon/search`, then one capped run of each for the model number on amazon.com. Record the input shape that worked (copy `usage.api`), the response fields, whether currency is present, `cost` and `price`, sync or 202, and latency.
2. S2: inspect and one capped run of `anyapi /ebay.sold_listings`.
3. S3 (free): inspect calls for Google Shopping, local search or maps, flights, hotels, Reddit, `anyapi /amazon.product`, `/amazon.offers` and `/amazon.reviews`. Use `POST /v1/discover/endpoints` (body key `q`), since `/v1/discover` is deprecated.
4. Save each real request and response under `fixtures/monid/recorded/<provider>__<endpoint>.{request,response}.json` with the key removed. These files are for automated tests only.
5. S6: on Windows, create an encrypted SQLite database with the candidate driver, reopen it with the key, and confirm it fails without the key. Store and read the key through the OS key store. Repeat in CI on Linux and macOS. Record the rung of the storage ladder that works (00-context/05 §3).
6. S7: a background process started at login raises a desktop notification with the window closed, on Windows. Record the mechanism.
7. Write the outcome of each check to docs/PROVEN.md and the decisions `D-storage`, `D-notify`, `D-monid-input-shape` to docs/DECISIONS.md.

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] S1, S2, S3, S6 and S7 each read "confirmed" or "replaced by the manual path or a lower rung", with evidence, in docs/PROVEN.md.
- [ ] Total spend is recorded and is under the cap from HUMAN-4.
- [ ] No recorded response is reachable from application code (scan:no-sample passes).
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `chore: M02 real-source checks and recorded fixtures`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m02-spikes-real-sources`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "chore: M02 real-source checks and recorded fixtures" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
