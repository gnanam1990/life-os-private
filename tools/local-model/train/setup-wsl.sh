#!/usr/bin/env bash
# One-time setup of the LoRA training environment inside WSL2 Ubuntu.
# Creates a virtualenv outside the repo, installs Unsloth (4-bit QLoRA) and
# clones llama.cpp for the adapter-to-GGUF converter.
# Run from Windows:  wsl -d Ubuntu-24.04 -- bash tools/local-model/train/setup-wsl.sh
set -euo pipefail

ROOT="${LIFEOS_TRAIN_HOME:-$HOME/lifeos-train}"
VENV="$ROOT/.venv"
LLAMA_DIR="$ROOT/llama.cpp"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

mkdir -p "$ROOT"
command -v nvidia-smi >/dev/null || { echo "nvidia-smi not found in WSL: install the Windows NVIDIA driver with WSL support"; exit 1; }

if [ ! -x "$VENV/bin/python" ]; then
  python3 -m venv "$VENV" || { echo "python3 -m venv failed: run 'sudo apt install python3-venv' and retry"; exit 1; }
fi
"$VENV/bin/python" -m pip install --quiet --upgrade pip uv
"$VENV/bin/uv" pip install --python "$VENV/bin/python" -r "$HERE/requirements.txt"

if [ ! -d "$LLAMA_DIR/.git" ]; then
  git clone --depth 1 https://github.com/ggml-org/llama.cpp "$LLAMA_DIR"
else
  git -C "$LLAMA_DIR" pull --ff-only
fi
"$VENV/bin/uv" pip install --python "$VENV/bin/python" "$LLAMA_DIR/gguf-py" cmake

# CPU build of the two tools that merge an adapter into a GGUF base and
# requantize it (Ollama 0.40 no longer loads LoRA adapters directly).
"$VENV/bin/cmake" -S "$LLAMA_DIR" -B "$LLAMA_DIR/build-cpu" -DGGML_CUDA=OFF -DLLAMA_CURL=OFF \
  -DLLAMA_BUILD_TESTS=OFF -DCMAKE_BUILD_TYPE=Release > "$ROOT/cmake-configure.log"
"$VENV/bin/cmake" --build "$LLAMA_DIR/build-cpu" --target llama-export-lora llama-quantize -j "$(nproc)" > "$ROOT/cmake-build.log"

# Unsloth writes a compiled cache into the working directory; keep it out of the repo.
cd "$ROOT"
export UNSLOTH_COMPILE_LOCATION="$ROOT/unsloth_compiled_cache"
"$VENV/bin/python" - <<'PY'
import torch
assert torch.cuda.is_available(), "CUDA is not visible to torch inside WSL"
props = torch.cuda.get_device_properties(0)
print(f"torch {torch.__version__} cuda {torch.version.cuda} gpu {props.name} vram {props.total_memory // 2**20} MiB")
import unsloth, trl, peft, transformers  # noqa: F401
print(f"unsloth {unsloth.__version__} trl {trl.__version__} peft {peft.__version__} transformers {transformers.__version__}")
PY
"$VENV/bin/python" -m pip freeze > "$ROOT/requirements.lock.txt"
echo "Training environment ready at $VENV (lock file: $ROOT/requirements.lock.txt)"
