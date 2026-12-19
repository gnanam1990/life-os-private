# Release v0.1.0

The first downloadable build. The process is in `docs/RELEASING.md`; this file records what was
built for v0.1.0, how it was checked, and what is still left to the owner.

The landing page's download buttons read the same facts from `apps/landing/src/downloads.json`.
`tools/release/stage-assets.mjs` writes both the sizes and the checksums, so the two cannot drift.

## Assets

| Platform | Asset | Size | SHA-256 | Signing |
| --- | --- | --- | --- | --- |
| Windows 10/11 x64 | `life-os-0.1.0-windows-x64-setup.exe` | 115,617,867 bytes (110.3 MB) | `5d3033a824d7e6521811dd0233ebdc7b25cd867f361e91f97a61bb2de39a51a2` | not code-signed |
| Android 8+ | `life-os-0.1.0-android.apk` | 64,795,050 bytes (61.8 MB) | `32cf4c8bd6ae627bb638b1cf746cff024abfd92fb68a37eac08a724c0b68219b` | signed with a local Android debug key (APK v2 + v3), not a Play upload key |
| macOS 12+ Apple silicon | `life-os-0.1.0-macos-arm64.dmg` | not built | none | owner step: needs a Mac |
| iPhone | none | none | none | runs only in the iOS simulator so far |

Built on 19 December 2026 on Windows 11 from `feat/landing-launch`. That branch is `main` at
b7d513d, which includes the brand icons and the desktop reconcile (#55: Windows key store, conversation case fixes), plus the landing changes and the version bump to 0.1.0.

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

Then, from the repository root:

```sh
node tools/release/stage-assets.mjs windows=<setup.exe> android=<signed.apk>
```

## Checks run

- Windows: a silent install (`/S /D=<temp folder>`) exited 0 and wrote `Life OS.exe` with product
  version 0.1.0.0. Launched from the install folder with a temporary profile, it opened the Life OS
  window with the LO icon, menu bar and the home screen; the app was then closed.
- Android: `apksigner verify` passes (v2 and v3 schemes). `aapt2 dump badging` reports
  `ai.lifeos.app`, versionName 0.1.0, versionCode 1, minSdk 26, targetSdk 37, label "Life OS",
  native code for arm64-v8a, armeabi-v7a, x86 and x86_64. It was not installed on a device: no
  phone was connected, and the SDK on this machine has no emulator or system image. Installing
  them is a large download that was not approved.

## Draft release

`gh release create v0.1.0 --draft` holds the two assets and `SHA256SUMS`. GitHub's own digests
match the table above. It is a draft: nobody outside the repository can see it, and the
repository is private. Draft link (for repository members):
https://github.com/gnanam1990/life-os/releases/tag/untagged-76b0b2b668f9f3253539. The tag
`v0.1.0` is created when the owner publishes it.

## Owner steps

1. Install the APK on a real phone (Settings, allow installs from your file manager), open it,
   and check the first screen.
2. Build the macOS `.dmg` on a Mac (`pnpm exec electron-builder --mac dmg --arm64` in
   `apps/desktop`). Upload it to the draft under `life-os-0.1.0-macos-arm64.dmg`. Then run
   `stage-assets.mjs macos=<dmg>` and commit the updated `downloads.json`.
3. Publish the draft release.
4. Make the repository public, or the download links lead to a 404 for visitors.
5. Deploy the landing page (`apps/landing/dist`). Set `og:image` to an absolute URL first.
6. Later: code-sign the Windows installer, sign and notarize the macOS build, and sign the APK
   with a Play upload key (HUMAN-16).
