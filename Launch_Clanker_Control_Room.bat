@echo off
title Clanker Control Room - Local Server
echo Starting Clanker Control Room on http://localhost:8765 ...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -OpenBrowser
pause
