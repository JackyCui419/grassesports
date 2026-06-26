#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-}"
PROJECT_DIR="${PROJECT_DIR:-/opt/grass-mini-games}"
SSH_HOST="${SSH_HOST:-root@123.207.77.114}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/grass_games_deploy_ed25519}"

usage() {
  echo "Usage: $0 review|app" >&2
  exit 2
}

if [[ "$MODE" != "review" && "$MODE" != "app" ]]; then
  usage
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE="$ROOT_DIR/deploy/caddy/Caddyfile.$MODE"
TARGET="$ROOT_DIR/deploy/caddy/Caddyfile"

if [[ ! -f "$SOURCE" ]]; then
  echo "Missing Caddy template: $SOURCE" >&2
  exit 1
fi

cp "$SOURCE" "$TARGET"

if [[ "${DRY_RUN:-0}" == "1" ]]; then
  echo "Prepared local Caddyfile for mode: $MODE"
  echo "DRY_RUN=1, remote server was not changed."
  exit 0
fi

ssh -i "$SSH_KEY" -o BatchMode=yes "$SSH_HOST" "mkdir -p '$PROJECT_DIR/deploy/caddy'"
rsync -az -e "ssh -i $SSH_KEY -o BatchMode=yes" "$TARGET" "$SSH_HOST:$PROJECT_DIR/deploy/caddy/Caddyfile"

if [[ "$MODE" == "review" ]]; then
  rsync -az -e "ssh -i $SSH_KEY -o BatchMode=yes" "$ROOT_DIR/deploy/caddy/review/" "$SSH_HOST:$PROJECT_DIR/deploy/caddy/review/"
fi

ssh -i "$SSH_KEY" -o BatchMode=yes "$SSH_HOST" "
  set -e
  cd '$PROJECT_DIR'
  docker compose --env-file .env.production -f docker-compose.prod.yml up -d caddy
  docker compose --env-file .env.production -f docker-compose.prod.yml restart caddy
  docker compose --env-file .env.production -f docker-compose.prod.yml ps caddy
"

echo "Domain mode switched to: $MODE"
