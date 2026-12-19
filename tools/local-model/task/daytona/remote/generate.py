"""Batch generation for evals and teacher data, run inside a Daytona GPU sandbox.

    python generate.py --model Qwen/Qwen3.5-4B --task reader --input data/reader.test.jsonl \
        --output out/reader.qwen4b.base.jsonl [--lora adapters/qwen4b-reader]

Rows are {id, messages, meta}. Trailing assistant turns are dropped to form the prompt, the
prompt is rendered with the model's own chat template (thinking off), and decoding is greedy,
as the app does (temperature 0). The reader task asks for a JSON object, as the app's
response_format does. Output rows are {id, output, promptTokens, outputTokens}.
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

MAX_TOKENS = {"reader": 256, "screen": 1800, "draft": 800, "teacher": 800}


def prompt_messages(messages: list[dict]) -> list[dict]:
    out = list(messages)
    while out and out[-1]["role"] == "assistant":
        out.pop()
    return out


def render(tokenizer, messages: list[dict]) -> str:
    try:
        return tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True, enable_thinking=False)
    except TypeError:
        return tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)


def sampling(task: str, max_tokens: int | None):
    from vllm import SamplingParams

    kwargs = dict(temperature=0.0, max_tokens=max_tokens or MAX_TOKENS[task])
    if task == "reader":
        try:
            from vllm.sampling_params import StructuredOutputsParams

            kwargs["structured_outputs"] = StructuredOutputsParams(json_object=True)
        except ImportError:
            from vllm.sampling_params import GuidedDecodingParams

            kwargs["guided_decoding"] = GuidedDecodingParams(json_object=True)
    return SamplingParams(**kwargs)


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--model", required=True)
    p.add_argument("--task", required=True, choices=sorted(MAX_TOKENS))
    p.add_argument("--input", required=True)
    p.add_argument("--output", required=True)
    p.add_argument("--lora", default=None)
    p.add_argument("--limit", type=int, default=0)
    p.add_argument("--max-model-len", type=int, default=12288)
    p.add_argument("--max-tokens", type=int, default=0)
    p.add_argument("--gpu-util", type=float, default=0.88)
    # Hybrid models (Qwen3.5) need one state-cache block per running sequence; vLLM's
    # default of 1,024 can exceed what fits next to a 27B model.
    p.add_argument("--max-num-seqs", type=int, default=256)
    a = p.parse_args()

    from vllm import LLM
    from vllm.lora.request import LoRARequest

    rows = [json.loads(line) for line in Path(a.input).read_text(encoding="utf-8").splitlines() if line.strip()]
    if a.limit:
        rows = rows[: a.limit]
    llm_kwargs = dict(model=a.model, max_model_len=a.max_model_len, gpu_memory_utilization=a.gpu_util,
                      trust_remote_code=True, seed=0, max_num_seqs=a.max_num_seqs)
    if a.lora:
        llm_kwargs.update(enable_lora=True, max_lora_rank=64)
    try:
        llm = LLM(**llm_kwargs, limit_mm_per_prompt={"image": 0, "audio": 0, "video": 0})
    except Exception as err:  # some text-only models reject the multimodal limit
        print(f"retrying without mm limits: {type(err).__name__}: {str(err)[:300]}", flush=True)
        llm = LLM(**llm_kwargs)
    tokenizer = llm.get_tokenizer()
    prompts = [render(tokenizer, prompt_messages(r["messages"])) for r in rows]
    lora = LoRARequest("task", 1, a.lora) if a.lora else None
    started = time.time()
    results = llm.generate(prompts, sampling(a.task, a.max_tokens or None), lora_request=lora)
    seconds = time.time() - started
    out = Path(a.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    total_out = 0
    with out.open("w", encoding="utf-8") as fh:
        for row, res in zip(rows, results):
            comp = res.outputs[0]
            total_out += len(comp.token_ids)
            fh.write(json.dumps({"id": row["id"], "output": comp.text, "promptTokens": len(res.prompt_token_ids),
                                 "outputTokens": len(comp.token_ids), "finish": comp.finish_reason}) + "\n")
    print(json.dumps({"model": a.model, "lora": a.lora, "task": a.task, "rows": len(rows), "seconds": round(seconds, 1),
                      "outputTokensPerSecond": round(total_out / max(seconds, 1e-6), 1)}), flush=True)


if __name__ == "__main__":
    main()
