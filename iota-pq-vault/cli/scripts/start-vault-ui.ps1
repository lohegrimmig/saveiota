# Doppelklick-freundlich: Bridge + Browser + Vite (nur localhost)
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root
Start-Process powershell -ArgumentList @(
  '-NoExit', '-Command', "Set-Location '$Root'; npm run ui:bridge"
) | Out-Null
Start-Sleep -Seconds 2
Start-Process 'http://127.0.0.1:5173'
npm run ui