@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先前往 https://nodejs.org 安装后再运行本脚本。
  pause
  exit /b 1
)
node install.mjs
if errorlevel 1 (
  echo.
  echo [失败] 安装过程中出现错误，请检查上方输出信息。
  pause
  exit /b 1
)
echo.
pause
