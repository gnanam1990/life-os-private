# Merges a trained adapter into gemma4:e4b and imports the result into Ollama.
# Ollama 0.40 no longer loads LoRA adapters (ADAPTER), so the adapter GGUF is
# merged into the exact base GGUF Ollama serves, requantized to Q4_K_M in WSL,
# and created as a normal model.
# Usage (Windows PowerShell, from the repo root):
#   .\tools\local-model\train\import-ollama.ps1 -Run "$HOME\.lifeos\training\<run>" [-Name lifeos-firstchoice]
param(
  [Parameter(Mandatory = $true)][string]$Run,
  [string]$Name = 'lifeos-firstchoice',
  [string]$Base = 'gemma4:e4b',
  [string]$Distro = 'Ubuntu-24.04'
)
$ErrorActionPreference = 'Stop'
if ($Name -notmatch '^[a-z0-9][a-z0-9._-]{0,63}$') { throw 'Name must be lower-case letters, digits, dot, dash or underscore.' }
$runDir = (Resolve-Path $Run).Path
if (-not (Test-Path (Join-Path $runDir 'adapter.gguf'))) { throw "No adapter.gguf in $runDir. Run export_gguf.sh first." }

function ConvertTo-WslPath([string]$path) {
  if ($path -notmatch '^[A-Za-z]:\\') { throw "Not a drive path: $path" }
  return '/mnt/' + $path.Substring(0, 1).ToLower() + $path.Substring(2).Replace('\', '/')
}

# The first FROM line of the base model's Modelfile is its language-model GGUF.
$baseGguf = (ollama show $Base --modelfile | Select-String -Pattern '^FROM (.+)$' | Select-Object -First 1).Matches.Groups[1].Value.Trim()
if (-not $baseGguf -or -not (Test-Path $baseGguf)) { throw "Could not find the GGUF for $Base. Run: ollama pull $Base" }

$merge = Join-Path $PSScriptRoot 'merge_gguf.sh'
wsl -d $Distro -- bash (ConvertTo-WslPath $merge) (ConvertTo-WslPath $runDir) (ConvertTo-WslPath $baseGguf)
if ($LASTEXITCODE -ne 0) { throw "merge failed ($LASTEXITCODE)" }

$model = Join-Path $runDir 'model-q4_k_m.gguf'
$modelfile = Join-Path $runDir 'Modelfile'
(Get-Content (Join-Path $PSScriptRoot '..\ollama\lifeos-firstchoice.Modelfile.in') -Raw).Replace('__MODEL__', $model) |
  Set-Content -Encoding ascii $modelfile
# Ollama writes progress to stderr; judge success by the exit code only.
$ErrorActionPreference = 'Continue'
ollama create $Name -f $modelfile 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { throw "ollama create failed ($LASTEXITCODE)" }
Write-Output "Created Ollama model '$Name' ($Base + adapter, Q4_K_M) from $model"
