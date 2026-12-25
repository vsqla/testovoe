@echo off
setlocal

cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js not found. Install Node.js and run this bat again.
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

if not exist "backend\.env" (
  copy /Y "backend\.env.example" "backend\.env" >nul
)

start "Booking backend :3000" cmd /k "cd /d ""%~dp0"" && npm run dev:backend"
start "Booking frontend :9000" cmd /k "cd /d ""%~dp0"" && npm run dev:frontend"
start "Mock webhook :4000" cmd /k "cd /d ""%~dp0"" && npm run dev:mock"

echo Backend, frontend and mock webhook started in separate windows.
endlocal
