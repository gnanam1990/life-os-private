# Life OS | Rules for every coding agent

These rules apply to both agents that build Life OS: Claude (even module numbers) and Devin (odd module numbers). This file is copied to the repo root by module M00. Keep it under 16,384 bytes: Devin reads only that much.

The full pack is in `docs/build-pack/`. Start with `docs/build-pack/WORK-SPLIT.md`, then your module spec in `docs/build-pack/05-modules/`.

## 1. What is being built

Life OS is a local-first personal decision app. A change in one part of life (a broken appliance, a late refund, a renewal) becomes a case. The app shows what each option does to the plans the owner has protected. Screens are generated with OpenUI from the state of the case. There is no chat window.

It ships from one TypeScript codebase as desktop apps (Windows, Linux, macOS) and mobile apps (Android, iOS).

## 2. Rules that are never broken

1. **Nothing shipped is mocked.** No sample data, no recorded mode, no canned result, no placeholder screen in application code. A feature is done only when it runs on real input, calls the real source or computes in code, saves its result, and has a test on the real path. A missing key or source shows "not set up" and offers manual entry.
2. **Test doubles live only in tests.** Recorded responses and fakes are allowed under `**/__tests__/**`, `fixtures/**` and `e2e/**`. `pnpm scan:no-sample` enforces this.
3. **Code decides money, permissions and safety.** Money is integer minor units with a currency. No floating point. No model output is used in any number, permission, stance or authority decision.
4. **The model writes IDs and labels, never amounts.** Model output is validated at the boundary and can be thrown away without losing anything.
5. **No chat.** No message box, thread or prompt field in the UI.
6. **English only** in the product.
7. **No secret in code, logs, fixtures, PR text or chat.** The owner types keys. An agent never types, prints or commits one.
8. **No outside action by an agent.** Never create an account, sign in, accept terms, post, submit a form, pay, or spend credits. Stop and ask at every step marked `[HUMAN]`.
9. **Stay in your lane.** Edit only the folders of your lane, and inside a module only the paths the spec lists (section 6).
10. **Report honestly.** "Done" means verified on the real path. If something was only built, or only tested against a recorded response, say exactly that. Do not state whether the whole product can or cannot be finished by a date.

## 3. Stack

- Node 22.13 or newer, pnpm workspaces, TypeScript strict (`noUncheckedIndexedAccess`).
- Packages are `@lifeos/<name>`. The tree is in `docs/build-pack/02-TDD.md` section 3.
- One core, three hosts: `@lifeos/app-core` runs in Node (`apps/service`), in Electron (`apps/desktop`) and inside a phone web view (`apps/mobile`). A host supplies ports only.
- **Isomorphic packages** import nothing from Node: `contracts`, `core`, `store` (outside `src/drivers/`), `monid`, `importers`, `monitors`, `app-core`, `model`, and the `server` entry of `openui-lib`. Use Web Crypto, `Uint8Array`, and the injected `HttpClient`. `pnpm check:isomorphic` enforces this.
- UI: React, Vite, Tailwind. Generated UI: `@openuidev/react-lang` and `@openuidev/lang-core`, pinned exactly.
- Tests: Vitest, fast-check, Playwright, pytest for the Python worker.
- `DO_NOT_TRACK=1` everywhere.

A library named in the design with a warning sign is proposed, not confirmed. The module that first uses it pins it and records the result in `docs/PROVEN.md`. If it fails, record the replacement in `docs/DECISIONS.md`. Do not change a port to fit a library.

## 4. Commands

```
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test              # no key, no network
pnpm test:live         # real-path suites; skipped without keys
pnpm e2e
pnpm build
pnpm scan:no-sample
pnpm check:isomorphic
```

## 5. One module, one branch, one pull request

1. `git switch main && git pull && git switch -c mXX-<name>`
2. Write the tests in the spec first. Run them. See them fail for the right reason.
3. Implement until they pass. Add your line to `docs/STATUS.md`, and to `docs/PROVEN.md` or `docs/DECISIONS.md` where something was measured or decided.
4. Local gates: `pnpm verify` (lint, typecheck, test, scan:no-sample, check:isomorphic, build, web build, e2e). GitHub Actions cannot run for this repo, so this is the CI. See `docs/LOCAL-CI.md`.
5. `gh pr create` with the PR template filled in: what changed, evidence, Definition of Done checklist, paths touched, contracts changed (yes or no), hand-off.
6. Run `pnpm verify` locally on the final commit and paste its summary block in the PR body. Never wait for GitHub checks; they are manual-only. Fix any failing step on the branch.
7. Review your own diff with `gh pr diff` against the Definition of Done and your paths.
8. `gh pr merge --squash --delete-branch`. If you cannot merge, comment `READY TO MERGE` and stop.
9. Do not start the next module before the merge.

