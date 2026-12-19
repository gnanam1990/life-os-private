# Entry text — ready for the owner to choose and submit

Source draft: `docs/build-pack/07-demo-and-submission/writeup-draft.md`. Counts verified below. The owner records, uploads, posts and submits (HUMAN-9, HUMAN-10). Nothing here is submitted by an agent.

## Title options (max 80 characters)

| # | Title | Characters |
|---|---|---:|
| T1 | Life OS | 7 |
| T2 | Life OS: check a deal against the plans you protect | 51 |
| T3 | Life OS: repair or replace without breaking the trip budget | 59 |
| T4 | Life OS: no chat box, screens built from the state of your case | 63 |

## One-line options (30 to 400 characters)

| # | One line | Characters |
|---|---|---:|
| L1 | Life OS checks a deal against the plans you have protected. When the washing machine breaks before a trip, it shows what repair or replacement does to your budget, gives three separate opinions, and follows up on the choice you make. | 233 |
| L2 | A decision app with no chat box. OpenUI composes each screen from the state of your case, code computes the money, Monid supplies public prices, and every outside call is listed on a Receipt. | 191 |
| L3 | Repair or replace a broken appliance without breaking a trip budget: live prices, a slider that recalculates with no model call, three separate opinions, a saved decision and a price watch. | 189 |

## Repo link

https://github.com/gnanam1990/life-os — currently private. It becomes public only after the owner confirms what stays in it (HUMAN-1): `docs/build-pack/` holds the owner's private build plan.

## Honesty — claims checked against docs/PROVEN.md on 2026-12-19

What L1/L2/L3 claim, line by line:

| Claim | PROVEN row | State |
|---|---|---|
| Screens composed by OpenUI from case state | Screen pipeline sends no amounts; packages/openui-lib + packages/model in repo | confirmed as wired; live generation blocked on HUMAN-5 (owner model endpoint+key) |
| Code computes the money; slider arithmetic in page | M10 component tests; engine tests 100% branch coverage | confirmed |
| Monid supplies public prices | Lookup broker wired; NOT_SET_UP without key (e2e T06) | confirmed as wired; a live Monid call is NOT yet proven — needs owner key + spend cap (HUMAN-5 side / M02) |
| Every outside call on a Receipt | Receipt view answers (e2e T10); receipts persist into the vault repo | confirmed |
| Three opinions, each can abstain | opinions tests; advisor/challenger/mirror computed in code in the pipeline | confirmed |
| Saved price watch survives restart | M13 watch persistence tests | confirmed |

Reword before submitting: any sentence that says "live prices" or implies a real Monid run must stay only if the video shows the real call (HUMAN-10); otherwise use "public prices through Monid with a cost cap".

## One-line recommendation

L2 is the safest honest line: everything in it has a PROVEN row except the live Monid run, which the video itself must supply.
