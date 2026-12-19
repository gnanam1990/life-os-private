# Releasing

A `v*` tag runs `.github/workflows/release.yml`. Every job runs the unit tests first. No artifact ships from a red run.

## Cutting a release

1. Confirm `main` is green on CI.
2. Tag the merge commit: `git tag v0.1.0 && git push origin v0.1.0`.
3. The workflow builds, checks checksums (`dist-release/SHA256SUMS` is verified in the same job) and uploads artifacts.
4. Dry run locally before tagging: `node tools/release/dry-run.mjs` builds the artifacts the available secrets allow and writes `dist-release/release-report.json`.

## Secrets

All signing material is the owner's (HUMAN-16). Add each as a repository secret, or the platform ships labelled "unsigned":

| Secret | Platform | Without it |
|---|---|---|
| `WINDOWS_CODESIGN_CERT` | Windows installer | builds unsigned |
| `APPLE_DEVELOPER_ID` | macOS dmg / iOS archive | builds unsigned |
| `ANDROID_UPLOAD_KEY` | Android bundle/APK | builds unsigned |

## Platform status

Desktop and mobile shells are built in the Claude lane's M14 and M20. Until those modules merge, the release pipeline builds the core bundles and the Linux install-and-start check verifies the service host; the shell jobs report their artifacts as pending rather than shipping anything canned.
