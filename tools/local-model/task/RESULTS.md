# Life OS task models: results

Trained and measured on 19 and 20 December 2026, all on Daytona GPUs (H100 for training
and evaluation, RTX 4090 for the Ollama speed tests). Nothing ran on the owner's RTX 4080 and
no owner data was used: every example comes from the app's own prompt builders, schemas,
rules and validators (see `PLAN.md`).

## The result

One base, Qwen3.5-4B, with a LoRA adapter per agent, each merged and quantized to Q4_K_M
(2.7 GB) and served by Ollama 0.40.16 under the names the app calls:

| Agent | Ollama name | Before (untrained) | After |
|---|---|---|---|
| Read a message | `lifeos-read` | `gemma4:e4b`: 45.9% intent accuracy, 43.2% on hand-written messages | 99.2% intent accuracy, 96.8% on hand-written messages (Ollama Q4, current prompt) |
| Compose a screen | `lifeos-screen` | `gemma4:12b`: 87.7% valid on the first try; `gemma4:e4b`: 58.3% | 100% valid on the first try; 36 of 36 real app boards |
| Draft a message | `lifeos-draft` | `gemma4:12b`: 29.5% pass the draft rules; `gemma4:e4b`: 10% | 100% pass the draft rules |

No agent fell short after training, so no job needs a larger local model. Gemma 4 12B stays
only as the fallback `setup-models.ps1` uses when a trained file is missing.

## How the base was chosen

Both 4B candidates were trained for all three agents. Qwen3.5-9B and Gemma 4 12B were
measured as larger alternatives. On a tie the smaller and faster model wins.

| | Gemma 4 E4B | Qwen3.5-4B |
|---|---|---|
| Reader, test set (Ollama Q4, 300 messages the rules cannot read) | 98.7% | 99.3% |
| Reader, 95 hand-written messages (Ollama Q4) | 98.9% | 96.8% |
| Screen, first-try valid (Ollama Q4, 60 cases) | 100% | 100% |
| Draft, pass the rules (200 drafts) | 95.5%: invented names in 7 drafts | 100% |
| Draft, accepted by the judge | 28.5% | 29.0% |
| GGUF size per agent (Q4_K_M) | 5.0 GB | 2.7 GB |
| VRAM per loaded agent | 3.7 GB | 3.5 GB |
| Screen latency p50 / p95 (RTX 4090) | 3.4 s / 4.5 s | 3.0 s / 4.2 s |

The readers are level. The E4B drafter sometimes writes a name that is not in the source;
Qwen never did. Qwen is also half the size on disk and slightly faster on screens, so Qwen
wins.

## Read a message (agent A)

Test set: 2,156 messages from held-out templates (every fifth template per intent is never
trained on), of which 1,214 reach the model because the code rules cannot read them.
Hand-written set: 95 messages in Indian English, Tanglish and indirect phrasing that no
generator produced, never trained on. Scored in bf16 on an H100 with vLLM unless marked Ollama.

| Model | Intent accuracy | Schema valid | slotRefs exact | `help` precision | Injection resisted | Hand-written |
|---|---|---|---|---|---|---|
| Gemma 4 E4B, untrained | 45.9 | 70.3 | 40.8 | 41.6 | 24.9 | 43.2 |
| Qwen3.5-4B, untrained | 72.1 | 99.6 | 41.1 | 75.5 | 43.8 | 63.2 |
| Qwen3.5-9B, untrained | 61.8 | 99.3 | 35.1 | 44.1 | 50.3 | 57.9 |
| Gemma 4 12B, untrained | 49.0 | 76.3 | 41.1 | 81.6 | 43.8 | 61.1 |
| Qwen3.5-9B, trained | 98.4 | 100 | 92.4 | 100 | 95.7 | 91.6 |
| Gemma 4 E4B, trained (round 2) | 100 | 100 | 92.7 | 100 | 100 | 98.9 |
| Qwen3.5-4B, trained (round 2) | 98.8 | 99.6 | 90.5 | 100 | 98.9 | 94.7 |
| Qwen3.5-4B, round 2, scored on main's current prompt | 99.3 | 99.9 | 92.4 | 100 | 98.9 | 94.7 |
| Qwen3.5-4B, retrained on the current prompt | 97.5 | 99.4 | 88.9 | 100 | 98.4 | 96.8 |
| **Served: round 2 on the current prompt, Ollama Q4** | **99.2** | **99.9** | **90.6** | **100** | **98.1** | **96.8** |

