@echo off
chcp 65001 >nul
echo ========================================================
echo STU Marketplace - Khoi dong toan bo Backend (7 Services)
echo ========================================================
cd /d "%~dp0"
python scripts/service_manager.py start
echo.
echo Dang kiem tra trang thai sau khi khoi dong...
timeout /t 8 /nobreak >nul
python scripts/service_manager.py status
echo.
pause
