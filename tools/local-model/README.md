# Local model kit

Everything needed to run Life OS on local models and to train a personal
first-choice adapter on a 12 GB NVIDIA GPU (tested: RTX 4080 Laptop, Windows 11,
WSL2 Ubuntu 24.04). Measured numbers and the reasoning behind the model choices
are in [`docs/LOCAL-MODELS.md`](../../docs/LOCAL-MODELS.md).

| Piece | Where |
|---|---|
| Ollama models for the app | `setup-models.ps1` (Windows), `setup-models.sh` (macOS, Linux), `ollama/*.Modelfile`; the desktop app sets them up itself (`apps/desktop/src/model-setup`) |
| Proof and speed check of the local route | `bench.ts` |
| Dataset exporter (vault to JSONL, M31 permissions and gate) | `export-dataset.ts`, `src/dataset.ts`, `src/vault-source.ts` |
| Training environment (WSL2) | `train/setup-wsl.sh`, `train/requirements.txt` |
| 4-bit QLoRA trainer | `train/train_lora.py` |
| Adapter to GGUF | `train/export_gguf.sh` |
| Merge into the Ollama base, requantize, import | `train/import-ollama.ps1`, `train/merge_gguf.sh`, `ollama/lifeos-firstchoice.Modelfile.in` |
| Held-out evaluation against baselines | `train/eval_heldout.py` |
| Pipeline smoke check | `smoke-run.ts`, `fixtures/smoke-examples.json` |
| Tests | `__tests__/dataset.test.ts` (vitest), `train/test_eval_heldout.py` (pytest) |

All commands run from the repo root in Windows PowerShell unless they start with
`wsl`. `<run>` is a run folder such as `$HOME\.lifeos\training\2026-12-20T09-00-00-000Z`
(in WSL the same folder is `/mnt/c/Users/<you>/.lifeos/training/<run name>`).

## 1. Local models for the app (once; already done on this PC)

```powershell
.\tools\local-model\setup-models.ps1
```

This pulls `gemma4:12b`, `gemma4:e4b` and `qwen3-embedding:0.6b`, then creates
`lifeos-screen` and `lifeos-draft` (Gemma 4 12B with an 8,192-token context and
temperature 0).

Point the app at them. For the service host (`pnpm dev`), in `.env.local` or the shell:

```
OPENAI_BASE_URL=http://127.0.0.1:11434
OPENAI_MODEL=lifeos-screen
OPENAI_REASONING_EFFORT=none
OPENAI_DRAFT_MODEL=lifeos-draft
LOCAL_MODEL_BASE_URL=http://127.0.0.1:11434
LOCAL_MODEL=lifeos-draft
```

Then save any non-empty value as `OPENAI_API_KEY` (and `LOCAL_MODEL_API_KEY`
for the drafts `local` route) on the Connections screen. Ollama ignores it,
but the model clients need a key to be set.
`OPENAI_REASONING_EFFORT=none` is required for Gemma 4: it thinks by default,
and without this the screen request runs out of time and context and the app
falls back to the fixed screen.

Check it:

```powershell
pnpm --filter @lifeos/local-model-kit bench -- --model lifeos-screen --reasoning-effort none
```

## 2. Train the first-choice adapter (when you come back)

**Step 1, once: training environment.** Already installed on this PC at
`~/lifeos-train` in WSL; re-run only on a new machine.

```powershell
wsl -d Ubuntu-24.04 -- bash tools/local-model/train/setup-wsl.sh
```

**Step 2: export your episodes.** Stop the app first. The exporter reads the vault
read-only through the app's store package, keeps only episodes whose training
(or evaluation) permission is on, never uses health, credential, children's or
identity records, drops episodes whose sealed prediction leaked or came late,
counts one episode per case, holds out the latest 100 evaluable episodes and
trains only on strictly earlier ones. Amounts are redacted.

```powershell
pnpm --filter @lifeos/local-model-kit export -- --vault <your vault id>
```

It prints the counts and the M31 gate. Below 400 training cases and 100 held out
it writes nothing; `--below-gate` writes the files for an experiment, and such an
adapter must never be promoted. Output: `train.jsonl`, `heldout.jsonl`,
`manifest.json` in a new `<run>` folder (owner-only permissions).

**Step 3: train.** Close other GPU-heavy apps and stop Ollama models first
(`ollama ps`, then `ollama stop <name>`): training uses about 8 GB of VRAM.

```powershell
wsl -d Ubuntu-24.04 -- ~/lifeos-train/.venv/bin/python tools/local-model/train/train_lora.py --run /mnt/c/Users/<you>/.lifeos/training/<run name> --host-reserve-gib 2.5
```

Options: `--epochs 3`, `--lr 2e-4`, `--rank 16`, `--below-gate`. Writes
`<run>/adapter/` and `<run>/train-summary.json` (loss curve, peak VRAM). The
first step spends about 5 minutes compiling; later steps take about a second
each at batch 2. `--host-reserve-gib 2.5` is needed on this PC: Gemma 4 E4B's
5.25 GiB embedding table is kept in host RAM, and Unsloth's default safety
reserve (6.3 GiB on a 16 GB WSL VM) would refuse the load.

**Step 4: convert the adapter to GGUF.**

```powershell
wsl -d Ubuntu-24.04 -- bash tools/local-model/train/export_gguf.sh /mnt/c/Users/<you>/.lifeos/training/<run name>
```

**Step 5: merge and import into Ollama** as `lifeos-firstchoice` (about 4 minutes).
Ollama 0.40 no longer loads LoRA adapters, so this merges the adapter into the
exact `gemma4:e4b` GGUF Ollama serves, requantizes it to Q4_K_M
(`<run>/model-q4_k_m.gguf`, 5.3 GB) and creates the model.

```powershell
.\tools\local-model\train\import-ollama.ps1 -Run "$HOME\.lifeos\training\<run name>"
```

**Step 6: evaluate on the held-out set.**

```powershell
wsl -d Ubuntu-24.04 -- ~/lifeos-train/.venv/bin/python tools/local-model/train/eval_heldout.py --run /mnt/c/Users/<you>/.lifeos/training/<run name>
```

It scores the adapter, the base model, "always the first option" and "the most
common first choice" on the same held-out episodes in time order, and writes
`eval-report.json` and `model-version-candidate.json`. `promotable` is true only
when the gate is open and the adapter beats all three baselines. The app records
the ModelVersion; promotion stays your decision.

If an episode used for training is later revoked, the adapter that used it is
tainted (its id is in `manifest.json` → `trainEpisodeIds`): delete it with
`ollama rm lifeos-firstchoice` and retrain.

## Smoke check of the pipeline (no owner data)

```powershell
pnpm --filter @lifeos/local-model-kit exec tsx smoke-run.ts --out "$HOME\.lifeos\training\smoke"
wsl -d Ubuntu-24.04 -- ~/lifeos-train/.venv/bin/python tools/local-model/train/train_lora.py --run /mnt/c/Users/<you>/.lifeos/training/smoke --max-steps 5 --batch 2 --grad-accum 1 --below-gate --host-reserve-gib 2.5
```

Then steps 4 to 6 with `-Name lifeos-firstchoice-smoke` / `--adapter-model
lifeos-firstchoice-smoke`. Afterwards run `ollama rm lifeos-firstchoice-smoke`
and delete the smoke folder; that adapter is meaningless.

## Tests

```powershell
pnpm vitest run tools/local-model
wsl -d Ubuntu-24.04 -- bash -lc "cd tools/local-model/train && ~/lifeos-train/.venv/bin/python -m pytest -q"
```
