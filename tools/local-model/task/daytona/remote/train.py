"""bf16 LoRA fine-tuning for one Life OS agent on one base model, run inside a Daytona GPU sandbox.

    python train.py --base Qwen/Qwen3.5-4B --train data/reader.train.jsonl --val data/reader.val.jsonl \
        --out adapters/qwen4b-reader --epochs 2

Only the final assistant turn of each row is trained (loss on everything before it is masked),
so a retry row teaches the fixed answer, not the broken one. The prompt is rendered exactly as
generate.py renders it at eval time; the target is the answer plus the template's own
end-of-turn text, read off the template itself.
"""

from __future__ import annotations

import argparse
import json
import math
import random
import time
from pathlib import Path

import torch

TARGETS = r"^(?!.*(vision|audio|visual|mm_|multi_modal|embed_vision|embed_audio|merger)).*\.(q_proj|k_proj|v_proj|o_proj|gate_proj|up_proj|down_proj)$"
MARKER = "QX7MARKERQX7"


def render_prompt(tok, messages):
    try:
        return tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True, enable_thinking=False)
    except TypeError:
        return tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)


def end_of_turn(tok) -> str:
    convo = [{"role": "user", "content": "x"}, {"role": "assistant", "content": MARKER}]
    try:
        text = tok.apply_chat_template(convo, tokenize=False, enable_thinking=False)
    except TypeError:
        text = tok.apply_chat_template(convo, tokenize=False)
    tail = text.split(MARKER, 1)[1]
    return tail if tail.strip() else (tok.eos_token or "")


def encode(tok, row, eot: str, max_len: int):
    msgs = row["messages"]
    if msgs[-1]["role"] != "assistant":
        return None
    prompt_ids = tok(render_prompt(tok, msgs[:-1]), add_special_tokens=False)["input_ids"]
    answer_ids = tok(msgs[-1]["content"] + eot, add_special_tokens=False)["input_ids"]
    ids = prompt_ids + answer_ids
    if len(ids) > max_len:
        return None
    return {"input_ids": ids, "labels": [-100] * len(prompt_ids) + answer_ids}


def load_rows(path: str):
    return [json.loads(line) for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]


def load_model(base: str):
    from transformers import AutoModelForCausalLM

    # Multimodal bases (Gemma 4) carry audio and vision towers that may not support SDPA;
    # they are never run here, so eager is fine for them while the text model keeps SDPA.
    attempts = [
        "sdpa",
        {"text_config": "sdpa", "vision_config": "sdpa", "audio_config": "eager"},
        {"text_config": "sdpa", "vision_config": "eager", "audio_config": "eager"},
        "eager",
    ]
    last: Exception | None = None
    for attn in attempts:
        try:
            model = AutoModelForCausalLM.from_pretrained(base, torch_dtype=torch.bfloat16, attn_implementation=attn,
                                                         trust_remote_code=True)
            print(f"loaded {type(model).__name__} with attention {attn}", flush=True)
            return model
        except (ValueError, KeyError, TypeError) as err:
            print(f"load with {attn} failed: {type(err).__name__}: {str(err)[:160]}", flush=True)
            last = err
    raise RuntimeError("could not load the base model") from last


def batches(examples, tokens_per_batch: int, seed: int):
    """Length-bucketed batches under a token budget, shuffled at the batch level."""
    order = sorted(range(len(examples)), key=lambda i: len(examples[i]["input_ids"]))
    out, cur, cur_max = [], [], 0
    for i in order:
        n = len(examples[i]["input_ids"])
        if cur and max(cur_max, n) * (len(cur) + 1) > tokens_per_batch:
            out.append(cur)
            cur, cur_max = [], 0
        cur.append(i)
        cur_max = max(cur_max, n)
    if cur:
        out.append(cur)
    random.Random(seed).shuffle(out)
    return out


def collate(examples, idx, pad_id):
    """Left-padded, so every row's answer sits in the last positions of the batch."""
    n = max(len(examples[i]["input_ids"]) for i in idx)
    ids = torch.full((len(idx), n), pad_id, dtype=torch.long)
    labels = torch.full((len(idx), n), -100, dtype=torch.long)
    mask = torch.zeros((len(idx), n), dtype=torch.long)
    tail = 1
    for row, i in enumerate(idx):
        seq, lab = examples[i]["input_ids"], examples[i]["labels"]
        ids[row, n - len(seq):] = torch.tensor(seq)
        labels[row, n - len(seq):] = torch.tensor(lab)
        mask[row, n - len(seq):] = 1
        tail = max(tail, sum(1 for t in lab if t != -100))
    return ids, labels, mask, tail


