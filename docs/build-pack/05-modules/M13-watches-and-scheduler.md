# M13 | Price watch and the scheduler

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m13-watches-and-scheduler` |
| Depends on | M05 (Devin), M07 (Devin) |
| Unblocks | M16, M23 |
| Plan sections | §11, §26 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/07-M13-watches-and-scheduler.md` |

## Goal

Run saved watches on a schedule that survives restarts and sleep, and raise one honest alert when a target is crossed.

## Paths you own

Only these may be edited in this module.

- `packages/monitors/src/watch/**`, `packages/monitors/src/scheduler/**`, `packages/app-core/src/routes/watches*`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §7.5 (monitors)

## Tests to write first

Write these, run them and see them fail before implementing.

- T07 (target met while replace is a shortfall: both shown, no purchase request).
- T21 (asleep through two checks: one catch-up, the gap shown, limits kept).
- Restart restores the watch, its observations and its next attempt (T20).
- Daylight-saving transitions, the cap pause, a duplicate crossing giving one alert, a threshold edit labelled as a manual change.

## Steps

1. Watch definition with the fields of plan §11. Limits: calls per day, total spend, end date. Estimated cost shown before enabling.
2. `tick(now)` is a pure function that returns the due jobs. Time comes from the `Clock` port. Storage is UTC; display uses the owner's timezone; daylight-saving changes are handled.
3. A host calls `tick` through the `BackgroundTrigger` port (desktop: a timer in the tray process; phone: the operating system's background task).
4. After a gap: one catch-up check, a stored gap record, limits kept.
5. Alerts are de-duplicated on workspace, subject, event version and rule, and held in a durable outbox. A later material improvement can reopen one.
6. The alert text is built in code and carries the plan state, for example "Target met. Replacing now leaves you 150.00 short.". The notification body sent to the `Notifier` port has no amounts or names.
7. A failed source means unknown: the last dated value stays, marked stale. The watch pauses at its cap.
8. Routes `POST /v1/watches`, `PATCH /v1/watches/{id}`, `POST /v1/watches/{id}/check`.

## Definition of done

- [ ] The scheduler has no timer of its own; a host drives it.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m13-watches-and-scheduler`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M13 price watch and scheduler" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
