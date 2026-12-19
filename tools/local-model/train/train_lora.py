"""4-bit QLoRA fine-tune of Gemma 4 E4B on the Life OS first-choice task.

Reads <run>/train.jsonl and <run>/manifest.json written by export-dataset.ts
and saves a PEFT adapter to <run>/adapter. Fits a 12 GB GPU.

    python train_lora.py --run /mnt/c/Users/<you>/.lifeos/training/<run>

The prompt is rendered with the model's own chat template with thinking
off, exactly as Ollama renders it at inference, and loss is computed only
on the answer tokens.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
from pathlib import Path

DEFAULT_BASE = "unsloth/gemma-4-E4B-it-unsloth-bnb-4bit"
END_OF_TURN = "<turn|>\n"


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--run", required=True, type=Path, help="run directory holding train.jsonl and manifest.json")
    p.add_argument("--base", default=DEFAULT_BASE, help="Hugging Face base model id (must match the Ollama base)")
    p.add_argument("--epochs", type=float, default=3.0)
    p.add_argument("--max-steps", type=int, default=-1, help="overrides --epochs when > 0")
    p.add_argument("--lr", type=float, default=2e-4)
    p.add_argument("--rank", type=int, default=16)
    p.add_argument("--batch", type=int, default=4)
    p.add_argument("--grad-accum", type=int, default=4)
    p.add_argument("--max-seq", type=int, default=1024, help="task prompts are ~200 tokens; shorter saves VRAM")
    p.add_argument(
        "--host-reserve-gib",
        type=float,
        default=None,
        help="host RAM Unsloth keeps free when it offloads to RAM (its default is 6.3 GiB on a 16 GB WSL VM, "
        "which leaves no room for Gemma 4's 5.25 GiB embedding; 2.5 works with 4 GB of WSL swap)",
    )
    p.add_argument("--seed", type=int, default=3407)
    p.add_argument("--below-gate", action="store_true", help="train even though the M31 adapter gate is closed")
    return p.parse_args(argv)


def read_jsonl(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as fh:
        return [json.loads(line) for line in fh if line.strip()]


def check_gate(manifest: dict, below_gate: bool) -> None:
    gate = manifest.get("gate", {})
    if gate.get("open"):
        return
    msg = (
        f"M31 adapter gate closed: {gate.get('train')}/{gate.get('minEligibleEffective')} training cases, "
        f"{gate.get('heldOut')}/{gate.get('heldOutRequired')} held out."
    )
    if not below_gate:
        sys.exit(msg + " Re-run with --below-gate for an experiment; that adapter is never promoted.")
    print(msg + " Training anyway (--below-gate); this adapter must not be promoted.")


def split_example(messages: list[dict]) -> tuple[list[dict], str]:
    if not messages or messages[-1].get("role") != "assistant":
        raise ValueError("each training example must end with the assistant answer")
    return messages[:-1], messages[-1]["content"]


def encode(tokenizer, messages: list[dict], max_seq: int) -> dict:
    prompt_msgs, answer = split_example(messages)
    prompt = tokenizer.apply_chat_template(
        prompt_msgs, tokenize=False, add_generation_prompt=True, enable_thinking=False
    )
    prompt_ids = tokenizer(prompt, add_special_tokens=False)["input_ids"]
    answer_ids = tokenizer(answer + END_OF_TURN, add_special_tokens=False)["input_ids"]
    input_ids = (prompt_ids + answer_ids)[:max_seq]
    labels = ([-100] * len(prompt_ids) + answer_ids)[:max_seq]
    return {"input_ids": input_ids, "attention_mask": [1] * len(input_ids), "labels": labels}


def main(argv: list[str] | None = None) -> None:
    args = parse_args(argv)
    run: Path = args.run
    manifest = json.loads((run / "manifest.json").read_text(encoding="utf-8"))
    check_gate(manifest, args.below_gate)
    rows = read_jsonl(run / "train.jsonl")
    if not rows:
        sys.exit("train.jsonl is empty")

    # Imported late: unsloth patches torch/transformers on import. Its compiled
    # cache goes beside the training environment, never into the repo.
    os.environ.setdefault("UNSLOTH_COMPILE_LOCATION", str(Path.home() / "lifeos-train" / "unsloth_compiled_cache"))
    from unsloth import FastModel  # noqa: I001
    from datasets import Dataset

    if args.host_reserve_gib is not None:
        _set_host_reserve(args.host_reserve_gib)
    from transformers import DataCollatorForSeq2Seq, Trainer, TrainingArguments

    # Gemma 4 E4B keeps ~4.7 GB of per-layer embedding tables in 16-bit; on a
    # 12 GB card (about 10.7 GB free under Windows) they must live in host RAM.
    model, processor = FastModel.from_pretrained(
        model_name=args.base,
        max_seq_length=args.max_seq,
        load_in_4bit=True,
        full_finetuning=False,
        offload_layers="auto",
    )
    tokenizer = getattr(processor, "tokenizer", processor)
    model = FastModel.get_peft_model(
        model,
        finetune_vision_layers=False,
        finetune_language_layers=True,
        finetune_attention_modules=True,
        finetune_mlp_modules=True,
        r=args.rank,
        lora_alpha=args.rank,
        lora_dropout=0,
        bias="none",
        random_state=args.seed,
    )

    dataset = Dataset.from_list([encode(tokenizer, r["messages"], args.max_seq) for r in rows])
    steps_per_epoch = math.ceil(len(rows) / (args.batch * args.grad_accum))
    trainer = Trainer(
        model=model,
        train_dataset=dataset,
        data_collator=DataCollatorForSeq2Seq(tokenizer, padding=True, label_pad_token_id=-100),
        args=TrainingArguments(
            output_dir=str(run / "checkpoints"),
            per_device_train_batch_size=args.batch,
            gradient_accumulation_steps=args.grad_accum,
            num_train_epochs=args.epochs,
            max_steps=args.max_steps,
            learning_rate=args.lr,
            warmup_steps=min(10, steps_per_epoch),
            lr_scheduler_type="linear",
            optim="adamw_8bit",
            weight_decay=0.01,
            logging_steps=1,
            save_strategy="no",
            seed=args.seed,
            bf16=True,
            report_to="none",
            remove_unused_columns=False,
        ),
    )
    result = trainer.train()
    adapter_dir = run / "adapter"
    model.save_pretrained(str(adapter_dir))
    tokenizer.save_pretrained(str(adapter_dir))
    summary = {
        "base": args.base,
        "examples": len(rows),
        "steps": result.global_step,
        "trainLoss": result.training_loss,
        "lossCurve": [h["loss"] for h in trainer.state.log_history if "loss" in h],
        "peakVramMiB": _peak_vram_mib(),
        "trainSeconds": result.metrics.get("train_runtime"),
        "taskRevision": manifest.get("taskRevision"),
        "belowGate": not manifest.get("gate", {}).get("open", False),
    }
    (run / "train-summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


def _set_host_reserve(gib: float) -> None:
    """Overrides unsloth_zoo's host-RAM safety reserve for offloaded weights (no public setting exists)."""
    if not 1.0 <= gib <= 16.0:
        sys.exit("--host-reserve-gib must be between 1 and 16")
    import unsloth_zoo.block_swap as block_swap

    reserve = int(gib * 2**30)
    block_swap._host_reserve = lambda _total: reserve
    print(f"Host RAM reserve for offloaded weights set to {gib} GiB")


def _peak_vram_mib() -> int:
    import torch

    return int(torch.cuda.max_memory_reserved() // 2**20) if torch.cuda.is_available() else 0


if __name__ == "__main__":
    main()
