# TigerTalk-Beta

A LibreChat-style chat UI built for a school assignment that requires a
PHP + MySQL backend (XAMPP) with a TypeScript/Next.js frontend.

- **Frontend**: Next.js (App Router, TypeScript), styled with Tailwind
  CSS and a thin `components/ui/` layer on top of Radix UI primitives
  (dialog, select, dropdown menu, tooltip), built as a static export
  (`frontend/`).
- **Backend**: Plain PHP (no framework, no Composer) with a lightweight
  PDO query builder, deployed straight into XAMPP's `htdocs` (`backend/`).
- **Auth**: PHP session cookies — no JWT needed since frontend and backend
  share one origin in production.
- **Streaming**: Server-Sent Events (SSE) from PHP to the browser.
- **AI providers**: OpenAI and Anthropic, switchable per message. API keys
  live only in `backend/config.php` (never committed).

Pushes to `main` that touch `frontend/` or `backend/` auto-rebuild a ready
to deploy zip via GitHub Actions and publish it to this repo's
[Releases](../../../releases/tag/tigertalk-beta-build) page (tag
`tigertalk-beta-build`, overwritten each run). If you just want to run the
app without a dev setup: download that zip, unzip it, copy
`backend/config.example.php` to `backend/config.php` and fill in the DB +
API key, then drop the unzipped contents straight into XAMPP's `htdocs/`.

## Directory layout

```
frontend/   Next.js app — dev on :3000, builds to a static export
backend/    PHP API + SQL schema — this folder IS the XAMPP deploy root
```

## Quick start (dev)

`dev.sh` (Linux, including WSL) and `dev.bat` (Windows) automate everything
in steps 1–3 below for local development: they create `backend/config.php`
if missing, start/create the `tigertalk-mysql` Docker container (loading
the schema on first run), start a local PHP server with `backend/` as its
docroot, then start the frontend pointed at it.

```bash
./dev.sh          # Linux / WSL — Ctrl+C stops everything
dev.bat           # Windows — the PHP backend opens in its own window
```

Then open **<http://localhost:3000/>** (or whatever port Next prints, if
3000 is taken). Edit `backend/config.php` afterwards to add a
real AI provider API key — no restart needed, PHP reads it per request.

Requires `docker`, `php` **8.1 or newer** (with `pdo_mysql`, `curl`,
`fileinfo`, `mbstring`), and `node`/`npm` on `PATH` — the scripts only
_check_ for these and tell you what's missing, they don't install anything.
The backend uses PHP 8.1 syntax (readonly properties, first-class callables,
`never` return types) — if XAMPP's bundled PHP is older, every API request
fails. Check with `php -v`; XAMPP ships separate installers per PHP branch,
so grab the 8.1+ one if needed.

### Installing prerequisites on Linux / WSL

WSL's default distro is Ubuntu, so this is `apt`-based. Skip whichever
you already have.

```bash
# PHP 8.1+ and the extensions this backend actually uses
sudo apt update
sudo apt install -y php php-cli php-mysql php-curl php-mbstring php-fileinfo
php -v   # confirm 8.1+

# Node.js (Next 16 / React 19 want Node 20+)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Docker — if Docker Desktop is already installed on the Windows side,
# just turn on WSL integration for this distro instead of the apt install
# below (Settings → Resources → WSL Integration), then skip straight to
# `docker ps` to confirm it's reachable.
sudo apt install -y docker.io
sudo service docker start   # WSL usually has no systemd auto-start for it
sudo usermod -aG docker "$USER"   # open a new terminal afterwards
```

The rest of this section explains what those scripts do manually, and how
to deploy to real XAMPP for the actual assignment hand-in.

## 1. Database (MySQL via Docker)

No `docker-compose` needed — a single container is enough:

```bash
docker run -d --name tigertalk-mysql \
  -e MYSQL_ROOT_PASSWORD=root \
  -e MYSQL_DATABASE=tigertalk \
  -e MYSQL_USER=tigertalk -e MYSQL_PASSWORD=tigertalk \
  -p 3306:3306 mysql:8.0

docker exec -i tigertalk-mysql mysql -uroot -proot tigertalk < backend/sql/schema.sql
```

If XAMPP's own bundled MySQL/MariaDB is already using port 3306, either
stop it or map the container to a different host port (e.g. `-p 3307:3306`)
and update `backend/config.php`'s `db.port` to match.

## 2. Backend configuration

```bash
cp backend/config.example.php backend/config.php
```

Edit `backend/config.php`:

- `db` — host/port/database/username/password (matches the `docker run`
  above by default).
- `providers.openai.apiKey` / `providers.anthropic.apiKey` — fill in at
  least one. A provider with an empty `apiKey` is automatically hidden
  from the frontend's model picker.

`backend/config.php` is gitignored — it holds real secrets and must never
be committed.

### Serving the backend

Place (or symlink) the contents of the `backend/` folder directly into
your XAMPP installation's `htdocs/`, so the deployed site is reachable at
`http://localhost/`.

**SSE needs output buffering off.** Edit XAMPP's `php.ini` and set:

```ini
output_buffering = Off
zlib.output_compression = Off
```

(`messages/send.php` also disables these at runtime, but a buffering mode
already active at startup can't be un-done from inside the script — the
`php.ini` edit is what actually matters.) Restart Apache after editing.

## 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **<http://localhost:3000/>**.

In dev, `next.config.ts` proxies `/api/*` to your PHP backend
(`http://localhost/api/*` by default) so the browser only ever talks to
one origin — no CORS headers needed. If XAMPP's Apache listens on a
different port, run with:

```bash
PHP_DEV_ORIGIN=http://localhost:8080 npm run dev
```

### Building for production

```bash
cd frontend
npm run deploy
```

This runs a static export (`output: 'export'`) and copies the result into
`backend/`, so `backend/` ends up containing both the static site
(`index.html`, `_next/`, `c/index.html`, …) and the PHP API side by side —
exactly what XAMPP needs to serve the site from one same origin.
(`npm run build:static` alone just produces `frontend/out/` without
copying, if you want to inspect it first.)

On Linux/WSL, `./deploy.sh` does this whole thing in one command — starts
the Docker MySQL container (same as `dev.sh`), builds the static export,
copies it into `backend/`, then serves the merged `backend/` folder with
PHP's built-in server at **<http://localhost:8010/>**. It's the production
build, not a dev server (no hot reload), so it's a good last check that
deployment actually works before copying `backend/` into real XAMPP or
pushing to GitHub.

## How routing works

The chat view is `/c/?id=123` (a query string), **not** `/c/[id]` — a
static export can't pre-render one HTML file per database id, so there is
exactly one `/c/` page and conversation switching happens client-side via
`router.push('/c/?id=...')`.

## Verifying it end-to-end

1. `curl http://localhost/api/providers/list.php` (after logging in)
   should return your configured providers.
2. In the browser: register → create a conversation → send a message →
   watch it stream in → reload the page → the conversation and messages
   persist.
3. `curl -N` against `messages/send.php` with a valid session cookie shows
   `data: {...}` lines arriving incrementally, proving buffering is off.
