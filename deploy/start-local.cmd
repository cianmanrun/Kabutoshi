@echo off
setlocal
if "%~1"=="" (
  echo Usage: start-local.cmd PATH_TO_RUNTIME
  exit /b 1
)
if not exist "%~1\kabutoshi.env" exit /b 1
cd /d "%~dp0.."
node --env-file="%~1\kabutoshi.env" service/app.mjs
