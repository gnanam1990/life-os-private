# M08 | App shell, design tokens and fixed views

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m08-web-shell-and-fixed-views` |
| Depends on | M01 (Devin) |
| Unblocks | M10, M14 |
| Plan sections | §04, §23 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/05-M08-web-shell-and-fixed-views.md` |

## Goal

Build the React app shell that runs unchanged in a browser, the desktop shell and the mobile shell, with the fixed screens that must work without any model.

## Paths you own

Only these may be edited in this module.

- `apps/web/**` (shell, theme, navigation, transports, settings, Today, Receipt, standard view)

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/04-UIUX-SPEC.md` (all)
- `docs/build-pack/02-TDD.md` §4 (ports and transports)

## Tests to write first

Write these, run them and see them fail before implementing.

- Today empty state reads "No open decisions. Add one.".
- `ValueLabel` renders text and icon for all five labels.
- Private display hides every amount and name on Today, Receipt and the standard view (T26).
- Axe finds no violation on each page. Keyboard order is tested at 375, 768 and 1440 px (T27).
- No page contains a chat input.

## Steps

1. Vite, React and TypeScript single-page app. Tokens from 04-UIUX-SPEC.md §2 as CSS variables and a Tailwind theme. Light and dark.
2. `Transport` port with `HttpTransport` here. The desktop and mobile shells add theirs later.
3. Navigation: Today, Cases, Plans, Watchlist, Decisions, Vaults. Role switcher, private display toggle and the approval inbox entry are always reachable. At phone width the bottom bar holds Today, Cases, Watchlist and More.
4. `ValueLabel` shows observed, owner-entered, estimated, missing and stale with text and an icon.
5. Today (fixed): at most three decisions first, then Waiting, Watching, Done. States: empty, stale, alert.
6. Receipt (fixed): one row per outside call, and the list of what was not sent.
7. Standard view: a fixed layout of any case, shown when a generated screen is unavailable, labelled "Standard view".
8. Settings, Connections: the owner types each key into a field. The page sends it once with `PUT /v1/connections/{service}`, which writes to the `SecretStore` port. No key is kept in the page or in local storage.

## Definition of done

- [ ] `pnpm --filter @lifeos/web build` produces a static bundle with no server code.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m08-web-shell-and-fixed-views`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M08 app shell, tokens, Today, Receipt and the standard view" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
