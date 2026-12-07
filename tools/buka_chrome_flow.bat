@echo off
rem Membuka Chrome khusus pekerja Flow dengan port debug 9222.
rem Profil terpisah (C:\FlowWorker\chrome) wajib: Chrome baru menolak port debug di profil utama.
rem Pasang ekstensi Flow by Pak SEKALI di profil ini (chrome://extensions -> Load unpacked).
rem JANGAN pasang Tampermonkey di profil ini.
set CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe"
if not exist %CHROME% set CHROME="%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
start "" %CHROME% --remote-debugging-port=9222 --user-data-dir=C:\FlowWorker\chrome --no-first-run https://flowbypak.com/
