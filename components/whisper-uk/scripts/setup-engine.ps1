# Recreate the local Whisper engine that the DSH plugin launches.
# Nothing here changes DSH itself; all files stay inside this plugin directory.
# Tested environment: Windows 11 x64, Python 3.12 (the runtime bundled with DSH),
# faster-whisper 1.2.1, av 16.1.0, onnxruntime 1.32.0.
param(
  [string]$Python = (Join-Path $env:USERPROFILE '.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe'),
  [string]$ModelRepo = 'mobiuslabsgmbh/faster-whisper-large-v3-turbo',
  [switch]$SkipModel
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$venv = Join-Path $root 'runtime\venv'
$vpy = Join-Path $venv 'Scripts\python.exe'
if (-not (Test-Path $vpy)) {
  Write-Host "Creating Python virtual environment in $venv"
  & $Python -m venv $venv
  if ($LASTEXITCODE -ne 0) { throw 'Could not create the virtual environment.' }
}
& $vpy -m pip install --disable-pip-version-check --no-input -r (Join-Path $root 'runtime\requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'Could not install faster-whisper dependencies.' }
if (-not $SkipModel) {
  $env:PYTHONUTF8 = '1'
  $env:PYTHONIOENCODING = 'utf-8'
  & $vpy -X utf8 (Join-Path $root 'scripts\download_model.py') $ModelRepo (Join-Path $root 'data\models\whisper-large-v3-turbo')
  if ($LASTEXITCODE -ne 0) { throw 'Could not download the Whisper model.' }
}
Write-Host 'Whisper engine is ready.'
