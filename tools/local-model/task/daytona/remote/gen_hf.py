"""Greedy batch generation with transformers (+ an optional PEFT adapter), for boxes without vLLM.

    python gen_hf.py --model Qwen/Qwen3.5-4B --lora adapters/q4-draft --task draft \
        --input data/draft.test.jsonl --output out/draft.q4.tuned.jsonl

Same row format as generate.py: {id, output, promptTokens, outputTokens, finish}. Slower than
vLLM but small enough to run beside a training job on the same GPU.
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MAX_TOKENS = {"reader": 256, "screen": 1800, "draft": 800, "teacher": 800}


def prompts(rows: list[dict], tok) -> list[str]:
    out = []
    for r in rows:
        msgs = list(r["messages"])
        while msgs and msgs[-1]["role"] == "assistant":
            msgs.pop()
        out.append(tok.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True, enable_thinking=False))
    return out


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--model", required=True)
    p.add_argument("--lora")
    p.add_argument("--task", required=True, choices=sorted(MAX_TOKENS))
    p.add_argument("--input", required=True)
    p.add_argument("--output", required=True)
    p.add_argument("--batch", type=int, default=16)
    a = p.parse_args()

    tok = AutoTokenizer.from_pretrained(a.lora or a.model)
    tok.padding_side = "left"
    if tok.pad_token is None:
        tok.pad_token = tok.eos_token
    model = AutoModelForCausalLM.from_pretrained(a.model, dtype=torch.bfloat16, device_map="cuda")
    if a.lora:
        from peft import PeftModel

        model = PeftModel.from_pretrained(model, a.lora)
    model.eval()
    rows = [json.loads(l) for l in Path(a.input).read_text(encoding="utf-8").splitlines() if l.strip()]
    texts = prompts(rows, tok)
    started = time.time()
    total_out = 0
    out = Path(a.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", encoding="utf-8") as fh:
        for i in range(0, len(rows), a.batch):
            enc = tok(texts[i : i + a.batch], return_tensors="pt", padding=True, add_special_tokens=False).to("cuda")
            with torch.no_grad():
                gen = model.generate(**enc, max_new_tokens=MAX_TOKENS[a.task], do_sample=False, pad_token_id=tok.pad_token_id)
            new = gen[:, enc["input_ids"].shape[1] :]
            for j, row in enumerate(rows[i : i + a.batch]):
                ids = new[j].tolist()
                stop = next((k for k, t in enumerate(ids) if t in (tok.eos_token_id, tok.pad_token_id)), len(ids))
                text = tok.decode(ids[:stop], skip_special_tokens=True).strip()
                total_out += stop
                fh.write(json.dumps({"id": row["id"], "output": text, "promptTokens": int(enc["attention_mask"][j].sum()),
                                     "outputTokens": stop, "finish": "length" if stop == len(ids) else "stop"}) + "\n")
    secs = time.time() - started
    print(json.dumps({"model": a.model, "lora": a.lora, "task": a.task, "rows": len(rows), "seconds": round(secs, 1),
                      "outputTokensPerSecond": round(total_out / secs, 1)}), flush=True)


if __name__ == "__main__":
    main()
