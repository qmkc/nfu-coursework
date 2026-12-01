#!/usr/bin/env bash
# 簡易部署：建置前端靜態網站、複製進 backend/，然後用 PHP 內建伺服器把整個
# backend/（API + 靜態網站）用同一個 origin 跑起來——跟最終 XAMPP 會做的事
# 一樣，推上 GitHub／丟進學校 XAMPP 之前先這樣驗證一次整個流程沒問題。
#
# 跟 dev.sh 的差別：dev.sh 開的是會自動重整的 Next dev server，給開發用；
# 這支腳本建的是正式的靜態輸出，給「最後驗證部署結果」用，Ctrl+C 停止。
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

PHP_PORT="${PHP_PORT:-8010}"

for cmd in docker php npm; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Error: '$cmd' not found on PATH. See README.md for install commands." >&2
    exit 1
  fi
done

if [ ! -f backend/config.php ]; then
  cp backend/config.example.php backend/config.php
  echo "Created backend/config.php — edit it to add your DB and AI provider API keys."
fi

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

echo "Building static frontend and copying into backend/ ..."
(cd frontend && npm run deploy)

echo "Serving the merged site on http://localhost:$PHP_PORT/ (Ctrl+C to stop) ..."
PHP_CLI_SERVER_WORKERS="${PHP_CLI_SERVER_WORKERS:-4}" php -S "localhost:$PHP_PORT" -t backend
