"""Merge a LoRA adapter into its base and save full 16-bit Hugging Face weights.

    python merge_hf.py --base unsloth/gemma-4-E4B-it --adapter adapters/e4b-reader2 --out merged/e4b-reader2

The output directory can be imported by Ollama itself (`ollama create --quantize q4_K_M` with
`FROM <dir>`), which writes the layout Ollama's own Gemma 4 engine expects. The adapters only
touch the text model, so the full multimodal checkpoint is loaded and saved to keep the
architecture Ollama recognises.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import torch
from peft import PeftModel
from transformers import AutoModelForImageTextToText, AutoProcessor, AutoTokenizer


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--base", required=True)
    p.add_argument("--adapter", required=True)
    p.add_argument("--out", required=True)
    a = p.parse_args()

    model = AutoModelForImageTextToText.from_pretrained(a.base, dtype=torch.bfloat16, device_map="cpu")
    model = PeftModel.from_pretrained(model, a.adapter).merge_and_unload()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(out, safe_serialization=True, max_shard_size="4GB")
    AutoTokenizer.from_pretrained(a.base).save_pretrained(out)
    try:
        AutoProcessor.from_pretrained(a.base).save_pretrained(out)
    except (OSError, ValueError) as err:  # text-only bases have no processor
        print(f"no processor saved: {err}")
    print(json.dumps({"merged": str(out), "files": sorted(f.name for f in out.iterdir())}))


if __name__ == "__main__":
    main()
