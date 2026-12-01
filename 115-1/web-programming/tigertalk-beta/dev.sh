#!/usr/bin/env bash
# One-command local dev startup for Linux (incl. WSL): MySQL (Docker) + PHP
# backend + Next.js frontend. Ctrl+C stops everything.
# Missing deps aren't auto-installed — see README.md for the install
# commands (apt, for Ubuntu/WSL).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

PHP_PORT="${PHP_PORT:-8010}"

for cmd in docker php npm; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Error: '$cmd' not found on PATH. See README.md for install commands." >&2
    exit 1
  fi
done

PHP_VERSION_ID="$(php -r 'echo PHP_VERSION_ID;')"
if [ "$PHP_VERSION_ID" -lt 80100 ]; then
  echo "Error: this backend needs PHP 8.1+ (readonly properties, first-class callables), found $(php -r 'echo PHP_VERSION;'). See README.md for install commands." >&2
  exit 1
fi

PHP_MODULES="$(php -m)"
for ext in pdo_mysql curl fileinfo mbstring; do
  if ! echo "$PHP_MODULES" | grep -qi "^$ext$"; then
    echo "Warning: the '$ext' PHP extension doesn't seem to be installed — some backend features will fail. See README.md for install commands." >&2
  fi
done

# 1. backend/config.php
if [ ! -f backend/config.php ]; then
  cp backend/config.example.php backend/config.php
  echo "Created backend/config.php — edit it to add your DB and AI provider API keys."
fi

# 2. MySQL via Docker
if docker ps --format '{{.Names}}' | grep -qx tigertalk-mysql; then
  echo "tigertalk-mysql already running."
elif docker ps -a --format '{{.Names}}' | grep -qx tigertalk-mysql; then
  echo "Starting existing tigertalk-mysql container..."
  docker start tigertalk-mysql >/dev/null
else
  echo "Creating tigertalk-mysql container..."
  docker run -d --name tigertalk-mysql \
    -e MYSQL_ROOT_PASSWORD=root \
    -e MYSQL_DATABASE=tigertalk \
    -e MYSQL_USER=tigertalk -e MYSQL_PASSWORD=tigertalk \
    -p 3306:3306 mysql:8.0 >/dev/null

  echo "Waiting for MySQL to be ready..."
  for _ in $(seq 1 30); do
    docker exec tigertalk-mysql mysql -uroot -proot -e 'SELECT 1' >/dev/null 2>&1 && break
    sleep 1
  done

  echo "Loading schema..."
  docker exec -i tigertalk-mysql mysql -uroot -proot tigertalk < backend/sql/schema.sql
fi

# 3. PHP backend, served straight from backend/ at the server root —
# mirroring the real XAMPP htdocs layout that production uses.
#
# PHP_CLI_SERVER_WORKERS: php -S is single-threaded by default — one
# connection at a time, server-wide. messages/send.php holds its
# connection open for the whole SSE reply (and its own upstream call to
# the AI provider has a 120s timeout, see ChatStreaming.php), so a single
# slow or stuck request freezes every other request — new chats, the
# sidebar, everything — until it finishes. Pre-forking a few workers
# (supported since PHP 7.4) means one slow stream doesn't block the rest
# of the app. Production (real Apache/XAMPP, see README) isn't affected
# either way — this only matters for this single-process dev server.
echo "Starting PHP backend on http://localhost:$PHP_PORT/ ..."
PHP_CLI_SERVER_WORKERS="${PHP_CLI_SERVER_WORKERS:-4}" php -S "localhost:$PHP_PORT" -t backend &
PHP_PID=$!
cleanup() {
  kill "$PHP_PID" 2>/dev/null || true
  pkill -P $$ 2>/dev/null || true
}
trap cleanup EXIT INT TERM

# 4. Frontend
cd frontend
if [ ! -d node_modules ]; then
  npm install
fi

echo "Starting frontend — open http://localhost:3000/"
PHP_DEV_ORIGIN="http://localhost:$PHP_PORT" npm run dev
