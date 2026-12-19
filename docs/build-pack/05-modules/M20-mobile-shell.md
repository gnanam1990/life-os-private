# M20 | Mobile apps for Android and iOS

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m20-mobile-shell` |
| Depends on | M16 (Claude) |
| Unblocks | M34, M37 |
| Plan sections | §23, §29 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/11-M20-mobile-shell.md` |

## Goal

Run the same app on a phone with its own encrypted vaults, with the application core inside the app and no server.

## Paths you own

Only these may be edited in this module.

- `apps/mobile/**`, `packages/platform-mobile/**`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §13 (platforms)
- `docs/build-pack/00-context/05-feasibility-and-gaps.md` §4 (mobile)

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-11] Android: install the build on your phone and run the first case once. iOS: an Apple developer account and a Mac or a macOS CI runner are needed to sign and install; provide them or leave iOS at "built in CI, not run on a device".

## Tests to write first

Write these, run them and see them fail before implementing.

- The driver passes the same repository test suite as the desktop driver.
- First case on the phone build: capture by camera or typed entry, compare, plan impact, decide, restart (T03, T20, T22, T26 on the phone).
- No key is readable from web storage.

## Steps

1. Capacitor shell around the static bundle of `apps/web`. `InProcessTransport` calls `createLifeOs(ports)` directly.
2. `platform-mobile` ports: encrypted `Db` driver on the SQLite plugin, `SecretStore` and `KeyProvider` on the Keychain and the Keystore, `HttpClient` on native HTTP, `Notifier` on local notifications, `BackgroundTrigger` on the operating system's background task, `OcrClient` on on-device text recognition, `FileStore`, camera capture.
3. S14: confirm on a real Android build: encrypted database, secure storage, a local notification, and how often the background task really runs. Repeat on iOS where a device or simulator is available.
4. The phone layout of 04-UIUX-SPEC.md: bottom bar, one column, large touch targets.
5. The Watchlist shows "last checked" and "next attempt" with the limits the operating system imposes.
6. A phone is its own install. Data moves between devices only by the encrypted backup file of M33 and M34.

## Definition of done

- [ ] An Android build installs and runs the first case. The iOS status is stated exactly as observed.
- [ ] S14 results and `D-mobile-background` are recorded.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m20-mobile-shell`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M20 mobile shell for Android and iOS" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
