"""Serve a GGUF in Ollama and run test prompts the way the app sends them, one at a time.

    python bench_ollama.py --name lifeos-read-q4 --gguf gguf/q4/q4-reader-Q4_K_M.gguf --task reader \
        --input data/reader.test.jsonl --output bench/reader.q4.Q4_K_M.jsonl --limit 300

Requests go to Ollama's OpenAI-compatible /v1/chat/completions with temperature 0, thinking
off (reasoning_effort "none", as the app's OPENAI_REASONING_EFFORT=none sends it) and, for the
reader, response_format json_object. Rows are {id, output, outputTokens, latencyMs}; a summary
line gives p50/p95 latency, decode tokens per second and the GPU memory the model holds.
"""

from __future__ import annotations

import argparse
import json
import statistics
import subprocess
import time
import urllib.request
from pathlib import Path

BASE = "http://127.0.0.1:11434"
MAX_TOKENS = {"reader": 256, "screen": 1800, "draft": 800}


def post(path: str, body: dict, timeout: float = 600) -> dict:
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode(), headers={"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return json.loads(res.read())


def create_model(name: str, gguf: str, ctx: int, template: str | None = None) -> None:
    """Create the Ollama model. A template Modelfile (with __GGUF__) gives the exact chat prompt;
    without one Ollama picks the template from the GGUF (Gemma 4 has a built-in renderer)."""
    modelfile = Path(f"/tmp/{name}.Modelfile")
    if template:
        text = Path(template).read_text(encoding="utf-8").replace("__GGUF__", str(Path(gguf).resolve()))
    else:
        text = f"FROM {Path(gguf).resolve()}\nPARAMETER num_ctx {ctx}\nPARAMETER temperature 0\n"
    modelfile.write_text(text)
    subprocess.run(["ollama", "create", name, "-f", str(modelfile)], check=True, capture_output=True)


def gpu_mib() -> int:
    out = subprocess.run(["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"], capture_output=True, text=True)
    return int(out.stdout.strip().splitlines()[0])


def prompt_messages(messages: list[dict]) -> list[dict]:
    out = list(messages)
    while out and out[-1]["role"] == "assistant":
        out.pop()
    return out


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--name", required=True)
    p.add_argument("--gguf", required=True)
    p.add_argument("--task", required=True, choices=sorted(MAX_TOKENS))
    p.add_argument("--input", required=True)
    p.add_argument("--output", required=True)
    p.add_argument("--limit", type=int, default=0)
    p.add_argument("--only-model-messages", action="store_true", help="reader: only rows the code rules cannot read")
    p.add_argument("--ctx", type=int, default=8192)
    p.add_argument("--modelfile", help="Modelfile template with __GGUF__ (needed for Qwen3.5)")
    a = p.parse_args()

    rows = [json.loads(l) for l in Path(a.input).read_text(encoding="utf-8").splitlines() if l.strip()]
    if a.only_model_messages:
        rows = [r for r in rows if r["meta"].get("reachesModel")]
    rows = [r for r in rows if not r["meta"].get("retry")]
    if a.limit:
        step = max(1, len(rows) // a.limit)
        rows = rows[::step][: a.limit]
    idle = gpu_mib()
    create_model(a.name, a.gguf, a.ctx, a.modelfile)
    warm_started = time.time()
    post("/v1/chat/completions", {"model": a.name, "messages": [{"role": "user", "content": "ok"}], "max_tokens": 1,
                                  "reasoning_effort": "none"})
    cold_load_s = round(time.time() - warm_started, 1)
    loaded = gpu_mib()
    out = Path(a.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    latencies, rates = [], []
    with out.open("w", encoding="utf-8") as fh:
        for r in rows:
            body = {"model": a.name, "messages": prompt_messages(r["messages"]), "temperature": 0,
                    "max_tokens": MAX_TOKENS[a.task], "reasoning_effort": "none"}
            if a.task == "reader":
                body["response_format"] = {"type": "json_object"}
            started = time.time()
            try:
                res = post("/v1/chat/completions", body)
                text = res["choices"][0]["message"].get("content") or ""
                tokens = int(res.get("usage", {}).get("completion_tokens", 0))
            except Exception as err:  # a failed call counts as a failed answer
                text, tokens = "", 0
                print(f"request failed: {type(err).__name__}: {str(err)[:120]}", flush=True)
            ms = round((time.time() - started) * 1000)
            latencies.append(ms)
            if tokens > 8:
                rates.append(tokens / (ms / 1000))
            fh.write(json.dumps({"id": r["id"], "output": text, "outputTokens": tokens, "latencyMs": ms}) + "\n")
    peak = gpu_mib()
    q = statistics.quantiles(latencies, n=20) if len(latencies) >= 20 else [max(latencies)] * 19
    summary = {"name": a.name, "gguf": Path(a.gguf).name, "ggufMiB": round(Path(a.gguf).stat().st_size / 2**20), "task": a.task,
               "rows": len(rows), "p50ms": round(statistics.median(latencies)), "p95ms": round(q[18]),
               "maxms": max(latencies), "coldLoadSeconds": cold_load_s, "tokensPerSecond": round(statistics.median(rates), 1) if rates else 0,
               "gpuMiBIdle": idle, "gpuMiBLoaded": loaded, "gpuMiBPeak": peak}
    print("SUMMARY " + json.dumps(summary), flush=True)
    Path(str(out) + ".summary.json").write_text(json.dumps(summary, indent=2))
    subprocess.run(["ollama", "stop", a.name], capture_output=True)


if __name__ == "__main__":
    main()
