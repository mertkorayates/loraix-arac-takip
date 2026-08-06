@echo off
REM Loraix Console - Windows kurulum scripti
REM Kullanim:  install.bat  (cift tikla veya cmd'de calistir)
REM
REM - backend bagimliliklarini yukler (native better-sqlite3 derler)
REM - frontend bundle zaten var (dist/)
REM - Node.js 20+ gerekir

setlocal
cd /d "%~dp0"

echo.
echo ===========================================
echo   Loraix Console - Kurulum
echo ===========================================
echo.

REM Node.js kontrolu
where node >nul 2>nul
if errorlevel 1 (
    echo [HATA] Node.js bulunamadi.
    echo        Indir: https://nodejs.org/en/download
    echo        Node 20 LTS veya ustu gerekli.
    pause
    exit /b 1
)
for /f "delims=" %%v in ('node -v') do set NODEV=%%v
echo [OK]   Node.js %NODEV%

REM npm kontrolu
where npm >nul 2>nul
if errorlevel 1 (
    echo [HATA] npm bulunamadi
    pause
    exit /b 1
)
for /f "delims=" %%v in ('npm -v') do set NPMV=%%v
echo [OK]   npm %NPMV%

echo.
echo [1/2] Backend bagimliliklari yukleniyor...
echo       better-sqlite3 native derlenir, ilk seferde 1-2 dk surebilir.
pushd backend
call npm install --no-audit --no-fund
set "BACKEND_INSTALL_RESULT=%ERRORLEVEL%"
popd
if not "%BACKEND_INSTALL_RESULT%"=="0" (
    echo [HATA] backend npm install basarisiz.
    echo        Windows Build Tools eksik olabilir:
    echo        npm install --global --production windows-build-tools
    pause
    exit /b 1
)

echo.
echo [2/2] Frontend bundle kontrol...
if not exist "frontend\dist\index.html" (
    echo       Bundle yok, build aliniyor...
    pushd frontend
    call npm install --no-audit --no-fund
    if errorlevel 1 (
        popd
        echo [HATA] frontend npm install basarisiz.
        pause
        exit /b 1
    )
    call npm run build
    if errorlevel 1 (
        popd
        echo [HATA] frontend build basarisiz.
        pause
        exit /b 1
    )
    popd
)

REM Veri klasoru
if not exist "backend\data" mkdir "backend\data"

echo.
echo ===========================================
echo   Kurulum tamam
echo ===========================================
echo.
echo   Baslat:        start.bat  (cift tikla)
echo   Tarayicidan:   http://localhost:3001
echo                  veya http://SUNUCU_IP:3001
echo.
echo   Ilk aciliste Ayarlar sekmesine git, MQTT bilgilerini gir.
echo.
pause
