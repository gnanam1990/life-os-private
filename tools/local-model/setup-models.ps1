# Pulls the local base models from the official Ollama library and creates the
# Life OS model names the app uses. Safe to re-run.
# Usage (Windows PowerShell, from the repo root):  .\tools\local-model\setup-models.ps1
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot

foreach ($model in @('gemma4:12b', 'gemma4:e4b', 'qwen3-embedding:0.6b')) {
  Write-Output "Pulling $model"
  ollama pull $model
  if ($LASTEXITCODE -ne 0) { throw "ollama pull $model failed" }
}
foreach ($name in @('lifeos-screen', 'lifeos-draft')) {
  ollama create $name -f (Join-Path $here "ollama\$name.Modelfile")
  if ($LASTEXITCODE -ne 0) { throw "ollama create $name failed" }
}

# Load the screen model once so the first app request is not a cold start
# (a cold load of the 12B model takes longer than the app's 15 s timeout).
$warm = @{ model = 'lifeos-screen'; prompt = 'ok'; stream = $false; think = $false; options = @{ num_predict = 1 } } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:11434/api/generate' -ContentType 'application/json' -Body $warm | Out-Null
ollama list
Write-Output 'Local models ready: lifeos-screen, lifeos-draft (gemma4:12b), gemma4:e4b (training base), qwen3-embedding:0.6b.'
