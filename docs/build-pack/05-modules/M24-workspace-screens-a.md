# M24 | Workspace screens: money and family

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m24-workspace-screens-a` |
| Depends on | M22 (Claude), M25 (Devin) |
| Unblocks | M28, M36 |
| Plan sections | §21 (workspaces 2, 3, 4, 5, 11), §27 A and C of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/13-M24-workspace-screens-a.md` |

## Goal

Build the screens of the five workspaces that deal with household money and travel.

## Paths you own

Only these may be edited in this module.

- `apps/web/src/features/workspaces/shopping/**`, `.../subscriptions/**`, `.../finance/**`, `.../family/**`, `.../travel/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/04-UIUX-SPEC.md` §7 (workspace screens)

## Tests to write first

Write these, run them and see them fail before implementing.

- W12 (travel dates edited after a household approval: only the changed commitments are invalidated, and the screen says which).
- W16 in the UI (promised money is shown apart and does not raise the available figure).
- W26 in the UI (old import: date shown, new file requested).
- Statement import cannot continue until the debit direction and currency are confirmed.

## Steps

1. Shopping: compare offers, wait, watch, request a quote, open the merchant's own checkout in the browser.
2. Subscriptions: cost timeline, alternatives, reminder, the official cancellation link supplied by the owner.
3. Finance and recovery: statement import with column-mapping confirmation, evidence match, timeline, duplicate review, follow-up draft, reconciliation.
4. Family: needs against wants, contribution plan showing promised and received apart, per-person visibility, shopping shortlist.
5. Travel: map, draggable itinerary, budget split, leave request draft, cancellation checklist.
6. Every file-based monitor chip shows the date of its last import.

## Definition of done

- [ ] Each screen has its four states, passes axe, and works at 375 px.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m24-workspace-screens-a`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M24 screens for Shopping, Subscriptions, Finance, Family and Travel" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
