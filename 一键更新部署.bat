@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ================================================
echo   冬至 2.5D 手绘祝福 - 一键打包并部署到 GitHub Pages
echo ================================================
echo.

echo [1/3] 正在打包生产静态资源到 docs\ ...
call npm.cmd run build
if errorlevel 1 (
  echo [错误] 打包失败，请检查上方日志。
  pause
  exit /b 1
)

echo.
echo [2/3] 正在检查 Git 变更...
set "HAS_CHANGES="
for /f "delims=" %%i in ('git status --porcelain') do set "HAS_CHANGES=1"

if defined HAS_CHANGES (
  set "MSG="
  set /p "MSG=请输入本次更新说明（直接按回车自动使用时间戳）: "
  if "%MSG%"=="" (
    for /f "delims=" %%t in ('powershell -NoProfile -Command "Get-Date -Format 'yyyy-MM-dd HH:mm'"') do set "NOW=%%t"
    set "MSG=Update %NOW%"
  )
  git add -A
  git commit -m "%MSG%"
)

echo.
echo [3/3] 正在推送到 GitHub (origin/main) ...
git push -u origin main
if errorlevel 1 (
  echo [错误] 推送失败，请检查网络或 Git 登录状态。
  pause
  exit /b 1
)

echo.
echo ================================================
echo   部署推送成功！1~2 分钟后刷新生效：
echo   https://whitelisaxnsag9325-alt.github.io/dongzhi/
echo ================================================
pause
