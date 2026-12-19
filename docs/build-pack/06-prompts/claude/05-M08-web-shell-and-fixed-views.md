# Prompt: M08 App shell, design tokens and fixed views (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M08, "App shell, design tokens and fixed views", and nothing else.

**Goal.** Build the React app shell that runs unchanged in a browser, the desktop shell and the mobile shell, with the fixed screens that must work without any model.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M08-web-shell-and-fixed-views.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/04-UIUX-SPEC.md` (all)
5. `docs/build-pack/02-TDD.md` §4 (ports and transports)
6. `docs/build-pack/00-context/00-full-plan.md`, sections §04, §23.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M01 (Devin). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m08-web-shell-and-fixed-views`
- You may edit only these paths:
  - `apps/web/**` (shell, theme, navigation, transports, settings, Today, Receipt, standard view)

## 3. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- Today empty state reads "No open decisions. Add one.".
- `ValueLabel` renders text and icon for all five labels.
- Private display hides every amount and name on Today, Receipt and the standard view (T26).
- Axe finds no violation on each page. Keyboard order is tested at 375, 768 and 1440 px (T27).
- No page contains a chat input.

## 4. Implement

1. Vite, React and TypeScript single-page app. Tokens from 04-UIUX-SPEC.md §2 as CSS variables and a Tailwind theme. Light and dark.
2. `Transport` port with `HttpTransport` here. The desktop and mobile shells add theirs later.
3. Navigation: Today, Cases, Plans, Watchlist, Decisions, Vaults. Role switcher, private display toggle and the approval inbox entry are always reachable. At phone width the bottom bar holds Today, Cases, Watchlist and More.
4. `ValueLabel` shows observed, owner-entered, estimated, missing and stale with text and an icon.
5. Today (fixed): at most three decisions first, then Waiting, Watching, Done. States: empty, stale, alert.
6. Receipt (fixed): one row per outside call, and the list of what was not sent.
7. Standard view: a fixed layout of any case, shown when a generated screen is unavailable, labelled "Standard view".
8. Settings, Connections: the owner types each key into a field. The page sends it once with `PUT /v1/connections/{service}`, which writes to the `SecretStore` port. No key is kept in the page or in local storage.

## 5. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 6. Definition of done

- [ ] `pnpm --filter @lifeos/web build` produces a static bundle with no server code.
- [ ] Local gates and CI are green.

## 7. Ship it

Commit message: `feat: M08 app shell, tokens, Today, Receipt and the standard view`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m08-web-shell-and-fixed-views`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M08 app shell, tokens, Today, Receipt and the standard view" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 8. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
