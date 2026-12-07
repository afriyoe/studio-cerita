@echo off
title Pekerja Produksi Studio Cerita
if not exist "%USERPROFILE%\.studio-cerita" mkdir "%USERPROFILE%\.studio-cerita"
cd /d "%USERPROFILE%\.studio-cerita"
:ulang
echo Mengambil versi terbaru pekerja...
curl -sL -o pekerja_produksi.mjs https://raw.githubusercontent.com/afriyoe/studio-cerita/main/tools/pekerja_produksi.mjs
node pekerja_produksi.mjs
echo Pekerja berhenti. Mulai ulang dalam 10 detik (tutup jendela ini untuk berhenti)...
timeout /t 10 >nul
goto ulang
