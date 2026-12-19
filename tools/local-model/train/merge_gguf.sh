#!/usr/bin/env bash
# Merges <run>/adapter.gguf into the base model GGUF that Ollama already has
# (gemma4:e4b) and requantizes the result to Q4_K_M as <run>/model-q4_k_m.gguf.
# Ollama 0.40 no longer loads LoRA adapters (ADAPTER), so the adapter is merged.
# The 16-bit intermediate (~11 GB) lives in ~/lifeos-train/tmp and is removed.
# Usage: bash merge_gguf.sh <run dir> <base model GGUF path>
set -euo pipefail
RUN="${1:?usage: merge_gguf.sh <run dir> <base gguf>}"
BASE="${2:?usage: merge_gguf.sh <run dir> <base gguf>}"
ROOT="${LIFEOS_TRAIN_HOME:-$HOME/lifeos-train}"
BIN="$ROOT/llama.cpp/build-cpu/bin"
TMP="$ROOT/tmp"
[ -f "$RUN/adapter.gguf" ] || { echo "no $RUN/adapter.gguf: run export_gguf.sh first"; exit 1; }
[ -f "$BASE" ] || { echo "base GGUF not found: $BASE"; exit 1; }
[ -x "$BIN/llama-export-lora" ] || { echo "llama.cpp tools missing: re-run setup-wsl.sh"; exit 1; }
mkdir -p "$TMP"
trap 'rm -f "$TMP/merged-f16.gguf"' EXIT
"$BIN/llama-export-lora" -m "$BASE" --lora "$RUN/adapter.gguf" -o "$TMP/merged-f16.gguf" -t "$(nproc)" > "$TMP/merge.log" 2>&1 \
  || { tail -20 "$TMP/merge.log"; exit 1; }
grep -E "merged [0-9]+ tensors" "$TMP/merge.log"
"$BIN/llama-quantize" --allow-requantize "$TMP/merged-f16.gguf" "$RUN/model-q4_k_m.gguf" Q4_K_M "$(nproc)" > "$TMP/quant.log" 2>&1 \
  || { tail -20 "$TMP/quant.log"; exit 1; }
ls -l "$RUN/model-q4_k_m.gguf"
