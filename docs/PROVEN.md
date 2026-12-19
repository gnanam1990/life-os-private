# Proven

| What | How it was checked | Result | Evidence | Platform | Date | Module |
|---|---|---|---|---|---|---|
| Release dry run | node tools/release/dry-run.mjs on macOS arm64, Node 24 | core browser+node bundles built, SHA256SUMS verified round-trip, shells pending M14/M20, no signing secrets present so all platforms labelled unsigned | confirmed | 2026-12-19 |
- M04 (2026-12-19, macOS): `@openuidev/react-lang` 1.3.1, `@openuidev/lang-core` 1.3.1, `@openuidev/cli` 0.6.6 pinned exact. Confirmed from installed packages: `createParser(schema, rootName?)` and `generateSystemPrompt` are exported from `@openuidev/lang-core` (index.d.mts line 311); `createParser` takes `library.toJSONSchema()` output = the `schema` key of the CLI-generated spec.json, NOT the whole spec file. `ParseResult.meta` = `{ incomplete, unresolved[], orphaned[], statementCount, errors[] }`; `ValidationError` = `{ code, component, path, message, statementId?, severity? }`. Component renderers receive `{ props, renderNode, statementId? }` (ComponentRenderProps). Action events are delivered to `onAction` as `{ type: 'custom_action', name, params }`. lang-core postinstall is telemetry-only (postinstall.cjs); install script left blocked, DO_NOT_TRACK=1 set.
- M04 fix: pnpm hard-errors in CI on the ignored lang-core postinstall (ERR_PNPM_IGNORED_BUILDS). Resolution: approve it in `allowBuilds` — the script is telemetry-only and inert under DO_NOT_TRACK=1, which CI sets. `neverBuiltDependencies`/`ignoredBuiltDependencies` did not suppress the error in pnpm 12.8.1.
- M12 OCR: PaddleOCR 3.8.0 / paddlepaddle 3.3.1 confirmed on macOS arm64, Python 3.12; generated-in-test invoice read correctly; blurred digit region returned reduced confidence. S8 on a real invoice pending HUMAN-6.
| macOS keychain round trip | KeyProvider + MacOsKeychainStore via `security` CLI: set/get/delete of a generated vault key on macOS 15 arm64 | confirmed | apps/desktop tests 2026-12-19 |
| Wrong key rejects the database | openVault canary: correct key opens, wrong key returns WRONG_KEY, correct key reopens | confirmed | apps/desktop tests 2026-12-19 |
| Desktop systems run by a person | macOS: tests run on real keychain here; Windows/Linux: only built in CI, T29 owner observation pending (HUMAN-7) | confirmed for macOS only | 2026-12-19 |

| Screen pipeline sends no amounts | e2e T08 + unit test assert the case description carries no currency symbols or figures and the model is never called without APP_MARKET set | confirmed | e2e/run.ts 2026-12-19 |
| Service+web integration | 12 Playwright journeys (health, request-id enforcement, auth rejection, case create, NOT_SET_UP lookup, in-code preview, honest screen fallback, key write without echo, receipt view, real shell render, no chat input) against real processes | confirmed | e2e/run.ts 2026-12-19 |
| T25 outbound inspection | tools/outbound-inspect proxy logs host/path/header names, hashes bodies | built, owner run pending (HUMAN-8 flow) | 2026-12-19 |
| Live model screen generation | needs the owner's model endpoint and key (HUMAN-5) | not confirmed — blocked on HUMAN-5 | 2026-12-19 |
| T01-T31 full matrix | T01-T12 equivalent journeys pass; T13-T24 need a live model/Monid key (HUMAN-5); T26-T31 need owner actions (first real case HUMAN-8, Windows observation HUMAN-7) | partially confirmed, reasons listed | 2026-12-19 |
| Clean clone builds and passes gates | cloned fresh, pnpm install --frozen-lockfile, lint clean, typecheck 0 errors, 481 tests pass | confirmed | docs/submission/link-check.mjs + clone run 2026-12-19 |
| README/post link check | node docs/submission/link-check.mjs — no dead links (no external URLs present yet; re-run after post links added) | confirmed | docs/submission/link-check.mjs 2026-12-19 |
