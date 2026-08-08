@echo off
chcp 65001 >nul
cd /d "%~dp0"
start "课表备忘录" "%~dp0electron-v43.0.0-alpha.7-win32-x64\electron.exe" "%~dp0."
