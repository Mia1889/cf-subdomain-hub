@echo off
chcp 65001 >nul
title cf-subdomain-hub Visual Deploy Wizard
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found. Please install Node.js 18+: https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/2] Installing dependencies ^(first run only^)...
  call npm.cmd install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

echo [2/2] Starting visual deploy wizard in your browser...
node scripts\gui-deploy.mjs
pause
