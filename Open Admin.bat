@echo off
title Portfolio admin
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is needed. Install it from https://nodejs.org and try again.
  pause
  exit /b
)
node admin\server.mjs
pause
