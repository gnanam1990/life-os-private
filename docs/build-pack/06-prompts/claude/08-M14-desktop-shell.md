# Prompt: M14 Desktop app for Windows, Linux and macOS (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M14, "Desktop app for Windows, Linux and macOS", and nothing else.

**Goal.** Ship the app as a desktop program that keeps running in the tray, holds its keys in the operating system's key store and notifies the owner with the window closed.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M14-desktop-shell.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §4 (ports), §13 (platforms)
5. docs/DECISIONS.md `D-storage`, `D-notify`
6. `docs/build-pack/00-context/00-full-plan.md`, sections §11, §29, §30.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M01 (Devin), M02 (Claude), M08 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m14-desktop-shell`
- You may edit only these paths:
  - `apps/desktop/**`, `packages/platform-desktop/**`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-7] Watch check T29 once on your Windows machine: close the window, let a watch cross its target, confirm the notification arrives.

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- CI on windows-latest, ubuntu-latest and macos-latest: key store round trip, wrong key fails to open the database, autostart install and remove are idempotent.
- The notification payload contains no digit run that looks like an amount.
- The page cannot reach Node APIs: context isolation on, node integration off.
- T29, observed by the owner on Windows and recorded.

## 5. Implement

1. Electron shell. The main process creates `createLifeOs(ports)` and exposes it to the page through an `IpcTransport` over a context bridge. No network port is opened.
2. `platform-desktop/src/node` (no Electron import, so `apps/service` can use it): `KeyProvider` and `SecretStore` on the operating system's key store, and `FileStore`. The database is the store's Node driver, opened with the key from `KeyProvider` at the rung recorded in `D-storage`.
3. `platform-desktop/src/electron`: `Notifier` (desktop notification with no amounts or names; a click opens Today) and `BackgroundTrigger` (timer in the tray process, plus a wake event).
4. On Linux, detect a missing secret service and ask for a passphrase instead of storing a key in plain text.
5. Closing the window keeps the app in the tray. `SERVICE_AUTOSTART=1` registers start at login; a setting removes it. Single-instance lock.
6. Packaging with electron-builder: Windows installer (NSIS), Linux AppImage and deb, macOS dmg. Signing is a [HUMAN] step in M37.

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] An unsigned installer builds for each of the three desktop systems in CI.
- [ ] docs/PROVEN.md states which systems were run by a person and which were only built.
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `feat: M14 desktop shell for Windows, Linux and macOS`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m14-desktop-shell`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M14 desktop shell for Windows, Linux and macOS" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