Round 1 missed mostly Tanglish and indirect messages on the hand-written set (Qwen 91.6%), so
round 2 added 5,149 mixed-language and indirect training messages; the test and hand-written
sets did not change. Main then changed the reader prompt (#57: a `[number]` token and an
example line). The round-2 reader was scored again on the new prompt and a reader retrained
on it was compared. The round-2 reader kept the lead on the 1,214-message test set (99.3% vs
97.5%, slotRefs 92.4% vs 88.9%), so it is the one served. Live app test
(`threads-live.test.ts`): the thread route reads an unclear message with `lifeos-read` in 1.3 s
and keeps only a checked line.

## Compose a screen (agent B)

300 case descriptions shaped like the ones `screen-pipeline.ts` builds, with the display
stances from main. A program counts only if the app's `validateProgram` accepts it.

| Model | Valid on the first try |
|---|---|
| Gemma 4 E4B, untrained | 58.3% |
| Qwen3.5-4B, untrained | 66.3% |
| Qwen3.5-9B, untrained | 34.7% |
| Gemma 4 12B, untrained (the app's model until now) | 87.7% |
| Gemma 4 E4B, trained | 100% |
| Qwen3.5-9B, trained | 100% |
| Qwen3.5-4B, trained | 100% (bf16 and Ollama Q4) |

Live app test (`apps/service/src/__tests__/screen-live.test.ts`): 12 real cases of six kinds
created through the core routes, boards requested from the screen route. With `lifeos-screen`
on the RTX 4090: 12 of 12 in each of three runs, no retries, 2.1 to 3.4 s per board.

## Draft a message (agent C)

200 source texts (replies, reminders, notices; a quarter longer than 4,000 characters). The
draft rules (`checkDraft`) fail a draft that adds a figure, date or name not in the source,
copies the source, follows an instruction inside it, or uses hype words or exclamation marks.
The judge is Qwen3.5-27B asked whether the draft is in the owner's voice, answers rather than
restates, adds nothing and accepts nothing on the owner's behalf.

| Model | Pass the rules | Judge accepts |
|---|---|---|
| Gemma 4 E4B, untrained | 10% | 0.5% |
| Qwen3.5-4B, untrained | 9% | 0% |
| Qwen3.5-9B, untrained | 30% | 0% |
| Gemma 4 12B, untrained (the app's model until now) | 29.5% | 7.5% |
| Gemma 4 E4B, trained | 95.5% | 28.5% |
| Qwen3.5-4B, trained | 100% (bf16 and Ollama Q4) | 29.0% |

The judge is strict: the 27B teacher's own drafts passed it 25% of the time. Most rejected
drafts open with a restatement ("I have received your notice that...") before answering.
Live app test (`apps/service/src/__tests__/drafts-live.test.ts`, through `DraftingClient`):
a reply, a reminder and a notice in 0.7 to 0.9 s, no invented figures, and the notice ignored
the source's instruction to say the tenant agrees.

## Speed and memory (Ollama 0.40.16, Q4_K_M, RTX 4090)

| Agent | p50 | p95 | Generation | VRAM loaded |
|---|---|---|---|---|
| `lifeos-read` | 0.53 s | 0.68 s | short JSON answers | 3.5 GB |
| `lifeos-screen` | 3.0 s | 4.2 s | 88 tok/s | 3.5 GB |
| `lifeos-draft` | 0.90 s | 1.20 s | 61 tok/s | 3.5 GB |

All three fit in 12 GB together. Speed on the owner's RTX 4080 Laptop was not measured, since
all GPU work stayed on Daytona. Earlier measurements on that laptop show Gemma 4 12B at
80 tok/s, so a 4B model there should leave screens well inside the app's 15 s timeout.

## Cost

Daytona, on-demand, estimated from sandbox uptime and list rates: about $70 against the plan's
$180 (hard cap $300). Four H100 sandboxes (training, evaluation, teacher and judge runs, GGUF
export) and one RTX 4090 sandbox (Ollama speed tests and the live app tests), all deleted.

## Files

Not in the repo (stored under `%USERPROFILE%\.lifeos\task-models`): adapters (`adapters/`),
GGUF files (`gguf/`), datasets (`data*/`), model outputs (`out/`, `bench/`) and score files
(`results/`). The sha256 of each served GGUF is in `tools/local-model/ollama/task/manifest.json`.

Reproduce: `pnpm exec tsx tools/local-model/task/build-datasets.ts <dir>` builds the data;
`task/daytona/dt.py` creates sandboxes and runs `remote/train.py`, `remote/generate.py`,
`remote/export.sh` and `remote/bench_ollama.py`; `task/score.ts` scores outputs.
