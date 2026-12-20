# Creates the Life OS model names the app uses. Safe to re-run.
# Usage (Windows PowerShell, from the repo root):  .\tools\local-model\setup-models.ps1
# macOS and Linux: tools/local-model/setup-models.sh does the same.
#
# The app calls three agent models: lifeos-read (read a message), lifeos-screen (compose a screen)
# and lifeos-draft (draft a message). The trained task models are kept in
# %USERPROFILE%\.lifeos\task-models\gguf (or -GgufDir). A file that is not there is downloaded
# from the release named in ollama\task\manifest.json: its two parts (GitHub allows 2 GB per
# file) are fetched with curl, resuming a part that stopped, checked against their sha256, and
# joined. Each file is checked against the sha256 in the manifest and the model is created from
# it. A model whose file cannot be had or does not match falls back to an untrained one: Gemma 4
# 12B for screen and draft, Gemma 4 E4B for reading. -NoDownload skips the download.
# The desktop app does the same on its own (Connections, "Set up the local models").
param(
  [string]$GgufDir = (Join-Path $env:USERPROFILE '.lifeos\task-models\gguf'),
  [switch]$NoDownload
)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$manifest = Get-Content -Raw (Join-Path $here 'ollama\task\manifest.json') | ConvertFrom-Json

function Invoke-Ollama([string[]]$OllamaArgs) {
  & ollama @OllamaArgs
  if ($LASTEXITCODE -ne 0) { throw "ollama $($OllamaArgs -join ' ') failed" }
}

# Downloads the two parts of one GGUF file into $GgufDir, checks each, joins them and deletes the
# parts. curl.exe ships with Windows 10 and later; -C - resumes a part that stopped.
function Get-TrainedModel($entry) {
  New-Item -ItemType Directory -Force $GgufDir | Out-Null
  $paths = @()
  foreach ($part in $entry.parts) {
    $dest = Join-Path $GgufDir $part.name
    $have = if (Test-Path $dest) { (Get-Item $dest).Length } else { 0 }
    if ($have -ne $part.size) {
      # Write-Host, not Write-Output: Find-TrainedModel returns only the path.
      Write-Host "Downloading $($part.name) from $($manifest.release.baseUrl)"
      & curl.exe -fL --retry 3 -C - -o $dest "$($manifest.release.baseUrl)/$($part.name)"
      if ($LASTEXITCODE -ne 0) { throw "the download of $($part.name) stopped; run the script again to carry on" }
    }
    $hash = (Get-FileHash -Algorithm SHA256 $dest).Hash.ToLowerInvariant()
    if ($hash -ne $part.sha256) {
      Remove-Item $dest
      throw "$($part.name) does not match the manifest sha256; it was deleted, run the script again"
    }
    $paths += $dest
  }
  $out = Join-Path $GgufDir $entry.file
  $joining = "$out.joining"
  $target = [System.IO.File]::Create($joining)
  try {
    foreach ($path in $paths) {
      $source = [System.IO.File]::OpenRead($path)
      try { $source.CopyTo($target) } finally { $source.Dispose() }
    }
  } finally { $target.Dispose() }
  Move-Item -Force $joining $out
  Remove-Item $paths
}

function Find-TrainedModel($entry) {
  $path = Join-Path $GgufDir $entry.file
  if (-not (Test-Path $path)) {
    if ($NoDownload) { return $null }
    try {
      Get-TrainedModel $entry
    } catch {
      Write-Warning "Could not download $($entry.file): $($_.Exception.Message)"
      return $null
    }
  }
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
