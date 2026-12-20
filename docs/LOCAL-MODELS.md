# Local models

Measured on 19 December 2026 on the owner's PC: Windows 11, RTX 4080 Laptop GPU
(12 GB), Ollama 0.40.16, WSL2 Ubuntu 24.04. The kit and the step-by-step commands
are in [`tools/local-model/README.md`](../tools/local-model/README.md).

## Models in use

The app makes three model calls. Each has its own Ollama name, created by the
desktop app's setup card or by `tools/local-model/setup-models.ps1` / `.sh` (see
[Getting the models](#getting-the-models)):

| Agent | Ollama name | Model | Why |
|---|---|---|---|
| Read a message (`MessageReaderClient`) | `lifeos-read` | Qwen3.5-4B + reader adapter, Q4_K_M (2.7 GB) | 99.3% intent accuracy on the test set, 96.8% on 95 hand-written messages; untrained `gemma4:e4b`: 45.9% and 43.2% |
| Compose a screen (`ModelClient`) | `lifeos-screen` | Qwen3.5-4B + screen adapter, Q4_K_M | 100% valid OpenUI programs on the first try; untrained `gemma4:12b`: 87.7% |
| Draft a message (`DraftingClient`) | `lifeos-draft` | Qwen3.5-4B + draft adapter, Q4_K_M | 100% of 200 drafts pass the draft rules; untrained `gemma4:12b`: 29.5% |
| Embeddings | `qwen3-embedding:0.6b` | as is | 1,024 dimensions, 0.6 GB |
| Fallback when a trained file is missing | `gemma4:12b`, `gemma4:e4b` | as is | the models used before the task adapters |

The adapters, data, scores and how they were trained are in
[`tools/local-model/task/RESULTS.md`](../tools/local-model/task/RESULTS.md).

## Getting the models

The three GGUF files are not in the repo. They are published on the GitHub release
[`models-v1`](https://github.com/gnanam1990/life-os/releases/tag/models-v1), public, no
sign-in. GitHub allows 2 GB per file, so each 2.78 GB file is split into two parts
(`<file>.part00`, `<file>.part01`, 1,391,723,504 bytes each); joined, they are the
original file. `SHA256SUMS` on the release lists both parts and the whole file.
`tools/local-model/ollama/task/manifest.json` holds the release address, the part
names, sizes and sha256 of every part and of every whole file, and the chat template
and parameters the models are created with. It is the one place all three setup paths
read.

**Desktop app (Windows and macOS).** On launch, when Ollama answers at
`127.0.0.1:11434` and any of `lifeos-read`, `lifeos-screen` or `lifeos-draft` is
missing, a card offers "Set up the local models", naming the size (8.4 GB) and the
source (github.com/gnanam1990/life-os). The same card is in Settings, Connections.
Nothing is downloaded until the owner clicks (UIUX principle 8). "Not now" closes the
launch card for this run; "Don't ask again" closes it for good. After the click, for
each missing model in turn, the main process (`apps/desktop/src/model-setup/`):

1. checks there is room (the parts plus Ollama's copy, plus 0.5 GB);
2. downloads both parts into the app's data folder (`model-downloads`), resuming a part
   that stopped with an HTTP `Range` request;
3. checks each part and then the joined file against the manifest, reading them as a
   stream;
4. uploads the joined file to Ollama as one blob (`POST /api/blobs/sha256:<whole>`, the
   two parts streamed one after the other; skipped when Ollama already has that blob);
5. creates the model with `POST /api/create`: `{"model", "files": {"<file>.gguf":
   "sha256:<whole>"}, "template", "parameters", "stream": false}` (Ollama 0.40.16
   `docs/api.md`), with the template and parameters of `qwen35.Modelfile.in`;
6. deletes the downloaded parts.

The card shows progress (downloading, checking, adding to Ollama) and, when something
goes wrong, says so in plain words: not enough disk space (with the numbers), a file
that did not match its checksum (it is deleted and fetched again on the next click),
a download that stopped (the next click carries on), or Ollama that stopped answering.
When Ollama is not installed or not running, the card says so and links to
<https://ollama.com/download>. Each download is recorded in `model-downloads.json` in
the app's data folder and listed under the card in Connections (time, URL, size,
result). The app already routes each agent to its model when Ollama answers, so the
models are used as soon as they exist.

**Scripts.** `tools/local-model/setup-models.ps1` (Windows) and
`tools/local-model/setup-models.sh` (macOS, Linux; needs `ollama`, `curl` and `node`)
look for each file in `~/.lifeos/task-models/gguf` (`-GgufDir`, `--gguf-dir`). A file
that is not there is downloaded from the release with `curl -C -` (which resumes),
each part is checked, the parts are joined into that folder and deleted, and the whole
file is checked. A model whose file cannot be downloaded or does not match falls back
to the untrained model. `-NoDownload` / `--no-download` skips the download.

Ollama 0.40 cannot share one base between adapters, so each agent is a merged
model of its own. All three take about 3.5 GB of VRAM each when loaded, so they
fit in 12 GB together (measured on an RTX 4090 with Ollama 0.40.16). The setup
script warms `lifeos-read` and `lifeos-screen`. The Qwen files must be
converted with llama.cpp from before 12 November 2026 (see
`task/daytona/remote/export.sh`): newer converters merge two tensors that Ollama
0.40.16 cannot load. They use the chat template in
`tools/local-model/ollama/task/qwen35.Modelfile.in`, which is the prompt the
adapters were trained on, with thinking off.

The earlier setup, kept for reference: `lifeos-screen` and `lifeos-draft` were
`gemma4:12b` with `num_ctx 8192` and `temperature 0`, sharing one set of
weights; a cold load of the 12B model took longer than the app's 15 s timeout.

## Measured (`tools/local-model/bench.ts`)

The screen check drives the app's real `ModelClient.generateScreen` with the
probe case in `tools/local-model/fixtures`; drafts use the M28 `DraftingClient`
prompt shape (PR #33); the JSON check asks for the first-choice answer with an
OpenAI `json_schema` response format.

| Model | Generation | OpenUI screen (app client, 15 s timeout) | Draft | Structured JSON | 
|---|---|---|---|---|
| `gemma4:12b` thinking on (app as it was) | 77.8 tok/s | 0/3: every call timed out | 3/3, 5.6 s | 3/3, 2.0 s |
| `lifeos-screen` thinking off | 80.1 tok/s, 256 tokens in 2.6 s | 5/5 valid, median 2.6 s, no retries | | |
| `gemma4:e4b` thinking off | 124.3 tok/s, 256 tokens in 1.5 s | 5/5 valid, median 0.95 s | 5/5, 4.0 s (thinking on) | 5/5, 1.6 s |
| `qwen3-embedding:0.6b` | 4 inputs in 129 to 144 ms, 1,024 dimensions | | | |

Prompt processing ran at about 450 to 480 tokens/s on short prompts. The OpenUI
system prompt plus the case is 1,861 tokens.

### Boards on real cases (`apps/service/src/__tests__/screen-live.test.ts`)

The probe above uses one fixed case description. The live test instead creates
12 real cases of six kinds through the core routes and asks the screen route
for a board, so the case description, stances and IDs are the ones the app
computes:

```
$env:LIVE='1'; $env:SCREEN_MODEL_BASE_URL='http://127.0.0.1:11434'
$env:SCREEN_MODEL='gemma4:e4b'; $env:OPENAI_REASONING_EFFORT='none'
npx vitest run apps/service/src/__tests__/screen-live.test.ts --coverage.enabled=false
```

| Model | Before (19 Dec, main b4659e7) | After |
|---|---|---|
| `gemma4:e4b` | 0/12 | 35/36 over three runs; the miss was a 15 s cold-load timeout |
| `lifeos-screen` | not run | 11/12; the miss was the cold-load timeout |

Before, every board fell back: the code computed stance words (`abstain`,
`watch`, `ask_missing_item_1`) that the library's Opinion enum refused, while
the validator demanded exactly those words; templates without a calculation
were refused as not set up; and the desktop and phone hosts never ran the
case pipeline. See D-display-stances. Warm the model before a demo (the
setup script does this) so the first board does not hit the timeout.

## Two problems found, and the fixes

1. **Gemma 4 thinks by default.** Through `/v1/chat/completions` it spent
   2,230 tokens on hidden reasoning, hit Ollama's default 4,096-token context
   and returned an empty answer after 22 s, so the app fell back every time.
   Ollama has no Modelfile switch for this (`PARAMETER think` is rejected and a
   custom `TEMPLATE` is overridden by the built-in gemma4 renderer). Fix:
   `ModelClient` now takes an optional `reasoningEffort`, sent as
   `reasoning_effort` only when set (hosted OpenAI models reject it), and the
   service host reads `OPENAI_REASONING_EFFORT`. With `none` the same request
   takes 3.6 s cold and 2.6 s warm.
   Follow-up for PR #33: `DraftingClient` should send the same field on the
   local route; drafts work without it but take 4 to 6 s instead of about 1 s.
2. **Ollama's default context is 4,096 tokens on a 12 GB GPU.** A validation
   retry doubles the 1,861-token screen prompt and would be truncated silently.
   Fix: `num_ctx 8192` in the Modelfiles.

## Pointing the app at local models

Upgrading from the earlier setup: run `setup-models.ps1` again. The reader now calls
`lifeos-read`, which the earlier script did not create, and `LOCAL_MODEL` now sets only the
drafts model; use `LOCAL_READER_MODEL` for the reader's local route.

Service host (`.env.local` or the shell). With `OPENAI_MODEL` unset each agent
uses its own model (`lifeos-screen`, `lifeos-read`, `lifeos-draft`);
`OPENAI_MODEL` sends all three to one model, and `OPENAI_DRAFT_MODEL`,
`OPENAI_READER_MODEL`, `LOCAL_MODEL` and `LOCAL_READER_MODEL` override one agent
(`packages/model/src/model-names.ts`).

```
OPENAI_BASE_URL=http://127.0.0.1:11434
OPENAI_REASONING_EFFORT=none
LOCAL_MODEL_BASE_URL=http://127.0.0.1:11434
```

Save any non-empty value as `OPENAI_API_KEY` (and, for the `local` route,
`LOCAL_MODEL_API_KEY`) on the Connections screen; Ollama ignores it. A trained
first-choice adapter is served as `lifeos-firstchoice` (see below).
The desktop shell reads `LIFEOS_MODEL_BASE_URL` and `LIFEOS_MODEL` for hosted
calls and gives the local route `lifeos-draft` and `lifeos-read` by default.

## Training a personal adapter (M31)

The task is the one M31 measures: given a case and its alternatives, predict the
owner's first choice. Final choices and change reasons are never inputs.

- **Exporter** (`export-dataset.ts`): reads the encrypted vault through
  `@lifeos/store`, uses only episodes with the training permission for training
  and the evaluation permission for evaluation, never ineligible ones (health,
  credentials, children's records, identity documents), drops revoked episodes
  and those whose sealed prediction leaked or came late, counts one episode per
  case, holds out the latest 100 evaluable episodes and trains only on earlier
  ones. Amounts are redacted. It refuses to write below the M31 gate (400
  effective cases, 100 held out) unless `--below-gate`.
- **Trainer** (`train/train_lora.py`): Unsloth 4-bit QLoRA on
  `unsloth/gemma-4-E4B-it-unsloth-bnb-4bit`, rank 16, language layers only,
  loss on the answer only, prompt rendered with thinking off. Gemma 4 E4B's
  5.25 GiB per-layer embedding table does not fit next to the model in the
  ~10.7 GB of VRAM Windows leaves free, so Unsloth keeps it in host RAM; on the
  16 GB WSL VM that needs `--host-reserve-gib 2.5` (Unsloth's default reserve
  is 6.3 GiB there and refuses the load).
- **Export and import**: llama.cpp `convert_lora_to_gguf.py` turns the adapter
  into a 70 MB GGUF. Ollama 0.40.16 rejects `ADAPTER` ("LoRA adapters are no
  longer supported"), so `import-ollama.ps1` merges the adapter into the exact
  `gemma4:e4b` GGUF Ollama serves with `llama-export-lora`, requantizes the
  merge to Q4_K_M with `llama-quantize` (5.3 GB) and creates
  `lifeos-firstchoice` from it. No 16-bit Hugging Face weights are needed.
- **Evaluation** (`train/eval_heldout.py`): through Ollama, against "first
  listed", "most common first choice" and the base model on the same held-out
  episodes in time order. Promotable only when the gate is open and the adapter
  beats all three. Promotion and the `ModelVersion` record stay in the app.

Environment: `~/lifeos-train/.venv` in WSL (torch 2.14.1 + CUDA 13.0, Unsloth
2026.12.13, TRL 1.20.0, PEFT 0.22.0, Transformers 5.18.0; exact versions in
`~/lifeos-train/requirements.lock.txt`), llama.cpp in `~/lifeos-train/llama.cpp`,
base weights in the Hugging Face cache in WSL.

### Smoke run (19 December 2026)

Twelve hand-written decisions (`tools/local-model/fixtures/smoke-examples.json`,
not owner data) went through `buildDataset` as real Case and Episode records:
9 for training, the latest 3 held out, gate reported closed (9/400, 3/100).

| Step | Result |
|---|---|
| Train, 5 steps, batch 2, `--below-gate` | loss 2.00, 2.15, 2.11, 1.53, 0.08; peak VRAM 7.8 GB; 34.9 M trainable parameters (0.44%); 520 s, of which about 290 s is the first-step compile |
| `convert_lora_to_gguf.py` | 516 tensors, 70 MB |
| Merge into `gemma4:e4b` and requantize | 258 tensors merged in 2 min 20 s; Q4_K_M in 1 min 32 s; 5.3 GB |
| `ollama create` | served with the gemma4 renderer, as the base |
| `eval_heldout.py`, 3 held out | adapter 0.67, base 1.00, first listed 0.67, majority 0.67; 0 invalid replies; `promotable: false` (gate closed, no baseline beaten) |

The numbers only show that every stage runs; five steps on nine examples teach
nothing. The smoke adapter, its merged model and the Ollama model were deleted
afterwards.
