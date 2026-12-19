# Creates the Life OS model names the app uses. Safe to re-run.
# Usage (Windows PowerShell, from the repo root):  .\tools\local-model\setup-models.ps1
#
# The app calls three agent models: lifeos-read (read a message), lifeos-screen (compose a screen)
# and lifeos-draft (draft a message). When the trained task models are in
# %USERPROFILE%\.lifeos\task-models\gguf (or -GgufDir), each file is checked against the sha256 in
# ollama\task\manifest.json and the model is created from it. A model whose file is missing or
# does not match falls back to an untrained one: Gemma 4 12B for screen and draft, Gemma 4 E4B
# for reading.
param(
  [string]$GgufDir = (Join-Path $env:USERPROFILE '.lifeos\task-models\gguf')
)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$manifest = Get-Content -Raw (Join-Path $here 'ollama\task\manifest.json') | ConvertFrom-Json

function Invoke-Ollama([string[]]$OllamaArgs) {
  & ollama @OllamaArgs
  if ($LASTEXITCODE -ne 0) { throw "ollama $($OllamaArgs -join ' ') failed" }
}

function Find-TrainedModel($entry) {
  $path = Join-Path $GgufDir $entry.file
  if (-not (Test-Path $path)) { return $null }
  $hash = (Get-FileHash -Algorithm SHA256 $path).Hash.ToLowerInvariant()
  if ($hash -ne $entry.sha256) {
    Write-Warning "$($entry.file) does not match the manifest sha256; not using it"
    return $null
  }
  return (Resolve-Path $path).Path
}

$pulled = @{}
function Get-BaseModel([string]$name) {
  if ($pulled.ContainsKey($name)) { return }
  Write-Output "Pulling $name"
  Invoke-Ollama @('pull', $name)
  $pulled[$name] = $true
}

Get-BaseModel 'qwen3-embedding:0.6b'
$template = Get-Content -Raw (Join-Path $here "ollama\task\$($manifest.template)")
$made = [ordered]@{}
foreach ($prop in $manifest.models.PSObject.Properties) {
  $name = $prop.Name
  $gguf = Find-TrainedModel $prop.Value
  if ($gguf) {
    $file = Join-Path $env:TEMP "$name.Modelfile"
    # Forward slashes: Ollama reads the FROM path literally.
    $text = $template.Replace('__GGUF__', ($gguf -replace '\\', '/'))
    [System.IO.File]::WriteAllText($file, $text)
    try { Invoke-Ollama @('create', $name, '-f', $file) } finally { Remove-Item $file -ErrorAction SilentlyContinue }
    $made[$name] = "trained ($($prop.Value.file))"
  } else {
    $fallback = $prop.Value.fallback
    Get-BaseModel $fallback.pull
    Invoke-Ollama @('create', $name, '-f', (Join-Path $here "ollama\$($fallback.modelfile)"))
    $made[$name] = "untrained fallback ($($fallback.pull))"
  }
}

# Load the reader and screen models once so the first app request is not a cold start.
foreach ($name in @('lifeos-read', 'lifeos-screen')) {
  $warm = @{ model = $name; prompt = 'ok'; stream = $false; think = $false; options = @{ num_predict = 1 } } | ConvertTo-Json
  try {
    Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:11434/api/generate' -ContentType 'application/json' -Body $warm | Out-Null
  } catch {
    Write-Warning "Could not warm ${name}: $($_.Exception.Message). The first request will load it."
  }
}
ollama list
foreach ($name in $made.Keys) { Write-Output "${name}: $($made[$name])" }
