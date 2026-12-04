@echo off
chcp 65001 >nul
echo ========================================================
echo STU Marketplace - Khoi dong Identity Service
echo ========================================================
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\run_identity.ps1"
pause
