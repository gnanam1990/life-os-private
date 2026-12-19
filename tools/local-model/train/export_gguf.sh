#!/usr/bin/env bash
# Converts the trained PEFT adapter in <run>/adapter to <run>/adapter.gguf with
# llama.cpp's convert_lora_to_gguf.py. Only the base model's config is needed
# (fetched by id), not its weights, so this runs in a few seconds.
# Usage: bash export_gguf.sh <run dir> [base model id]
set -euo pipefail
RUN="${1:?usage: export_gguf.sh <run dir> [base model id]}"
BASE_ID="${2:-unsloth/gemma-4-E4B-it}"
ROOT="${LIFEOS_TRAIN_HOME:-$HOME/lifeos-train}"
[ -f "$RUN/adapter/adapter_config.json" ] || { echo "no adapter in $RUN/adapter: run train_lora.py first"; exit 1; }
"$ROOT/.venv/bin/python" "$ROOT/llama.cpp/convert_lora_to_gguf.py" "$RUN/adapter" \
  --base-model-id "$BASE_ID" --outtype f16 --outfile "$RUN/adapter.gguf"
ls -l "$RUN/adapter.gguf"
