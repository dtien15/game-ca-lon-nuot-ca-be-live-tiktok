@echo off
cd /d "%~dp0"
chcp 65001 >nul
title Ocean Arena Live
where node >nul 2>nul
if errorlevel 1 (
 echo Please install Node.js 22 or newer, then run this file again.
 pause
 exit /b 1
)
powershell -NoProfile -Command "try { $s = Invoke-RestMethod http://127.0.0.1:3210/api/state -TimeoutSec 2; if ($s.bossTypes) { Get-NetTCPConnection -LocalPort 3210 -State Listen | ForEach-Object { $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $_.OwningProcess); if ($p.Name -eq 'node.exe' -and $p.CommandLine -match 'server\.mjs') { Write-Host 'Dang tat ban game cu...'; Stop-Process -Id $p.ProcessId -Force; Start-Sleep -Seconds 1 } } } } catch {}"
set OPEN_BROWSER=1
node server.mjs
pause
