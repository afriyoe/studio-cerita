@echo off
rem Studio Cerita - pasang semuanya di VPS Windows. Klik kanan file ini -> Run as administrator.
cd /d "%~dp0"
if not exist "%~dp0pasang-semua.ps1" (
  echo Mengunduh pemasang...
  powershell -NoProfile -Command "[Net.ServicePointManager]::SecurityProtocol=3072; Invoke-WebRequest https://raw.githubusercontent.com/afriyoe/studio-cerita/main/vps/pasang-semua.ps1 -OutFile \"%~dp0pasang-semua.ps1\" -UseBasicParsing"
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0pasang-semua.ps1"
