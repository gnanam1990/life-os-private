# Life OS

Decide with your own numbers, on your own device.

Describe what happened in one sentence. Life OS opens a case, lays out live cards for your budget, the plans you have protected and three opinions worked out in code, then waits for you to save the decision yourself. The vault stays encrypted on your device, and three small models trained for the app run on your own computer through Ollama.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/landing/src/shots/app-dark-1600.webp" />
  <img src="apps/landing/src/shots/app-light-1600.webp" width="800" alt="The Life OS app. A conversation about a washing machine has opened a repair-or-replace case card with an Open board button." />
</picture>

**[Landing page](https://gnanam1990.github.io/life-os/)** · **[Download v0.1.0](https://github.com/gnanam1990/life-os/releases/tag/v0.1.0)** · **[Launch film](https://github.com/gnanam1990/life-os/releases/download/demo-video/life-os-launch-film.mp4)** · **[2-minute demo](https://github.com/gnanam1990/life-os/releases/download/demo-video/life-os-demo-2min.mp4)** · **[Local models (models-v1)](https://github.com/gnanam1990/life-os/releases/tag/models-v1)**

Built for Burn the Chat (OpenUI Buildathon), Application track. For AI agents: [`llms.txt`](llms.txt) and [`AGENTS.md`](AGENTS.md).

## Try it in 2 minutes

1. **Install.** Download the Windows, macOS or Android file from the [v0.1.0 release](https://github.com/gnanam1990/life-os/releases/tag/v0.1.0) and install it ([unsigned-build notes](#download-and-install)).
2. **Pick a model (optional).** Start [Ollama](https://ollama.com/download) and use the setup card to fetch the three local models, or save a hosted key in Connections. With neither, everything that needs a model says "not set up" and the rest still works.
3. **Set up.** Enter your market and currency, then create a workspace.
4. **Type one sentence.** For example: "Our washing machine stopped draining. The repair shop quoted ₹6,500 to replace the drain pump. A new front-loader costs ₹32,000. My budget this month is ₹40,000."
5. **Decide.** Open the board, read the three opinions, save your choice on the sealed Decide card, then open the Receipt to see every call that left the device.

From source instead: `corepack enable`, `DO_NOT_TRACK=1 pnpm install --frozen-lockfile`, `pnpm dev`, then open localhost:5173 ([details](#build-from-source)).

## Contents

- [Try it in 2 minutes](#try-it-in-2-minutes)
- [How it works](#how-it-works)
- [Features](#features)
- [How OpenUI does real work](#how-openui-does-real-work)
- [Architecture](#architecture)
- [Local models](#local-models)
- [Privacy and local-first](#privacy-and-local-first)
- [Download and install](#download-and-install)
- [Invoice reading](#invoice-reading)
- [Build from source](#build-from-source)
- [Status](#status)
- [License and notices](#license-and-notices)

## How it works

The rule that runs through the whole app: **code decides, the model composes.** Money, stances, permissions and the decision itself are computed in code. A model may read an unclear message, arrange a board of cards, or draft a message you edit. Every model reply is checked before it is used and can be thrown away without losing anything.

1. **You type one sentence.** "Our washing machine stopped draining. The repair shop quoted ₹6,500 to replace the drain pump. A new front-loader costs ₹32,000. My budget this month is ₹40,000." Code rules in `packages/core/src/thread/` read the intent and pull out every figure. A case opens, and quote and budget cards appear already filled in. A figure you type is stored as owner-entered, not as a model's guess, and nothing is saved until you press Save.
2. **It asks before it guesses.** When code cannot tell what a message means, it offers choices. If a model is set up, it reads a masked copy first: every amount, date, model number, link, email and account number is replaced by a `[slot_n]` token, so the model can only point at values, never see or invent them.
3. **Cards appear in the conversation.** The case, the budget, plan impact (what each option does to money you have set aside, like a family trip) and three opinions: Advisor, Challenger and Mirror, each computed in code. A model arranges the board with OpenUI from IDs and labels only. Sliders and toggles recompute in the page with no model call.
4. **You decide on a sealed card.** The Decide card is written by code, not the model, and only its own button saves. An option with a missing figure says so instead of guessing it.
5. **It saves. Nothing is bought.** Saving keeps your choice, your reason and a check-in date. Life OS never pays, orders or sends on its own. A quote request is a draft you copy or open in your own mail app.
6. **You get a Receipt.** Every call that left the device is listed: the endpoint, which fields were sent, and what was held back.

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/landing/src/shots/decide-dark-690.webp" />
  <img src="apps/landing/src/shots/decide-light-690.webp" width="390" alt="Sealed Decide card: Code wrote this card and only its button saves. Options Repair, Replace and Wait, then Reason, Check-in date and Save decision." />
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/landing/src/shots/receiptcard-dark-690.webp" />
  <img src="apps/landing/src/shots/receiptcard-light-690.webp" width="390" alt="Receipt: calls to local_model on this computer, fields sent masked_text, status Ok, and the list of what was not sent." />
</picture>
</p>

## Features

Each feature says what code does and what, if anything, a model does.

| Feature                                                                               | Code                                                                                                                                                                                                                               | Model                                                                                                               |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Conversation and cases**                                                            | Reads the intent with rules, extracts figures, opens the case, posts prefilled cards (`packages/core/src/thread/`, `packages/app-core`)                                                                                            | Only when the rules are unsure: picks one intent from a closed list and names the `[slot_n]` tokens (`lifeos-read`) |
| **Board** with tabs Capture, Compare, Plan impact, Opinions, Decide, Receipt, Outcome | Every figure: what each option leaves, which options are incomplete or stale (`packages/core` money and engine)                                                                                                                    | Arranges the generated tabs as an OpenUI program from IDs and labels (`lifeos-screen`)                              |
| **Three opinions**                                                                    | Advisor (rules over the computed options), Challenger (the most important missing or conflicting fact), Mirror (your confirmed past decisions of the same type, urgency and price-to-budget band; it holds back until there are 3) | Writes no stance; a board is refused if a stance differs from code                                                  |
| **Seven case kinds**                                                                  | Repair or replace, buy or wait, renew or cancel, recover money, book or hold, resolve a conflict, review a judgement, each a template with its own calculation                                                                     | Same board composition                                                                                              |
| **Labelled values**                                                                   | Every figure carries observed, owner-entered, estimated, missing or stale, with text and an icon                                                                                                                                   | None                                                                                                                |
| **Decide and outcome**                                                                | The sealed Decide card, the decision record, a check-in that posts back into the conversation when it is due                                                                                                                       | None                                                                                                                |
| **Drafts**                                                                            | Masks the source, checks the draft, hands it off (copy, `mailto:`, `.eml`); the case records "handed off", never "sent"                                                                                                            | Writes the draft you then edit (`lifeos-draft`)                                                                     |
| **Price lookups and watches**                                                         | Monid lookups with your key under a spending cap you set; one alert per crossing; "not set up" and manual entry without a key                                                                                                      | None                                                                                                                |
| **Invoice reading and imports**                                                       | Local OCR worker (PDF text layer first, PaddleOCR for scans) with per-field confidence; statement, receipt, `.eml` and `.ics` importers                                                                                            | None                                                                                                                |
| **Workspaces and vaults**                                                             | One encrypted vault per role, grants of one named field with a purpose and expiry, revocation                                                                                                                                      | None                                                                                                                |
| **Receipt, private display, panic lock, backup**                                      | See [Privacy and local-first](#privacy-and-local-first)                                                                                                                                                                            | None                                                                                                                |

Today, Decide, the Receipt, the Approval inbox and the Standard view are fixed screens built by code and are never generated. With no model set up, the app says so and you enter everything by hand. It never fills in a number.

## How OpenUI does real work

Every generated card in the app is an OpenUI Lang program written by a model and checked by code before it shows.

- **The library.** `packages/openui-lib/src/library.tsx` defines 13 components (budget envelope, offer card, opinion columns, decision bar, watch card and more) with `defineComponent` and `createLibrary` from `@openuidev/react-lang`. `src/groups/` adds a component group per case kind. `openui generate` writes the spec the model is prompted with.
- **The prompt.** `packages/openui-lib/src/server.ts` builds the system prompt with `generateSystemPrompt` from `@openuidev/lang-core`, plus fixed rules: program only, use only IDs from the input, never write an amount, every opinion stance must equal the one code computed.
- **The input.** `buildCaseDescription` in `packages/core` produces the only thing the model receives: case kind, option IDs and states, missing items, locked items and the computed stances. Its schema is strict and has no field that can hold an amount.
- **The check.** `validateProgram` parses the reply with OpenUI's `createParser` and rejects it if the root is not `Screen`, if it has parse errors or unresolved names, an unknown ID, any amount or currency symbol, or an opinion stance that differs from code.
- **The loop.** `ModelClient.generateScreen` in `packages/model/src/index.ts` retries once with the validator's errors. On a second failure the app shows the Standard view, built by code, with a line saying why. The screen is never blank.
- **The render.** `apps/web` renders the program with OpenUI's `Renderer`. In the conversation (`apps/web/src/chat/parts/openui-part.tsx`) the program is validated again before it renders, and each component loads its figures by ID from code. A board made before your latest figures says so and points to the current one.

## Architecture

One core, three hosts. All product logic is TypeScript in `packages/` that runs unchanged in Node, in the Electron main process and inside a phone's web view (`pnpm check:isomorphic` bundles the core for a browser target and fails on any Node import). A host supplies only ports: storage, keys, HTTP, notifications and files.

```mermaid
flowchart TB
    UI["apps/web: React app<br/>fixed views + OpenUI Renderer"]
    UI -->|"HTTP (browser) · IPC (desktop) · in-process (phone)"| CORE
    subgraph CORE["@lifeos/app-core: routes and policy"]
        DOMAIN["@lifeos/core<br/>money, engine, opinions, thread rules"]
        STORE["@lifeos/store<br/>encrypted vaults"]
        MODEL["@lifeos/model<br/>read, screen, draft clients"]
        MONID["@lifeos/monid<br/>lookup broker, receipt log"]
        OTHER["monitors · importers"]
    end
    CORE --- HOSTS
    subgraph HOSTS["Hosts"]
        SVC["apps/service: Hono on 127.0.0.1"]
        DESK["apps/desktop: Electron"]
        MOB["apps/mobile: Capacitor"]
    end
    MODEL -->|"masked text or IDs only"| OLLAMA[("Ollama on this computer<br/>lifeos-read / screen / draft")]
    MODEL -.->|"fallback, your key"| HOSTED[("OpenAI-compatible endpoint")]
    MONID -->|"your key, cost cap"| MONIDAPI[("Monid API")]
    DESK --> OCR["workers/ocr: Python on 127.0.0.1"]
```

| Path                                           | What it holds                                                                                                                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/contracts`                           | Zod schemas, enums, ports and the route table shared by every package                                                                                                    |
| `packages/core`                                | Money and the calculation engine, labels, case templates, opinions, the case description, thread rules and slot masker, ledger, access, policy, actions, learning, audit |
| `packages/app-core`                            | `createLifeOs(ports).handle(request)`: every API route, the conversation backend, the screen pipeline, workspaces                                                        |
| `packages/store`                               | Vault databases: drivers, repositories, migrations, AES-256-GCM sealing                                                                                                  |
| `packages/model`                               | OpenAI-compatible model client with no vendor SDK: screen generation, message reader, drafting client, masking, per-agent model names                                    |
| `packages/openui-lib`                          | The OpenUI component library, case-kind groups, generated spec, system prompt and validator                                                                              |
| `packages/monid`                               | Monid client, lookup broker with field allow-lists and cost cap, receipt log                                                                                             |
| `packages/monitors`                            | Watches, the tick scheduler with catch-up, monitor rules                                                                                                                 |
| `packages/importers`                           | Statement, receipt, `.eml`, `.ics` and register importers with identity masking                                                                                          |
| `packages/connector-sdk`                       | Connector contract, conformance kit, webhook checks, local MCP server                                                                                                    |
| `packages/platform-desktop`, `platform-mobile` | Host ports: key stores, file store, notifier, tray, the mobile database driver                                                                                           |
| `packages/ocr-client`                          | Client for the local OCR and speech worker                                                                                                                               |
| `apps/web`                                     | The React app (Vite, Tailwind), used by all three hosts                                                                                                                  |
| `apps/service`                                 | Hono host on 127.0.0.1 for the browser and the tests                                                                                                                     |
| `apps/desktop`                                 | Electron shell for Windows and macOS (also builds for Linux), local model probe and model setup                                                                          |
| `apps/mobile`                                  | Capacitor shell for Android and iOS                                                                                                                                      |
| `apps/landing`                                 | The landing page on GitHub Pages                                                                                                                                         |
| `workers/ocr`                                  | Python worker on 127.0.0.1: PDF text layer, PaddleOCR PP-OCRv5 for scans, speech endpoint. It makes no outbound request                                                  |
| `tools/local-model`                            | Training data generators, Daytona runner, scoring, Modelfiles, manifest and setup scripts for the local models                                                           |
| `docs/build-pack`                              | The plan the build follows: PRD, technical design, test plan, UI spec, module specs                                                                                      |

Nothing in the shipped app is mocked, sampled or replayed. Test doubles and recorded responses exist only under `__tests__`, `fixtures/` and `e2e/`, enforced by `pnpm scan:no-sample`.

## Local models

Life OS makes three kinds of model call. Each has its own small model, trained for that one job and served by [Ollama](https://ollama.com/download) on your computer:

| Agent            | Ollama name     | Client in `packages/model` | Input                                                 | Output, checked by                                                                        |
| ---------------- | --------------- | -------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Read a message   | `lifeos-read`   | `MessageReaderClient`      | Your text with every value replaced by `[slot_n]`     | JSON `{intent, slotRefs, replyText?}`, `ReadMessageOutputSchema` and the model-line rules |
| Compose a screen | `lifeos-screen` | `ModelClient`              | The case description: IDs, states, labels, no amounts | OpenUI Lang program, `validateProgram`                                                    |
| Draft a message  | `lifeos-draft`  | `DraftingClient`           | The masked source text you previewed, and a purpose   | Plain text you edit, the draft checks                                                     |

### How they were trained

Full record: [`tools/local-model/task/RESULTS.md`](tools/local-model/task/RESULTS.md), plan in [`PLAN.md`](tools/local-model/task/PLAN.md).

- **Base.** [Qwen/Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B) (Apache-2.0), named in `tools/local-model/ollama/task/manifest.json`. Gemma 4 E4B was trained for all three agents too; Qwen won on drafts (Gemma's drafter wrote names not in the source in 7 of 200 drafts) and is half the size on disk.
- **One LoRA adapter per agent.** bf16 LoRA (`tools/local-model/task/daytona/remote/train.py`; defaults rank 16, alpha 32, learning rate 2e-4, 2 epochs) on the attention and MLP projections of the language layers. Loss is on the final answer only, and prompts are rendered with the model's chat template with thinking off, exactly as the app sends them.
- **Synthetic data, no personal data.** Every example is built in TypeScript (`tools/local-model/task/src/`) from the app's own prompt builders, slot masker, schemas, rules and OpenUI validator, so every training answer is one the app accepts.
  - Reader: messages from templates per intent, with amounts and dates in many formats, typing noise, prompt-injection wrappers and vague messages labelled `help`. Every fifth template per intent is held out for the test set. A second round added 5,149 mixed-language and indirect messages.
  - Screen: 6,000 case descriptions shaped like the ones `screen-pipeline.ts` builds; every target program passes `validateProgram`, and some rows are retry turns.
  - Drafts: 4,500 source texts (replies, reminders, notices). A larger teacher model wrote the drafts; a draft was kept only if it passed `checkDraft` and a judge model (Qwen3.5-27B) accepted it.
- **Held-out evaluation.** Reader: 2,156 test messages from never-trained templates (1,214 of them reach the model because the code rules cannot read them) plus 95 hand-written messages in Indian English, Tanglish and indirect phrasing that no generator produced. Screen: 300 test cases, counted only if the app's `validateProgram` accepts the program. Drafts: 200 test sources scored with `checkDraft`.
- **Where it ran.** On rented [Daytona](https://www.daytona.io/) GPU sandboxes (`tools/local-model/task/daytona/dt.py`): H100 for training and evaluation, RTX 4090 for the Ollama speed tests. All sandboxes were deleted afterwards. Nothing ran on the owner's own GPU.
- **Merge and quantize.** `remote/export.sh` converts the base to a 16-bit GGUF with llama.cpp, converts each adapter, merges it into the base with `llama-export-lora`, and quantizes once to Q4_K_M (2.78 GB per agent). Ollama 0.40 no longer loads LoRA adapters, so each agent is a merged model of its own. Each takes about 3.5 GB of VRAM loaded, so all three fit in 12 GB.

### Results

**1. Recorded in the repo** (`RESULTS.md`, 19 and 20 December 2026, held-out sets above). Untrained models were scored the same way; "before" is the model the app used until then.

| Agent                                    | Before (untrained)                        | After (trained)                                                    |
| ---------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------ |
| Read a message, intent accuracy          | `gemma4:e4b` 45.9%; 43.2% on hand-written | 99.2% on the served Q4 file (99.3% in bf16); 96.8% on hand-written |
| Compose a screen, valid on the first try | `gemma4:12b` 87.7%; `gemma4:e4b` 58.3%    | 100%, and 36 of 36 real app boards in the live test                |
| Draft a message, pass the draft rules    | `gemma4:12b` 29.5%; `gemma4:e4b` 10%      | 100% of 200                                                        |

A strict judge (Qwen3.5-27B: owner's voice, answers rather than restates, adds nothing) accepted 29.0% of the trained drafts against 7.5% for `gemma4:12b`; the teacher's own drafts passed it 25% of the time.

Speed on an RTX 4090 with Ollama 0.40.16, Q4_K_M:

| Agent           | p50    | p95    | VRAM loaded |
| --------------- | ------ | ------ | ----------- |
| `lifeos-read`   | 0.53 s | 0.68 s | 3.5 GB      |
| `lifeos-screen` | 3.0 s  | 4.2 s  | 3.5 GB      |
| `lifeos-draft`  | 0.90 s | 1.20 s | 3.5 GB      |

**2. Independent re-check on the owner's PC** (20 December 2026), trained models against the untrained `gemma4:12b` that was installed before. Smaller sets, and not yet written into `docs/`. The trained models ran on the CPU there, so latency was not compared.

| Agent                                                     | Trained  | Untrained `gemma4:12b` |
| --------------------------------------------------------- | -------- | ---------------------- |
| Read a message, intent accuracy, 40 held-out messages     | 97.5%    | 70%                    |
| Read a message, 20 hand-written messages                  | 95%      | 50%                    |
| Compose a screen, valid OpenUI on the first try, 10 cases | 10 of 10 | 9 of 10                |
| Draft a message, pass the draft rules, 12 sources         | 12 of 12 | 1 of 12                |

In the screen check, no program contained an invented amount.

### Setting them up

The three GGUF files are on the public release [`models-v1`](https://github.com/gnanam1990/life-os/releases/tag/models-v1). GitHub allows 2 GB per asset, so each file is split into two parts (`.part00`, `.part01`); joined in order they are the original file. `SHA256SUMS` lists both parts and each whole file, and the release carries a `NOTICE` and the Qwen3.5-4B Apache-2.0 licence. `tools/local-model/ollama/task/manifest.json` holds the addresses, sizes, sha256 values, chat template and parameters (thinking off, `num_ctx` 8192, temperature 0), and every setup path reads it.

- **Desktop app, one click.** When Ollama answers at 127.0.0.1:11434 and a model is missing, a card offers **Set up the local models**, naming the size (8.4 GB) and the source. The same card is under Settings, Connections. Nothing downloads until you click. It checks free disk space, downloads both parts (a stopped download resumes with an HTTP Range request), checks each part and the joined file against the manifest, adds the file to Ollama and creates the model, then deletes the parts. Each download is logged in the app's data folder and listed in Connections. If Ollama is not running, the card says so and links to its download page. (Code: `apps/desktop/src/model-setup/`.)
- **Scripts.** `tools/local-model/setup-models.ps1` (Windows) and `setup-models.sh` (macOS, Linux; needs `ollama`, `curl` and `node`) download with `curl -C -`, check, join and create the same three models. A model whose file cannot be fetched or does not match falls back to the untrained `gemma4:e4b` (reader) or `gemma4:12b` (screen, drafts).

### How the app picks a model

On launch the desktop app asks Ollama for its model list (`GET 127.0.0.1:11434/api/tags`, 800 ms timeout, no data sent; `apps/desktop/src/model-config.ts`). If Ollama answers, boards go to `lifeos-screen`, drafts to `lifeos-draft` and the reader to `lifeos-read`, with no key and reasoning off. If it does not, the app uses a hosted OpenAI-compatible endpoint (default `api.openai.com`, `gpt-4o-mini`) with the key you save in Connections. Environment variables override each part (`docs/LOCAL-MODELS.md`). With neither, the app says "not set up".

`tools/local-model` also holds a separate kit (`export-dataset.ts`, `train/`) for a personal first-choice adapter trained only on your own past decisions (build-pack module M31). It refuses to train below 400 effective cases with 100 held out. Only a smoke run on twelve hand-written decisions has been done with it; no personal adapter exists.

## Privacy and local-first

- **No Life OS cloud, no account, no telemetry.** The app and its service run on your device. The desktop main process sets `DO_NOT_TRACK=1`, and builds from source need it too, because one OpenUI package has a telemetry-only install hook.
- **Encrypted vaults.** One vault per role (family, money, health and so on). On desktop and in the service, every record and attachment is sealed with AES-256-GCM before it is written; a wrong key is refused at open. Keys live in the macOS Keychain, or on Windows and Linux in a file encrypted with Electron `safeStorage`. On phones the vault is a SQLCipher database with its key in the Keychain or Keystore, and Android refuses to fall back to plain storage.
- **Masking before any model call.** The reader gets slot tokens instead of values. The board gets a case description with no amount field. Drafts get exactly the text you previewed, with identity numbers and secrets masked; choose the local route if you want no hosted call. Health and identity workspaces send nothing to any model.
- **A Receipt for every outside call.** Message reading, board generation (each request, retries included), drafts and price lookups each write a row: endpoint, fields sent, fields not sent, time and status. Keys and content are never logged. Model downloads from the setup card are logged in Connections instead, because the vault may not exist yet on a fresh install.
- **Private display.** Hides amounts, names and typed case titles everywhere, with the real text left out of the page.
- **Panic lock.** Stops new grants, outside operations and learning; every route except local reads answers `LOCKED`, and the lock survives a restart.
- **Backups.** One file encrypted with AES-256-GCM, its key derived from a recovery key that is never inside the file.
- **Nothing acts for you.** Decisions save only from the sealed card. Anything that would act waits in the Approval inbox; trades, transfers and similar actions have no executor at all.

## Download and install

Every file, with `SHA256SUMS`, is on the [v0.1.0 release page](https://github.com/gnanam1990/life-os/releases/tag/v0.1.0). All three installers were rebuilt on 21 December 2026 from `main` at 9a437b0; check your download against `SHA256SUMS` on the release.

| Platform | File                                  | Needs                     | Signing                                              |
| -------- | ------------------------------------- | ------------------------- | ---------------------------------------------------- |
| Windows  | `life-os-0.1.0-windows-x64-setup.exe` | Windows 10 or 11 · x64    | Not code-signed yet.                                 |
| macOS    | `life-os-0.1.0-macos-arm64.dmg`       | macOS 12+ · Apple silicon | Not code-signed or notarized yet.                    |
| Android  | `life-os-0.1.0-android.apk`           | Android 8+                | Signed with a development key, not a Play Store key. |
| Web      | Run from source (below)               | Node 22.13+               | n/a                                                  |

- **Windows:** SmartScreen warns about an unsigned app. Choose **More info**, then **Run anyway**.
- **macOS:** macOS says it cannot verify the app. Open System Settings, Privacy and Security, and choose **Open Anyway**.
- **Android:** not on Google Play. Open the `.apk` on the phone and allow your browser or file manager to install apps when Android asks.
- **iPhone:** not a download yet. The iPhone app has run only in Apple's simulator.
- **Local models:** install [Ollama](https://ollama.com/download), start it, then use the setup card in the desktop app or the scripts above.

## Invoice reading

The desktop app starts the invoice reader (`workers/ocr`, Python) by itself on 127.0.0.1:8791 and restarts it if it stops. The reader's code ships with the app; its Python environment is made once on your machine. Until it is, an invoice upload says it is not set up and you type the figures instead.

On Windows, with Python 3.12 installed (`py -3.12` works), run once, then restart Life OS:

```powershell
py -3.12 -m venv "$env:APPDATA\Life OS\ocr-worker\.venv"
& "$env:APPDATA\Life OS\ocr-worker\.venv\Scripts\pip" install -r "<install folder>\resources\ocr\requirements.txt"
```

On macOS, get Python 3.12 first (`brew install python@3.12`, or the installer from python.org); stock macOS does not include it. On macOS or Linux use `python3.12 -m venv` and `.venv/bin/pip` with the app's `resources/ocr/requirements.txt`. From a source checkout, the reader also uses `workers/ocr/.venv` (the `pnpm dev` setup). The app's log names the exact paths when the environment is missing.

## Build from source

Requires Node 22.13 or newer.

```sh
corepack enable
export DO_NOT_TRACK=1   # required: turns off the OpenUI install-time telemetry hook
pnpm install --frozen-lockfile
pnpm lint && pnpm typecheck && pnpm test
pnpm scan:no-sample
pnpm check:isomorphic
```

`pnpm test` needs no key and no network. `pnpm test:live` runs the real-path suites and skips cleanly without keys. `pnpm verify` runs every gate, including the builds and end-to-end journeys; it is this project's CI.

```sh
pnpm dev       # service on 127.0.0.1:8787, web app on localhost:5173, OCR worker on 127.0.0.1:8791
pnpm desktop   # the Electron desktop app
pnpm e2e       # the end-to-end journeys against real processes
```

Keys go in the app's Connections screen or in `.env.local`, typed by you and never committed. Pointing the service at local models, and every model setting: [`docs/LOCAL-MODELS.md`](docs/LOCAL-MODELS.md).

## Status

Checked and recorded in [`docs/PROVEN.md`](docs/PROVEN.md), [`docs/RELEASE.md`](docs/RELEASE.md) and [`tools/local-model/task/RESULTS.md`](tools/local-model/task/RESULTS.md):

- **Trained local models.** The results above. The live app tests ran boards, message reading and drafts through the app's real clients against the served models.
- **Generated boards on real cases.** 12 cases of 6 kinds through the real routes and the unchanged validator: `lifeos-screen` 12 of 12 in each of three runs on an RTX 4090; earlier, `gemma4:e4b` 35 of 36 on an RTX 4080 Laptop GPU, the one miss a cold-load timeout.
- **Desktop on local Ollama.** On a fresh profile with no key, the Windows app generated a board with `lifeos-screen` and read a vague message with `lifeos-read`, and the Receipt listed the call as masked text to 127.0.0.1:11434.
- **Model setup.** The desktop setup code resumed an interrupted download, matched every sha256 and created a model in a real Ollama 0.40.16 equal to the script-made one; a real GitHub download resumed through the redirect. Confirmed on Windows; the macOS path has not been run.
- **Encrypted vault.** A wrong key is refused; the vault review checks pass (encryption at rest, grants and revocation, restore, clean outbound inspection); on the iPhone simulator the vault file has no plaintext SQLite header.
- **Integration.** End-to-end journeys pass against the real service and web processes.
- **Installers.** The Windows installer installs, runs and uninstalls; the macOS `.dmg` mounts and the app launches and opens a vault; the Android APK passes `apksigner verify`.

Not done yet:

- **No live Monid run.** Price lookup through Monid is wired with a spending cap, but no Monid key has been used. Without one the app says "not set up" and offers manual entry.
- **Hosted model untested with a real key.** The hosted fallback is built, but only the local Ollama route has been measured.
- **Unsigned builds.** Windows is not code-signed, macOS is ad-hoc signed and not notarized, and the APK uses a development key.
- **Not run on a real phone.** The APK has not been installed on a device; the iPhone app has run only in the simulator.
- **Scanned invoices.** The desktop invoice reader reads text PDFs once its Python environment is set up; scanned images need the full PaddleOCR install, which has not been run here. Typed entry always works.
- **First local draft is slow.** The first draft on a cold `lifeos-draft` took about a minute on this PC's CPU; later ones are quick.
- **Desktop speech** has no engine chosen yet; a typed question about a document works.

## License and notices

- **Life OS code.** This repository has no `LICENSE` file yet, so no open-source licence is granted for the Life OS code at this point; it is public to read.
- **Third-party code.** A few files are ported from [UI-TARS Desktop](https://github.com/bytedance/UI-TARS-desktop) (Apache-2.0). See [`NOTICE`](NOTICE), [`third_party/ui-tars-desktop/LICENSE`](third_party/ui-tars-desktop/LICENSE) and [`MODIFIED.md`](third_party/ui-tars-desktop/MODIFIED.md).
- **Models.** The `models-v1` files are Qwen3.5-4B (Apache-2.0, Alibaba Cloud / Qwen team) with a Life OS adapter merged in and quantized, distributed under the same licence. The release's `NOTICE` and `LICENSE-Qwen3.5-4B` have the details.
