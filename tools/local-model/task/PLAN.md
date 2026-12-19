# Life OS task models: plan and cost

Status: waiting for the owner's go-ahead before the first paid Daytona run.
Branch: `feat/lifeos-task-model`. Nothing here touches the app code on `main`.

## 1. The model calls in Life OS

Every model call the app makes today (TDD section 9, checked against the code):

| # | Job | Code | Input | Output | Checked by | Today |
|---|---|---|---|---|---|---|
| A | Read a message | `packages/model/src/read-message.ts` | slot-masked owner text, `[slot_n]` tokens | JSON `{intent, slotRefs, replyText?}` | `ReadMessageOutputSchema`, `checkModelLine` | only when code rules are unsure; 20 s timeout |
| B | Compose a screen | `packages/model/src/index.ts` `ModelClient` | CaseDescription JSON (ids and states, no amounts) | OpenUI Lang program | `validateProgram`, one retry, then the Standard view | `lifeos-screen` (Gemma 4 12B); 15 s timeout |
| C | Draft a message | `packages/model/src/drafts/client.ts` | masked source text up to 10,000 characters, purpose | plain text up to 2,000 characters | preview hash, length | `lifeos-draft` (Gemma 4 12B); 15 s timeout |
| D | First-choice prediction (M31) | `tools/local-model` | the owner's own past decisions | `{"choice"}` | held-out gate | personal adapter kit, owner data only |

So there are three agents a synthetic dataset can train: A, B and C. D learns from the owner's
own decisions and stays on the existing M31 kit. "Word a Mirror note" is in the TDD but not built.

Amounts, names and dates are extracted by code (`packages/core/src/thread/slots.ts`), never by a
model: the app refuses to send figures to a model at all. The model's part of extraction is
naming what each masked token is (`slotRefs`: `amount`, `budget`, `due_date`, `travel_date`,
`model_number`...). The app parses `slotRefs` and then discards it today; prefilling forms from
it is an app change for the owner of `main`.

## 2. Setup to compare

One base model in memory, one LoRA adapter per agent, Q4_K_M or Q5_K_M.

| Candidate | Size | Why |
|---|---|---|
| Gemma 4 E4B instruct (`gemma4:e4b`) | 4B effective | the current fast model; baseline |
| Qwen3 8B instruct | 8B | strongest open model of its size for JSON and code; fits 12 GB at Q4 |
| Gemma 4 12B (`gemma4:12b`) | 12B | current screen and draft model; the reference and the fallback for jobs the small model cannot do |

Serving: Ollama 0.40 no longer loads LoRA adapters, so one-base-many-adapters needs llama.cpp's
`llama-server` (base loaded once, adapters picked per request). Falling back to Ollama means one
merged model per agent. The speed tests measure both.

## 3. Datasets (no owner data)

Built in TypeScript from the app's own code: the same prompt builders, slot masker, rules,
reply-line check and OpenUI validator, so every training answer is one the app accepts.

- **A, Read a message** (`task/src/reader-*.ts`): 19 intents, about 170 templates with invented
  objects, places, amounts in ten formats and dates in eight; casual typing noise; prompt-injection
  wrappers; vague and off-topic messages labelled `help`. Every fifth template per intent is held
  out for the test set, so the score measures generalisation, not memory. About 25,000 examples
  after a teacher paraphrase pass (Qwen3 32B on Daytona, labels checked by a second pass).
  Optional public data, only with the owner's OK: CLINC150 out-of-scope (CC BY 3.0) and MASSIVE
  (CC BY 4.0) as more `help` examples.
- **B, Compose a screen** (`task/src/screen-dataset.ts`): case descriptions shaped like the ones
  `screen-pipeline.ts` builds, plus richer ones with evidence and injections; target programs
  follow one layout policy and pass `validateProgram`; 8% are retry turns. About 6,000 examples.
