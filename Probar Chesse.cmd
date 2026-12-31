@echo off
rem Abre Chesse en el navegador desde esta carpeta. Dejar esta ventana abierta mientras se usa.
cd /d "%~dp0"
title Chesse (dejar abierta)
start "" http://localhost:4180/chesse/
node pruebas\servidor.mjs 4180
pause
