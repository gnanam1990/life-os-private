# M23 | Monitor catalog

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m23-monitor-catalog` |
| Depends on | M13 (Devin), M19 (Devin), M21 (Devin) |
| Unblocks | M25 |
| Plan sections | §26 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/12-M23-monitor-catalog.md` |

## Goal

Add the eleven monitors beyond the price watch as rules on the scheduler, each with a clear trigger and a clear stop.

## Paths you own

Only these may be edited in this module.

- `packages/monitors/src/rules/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §7.5

## Tests to write first

Write these, run them and see them fail before implementing.

- One table test per monitor for its trigger and its stop.
- W26 (an old import: the import date is shown and a new file is requested).
- A portfolio alert carries the source time and the thesis and exposes no order action (W21 data path).
- Ten items with two searches every six hours gives 80 searches a day in the estimate.

## Steps

1. Rules for: charge mismatch, refund, renewal, receivables, household, trip, asset, factory, office, portfolio, other roles. Triggers, actions and stop conditions from plan §26.
2. File-freshness rule: a monitor that depends on imported files shows the date of the last import and asks for a new file once the import is older than the owner's interval. It never reports "all clear" from an old file.
3. Defaults: outside calls off, local alerts on, one alert per crossing, a cool-down, no amounts on the lock screen.
4. Going offline, losing authorisation, a changed price or an expired quote invalidates the approvals that depended on them.
5. Planned-spend estimate shown before a monitor is enabled.

## Definition of done

- [ ] No monitor contains its own timer or its own network call.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m23-monitor-catalog`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M23 eleven monitors on the shared scheduler" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