Never push to `main`. Never merge unless `pnpm verify` passes on the final commit. Never skip a hook. Commit messages follow `<type>: <description>` with types feat, fix, refactor, docs, test, chore, perf, ci. No attribution lines.

## 6. Who owns which folder

| Folder | Owner |
|---|---|
| `packages/contracts`, `core`, `store`, `monid`, `importers`, `monitors`, `app-core`, `connector-sdk` | Devin |
| `apps/service`, `.github/workflows/release.yml`, `tools/release` | Devin |
| `packages/openui-lib`, `model`, `platform-desktop`, `platform-mobile`, `ocr-client` | Claude |
| `apps/web`, `apps/desktop`, `apps/mobile`, `workers/ocr`, `e2e`, `tools` (except `tools/release`), `fixtures/monid/recorded` | Claude |
| Composition roots: `apps/service/src/main.ts`, `apps/desktop/src/compose.ts`, `apps/mobile/src/compose.ts` | Claude, in M16, M20, M36 only |
| `docs/DECISIONS.md`, `docs/PROVEN.md`, `docs/STATUS.md` | Both. Append one line. Never rewrite |

A bug in the other lane's folder: open an issue with a failing test. Do not fix it in place.

## 7. Changing a shared type

`packages/contracts` is the meeting point of the two lanes. After the tag `contracts-v1`:

- A change goes in its own PR on a branch `contracts/<what-changes>`, with only the contract change and its tests.
- Changes are additive: new fields are optional, new enum values are appended. A rename or removal needs the owner's yes.
- The PR description starts with `CONTRACT CHANGE` and names the modules affected. Add one line to `docs/DECISIONS.md`.

## 8. Code rules

- Return new objects. Do not mutate inputs.
- Files under 800 lines, functions under 50 lines, nesting at most 4 levels.
- Validate every input at a boundary with a zod schema from `@lifeos/contracts`. Fail fast with a clear error code.
- Handle every error explicitly. No empty `catch`. No silent fallback to another source.
- No `console.log` left in code. Logs never contain case content, prompts, replies or keys.
- Names say what a thing holds or does. Constants for thresholds and limits.
- Every repository read takes a scope argument (vault, workspace, actor).
- Every state change takes a request ID and, for an existing record, the expected revision.
- Every outbound request goes through the lookup broker or the model client, is checked against an allow-list, and writes a receipt row at call time.
- Text that comes from a listing, a review, a post or a message is untrusted. It is never treated as an instruction.

## 9. Tests

- Tests first, in every module. Arrange, Act, Assert. Test names describe behaviour.
- 80% line coverage or more. 100% branch coverage for money, the engine, the Advisor rules, ledger allocation, the action state machine and learning eligibility.
- The default run needs no key and no network. An in-test HTTP server replays the recorded responses in `fixtures/monid/recorded/`.
- Do not weaken or delete a test to get green. Fix the code, or stop and report why the test is wrong.

## 10. Model calls

Only the calls listed in `docs/build-pack/02-TDD.md` section 9 exist. Each has a written system prompt, a schema and validation. A model request never carries an amount, a name or account data. A workspace with route `none` (Health, identity documents) never calls a model. A remote model is called "hosted" or "self-hosted", never "on-device".

## 11. Owner steps

A step marked `[HUMAN-n]` in a spec belongs to the owner. Stop, say what you need, and wait. Typical ones: confirming repo visibility, creating an account or a key, choosing a model endpoint, providing a real file, watching a notification arrive, signing material, recording, posting and submitting.

## 12. Project records

- `docs/STATUS.md`: one line per merged module.
- `docs/PROVEN.md`: what was checked, how, the result, evidence, platform, date. Results are "confirmed", "not confirmed" or "replaced by …".
- `docs/DECISIONS.md`: one line per decision, with an ID such as `D-storage`.

## 13. Hand-off at the end of every session

```
Goal:     <the module goal>
Progress: <only what is verified, with the PR link>
Next:     <one action>
Status:   Active | Waiting | Blocked | Done
Not verified: <what was built but not run on the real path, or "nothing">
```

## 14. Notes for Devin

- You need no secret and no real personal file. If a task seems to need one, stop and say so.
- Environment: Node 22.13 or newer, `corepack enable`, `DO_NOT_TRACK=1`, `pnpm install --frozen-lockfile`.
- Your packages must pass `pnpm check:isomorphic`. Node built-ins are allowed only in `packages/store/src/drivers/`, `apps/service/` and `tools/release/`.
- Real-path verification of your code runs in the Claude lane's integration modules (M16, M20, M36) through `pnpm test:live`. Write your `test:live` suites so they skip cleanly without keys.

## 15. Notes for Claude

See `CLAUDE.md` at the repo root.
