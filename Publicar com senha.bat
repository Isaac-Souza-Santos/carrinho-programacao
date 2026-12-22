@echo off
chcp 65001 >nul
rem Arraste o arquivo de dados (.json) para cima deste arquivo.
node "%~dp0publicar.js" "%~1"
echo.
pause
