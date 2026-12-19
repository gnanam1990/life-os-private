"""Scores an adapter on the held-out set (M31) through Ollama, the way the app
will run it, against three baselines on the same examples in time order:

  first_listed  always the first alternative
  majority      the most common first choice in the training set
  base_model    the base model with no adapter (zero-shot)

    python eval_heldout.py --run <run dir> --adapter-model lifeos-firstchoice

Writes <run>/eval-report.json and <run>/model-version-candidate.json (the
ModelVersion record the app keeps; promotedAt stays null: promotion is the
owner's decision in the app, never this script's). Standard library only.
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from pathlib import Path

OLLAMA = "http://127.0.0.1:11434"


def read_jsonl(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as fh:
        return [json.loads(line) for line in fh if line.strip()]


def first_listed(example: dict, _majority: str | None) -> str:
    return example["alternatives"][0]


def majority_baseline(example: dict, majority: str | None) -> str:
    return majority if majority in example["alternatives"] else example["alternatives"][0]


def parse_choice(reply: str, alternatives: list[str]) -> str | None:
    start, end = reply.find("{"), reply.rfind("}")
    if start == -1 or end <= start:
        return None
    try:
        parsed = json.loads(reply[start : end + 1])
    except json.JSONDecodeError:
        return None
    choice = parsed.get("choice") if isinstance(parsed, dict) else None
    if not isinstance(choice, str):
        return None
    choice = choice.strip()
    return choice if choice in alternatives else None


def accuracy(predictions: list[str | None], labels: list[str]) -> float | None:
    if not labels:
        return None
    return sum(1 for p, y in zip(predictions, labels) if p == y) / len(labels)


def ask_ollama(base_url: str, model: str, example: dict, timeout: float = 120.0) -> str:
    body = {
        "model": model,
        "messages": example["messages"],
        "stream": False,
        "think": False,
        "options": {"temperature": 0},
        "format": {
            "type": "object",
            "properties": {"choice": {"type": "string", "enum": example["alternatives"]}},
            "required": ["choice"],
        },
    }
    req = urllib.request.Request(
        f"{base_url}/api/chat", data=json.dumps(body).encode(), headers={"content-type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=timeout) as res:  # noqa: S310 - loopback Ollama only
        return json.loads(res.read())["message"]["content"]


def decide(report: dict, manifest: dict) -> tuple[bool, list[str]]:
    reasons = []
    gate = manifest.get("gate", {})
    if not gate.get("open"):
        reasons.append("adapter gate closed (needs 400 eligible effective cases and 100 held out)")
    acc = report["accuracy"]
    adapter = acc.get("adapter")
    for name in ("first_listed", "majority", "base_model"):
        other = acc.get(name)
        if adapter is None or (other is not None and adapter <= other):
            reasons.append(f"adapter does not beat the {name} baseline")
    return (not reasons), reasons


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--run", required=True, type=Path)
    p.add_argument("--adapter-model", default="lifeos-firstchoice")
    p.add_argument("--base-model", default="gemma4:e4b")
    p.add_argument("--ollama", default=OLLAMA)
    args = p.parse_args(argv)
    if not args.ollama.startswith(("http://127.0.0.1", "http://localhost")):
        sys.exit("--ollama must be a loopback address: held-out episodes never leave this machine")

    manifest = json.loads((args.run / "manifest.json").read_text(encoding="utf-8"))
    examples = read_jsonl(args.run / "heldout.jsonl")
    if not examples:
        sys.exit("heldout.jsonl is empty")
    labels = [e["firstChoice"] for e in examples]
    majority = manifest.get("majorityFirstChoice")
    preds: dict[str, list[str | None]] = {
        "first_listed": [first_listed(e, majority) for e in examples],
        "majority": [majority_baseline(e, majority) for e in examples],
        "base_model": [],
        "adapter": [],
    }
    invalid = {"base_model": 0, "adapter": 0}
    for e in examples:
        for key, model in (("base_model", args.base_model), ("adapter", args.adapter_model)):
            choice = parse_choice(ask_ollama(args.ollama, model, e), e["alternatives"])
            invalid[key] += choice is None
            preds[key].append(choice)

    report = {
        "taskRevision": manifest.get("taskRevision"),
        "heldOut": len(examples),
        "adapterModel": args.adapter_model,
        "baseModel": args.base_model,
        "accuracy": {k: accuracy(v, labels) for k, v in preds.items()},
        "invalidReplies": invalid,
    }
    promote_ok, reasons = decide(report, manifest)
    report["promotable"] = promote_ok
    report["reasons"] = reasons
    (args.run / "eval-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    candidate = {
        "id": f"mv_{args.run.name}",
        "kind": f"lora:{args.adapter_model}",
        "eligibleEpisodeIds": manifest.get("trainEpisodeIds", []),
        "testResults": [f"{k}={v:.3f}" if v is not None else f"{k}=n/a" for k, v in report["accuracy"].items()],
        "promotedAt": None,
        "rollbackTo": None,
        "tainted": False,
        "vaultId": manifest.get("vaultId"),
    }
    (args.run / "model-version-candidate.json").write_text(json.dumps(candidate, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
