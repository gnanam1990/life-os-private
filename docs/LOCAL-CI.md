# Local CI

GitHub Actions cannot run for this repository: the owner's account billing blocks every job, and that will not change. `pnpm verify` is the CI. Both workflows in `.github/workflows/` are manual-only (`workflow_dispatch`) so pushes no longer create failed runs (decision D-local-ci).

## Running it

```sh
pnpm install --frozen-lockfile
pnpm verify            # every step, including the end-to-end journeys
pnpm verify --no-e2e   # skip e2e (it starts a real service and web server)
```

It works on Windows, macOS and Linux with Node 22.13+ and pnpm 12. The first e2e run needs the Playwright Chromium browser: `pnpm exec playwright install chromium`.

e2e starts the service on port 8899 and the web shell on 5174. When another checkout already holds those ports (two worktrees at once), set `E2E_PORT` and `E2E_WEB_PORT` to free ones; otherwise the journeys would run against the other checkout's server. `E2E_VERBOSE=1` shows both servers' output.

## Steps

| Step | Command | What it proves |
|---|---|---|
| lint | `pnpm lint` | ESLint over the whole repo |
| typecheck | `pnpm typecheck` | `tsc --noEmit` over packages and app `.ts` sources |
| test | `pnpm test` | the Vitest suite with coverage thresholds |
| scan:no-sample | `pnpm scan:no-sample` | no mock, sample or canned data outside test fixtures |
| check:isomorphic | `pnpm check:isomorphic` | isomorphic packages bundle for the browser with no Node import |
| build | `pnpm build` | app-core bundles for browser and Node |
| build:web | `pnpm --filter @lifeos/app-web build` | the web shell builds with Vite |
| check:bundle | `pnpm check:bundle` | every route's first paint (the entry chunk plus the route chunk, with their static imports) is at most 150 kB of gzip JavaScript, and every chunk that loads after a route paints (cards, case tabs, menus, sheets) adds at most 100 kB; only the trip map library is exempt, with its reason printed |
| e2e | `pnpm e2e` | the real service and web shell answer the M16 journeys T01 to T12 |

Every step runs even after one fails, so a single run shows everything that is wrong. The command exits non-zero if any step failed and ends with a summary block:

```
pnpm verify — 1a2b3c4 on win32 10.0.26300, node 22.23.1
  lint              PASS 4.1s
  ...
  e2e               PASS 5.1s
verify: PASS
```

A `+dirty` suffix on the commit means the working tree had uncommitted changes, so the summary does not describe a commit. Run it again after committing.

## In pull requests

Run `pnpm verify` on the final commit of the branch and paste the summary block in the PR body. Do not merge unless it ends with `verify: PASS`. Never wait for GitHub checks; there are none.

## Not covered locally

- The macOS and Linux platform jobs of the old workflow (`packages/platform-desktop` on each OS). Run `pnpm verify` on those machines when a change touches platform code.
- Signed release builds. `node tools/release/dry-run.mjs` builds what the available secrets allow (see `docs/RELEASING.md`).
- Live journeys that need an owner key: `pnpm test:live`, run by the owner.

## Mobile builds (not part of `pnpm verify`)

The Android and iOS shells are built on demand, not on every verify, because they need the native toolchains.

- Capacitor CLI 9 needs Node 24. Keep Node 22 for the repo and point `CAP_NODE` at a Node 24 binary; `apps/mobile/scripts/cap.mjs` uses it for every `cap` command.
- Android: set `JAVA_HOME` to a JDK 21 and `ANDROID_HOME` to the Android SDK, then run `pnpm --filter @lifeos/app-mobile build:android` (it builds `:app:assembleDebug`; a bare `assembleDebug` also tries to package the background-runner plugin as an AAR, which AGP rejects because the plugin bundles a local .aar). `scripts/gradle.mjs` runs `gradlew.bat` on Windows and `./gradlew` elsewhere and returns Gradle's exit code. The debug APK lands in `apps/mobile/android/app/build/outputs/apk/debug/`.
- iOS: `pnpm --filter @lifeos/app-mobile build:ios` needs macOS with Xcode.
