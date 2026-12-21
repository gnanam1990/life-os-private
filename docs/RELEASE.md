# Release v0.1.0

The first downloadable build. The process is in `docs/RELEASING.md`; this file records what was
built for v0.1.0, how it was checked, and what is still left to the owner.

The landing page's download buttons read the same facts from `apps/landing/src/downloads.json`.
`tools/release/stage-assets.mjs` writes both the sizes and the checksums, so the two cannot drift.

## Assets

All three were rebuilt from public `main` at 79796a4 on 20 December 2026, after the QA and acceptance-run fixes.

| Platform | Asset | Size | SHA-256 | Signing |
| --- | --- | --- | --- | --- |
| Windows 10/11 x64 | `life-os-0.1.0-windows-x64-setup.exe` | 115,910,129 bytes (110.5 MB) | `86a4b3839df372063781917a45f1f674f9713c54ecd6fc1f69141db63061d13c` | not code-signed |
| Android 8+ | `life-os-0.1.0-android.apk` | 64,833,679 bytes (61.8 MB) | `0e99eaa78b6c9125729b91e007ae2a970eb659f5e7f7a47ac0f68d159c09fed5` | signed with a local Android debug key (APK v2 + v3), not a Play upload key |
| macOS 12+ Apple silicon | `life-os-0.1.0-macos-arm64.dmg` | 130,850,203 bytes (124.8 MB) | `fdf06ba7815ac4ead6700ad8f724ca1eb61b8e56c7ce417241723aa94bf5e2ec` | ad-hoc signed (hardened runtime), no Developer ID, not notarized |
| iPhone | none | none | none | runs only in the iOS simulator so far |

Rebuilt on 20 December 2026 on Windows 11 from `main` at 884f092, which includes everything up to
#59 (one trained 4B model per agent). The first draft held builds from b7d513d (19 December); these
replace them.

The macOS `.dmg` was built on 20 December 2026 on an Apple silicon Mac (macOS 27.2.1) from `main` at
dadbb7a, which includes everything up to #60. It replaces an earlier local build from older code that
was never uploaded.

## How each was built

Windows (from `apps/desktop`):

```sh
export DO_NOT_TRACK=1 CSC_IDENTITY_AUTO_DISCOVERY=false
pnpm run prepack                                   # main/preload bundles, web renderer, better-sqlite3 for Electron
pnpm exec electron-builder --win nsis --x64        # dist-installers/Life OS Setup 0.1.0.exe
```

Android (from `apps/mobile`, JDK 21, Capacitor CLI on Node 24 through `CAP_NODE`):

```sh
pnpm run prepare:web && node scripts/cap.mjs copy android && node scripts/cap.mjs update android
node scripts/gradle.mjs :app:assembleRelease       # app-release-unsigned.apk, minified
zipalign -f -p 4 app-release-unsigned.apk aligned.apk
apksigner sign --ks ~/.android/debug.keystore --ks-key-alias androiddebugkey --out life-os-0.1.0-android.apk aligned.apk
```

macOS (from `apps/desktop`, on an Apple silicon Mac). `mac.identity=-` ad-hoc signs the whole bundle;
an unsigned Electron app whose Info.plist was changed would be reported as damaged after download:

```sh
export DO_NOT_TRACK=1 CSC_IDENTITY_AUTO_DISCOVERY=false
pnpm run prepack
pnpm exec electron-builder --mac dmg --arm64 -c.mac.identity=-   # dist-installers/Life OS-0.1.0-arm64.dmg
```

Then, from the repository root:

```sh
node tools/release/stage-assets.mjs windows=<setup.exe> android=<signed.apk> macos=<app.dmg>
```

## Checks run

- Windows: a silent install (`/S /D=<temp folder>`) exited 0 and wrote `Life OS.exe` with product
  version 0.1.0.0. Launched from the install folder with a temporary profile, it opened the Life OS
  window with the LO icon, menu bar and the home screen; the app was then closed, and the silent
  uninstaller (`/S`) exited 0 and removed it. Repeated for the 20 December rebuild.
- Android: `apksigner verify` passes (v2 and v3 schemes). `aapt2 dump badging` reports
  `ai.lifeos.app`, versionName 0.1.0, versionCode 1, minSdk 26, targetSdk 37, label "Life OS",
  native code for arm64-v8a, armeabi-v7a, x86 and x86_64. It was not installed on a device: no
  phone was connected, and the SDK on this machine has no emulator or system image. Installing
  them is a large download that was not approved.

- macOS: `hdiutil verify` reports the image checksum VALID. `codesign --verify --deep --strict` passes;
  the app is arm64 only, `ai.lifeos.app`, version 0.1.0, minimum macOS 12.0, with the entitlements in
  `build/entitlements.mac.plist`. The image was mounted, `Life OS.app` copied out of it as a user
  would, and launched: it opened the Life OS window on the home screen with no console errors, and
  choosing "Create a workspace" opened a SQLite vault, so the packaged better-sqlite3 loads. The app
  was then quit and its data folder removed. With a download quarantine flag set, `spctl` rejects
  it, as expected for an app that is not notarized: the first open needs Open Anyway in System
  Settings, Privacy and Security. The asset downloaded from the public release matches the SHA-256.

## Release

Published on 20 December 2026 as https://github.com/gnanam1990/life-os/releases/tag/v0.1.0, with the
Windows and Android assets and `SHA256SUMS`. The macOS `.dmg` was added the same day and
`SHA256SUMS` re-uploaded with its line. The repository is public from the same day, so the download
links work for everyone. The landing page is on GitHub Pages at https://gnanam1990.github.io/life-os/.

## Owner steps

1. Install the APK on a real phone (Settings, allow installs from your file manager), open it,
   and check the first screen.
2. Done on 20 December 2026: the macOS `.dmg` is built, uploaded and on the landing page.
3. Later: code-sign the Windows installer, sign and notarize the macOS build, and sign the APK
   with a Play upload key (HUMAN-16).
