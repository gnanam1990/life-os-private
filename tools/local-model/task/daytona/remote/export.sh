#!/bin/bash
# GGUF export for one base model and its task adapters, run inside a Daytona sandbox.
#   bash export.sh <base hf id> <tag> <adapter dir>...
# Writes /work/gguf/<tag>/:
#   base-Q4_K_M.gguf, base-Q5_K_M.gguf     the base, for llama-server with per-request adapters
#   <adapter>.lora.gguf                     each adapter as a GGUF LoRA (llama-server --lora)
#   <adapter>-Q4_K_M.gguf, -Q5_K_M.gguf     base with that adapter merged in, for Ollama
# Merges start from the 16-bit base, so each merged file is quantized once.
# LLAMA_DIR picks the llama.cpp checkout (default /work/llama.cpp). Ollama bundles its own,
# older llama.cpp: Ollama 0.40.16 cannot load Qwen3.5 files written by converters from 12 Nov
# 2026 on (ssm_beta and ssm_alpha were merged into one tensor), so export Qwen3.5 for Ollama
# with a checkout of 3ba1ce0e~1.
set -euo pipefail
BASE=$1; TAG=$2; shift 2
G=/work/venv/bin/python
L=${LLAMA_DIR:-/work/llama.cpp}
cd /work
if [ ! -x "$L/build/bin/llama-quantize" ]; then
  [ -d "$L" ] || git clone -q --depth 1 https://github.com/ggml-org/llama.cpp "$L"
  cmake -S "$L" -B "$L/build" -DGGML_CUDA=OFF -DLLAMA_CURL=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF > /dev/null
  cmake --build "$L/build" -j"$(nproc)" --target llama-quantize llama-export-lora > /dev/null
  uv pip install -q --python $G sentencepiece protobuf
fi
SNAP=$($G -c "from huggingface_hub import snapshot_download as s; print(s('$BASE'))")
OUT=gguf/$TAG
mkdir -p "$OUT"
[ -f "$OUT/base-f16.gguf" ] || $G "$L/convert_hf_to_gguf.py" "$SNAP" --outtype f16 --outfile "$OUT/base-f16.gguf"
for q in Q4_K_M Q5_K_M; do
  [ -f "$OUT/base-$q.gguf" ] || "$L"/build/bin/llama-quantize "$OUT/base-f16.gguf" "$OUT/base-$q.gguf" $q "$(nproc)" > /dev/null
done
for A in "$@"; do
  name=$(basename "$A")
  $G "$L/convert_lora_to_gguf.py" "$A" --base "$SNAP" --outtype f16 --outfile "$OUT/$name.lora.gguf"
  "$L"/build/bin/llama-export-lora -m "$OUT/base-f16.gguf" --lora "$OUT/$name.lora.gguf" -o "$OUT/$name-f16.gguf" -t "$(nproc)" > "$OUT/$name.merge.log" 2>&1
  grep -E "merged [0-9]+ tensors" "$OUT/$name.merge.log" || { tail -5 "$OUT/$name.merge.log"; exit 1; }
  for q in Q4_K_M Q5_K_M; do
    "$L"/build/bin/llama-quantize "$OUT/$name-f16.gguf" "$OUT/$name-$q.gguf" $q "$(nproc)" > /dev/null
  done
  rm -f "$OUT/$name-f16.gguf"
done
rm -f "$OUT/base-f16.gguf"
sha256sum "$OUT"/*.gguf > "$OUT/SHA256SUMS"
ls -la "$OUT"
