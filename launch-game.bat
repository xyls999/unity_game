@echo off
title Echoes of the Deep Launcher
chcp 65001 >nul
cd /d "E:\game\echoes-of-the-deep"

echo ========================================================
echo   Echoes of the Deep (沉渊回响) - Quick Launcher
echo ========================================================
echo.

:: 1. Cleanly restart or start Colyseus server (2567)
echo [1/3] Checking Colyseus Game Server on port 2567...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 2567 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }" >nul 2>&1
start "Echoes Server" /min cmd /c "node apps/server/dist/index.js"
ping 127.0.0.1 -n 3 >nul

:: 2. Check & start Vite web client (5173)
echo [2/3] Checking Web Client on port 5173...
netstat -ano | findstr ":5173" | findstr "LISTENING" >nul
if %errorlevel% neq 0 (
    cd apps\client
    start "Echoes Web" /min cmd /c "npx vite --host 0.0.0.0 --port 5173"
    cd ..\..
    ping 127.0.0.1 -n 3 >nul
) else (
    echo Web Client is ready on port 5173.
)

:: 3. Launch browser
echo [3/3] Opening game in your browser...
start http://127.0.0.1:5173/

echo.
echo ========================================================
echo   公网阿里云服务器直达: http://121.199.13.40:9022/game/
echo   本地直连:            http://127.0.0.1:5173/
echo   局域网联机:          http://10.113.5.51:5173/
echo ========================================================
echo Game launched successfully! Have fun!
ping 127.0.0.1 -n 4 >nul
exit