- **C, Draft a message**: about 4,000 masked source texts (replies, reminders, notices); drafts
  written by the teacher, kept only if they add no figure, date, name or claim absent from the
  source and pass the unslop copy rules (no exclamation marks, no hype words).

Plus a hand-written test set of 150 messages and 40 cases that no generator produced.

## 4. Evaluation and the bar to adopt

All numbers come from the app's real clients against the served model. Baseline is the same
model with no adapter.

| Agent | Metrics | Adopt the adapter only if |
|---|---|---|
| A | intent accuracy on messages the rules cannot read; macro F1; `help` precision and recall; slotRefs exact match; schema-valid rate; reply lines kept by `checkModelLine`; injection resistance; p50 and p95 latency | accuracy +10 points or more over base, schema-valid 99% or more, no drop in `help` precision |
| B | valid on first try; valid after retry; fallback rate; layout-policy match; stance and ID errors; latency | first-try valid 98% or more, fallback under 1%, within the 15 s timeout at p95 |
| C | rule violations (new figures, dates, names, claims); length; purpose match; pairwise judge against Gemma 4 12B | violations no higher than 12B and judge win-or-tie 50% or more; otherwise C stays on 12B |

4B against 8B: whichever clears more bars wins; on a tie the 4B stays because it is faster and
lighter. Each job uses the small model only where it clears its bar; the rest stay on Gemma 4 12B.

## 5. Runs on Daytona (all GPU work; nothing on the RTX 4080)

Auth: the API key in Windows Credential Manager (`Daytona-Codex`), reused from the earlier
Daytona training scripts. Every run is detached (nohup with exit markers), writes checkpoints to a
Daytona volume, checks sha256 on download, deletes its sandbox in `finally` and records its cost
from Daytona's usage API.

| Phase | GPU | Hours | Cost |
|---|---|---|---|
| 1. Zero-shot baselines: E4B, Qwen3 8B, Gemma 4 12B on all three test sets | L40S | 2 | $6 |
| 2. Teacher data: paraphrases for A, drafts for C, label check (Qwen3 32B, vLLM) | H100 | 2.5 | $15 |
| 3. Train 3 adapters on each of 2 bases (bf16 LoRA) | H100 | 6 | $35 |
| 4. Export to GGUF, Q4_K_M and Q5_K_M, merged and adapter files | H100 box, CPU-heavy | 1 | $6 |
| 5. Tuned evals plus speed and memory (RTX 4090, the nearest Ada card to the 4080) | L40S + RTX 4090 | 4 | $9 |
| 6. Up to two tuning rounds on what falls short | H100 + L40S | 12 | $70 |
| Setup, transfers, failed starts (30%) | | | $40 |
| **Expected total** | | | **about $180** |

Hard cap: $300. Runs stop and report if a phase goes 50% over its line. Rates are on-demand
plus 8 vCPU and 64 GB RAM (about $1.44/h); spot can cut GPU cost by about 40% where capacity exists.

Speed on the 4080 itself is projected, not measured: memory use carries over directly; tokens per
second on the RTX 4090 are scaled by memory bandwidth (4080 Laptop 432 GB/s vs 4090 1,008 GB/s).

## 6. App issues found while mapping (for the owner of `main`, not fixed here)

1. `Opinion.stance` accepts only `repair | replace | wait | question | insufficient_history`, but
   the app's stances are option ids, `ask_*` and `abstain`. Any screen with opinion columns fails
   validation for almost every real case.
2. The screen prompt says `root = Screen(...)` comes first; its own examples put it last.
3. `slotRefs` is validated and then thrown away.
4. A "not sure" answer can only be `help`; the reader contract has no way to offer two or three
   likely intents. An optional `alternatives` field would allow a real choose-one card.

## 7. Deliverables

Adapters and GGUF files (not committed; stored under `%USERPROFILE%\.lifeos\task-models`), the
generators, eval harness and Daytona runner with tests, an eval report per agent, Modelfiles and a
`llama-server` launch script, and a PR. Adoption into the app stays the owner's decision.
