# Submission checklist — dry run, 2026-12-19

Every row ticked or marked as the owner's. Source: `docs/build-pack/07-demo-and-submission/submission-checklist.md`.

## The form

| Form field | Who | State |
|---|---|---|
| Project name (title, ≤80 chars) | Owner chooses from T1–T4 in `entry-text.md` | OWNER |
| One line (30–400 chars) | Owner chooses from L1–L3 in `entry-text.md` | OWNER |
| Track: Application | Owner | OWNER |
| Repo or package link | Owner confirms what stays in the repo, then it flips public (HUMAN-1) | OWNER — repo currently private |
| Video (~1 minute) | Owner records and uploads (HUMAN-9); script in `07-demo-and-submission/demo-script.md` | OWNER |
| Public post tagging @openuidev with the link | Owner posts (HUMAN-9); draft in `x-thread-draft.md` | OWNER |
| Link to try it | Owner decides; needs the owner's keys behind any hosted copy | OWNER |
| Best Use of Monid box | Tick only if a real Monid call is visible in the video (HUMAN-10) | OWNER |
| Leaderboard box | Leave as the form has it | OWNER |
| Public fields carry nothing private | Owner check at submit time | OWNER |
| Eligibility (18+, solo/team) | Owner's own confirmation | OWNER |
| Submit before 20 Dec 2026 11:59 PM PT | Owner | OWNER |

## Before the form

| Item | State |
|---|---|
| First case works on the real path | PARTIAL — tag `first-case` exists; T01–T12-equivalent journeys pass (e2e/run.ts); T13–T24 blocked on owner keys (HUMAN-5/6); T26–T31 blocked on owner actions (HUMAN-7/8). Each listed with reason in docs/PROVEN.md |
| Entry text claims only what is proven | DONE — claims mapped row by row in `entry-text.md` |
| README honesty section | DONE — proven / not proven / trust assumptions in README.md |
| Clean clone builds and starts with README steps | DONE — cloned to a fresh directory, `pnpm install --frozen-lockfile`, lint clean, typecheck 0 errors, 481 tests pass (2026-12-19, macOS arm64) |
| Every URL in README and post drafts opens | DONE — `node docs/submission/link-check.mjs` passes; note: today README and drafts hold no external URLs, so this test must be re-run after the video and post links are added |
| No key, token or personal data in the repo or history | DONE — `.env.local` is gitignored and never committed; `docs/build-pack/08-reference/env.example` holds names only; secrets live in the keychain or in-memory |
| No sample or hardcoded case data in the shipped build | DONE — `pnpm scan:no-sample` passes (181 files) |
| OpenUI's real work visible in the repo | DONE — `packages/openui-lib`, `packages/model`, README "How OpenUI does real work" |
| Video shows a real Monid call | OWNER — needs the owner's Monid key and spend cap first |
| Private display on unchosen values in the video | OWNER — check against `video-storyboard.md` |
| Repo visibility flip | OWNER confirms build-pack contents, then the flip (HUMAN-1) |

## After submitting

All rows are the owner's; the entry and post links go in `docs/submission/links.md` after HUMAN-9.
