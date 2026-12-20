#!/usr/bin/env bash
# Creates the Life OS model names the app uses, on macOS or Linux. Safe to re-run.
# Usage, from the repo root:  tools/local-model/setup-models.sh [--gguf-dir DIR] [--no-download]
# Windows: setup-models.ps1 does the same. Needs ollama, curl and node (the repo already needs node).
#
# The app calls three agent models: lifeos-read (read a message), lifeos-screen (compose a screen)
# and lifeos-draft (draft a message). The trained task models are kept in
# ~/.lifeos/task-models/gguf (or --gguf-dir). A file that is not there is downloaded from the
# release named in ollama/task/manifest.json: its two parts (GitHub allows 2 GB per file) are
# fetched with curl, resuming a part that stopped, checked against their sha256, and joined. Each
# file is checked against the sha256 in the manifest and the model is created from it. A model
# whose file cannot be had or does not match falls back to an untrained one: Gemma 4 12B for
# screen and draft, Gemma 4 E4B for reading. The desktop app does the same on its own
# (Connections, "Set up the local models").
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
gguf_dir="${HOME}/.lifeos/task-models/gguf"
download=1
while [ $# -gt 0 ]; do
  case "$1" in
    --gguf-dir) gguf_dir="$2"; shift 2 ;;
    --no-download) download=0; shift ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done
manifest="$here/ollama/task/manifest.json"

sha256() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi
}
file_size() { if [ -f "$1" ]; then wc -c <"$1" | tr -d ' '; else echo 0; fi; }

# One line per model: name, file, sha256, fallback pull, fallback Modelfile, then name:size:sha256
# for each part. Read with node so the script needs no JSON tool.
models_tsv() {
  node -e '
    const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    for (const [name, e] of Object.entries(m.models)) {
      const parts = e.parts.map((p) => `${p.name}:${p.size}:${p.sha256}`);
      console.log([name, e.file, e.sha256, e.fallback.pull, e.fallback.modelfile, ...parts].join("\t"));
    }' "$manifest"
}
release_url="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).release.baseUrl)' "$manifest")"
template_file="$here/ollama/task/$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).template)' "$manifest")"

# Downloads the parts of one GGUF file into $gguf_dir, checks each, joins them and deletes them.
download_model() {
  local file="$1"; shift
  local paths=()
  mkdir -p "$gguf_dir"
  for spec in "$@"; do
    local part="${spec%%:*}" rest="${spec#*:}"
    local size="${rest%%:*}" want="${rest#*:}"
    local dest="$gguf_dir/$part"
    if [ "$(file_size "$dest")" != "$size" ]; then
      echo "Downloading $part from $release_url"
      curl -fL --retry 3 -C - -o "$dest" "$release_url/$part" || { echo "the download of $part stopped; run the script again to carry on" >&2; return 1; }
    fi
    if [ "$(sha256 "$dest")" != "$want" ]; then
      rm -f "$dest"
      echo "$part does not match the manifest sha256; it was deleted, run the script again" >&2
      return 1
    fi
    paths+=("$dest")
  done
  cat "${paths[@]}" >"$gguf_dir/$file.joining"
  mv -f "$gguf_dir/$file.joining" "$gguf_dir/$file"
  rm -f "${paths[@]}"
}

# Prints the path of the checked GGUF file, or nothing when it cannot be used.
find_trained() {
  local file="$1" want="$2"; shift 2
  local path="$gguf_dir/$file"
  if [ ! -f "$path" ]; then
    [ "$download" = 1 ] || return 0
    download_model "$file" "$@" >&2 || { echo "warning: could not download $file" >&2; return 0; }
  fi
  if [ "$(sha256 "$path")" != "$want" ]; then
    echo "warning: $file does not match the manifest sha256; not using it" >&2
    return 0
  fi
  echo "$path"
}

pulled=" "
pull_base() {
  case "$pulled" in *" $1 "*) return ;; esac
  echo "Pulling $1"
  ollama pull "$1"
  pulled="$pulled$1 "
}

pull_base 'qwen3-embedding:0.6b'
summary=""
while IFS=$'\t' read -r name file sha pull modelfile parts; do
  # shellcheck disable=SC2086 # the part specs are tab-separated words without spaces
  gguf="$(find_trained "$file" "$sha" $parts)"
  if [ -n "$gguf" ]; then
    tmp="$(mktemp)"
    sed "s|__GGUF__|$gguf|" "$template_file" >"$tmp"
    ollama create "$name" -f "$tmp" || { rm -f "$tmp"; exit 1; }
    rm -f "$tmp"
    summary="$summary$name: trained ($file)\n"
  else
    pull_base "$pull"
    ollama create "$name" -f "$here/ollama/$modelfile"
    summary="$summary$name: untrained fallback ($pull)\n"
  fi
done < <(models_tsv)

# Load the reader and screen models once so the first app request is not a cold start.
for name in lifeos-read lifeos-screen; do
  curl -fsS http://127.0.0.1:11434/api/generate -d "{\"model\":\"$name\",\"prompt\":\"ok\",\"stream\":false,\"think\":false,\"options\":{\"num_predict\":1}}" >/dev/null \
    || echo "warning: could not warm $name. The first request will load it." >&2
done
ollama list
printf "%b" "$summary"
