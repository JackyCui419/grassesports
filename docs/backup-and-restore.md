# 备份与恢复预案

## 备份目标

MVP 阶段至少备份：

- MySQL：用户、好友关系、战绩、结算记录、试用反馈。
- Redis：session、聊天 24 小时缓存、活跃房间和 RPS 实时态快照。
- `.env.production`：生产环境变量和数据库密码。
- Compose 状态：用于排查备份时服务状态。

## 创建备份

从本机项目根目录执行：

```bash
npm run prod:backup
```

备份会保存在服务器：

```text
/opt/grass-mini-games/backups/YYYYMMDD-HHMMSS.tar.gz
```

如果要同时下载到本机：

```bash
DOWNLOAD=1 npm run prod:backup
```

本地下载目录：

```text
./backups/
```

## 备份内容

压缩包内包含：

- `mysql.sql`
- `redis-dump.rdb`
- `env.production`
- `compose-ps.txt`
- `compose-config.yml`

备份包旁边会生成：

```text
YYYYMMDD-HHMMSS.tar.gz.sha256
```

用于校验备份包完整性。

## 恢复思路

恢复前先停止对外写入，避免恢复过程中新数据继续进入系统。

### MySQL

将备份包解压到服务器后，导入：

```bash
cd /opt/grass-mini-games
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T mysql \
  sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' < backups/YYYYMMDD-HHMMSS/mysql.sql
```

### Redis

Redis 恢复会覆盖当前快照。MVP 阶段 Redis 多为临时状态，通常优先选择重启清空，而不是强行恢复旧房间状态。

如确实需要恢复：

```bash
cd /opt/grass-mini-games
docker compose --env-file .env.production -f docker-compose.prod.yml stop redis
docker cp backups/YYYYMMDD-HHMMSS/redis-dump.rdb grass-mini-games-prod-redis-1:/data/dump.rdb
docker compose --env-file .env.production -f docker-compose.prod.yml up -d redis
```

## 域名入口恢复

备案审核期间使用 review 模式：

```bash
npm run prod:domain:review
```

备案通过后切回完整应用：

```bash
npm run prod:domain:app
```

切回后必须跑：

```bash
SMOKE_BASE_URL=https://grassesports.site npm run prod:smoke
```

## 频率建议

- 备案审核期间：每次部署前手动备份一次。
- 小范围试用期间：每天手动备份一次。
- 正式公开后：改成每日自动备份，并至少保留最近 7 份。
