#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-/opt/grass-mini-games}"
SSH_HOST="${SSH_HOST:-root@123.207.77.114}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/grass_games_deploy_ed25519}"
STAMP="${STAMP:-$(date +%Y%m%d-%H%M%S)}"
BACKUP_DIR="${PROJECT_DIR}/backups/${STAMP}"

ssh -i "$SSH_KEY" -o BatchMode=yes "$SSH_HOST" "
  set -euo pipefail
  cd '$PROJECT_DIR'
  mkdir -p '$BACKUP_DIR'

  compose='docker compose --env-file .env.production -f docker-compose.prod.yml'

  echo '[backup] dumping MySQL...'
  \$compose exec -T mysql sh -c 'MYSQL_PWD=\"\$MYSQL_PASSWORD\" mysqldump --single-transaction --quick --no-tablespaces -u\"\$MYSQL_USER\" \"\$MYSQL_DATABASE\"' > '$BACKUP_DIR/mysql.sql'

  echo '[backup] saving Redis snapshot...'
  \$compose exec -T redis redis-cli BGSAVE >/dev/null || true
  sleep 2
  redis_cid=\$(\$compose ps -q redis)
  docker cp \"\$redis_cid:/data/dump.rdb\" '$BACKUP_DIR/redis-dump.rdb'

  echo '[backup] copying production env...'
  cp .env.production '$BACKUP_DIR/env.production'
  chmod 600 '$BACKUP_DIR/env.production'

  echo '[backup] recording compose state...'
  \$compose ps > '$BACKUP_DIR/compose-ps.txt'
  \$compose config > '$BACKUP_DIR/compose-config.yml'

  tar -czf '${BACKUP_DIR}.tar.gz' -C '${PROJECT_DIR}/backups' '$STAMP'
  sha256sum '${BACKUP_DIR}.tar.gz' > '${BACKUP_DIR}.tar.gz.sha256'
  chmod 600 '${BACKUP_DIR}.tar.gz' '${BACKUP_DIR}.tar.gz.sha256'

  echo '[backup] complete: ${BACKUP_DIR}.tar.gz'
  cat '${BACKUP_DIR}.tar.gz.sha256'
"

if [[ "${DOWNLOAD:-0}" == "1" ]]; then
  mkdir -p "$PWD/backups"
  scp -i "$SSH_KEY" -o BatchMode=yes "$SSH_HOST:${BACKUP_DIR}.tar.gz" "$PWD/backups/"
  scp -i "$SSH_KEY" -o BatchMode=yes "$SSH_HOST:${BACKUP_DIR}.tar.gz.sha256" "$PWD/backups/"
  echo "Downloaded to: $PWD/backups/"
fi
