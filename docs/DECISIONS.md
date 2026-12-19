# Decisions

| ID | Date | Decision | Why | Module |
|---|---|---|---|---|
| D-repo-visibility | 2026-12-19 | Repo `gnanam1990/life-os` is private and becomes public in M18 | Owner instruction after HUMAN-1 | M00 |
| D-storage | 2026-12-19 | Storage rung F2: plain SQLite (better-sqlite3) with every record payload and attachment encrypted in-app with AES-256-GCM (Web Crypto); key canary row rejects a wrong key at open | M02 not running (no Claude lane); F2 is dependency-light and portable across desktop/mobile/service | M05 |
| D-revision | Store `update` always advances the revision server-side; callers never set it. Otherwise stale-write rejection cannot work. |
- D-backup: backup format v1 is JSON { format, version, vaultId, createdAt, salt, iv, ciphertext }; AES-256-GCM with a PBKDF2-derived key (210k iterations); the key is never inside the file.
- D-ocr: worker ships as a pinned Python venv beside the desktop app (workers/ocr/requirements.txt), spawned by the desktop shell on 127.0.0.1:8791; PDF text layer is the first rung, PP-OCRv5 only for scans; models are fetched once at install time, never during reading. Verified on generated images (5 pytest tests pass, including blurred-digit low-confidence).
| D-template-opinion-stances | 2026-12-19 | For templates beyond repair_or_replace, `Opinion.stance` is a short coded string rather than the first-case enum; group validation still requires exact equality with the stance computed in code | Template option vocabularies differ, while semantic stance validation is already mandatory | M22 |
- D-evaluation-mode-switch: evaluation mode is switched from the Scorecard screen and stored on-device as a non-secret preference in localStorage key `lifeos.evaluationMode`; M30 owns no settings contract, and the boolean carries no personal content.
| D-local-ci | 2026-12-19 | `pnpm verify` (tools/verify.mjs) is the CI; `.github/workflows/ci.yml` and `release.yml` run only on `workflow_dispatch`; PRs carry the verify summary in their body | GitHub Actions cannot run (owner billing, will not be paid), so every push created a failed run and no check could ever go green. Text files check out with LF everywhere (`.gitattributes`) because CRLF after a shebang broke module loading on Windows | M00 |
