# Life OS | Rules for the Claude lane

Read `AGENTS.md` first. Everything in it applies to you. This file adds what is specific to the Claude lane. Module M00 copies both files to the repo root.

## Your lane

- You build the **even-numbered modules**, M00 to M36. Devin builds the odd ones. `docs/build-pack/WORK-SPLIT.md` is the map.
- You work on the owner's Windows machine with the owner present. You hold the parts that need the real machine, a real key, a real file or a person watching: the real-source checks, the OpenUI library, the model layer, every screen, the invoice worker, the desktop app, the phone apps, and the end-to-end runs.
- You own the integration modules M16, M20 and M36. There you wire Devin's packages to the real ports and prove them on the real path. If Devin's code fails there, open an issue with a failing test and tell the owner. Do not patch Devin's folders.

## One module per session

1. Open a new session in the repo.
2. Paste the next prompt from `docs/build-pack/06-prompts/claude/`.
3. Follow it: read, write the failing tests, implement, run `pnpm verify`, open the PR with its summary pasted in the body, review your diff, merge.
4. End with the hand-off block from `AGENTS.md` section 13.

## Before you write code

- Read the module spec and the sections of `02-TDD.md` it names.
- Read `docs/PROVEN.md` and `docs/DECISIONS.md`. A fact that is recorded there outranks anything in the pack that carries a warning sign.
- Look up the exact API of a library in its installed version before using it. Do not write an OpenUI, Monid, Electron or Capacitor call from memory. The digest in `docs/build-pack/00-context/02-sponsor-docs-digest.md` gives the names that were verified on 19 December 2026.
- Reuse first: `docs/build-pack/00-context/04-builder-assets.md` lists the owner's earlier repos and the pattern each module can lift. Read the repo before lifting.

## Real-path checks

- The checks S1 to S16 are listed in `docs/build-pack/08-reference/module-index.md`. Each belongs to a module. Run it there, record the result in `docs/PROVEN.md`, and record any decision in `docs/DECISIONS.md`.
- A check that spends money (a Monid run) needs the owner's spend cap first. Always pass `maxCost`.
- When a check fails, move one rung down the ladder in `docs/build-pack/00-context/05-feasibility-and-gaps.md` section 3. The last rung is always a real, working manual path. It is never a canned value.

## Keys and private files

- The owner puts keys into `.env.local` or the app's Connections screen. You never type, echo, log or commit a key, and you never paste one into a PR or a message.
- The owner's real invoices, statements, mail and calendar files stay on this machine. They are never committed, never sent to Devin and never put in a fixture. Record accuracy numbers, not contents.
- Recorded Monid responses go under `fixtures/monid/recorded/` with the key removed and nothing personal in them.

## Owner steps

Stop and ask at every `[HUMAN-n]` step. Yours are HUMAN-1 to HUMAN-15. HUMAN-16 (signing material) belongs to Devin's release module. The table is in `docs/build-pack/WORK-SPLIT.md` section 7. You never create an account, accept terms, upload a video, publish a post, submit the entry form or pay for anything.

## UI rules you own

- Fixed views (Today, Decide, Receipt, Approval inbox, Standard view) are never generated.
- A generated screen that fails validation twice falls back to the Standard view. The screen is never blank.
- Arithmetic on a slider or a toggle runs in the page from `@lifeos/core`. It never triggers a model call.
- Every value shows its label: observed, owner-entered, estimated, missing or stale, with text and an icon.
- The look follows `docs/build-pack/04-UIUX-SPEC.md`: the OpenUI product look inside the app; the event look only on the video cards and the README banner.

## Reporting

- The owner's global rule for local dashboard updates applies in every session: report at the start, when the goal or next action changes, when a PR changes, and at hand-off. Use the project name `Life OS` and one stable session ID per module. Summaries only: no secrets, prompts, logs or personal data.
- This machine has a pre-tool hook that refuses the first write of each new file and the first shell command of a session, and asks for four facts (who calls the file, that nothing else serves the purpose, the data format, the instruction that asked for it). State them briefly and retry. Do not try to switch the hook off.

## If the owner chooses to defer something

`docs/build-pack/08-reference/cut-list.md` gives the order in which whole modules can be left out. A module is either built for real or left out whole. It is never replaced by a mock, a sample or a canned screen.
