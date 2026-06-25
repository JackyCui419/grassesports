# 草地电竞小游戏

一个面向好友对战的双人小游戏平台 MVP。当前首个游戏为石头剪刀布，支持注册登录、官方头像、好友、聊天邀请、公开房 / 私密房、WebSocket 实时对战、BO 规则、断线判负和总战绩统计。

线上地址：

- https://grassesports.site

## 技术栈

- Frontend: Vue 3 + Vite + PWA 基础结构
- Backend: Node.js + Fastify + REST API + WebSocket
- Database: MySQL
- Cache / realtime state: Redis
- Production entry: Caddy + Nginx container

## 本地开发

```bash
npm install
npm run db:up
npm run dev
```

常用校验：

```bash
npm run typecheck
npm run test
npm run build
npm run verify
```

## 生产部署

生产部署文档见：

- `docs/deployment.md`
- `docs/launch-acceptance.md`
- `docs/backup-and-restore.md`
- `docs/mobile-trial-checklist.md`

生产环境变量请从 `.env.production.example` 复制生成 `.env.production`，不要提交真实密钥和密码。

```bash
cp .env.production.example .env.production
npm run prod:up
SMOKE_BASE_URL=https://grassesports.site npm run prod:smoke
```

## 项目文档

- `two-player-mini-games-prd.md`
- `lightweight-architecture-draft.md`
- `project-status.md`

这三份文档是后续迭代的核心项目上下文，每次功能推进时需要同步更新；`docs/` 下的部署、验收、备份文档用于支撑上线和运维。
