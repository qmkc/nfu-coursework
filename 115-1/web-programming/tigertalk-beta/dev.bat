@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

if "%PHP_PORT%"=="" set PHP_PORT=8010

where docker >nul 2>&1 || (echo Error: docker not found on PATH.& exit /b 1)
where php >nul 2>&1 || (echo Error: php not found on PATH. ^(Add XAMPP's php\ folder to PATH.^)& exit /b 1)
where npm >nul 2>&1 || (echo Error: npm not found on PATH.& exit /b 1)

for %%e in (pdo_mysql curl fileinfo mbstring) do (
  php -m | findstr /i /x "%%e" >nul
  if errorlevel 1 echo Warning: the '%%e' PHP extension doesn't seem to be installed - some backend features will fail.
)

for /f %%v in ('php -r "echo PHP_VERSION_ID;"') do set PHP_VERSION_ID=%%v
if %PHP_VERSION_ID% lss 80100 (
  for /f %%v in ('php -r "echo PHP_VERSION;"') do set PHP_VERSION_STR=%%v
  echo Error: this backend needs PHP 8.1+ ^(readonly properties, first-class callables^), found !PHP_VERSION_STR!.
  echo XAMPP ships separate installers per PHP branch - download the 8.1/8.2 build if yours is older.
  exit /b 1
)

rem 1. backend\config.php
if not exist backend\config.php (
  copy backend\config.example.php backend\config.php >nul
  echo Created backend\config.php - edit it to add your DB and AI provider API keys.
)

rem 2. MySQL via Docker
docker ps --format "{{.Names}}" | findstr /x "tigertalk-mysql" >nul
if not errorlevel 1 (
  echo tigertalk-mysql already running.
) else (
  docker ps -a --format "{{.Names}}" | findstr /x "tigertalk-mysql" >nul
  if not errorlevel 1 (
    echo Starting existing tigertalk-mysql container...
    docker start tigertalk-mysql >nul
  ) else (
    echo Creating tigertalk-mysql container...
    docker run -d --name tigertalk-mysql -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=tigertalk -e MYSQL_USER=tigertalk -e MYSQL_PASSWORD=tigertalk -p 3306:3306 mysql:8.0 >nul

    echo Waiting for MySQL to be ready...
    set RETRY=0
    :waitloop
    docker exec tigertalk-mysql mysql -uroot -proot -e "SELECT 1" >nul 2>&1
    if errorlevel 1 (
      set /a RETRY+=1
      if !RETRY! lss 30 (
        timeout /t 1 /nobreak >nul
        goto waitloop
      )
    )

    echo Loading schema...
    docker exec -i tigertalk-mysql mysql -uroot -proot tigertalk < backend\sql\schema.sql
  )
)

rem 3. PHP backend, served straight from backend\ at the server root -
rem mirroring the real XAMPP htdocs layout that production uses.
rem
rem PHP_CLI_SERVER_WORKERS: php -S is single-threaded by default - one
rem connection at a time, server-wide. messages/send.php holds its
rem connection open for the whole SSE reply (and its own upstream call to
rem the AI provider has a 120s timeout, see ChatStreaming.php), so a
rem single slow or stuck request freezes every other request - new
rem chats, the sidebar, everything - until it finishes. Pre-forking a few
rem workers (supported since PHP 7.4) means one slow stream doesn't block
rem the rest of the app. Production (real Apache/XAMPP, see README)
rem isn't affected either way - this only matters for this single-
rem process dev server.
if "%PHP_CLI_SERVER_WORKERS%"=="" set PHP_CLI_SERVER_WORKERS=4
echo Starting PHP backend on http://localhost:%PHP_PORT%/ ...
start "TigerTalk PHP backend" cmd /k "set PHP_CLI_SERVER_WORKERS=%PHP_CLI_SERVER_WORKERS% && php -S localhost:%PHP_PORT% -t backend"

rem 4. Frontend
cd frontend
if not exist node_modules (
  call npm install
)

echo Starting frontend - open http://localhost:3000/
echo (Close the "TigerTalk PHP backend" window separately when you're done.)
set PHP_DEV_ORIGIN=http://localhost:%PHP_PORT%
call npm run dev
