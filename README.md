# Life OS

One app for a person with many roles. When something changes — a broken appliance nine days before a family trip — Life OS shows what each option does to the plans the owner has protected, gives three separate opinions computed in code, saves the decision, and keeps watching until the outcome is verified.

- **No chat window.** Screens are composed with OpenUI from the state of the case.
- **Code owns the numbers.** Money, permissions and stances are computed in code. The model only arranges IDs and labels.
- **Real prices, with a cost cap.** Public listings come through Monid; every outside call is on the Receipt screen.
- **Local first.** One encrypted vault per role, on the device. No account, no telemetry.

## Install and run

Requires Node 22.13 or newer.

```sh
corepack enable
export DO_NOT_TRACK=1   # required: blocks the OpenUI install-time telemetry hook
pnpm install --frozen-lockfile
pnpm lint && pnpm typecheck && pnpm test
pnpm scan:no-sample
pnpm check:isomorphic
```

`pnpm test` needs no key and no network. `pnpm test:live` runs the real-path suites and skips cleanly without keys.

## Layout

`packages/` holds the product logic (`@lifeos/*`), `apps/` the three hosts (service, desktop, mobile) plus the web bundle, `workers/ocr` the invoice-reading worker, `docs/build-pack/` the full plan the build follows. `docs/STATUS.md` tracks each module.

## What is proven

`docs/PROVEN.md` records each check as it runs, with evidence and platform. Nothing in the shipped app is mocked, sampled or replayed: test doubles and recorded responses exist only under `__tests__`, `fixtures/` and `e2e/`, enforced by `pnpm scan:no-sample`.

## Honest status

Works today, verified: the encrypted vault store, money and calculation engine, opinions computed in code, imports, ledger, watches, the desktop tray app, the OCR worker, and the wired integration (`pnpm dev` runs service + web + OCR worker; 12 end-to-end journeys pass against the real processes).

Not yet run on the real path, honestly: live screen generation needs the owner's model endpoint and key; live price lookup needs the owner's Monid key and spend cap; the first real case is the owner's to enter. Until a key exists the app says "not set up" and offers manual entry — it never shows a canned number.

## Local models

Life OS runs on three small models trained for it, inside [Ollama](https://ollama.com/download) on your own computer:

1. Install Ollama and start it.
2. Open Life OS. A card offers to set up the local models: an 8.4 GB download from the GitHub release `models-v1`.
3. Click **Set up the local models**. Life OS downloads them, checks every file, adds them to Ollama and uses them at once. If the download stops, click again: it carries on from where it stopped.

The same card is under Settings, Connections. Nothing downloads until you click. Without the desktop app, run `tools/local-model/setup-models.ps1` (Windows) or `tools/local-model/setup-models.sh` (macOS, Linux). Details: [`docs/LOCAL-MODELS.md`](docs/LOCAL-MODELS.md).

## Run it

```sh
pnpm dev       # service on 127.0.0.1:8787, web shell on localhost:5173, OCR worker on 127.0.0.1:8791
pnpm desktop   # the Electron tray app (prepares the renderer bundle first)
pnpm e2e       # the end-to-end journeys against real processes
```

Keys go in the app's Connections screen or in `.env.local` — typed by the owner, never committed.

## Invoice reading

The desktop app starts the invoice reader (`workers/ocr`, Python) by itself on 127.0.0.1:8791 and restarts it if it stops. The reader's code ships with the app; its Python environment is made once on your machine. Until it is, an invoice upload says it is not set up and you type the figures instead.

On Windows, with Python 3.12 installed (`py -3.12` works), run once, then restart Life OS:

```powershell
py -3.12 -m venv "$env:APPDATA\Life OS\ocr-worker\.venv"
& "$env:APPDATA\Life OS\ocr-worker\.venv\Scripts\pip" install -r "<install folder>\resources\ocr\requirements.txt"
```

On macOS, get Python 3.12 first (`brew install python@3.12`, or the installer from python.org); stock macOS does not include it. On macOS or Linux use `python3.12 -m venv` and `.venv/bin/pip` with the app's `resources/ocr/requirements.txt`. From a source checkout, the reader also uses `workers/ocr/.venv` (the `pnpm dev` setup). The app's log names the exact paths when the environment is missing.
