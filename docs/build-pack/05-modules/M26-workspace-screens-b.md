# M26 | Workspace screens: work, assets and the rest

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m26-workspace-screens-b` |
| Depends on | M22 (Claude), M27 (Devin) |
| Unblocks | M36 |
| Plan sections | §21 (workspaces 1, 7, 8, 9, 10, 12 to 17), §27 B, D and E of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/14-M26-workspace-screens-b.md` |

## Goal

Build the screens of the remaining eleven workspaces, the custom workspace set-up and the Vaults screen.

## Paths you own

Only these may be edited in this module.

- `apps/web/src/features/workspaces/{personal,office,startup,industry,trading,property,vehicles,health,education,events,developer}/**`, `apps/web/src/features/vaults/**`, `apps/web/src/features/workspace-setup/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/04-UIUX-SPEC.md` §7

## Tests to write first

Write these, run them and see them fail before implementing.

- W17 in the UI (a health screen triggers no generate call).
- W18 in the UI (nothing is granted by default).
- W21 in the UI (source time and thesis shown; no order control; no buy or sell text).
- W11 in the UI (a reading with a stale time or wrong unit is shown as uncertain).

## Steps

1. One feature folder per workspace with the screens and actions of plan §21.
2. Health: fixed views only. No generated screen and no model call exists on any health route.
3. Trading: the Advisor column shows which of the owner's own written conditions are met, with the source time of each price. No buy or sell wording anywhere.
4. Industry: parts shortlist, quote request draft, downtime calculator, numeric fit check, service schedule, sign-off by a qualified person.
5. Workspace set-up: proposed schema, monitors, shared fields and retention; each grant is accepted or refused one at a time.
6. Vaults: each vault, its grants, connectors, last successful check and stored fields. Revoking shows which copies have already left the device.

## Definition of done

- [ ] Each screen has its four states, passes axe, and works at 375 px.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m26-workspace-screens-b`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M26 screens for the remaining eleven workspaces" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
