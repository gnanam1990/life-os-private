# M19 | Ledger and reconciliation

| | |
|---|---|
| Lane | Devin (odd module numbers) |
| Branch | `m19-ledger-and-reconciliation` |
| Depends on | M05 (Devin), M17 (Devin) |
| Unblocks | M23, M25 |
| Plan sections | §22, §27 A of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/devin/10-M19-ledger-and-reconciliation.md` |

## Goal

Match money that was promised against money that arrived, without double counting and without calling anything fraud.

## Paths you own

Only these may be edited in this module.

- `packages/core/src/ledger/**`, `packages/store/src/repos/ledger*`, `packages/store/migrations/*ledger*`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §7.7 (ledger)

## Tests to write first

Write these, run them and see them fail before implementing.

- W04 (5,000 due, a 2,000 credit and a repeated bank row: exactly 3,000 open, no duplicate allocation).
- W05 (a reply arrives after a follow-up was queued: the draft is paused).
- W16 (a promised contribution does not raise available cash).
- A transfer between the owner's own accounts is not counted twice.

## Steps

1. Ledger entries keep pending, posted, reversed and refunded apart.
2. Allocations: each credit is allocated once and allocations of an entry never exceed it.
3. Matching order: provider reference first, then amount, currency, time window and receipt. A similar charge is a candidate.
4. Merchant alias clean-up that keeps where each alias came from.
5. Closure states: verified, owner_reported, denied, withdrawn, unresolved. A matching amount alone cannot close a case.
6. Follow-up data: one follow-up, paused on any reply.

## Definition of done

- [ ] 100% branch coverage of allocation and matching.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m19-ledger-and-reconciliation`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M19 ledger, allocations and reconciliation" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` on the PR and stop. The owner merges it.
8. Do not start the next module until this one is merged.
