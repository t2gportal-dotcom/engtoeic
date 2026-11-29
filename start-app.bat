@echo off
title BT TOEIC - Local JSON Database Server
cd /d "%~dp0"
echo ===================================================
echo   BT TOEIC - Khoi dong Server luu truc tiep JSON
echo ===================================================
echo.
echo Dang mo trinh duyet tai http://127.0.0.1:3000/index.html ...
echo Moi thao tac Them / Sua / Xoa se luu thang vao thu muc data\*.json
echo (Giu cua so nay mo trong khi hoc. Nhan Ctrl+C de tat.)
echo.
start "" http://127.0.0.1:3000/index.html
node server.js
pause
