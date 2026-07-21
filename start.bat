@echo off
REM Loraix Console - Windows baslatma scripti
REM Kullanim:  start.bat (cift tikla veya cmd'de calistir)

setlocal
cd /d "%~dp0"

REM Default: tum arabirimlerden erisim (PC disinda baska makinadan da gorulebilir)
if "%HOST%"=="" set HOST=0.0.0.0
if "%PORT%"=="" set PORT=3001

REM Native module kontrolu
if not exist "backend\node_modules\better-sqlite3" (
    echo [HATA] backend\node_modules eksik. Once install.bat calistir.
    pause
    exit /b 1
)

echo.
echo   Loraix Console baslatiliyor...
echo   HOST=%HOST%  PORT=%PORT%
echo   Tarayici:  http://localhost:%PORT%
echo.
echo   Kapatmak icin: Ctrl+C
echo.

node backend\src\index.js
pause
