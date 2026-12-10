@echo off
rem Tambah akun Google Flow baru ke flow-mcp. Login sendiri di jendela Chrome yang terbuka.
set /p NAMA=Nama akun (huruf kecil/angka, misal akun2): 
cd /d "%USERPROFILE%\flow-mcp"
call npm run login -- %NAMA%
pause
