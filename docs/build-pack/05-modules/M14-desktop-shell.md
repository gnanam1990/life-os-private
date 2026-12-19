# M14 | Desktop app for Windows, Linux and macOS

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m14-desktop-shell` |
| Depends on | M01 (Devin), M02 (Claude), M08 (Claude) |
| Unblocks | M16, M34, M37 |
| Plan sections | §11, §29, §30 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/08-M14-desktop-shell.md` |

## Goal

Ship the app as a desktop program that keeps running in the tray, holds its keys in the operating system's key store and notifies the owner with the window closed.

## Paths you own

Only these may be edited in this module.

- `apps/desktop/**`, `packages/platform-desktop/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §4 (ports), §13 (platforms)
- docs/DECISIONS.md `D-storage`, `D-notify`

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-7] Watch check T29 once on your Windows machine: close the window, let a watch cross its target, confirm the notification arrives.

## Tests to write first

Write these, run them and see them fail before implementing.

- CI on windows-latest, ubuntu-latest and macos-latest: key store round trip, wrong key fails to open the database, autostart install and remove are idempotent.
- The notification payload contains no digit run that looks like an amount.
- The page cannot reach Node APIs: context isolation on, node integration off.
- T29, observed by the owner on Windows and recorded.

## Steps

1. Electron shell. The main process creates `createLifeOs(ports)` and exposes it to the page through an `IpcTransport` over a context bridge. No network port is opened.
2. `platform-desktop/src/node` (no Electron import, so `apps/service` can use it): `KeyProvider` and `SecretStore` on the operating system's key store, and `FileStore`. The database is the store's Node driver, opened with the key from `KeyProvider` at the rung recorded in `D-storage`.
3. `platform-desktop/src/electron`: `Notifier` (desktop notification with no amounts or names; a click opens Today) and `BackgroundTrigger` (timer in the tray process, plus a wake event).
4. On Linux, detect a missing secret service and ask for a passphrase instead of storing a key in plain text.
5. Closing the window keeps the app in the tray. `SERVICE_AUTOSTART=1` registers start at login; a setting removes it. Single-instance lock.
6. Packaging with electron-builder: Windows installer (NSIS), Linux AppImage and deb, macOS dmg. Signing is a [HUMAN] step in M37.

## Definition of done

- [ ] An unsigned installer builds for each of the three desktop systems in CI.
- [ ] docs/PROVEN.md states which systems were run by a person and which were only built.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m14-desktop-shell`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M14 desktop shell for Windows, Linux and macOS" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
