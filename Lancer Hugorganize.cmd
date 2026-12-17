@echo off
setlocal
title Hugorganize
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est necessaire pour lancer Hugorganize.
  echo Installez Node.js 24 LTS depuis https://nodejs.org
  echo Puis double-cliquez a nouveau sur ce fichier.
  pause
  exit /b 1
)
node "%~dp0scripts\launch.mjs"
if errorlevel 1 (
  echo.
  echo Hugorganize n'a pas pu demarrer.
  pause
  exit /b 1
)
endlocal
