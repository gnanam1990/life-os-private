# M02 | Real-source checks

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m02-spikes-real-sources` |
| Depends on | M00 (Claude) |
| Unblocks | M07, M14 |
| Plan sections | §10, §34 (checks 1, 2, 3, 13, 16, 17) of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/02-M02-spikes-real-sources.md` |

## Goal

Turn the riskiest assumptions into facts with real calls and real machine tests, and hand the results to both lanes as recorded fixtures and written decisions.

## Paths you own

Only these may be edited in this module.

- `tools/spikes/**`, `fixtures/monid/recorded/**`, `docs/PROVEN.md`, `docs/DECISIONS.md`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/00-context/02-sponsor-docs-digest.md`
- `docs/build-pack/00-context/05-feasibility-and-gaps.md`

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-3] Create the Monid account and key and put the key in `.env.local` yourself. The agent never types or prints a key. Decide whether to claim the event credit.
- [HUMAN-4] Name one real appliance model number to look up, and a spend cap for all checks in this module (suggested 0.25 USD).

## Tests to write first

Write these, run them and see them fail before implementing.

- A script test replays each recorded fixture through a schema check, so a broken fixture fails CI.
- A secret scan of `fixtures/` finds no key, token or personal name.

## Steps

1. S1: inspect `anyapi /amazon.search` and `serpapi /amazon/search`, then one capped run of each for the model number on amazon.com. Record the input shape that worked (copy `usage.api`), the response fields, whether currency is present, `cost` and `price`, sync or 202, and latency.
2. S2: inspect and one capped run of `anyapi /ebay.sold_listings`.
3. S3 (free): inspect calls for Google Shopping, local search or maps, flights, hotels, Reddit, `anyapi /amazon.product`, `/amazon.offers` and `/amazon.reviews`. Use `POST /v1/discover/endpoints` (body key `q`), since `/v1/discover` is deprecated.
4. Save each real request and response under `fixtures/monid/recorded/<provider>__<endpoint>.{request,response}.json` with the key removed. These files are for automated tests only.
5. S6: on Windows, create an encrypted SQLite database with the candidate driver, reopen it with the key, and confirm it fails without the key. Store and read the key through the OS key store. Repeat in CI on Linux and macOS. Record the rung of the storage ladder that works (00-context/05 §3).
6. S7: a background process started at login raises a desktop notification with the window closed, on Windows. Record the mechanism.
7. Write the outcome of each check to docs/PROVEN.md and the decisions `D-storage`, `D-notify`, `D-monid-input-shape` to docs/DECISIONS.md.

## Definition of done

- [ ] S1, S2, S3, S6 and S7 each read "confirmed" or "replaced by the manual path or a lower rung", with evidence, in docs/PROVEN.md.
- [ ] Total spend is recorded and is under the cap from HUMAN-4.
- [ ] No recorded response is reachable from application code (scan:no-sample passes).
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m02-spikes-real-sources`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "chore: M02 real-source checks and recorded fixtures" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
