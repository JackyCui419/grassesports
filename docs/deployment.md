# 草地电竞小游戏生产部署手册

## 部署目标

MVP 生产形态采用单机 Docker Compose：

- `web`：Nginx 托管 Vue PWA 静态文件，并反向代理 `/api` 和 `/api/ws`。
- `caddy`：对外监听 80 / 443；当前 app 模式使用 HTTP-only 反代到 `web`，review 模式可展示静态审核页，IP 入口始终代理到 `web`。
- `api`：Node.js 单体服务，承载 REST API、WebSocket 和启动前 MySQL migration。
- `mysql`：保存用户、好友关系、房间结算记录和用户聚合战绩。
- `redis`：保存 session、聊天 24 小时缓存、活跃房间、房间码和 RPS 实时状态。

## 首次上线步骤

1. 准备服务器，安装 Docker 和 Docker Compose。
2. 在项目根目录复制环境变量文件：

```bash
cp .env.production.example .env.production
```

3. 修改 `.env.production`：

- `CORS_ORIGIN` 改为正式访问地址，例如 `https://games.example.com`。
- `PRIMARY_DOMAIN` 改为正式域名，例如 `games.example.com`。
- `SERVER_IPV4` 改为服务器公网 IPv4，用于未备案期间的临时 HTTP IP 测试入口。
- `MYSQL_PASSWORD` 和 `MYSQL_ROOT_PASSWORD` 改为两组不同的强密码。

4. 构建并启动：

```bash
npm run prod:up
```

当前脚本会关闭 Docker BuildKit，以规避本机 Docker Desktop 偶发的 BuildKit gRPC session 异常。

5. 查看启动日志：

```bash
npm run prod:logs
```

6. 检查健康状态：

```bash
curl https://grassesports.site/api/health
curl https://grassesports.site/api/health/dependencies
```

未完成 ICP 备案前，如果大陆网络访问正式域名 HTTPS / WSS 出现连接重置，可以临时使用 HTTP IP 入口验证功能：

```bash
curl http://123.207.77.114/api/health
SMOKE_BASE_URL=http://123.207.77.114 npm run prod:smoke
```

该入口只作为临时测试通道，正式公开访问仍建议完成备案，或迁移到非大陆服务器。

备案审核期间，域名入口应保持为静态审核页：

- 页面文件：`deploy/caddy/review/index.html`
- 域名入口：`grassesports.site` / `www.grassesports.site`
- 测试入口：`http://123.207.77.114`

当前公网域名可能会被腾讯云 / DNSPod 基于 Host 重定向到备案阻断页；这不代表 Caddy 配置失效。必须在服务器内部验证 Host 路由，避免请求经过公网前置拦截：

```bash
curl -H "Host: grassesports.site" http://127.0.0.1/
```

## 数据库迁移

`api` 容器启动时会先执行：

```bash
npm run db:migrate:prod -w apps/api
```

当前迁移包含：

- `001_users`
- `002_friend_requests`
- `003_friendships`
- `004_match_records`
- `005_user_game_stats`
- `006_trial_feedback`

迁移记录保存在 MySQL `schema_migrations` 表中，重复启动不会重复执行已应用迁移。

## 更新发布步骤

1. 拉取新代码或替换项目文件。
2. 发布前创建一次生产备份：

```bash
npm run prod:backup
```

3. 执行本地校验：

```bash
npm run verify
```

4. 重新构建并启动：

```bash
npm run prod:up
```

5. 运行生产冒烟：

```bash
npm run prod:smoke
```

也可以对正式域名执行：

```bash
SMOKE_BASE_URL=https://games.example.com npm run prod:smoke
```

## 域名模式切换

备案审核期间保持 review 模式，域名入口只展示静态审核页：

```bash
npm run prod:domain:review
```

切回完整应用入口：

```bash
npm run prod:domain:app
SMOKE_BASE_URL=http://123.207.77.114 npm run prod:smoke
```

当前 `Caddyfile.app` 明确使用 HTTP-only，避免 Caddy 自动将域名跳转到 HTTPS。`scripts/set-domain-mode.sh` 会在同步配置后重启 Caddy，确保新配置生效。若公网域名仍返回 DNSPod `webblock.html`，说明请求在到达服务器之前已被云厂商入口拦截，应继续使用 IP 入口或迁移到非大陆入口。

两套入口模板分别在：

- `deploy/caddy/Caddyfile.review`
- `deploy/caddy/Caddyfile.app`

## 备份与验收

上线验收清单见：

- `docs/launch-acceptance.md`
- `docs/mobile-trial-checklist.md`

备份和恢复预案见：

- `docs/backup-and-restore.md`

## 回滚方式

- 如果新镜像启动失败，先查看 `npm run prod:logs`。
- 若需要退回上一版代码，切回上一版项目文件后再次执行 `npm run prod:up`。
- MySQL 和 Redis 数据默认保存在 Docker volume：`mysql-data`、`redis-data`，执行 `prod:down` 不会删除数据卷。
- 只有明确要清空数据时，才手动删除对应 volume。

## 当前限制

- 已接入 Caddy 自动 HTTPS；域名 A 记录必须先指向服务器公网 IP，且服务器安全组必须放行 80 / 443。
- 当前服务器在中国大陆地域，未备案域名访问 HTTP 可能被 DNSPod 备案阻断页拦截，HTTPS / WSS 可能被网络侧重置；短期可使用 HTTP IP 入口测试，长期需要完成 ICP 备案或迁移到非大陆地域。
- WebSocket 连接状态仍在 API 进程内，横向多实例需要后续补 Redis Pub/Sub 和连接路由。
- 聊天消息按 MVP 规则 24 小时过期，不做长期消息归档。
