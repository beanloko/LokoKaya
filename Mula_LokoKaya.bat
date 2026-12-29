@echo off
cd /d "%~dp0"
echo LokoKaya - Pelayan setempat
echo Buka http://127.0.0.1:8765/ dalam pelayar anda.
echo Tekan Ctrl+C untuk menghentikan pelayan.
where py >nul 2>&1
if %errorlevel% equ 0 (
    py -3 -m http.server 8765 --bind 127.0.0.1
) else (
    python -m http.server 8765 --bind 127.0.0.1
)
pause