def batch_loss(model, ids, labels, mask, tail):
    """Mean cross-entropy over answer tokens, computing logits only for the answer tail
    (full-sequence logits over a 262k vocabulary do not fit)."""
    ids, labels, mask = ids.cuda(), labels.cuda(), mask.cuda()
    positions = (mask.cumsum(-1) - 1).clamp(min=0)
    out = model(input_ids=ids, attention_mask=mask, position_ids=positions, logits_to_keep=tail + 1, use_cache=False)
    logits = out.logits[:, :-1, :].float()
    target = labels[:, -tail:]
    loss = torch.nn.functional.cross_entropy(logits.reshape(-1, logits.size(-1)), target.reshape(-1), ignore_index=-100,
                                             reduction="sum")
    count = int((target != -100).sum())
    return loss / max(count, 1), count


@torch.no_grad()
def evaluate(model, examples, tokens_per_batch, pad_id):
    model.eval()
    total, count = 0.0, 0
    for idx in batches(examples, tokens_per_batch, 0):
        loss, n = batch_loss(model, *collate(examples, idx, pad_id))
        total += float(loss) * n
        count += n
    model.train()
    return total / max(count, 1)


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--base", required=True)
    p.add_argument("--train", required=True)
    p.add_argument("--val", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--epochs", type=float, default=2.0)
    p.add_argument("--lr", type=float, default=2e-4)
    p.add_argument("--rank", type=int, default=16)
    p.add_argument("--max-len", type=int, default=6144)
    p.add_argument("--tokens-per-batch", type=int, default=32768)
    p.add_argument("--limit", type=int, default=0)
    p.add_argument("--seed", type=int, default=7)
    a = p.parse_args()
    random.seed(a.seed)
    torch.manual_seed(a.seed)

    from peft import LoraConfig, get_peft_model
    from transformers import AutoTokenizer, get_cosine_schedule_with_warmup

    tok = AutoTokenizer.from_pretrained(a.base, trust_remote_code=True)
    pad_id = tok.pad_token_id if tok.pad_token_id is not None else tok.eos_token_id
    eot = end_of_turn(tok)
    train_rows = load_rows(a.train)[: a.limit or None]
    val_rows = load_rows(a.val)[:400]
    train = [e for e in (encode(tok, r, eot, a.max_len) for r in train_rows) if e]
    val = [e for e in (encode(tok, r, eot, a.max_len) for r in val_rows) if e]
    lengths = sorted(len(e["input_ids"]) for e in train)
    print(json.dumps({"base": a.base, "train": len(train), "dropped": len(train_rows) - len(train), "val": len(val),
                      "eot": eot, "p50": lengths[len(lengths) // 2], "max": lengths[-1]}), flush=True)

    model = load_model(a.base).cuda()
    model.config.use_cache = False
    model.gradient_checkpointing_enable(gradient_checkpointing_kwargs={"use_reentrant": False})
    model.enable_input_require_grads()
    cfg = LoraConfig(r=a.rank, lora_alpha=2 * a.rank, lora_dropout=0.05, target_modules=TARGETS, task_type="CAUSAL_LM")
    model = get_peft_model(model, cfg)
    model.print_trainable_parameters()

    plan = batches(train, a.tokens_per_batch, a.seed)
    steps = math.ceil(len(plan) * a.epochs)
    opt = torch.optim.AdamW([q for q in model.parameters() if q.requires_grad], lr=a.lr, weight_decay=0.0, betas=(0.9, 0.99))
    sched = get_cosine_schedule_with_warmup(opt, max(1, int(0.03 * steps)), steps)
    base_val = evaluate(model, val, a.tokens_per_batch, pad_id)
    print(json.dumps({"step": 0, "steps": steps, "valLoss": round(base_val, 4)}), flush=True)
    started, step, epoch = time.time(), 0, 0
    model.train()
    while step < steps:
        for idx in batches(train, a.tokens_per_batch, a.seed + epoch):
            if step >= steps:
                break
            loss, _ = batch_loss(model, *collate(train, idx, pad_id))
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            opt.zero_grad(set_to_none=True)
            step += 1
            if step % 25 == 0 or step == steps:
                print(json.dumps({"step": step, "loss": round(float(loss), 4), "lr": sched.get_last_lr()[0],
                                  "minutes": round((time.time() - started) / 60, 1)}), flush=True)
        epoch += 1
    final_val = evaluate(model, val, a.tokens_per_batch, pad_id)
    out = Path(a.out)
    model.save_pretrained(out)
    tok.save_pretrained(out)
    summary = {"base": a.base, "steps": steps, "epochs": a.epochs, "lr": a.lr, "rank": a.rank, "train": len(train),
               "valLossBefore": round(base_val, 4), "valLossAfter": round(final_val, 4),
               "minutes": round((time.time() - started) / 60, 1)}
    (out / "train-summary.json").write_text(json.dumps(summary, indent=2))
    print(json.dumps(summary), flush=True)


if __name__ == "__main__":
    main()
