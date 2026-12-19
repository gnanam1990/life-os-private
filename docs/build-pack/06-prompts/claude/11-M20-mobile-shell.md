# Prompt: M20 Mobile apps for Android and iOS (Claude lane)

Paste everything below the line into a new Claude Code session opened in the repo.

---

You are the Claude lane of the Life OS build. Build module M20, "Mobile apps for Android and iOS", and nothing else.

**Goal.** Run the same app on a phone with its own encrypted vaults, with the application core inside the app and no server.

## 1. Read first

1. `AGENTS.md` at the repo root.
2. `docs/build-pack/05-modules/M20-mobile-shell.md`. This is the spec. If it and this prompt differ, the spec wins.
3. `docs/build-pack/WORK-SPLIT.md` sections 4 (who owns which folder) and 5 (contract changes).
4. `docs/build-pack/02-TDD.md` §13 (platforms)
5. `docs/build-pack/00-context/05-feasibility-and-gaps.md` §4 (mobile)
6. `docs/build-pack/00-context/00-full-plan.md`, sections §23, §29.
7. `docs/PROVEN.md` and `docs/DECISIONS.md` for what is already measured and decided.

## 2. Before you start

- Confirm these are merged on `main`: M16 (Claude). If one is missing, stop and report it.
- `git switch main && git pull && git switch -c m20-mobile-shell`
- You may edit only these paths:
  - `apps/mobile/**`, `packages/platform-mobile/**`

## 3. Owner steps: stop and ask

These belong to the owner. Stop at each one, say what you need, and wait.

- [HUMAN-11] Android: install the build on your phone and run the first case once. iOS: an Apple developer account and a Mac or a macOS CI runner are needed to sign and install; provide them or leave iOS at "built in CI, not run on a device".

## 4. Write these tests first

Write them, run them, and confirm they fail for the right reason.

- The driver passes the same repository test suite as the desktop driver.
- First case on the phone build: capture by camera or typed entry, compare, plan impact, decide, restart (T03, T20, T22, T26 on the phone).
- No key is readable from web storage.

## 5. Implement

1. Capacitor shell around the static bundle of `apps/web`. `InProcessTransport` calls `createLifeOs(ports)` directly.
2. `platform-mobile` ports: encrypted `Db` driver on the SQLite plugin, `SecretStore` and `KeyProvider` on the Keychain and the Keystore, `HttpClient` on native HTTP, `Notifier` on local notifications, `BackgroundTrigger` on the operating system's background task, `OcrClient` on on-device text recognition, `FileStore`, camera capture.
3. S14: confirm on a real Android build: encrypted database, secure storage, a local notification, and how often the background task really runs. Repeat on iOS where a device or simulator is available.
4. The phone layout of 04-UIUX-SPEC.md: bottom bar, one column, large touch targets.
5. The Watchlist shows "last checked" and "next attempt" with the limits the operating system imposes.
6. A phone is its own install. Data moves between devices only by the encrypted backup file of M33 and M34.

## 6. Rules that always apply

- Edit only the paths this module owns. A change anywhere else needs its own small PR (see `docs/build-pack/WORK-SPLIT.md` sections 4 and 5).
- Tests first. Write the tests this module lists, run them, and see them fail before you write the implementation.
- Nothing shipped is mocked. No sample data, no recorded mode, no canned result in application code. Recorded responses and test doubles live only under `__tests__`, `fixtures/` and `e2e/`.
- Code decides money, permissions and safety. A model only produces text that is validated at the boundary.
- No secret in code, logs, fixtures or chat. Keys are typed by the owner into `.env.local` or the app's Connections screen.
- Immutable data: return new objects, do not mutate inputs. Files under 800 lines, functions under 50 lines.
- English only in the product. No chat window anywhere.

## 7. Definition of done

- [ ] An Android build installs and runs the first case. The iOS status is stated exactly as observed.
- [ ] S14 results and `D-mobile-background` are recorded.
- [ ] Local gates and CI are green.

## 8. Ship it

Commit message: `feat: M20 mobile shell for Android and iOS`

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m20-mobile-shell`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M20 mobile shell for Android and iOS" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.

## 9. Report

End with a short hand-off: Goal, Progress (only what is verified), Next, Status (Active, Waiting, Blocked or Done), and the PR link. Say plainly what was not verified.
