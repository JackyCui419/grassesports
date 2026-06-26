# 双人小游戏平台轻量化架构草案

## 0. 文档状态

| 项目 | 内容 |
| --- | --- |
| 当前版本 | v0.35 |
| 最近更新 | 2026-06-26 |
| 当前工程阶段 | 已完成 Slice 32：域名应用模式恢复与拦截确认 |

## 1. 架构目标

MVP 阶段优先验证核心闭环：

- 用户注册 / 登录
- 好友关系
- 游戏大厅
- 石头剪刀布房间
- 好友邀请
- WebSocket 实时对战
- 房间内聊天
- 胜负结算和总战绩

架构原则：

- 不做微服务，先采用模块化单体。
- 不引入复杂消息队列，实时状态优先放 Redis。
- 不提前做重型后台，先保证核心链路可用。
- 服务端统一判定游戏结果，前端只负责展示和提交动作。
- 为后续新增游戏预留统一游戏接口。
- 主动拆分模块，禁止把业务写成单个大文件。

## 2. 总体架构

```mermaid
flowchart LR
  User["用户浏览器 / PWA"] --> FE["Vue PWA 前端"]
  FE -->|REST API| API["Node.js API 服务"]
  FE -->|WebSocket| WS["Node.js WebSocket 服务"]

  API --> MySQL[("MySQL")]
  API --> Redis[("Redis")]
  WS --> Redis
  WS --> MySQL

  Static["静态资源\n官方头像 / 图标 / 前端产物"] --> FE
```

MVP 可以让 REST API 和 WebSocket 运行在同一个 Node.js 进程中，逻辑上分层，部署上保持简单。

## 3. 技术选型

| 层级 | 技术 | 说明 |
| --- | --- | --- |
| 前端 | Vue + Vite | 快速开发 PWA，路由拆包，移动端适配 |
| PWA | Service Worker + manifest | 缓存静态资源，后续支持添加到桌面 |
| 后端 | Node.js | 提供 REST API 和 WebSocket |
| 实时通信 | WebSocket | 游戏同步、聊天、房间状态、邀请通知 |
| 主数据库 | MySQL | 用户、好友、游戏、房间记录、战绩 |
| 临时状态 | Redis | 房间实时状态、邀请 token、房间码、聊天 24 小时缓存 |
| 静态资源 | 本地静态目录 / 对象存储 | 官方头像、图标、前端构建产物 |

MVP 第一个代码切片允许先使用内存存储适配器跑通前后端链路，但目录结构必须保留 MySQL / Redis 适配位置，后续再替换为真实存储。

当前实现状态：

| 切片 | 状态 | 说明 |
| --- | --- | --- |
| Slice 1：大厅基础数据链路 | 已完成 | 已实现 `/api/health`、`/api/games`、`/api/avatars`，前端大厅可读取并展示游戏和官方头像数据。 |
| Slice 2：注册 / 登录 / 进入主页面 | 已完成 | 已实现内存版 auth/users/session，包含 `/api/auth/register`、`/api/auth/login`、`/api/me`；前端未登录时显示注册 / 登录页，登录后进入大厅。 |
| Slice 2.1：主界面方案 A 重设计 | 已完成 | 登录后的主界面改为极简暗色电竞大厅；新增公开房间组件 `PublicRoomsPreview`；创建房间面板保留前端交互。 |
| Slice 3：创建房间 API + 前端接入 | 已完成 | 已实现内存版 rooms 模块，包含 `POST /api/rooms` 和 `GET /api/rooms/public`；前端 `CreateRoomPanel` 可创建公开 / 私密房，公开房列表会读取真实 API。 |
| Slice 4：加入房间 + 房间等待区 | 已完成 | 已实现加入公开房、通过房间码加入私密房、读取当前房间、退出关闭房间；前端新增等待区视图，展示房主、对手、BO 配置和私密房码。 |
| Slice 5：石头剪刀布 WebSocket 对战 | 已完成 | 已接入 `@fastify/websocket`；新增 `rpsEngine`、`rpsMatchStore`、`/api/ws/rooms/:id`；前端新增 socket composable 和 RPS 对战面板，支持实时比分、倒计时、出拳、BO 结算和断线判负。 |
| Slice 6：战绩系统 MVP | 已完成 | 已实现内存版 stats 模块，RPS 整场结算会幂等写入总胜 / 总负 / 胜率；前端整场结束后拉取 `GET /api/stats/me` 并展示当前用户总战绩。 |
| Slice 7：轻量后台管理入口 MVP | 已完成 | 已实现 admin 模块，提供登录态保护的 `GET /api/admin/overview`；前端新增管理控制台，可查看脱敏用户列表、房间列表和基础运营计数。 |
| Slice 8：好友系统 MVP | 已完成 | 已实现内存版 friends 模块，提供好友搜索、好友申请、接受申请和好友列表；前端新增好友页并接入真实 API。 |
| Slice 9：好友间文本聊天 MVP | 已完成 | 已实现内存版 chat 模块，提供好友间文本消息发送和会话拉取，消息带 24 小时过期时间；前端新增聊天页并接入真实 API。 |
| Slice 10：Profile 个人页 MVP | 已完成 | 已接入 `PATCH /api/me/profile`；前端新增 Profile 个人页，支持资料编辑、官方头像选择、总战绩展示和登录态同步。 |
| Slice 11：对战结束后的房间体验补齐 | 已完成 | 石头剪刀布结束态新增“同规则开新房”和“返回大厅”；同规则新房复用 `POST /api/rooms`，不新增后端 rematch 状态机。 |
| Slice 12：好友邀请链路补齐 | 已完成 | 聊天页可发起好友邀请：复用创建房间弹窗并锁定私密房，创建后通过好友聊天 REST API 发送房间码文本邀请。 |
| Slice 13：聊天实时推送 MVP | 已完成 | 新增 `/api/ws/chat` 和内存 `chatRealtimeHub`；好友文本消息创建后推送给在线连接，前端当前会话自动追加，非当前会话显示轻提示。 |
| Slice 14：可点击邀请卡片 / 一键入房 | 已完成 | `chat` 消息模型新增 `game_invite` 结构化 payload；新增 `POST /api/chat/friends/:friendId/game-invites`；前端按 `messageType` 渲染邀请卡片，并通过房间码一键加入私密房。 |
| Slice 15：持久化适配器准备 | 已完成 | 各内存 Repository / Store 导出合同类型；新增 `storage/storageAdapters.ts`，区分 durable/MySQL 候选和 volatile/Redis 候选，为后续真实存储替换建立边界。 |
| Slice 16：MySQL / Redis 运行配置与健康检查 | 已完成 | 新增 `.env.example`、`docker-compose.yml` 和 `db:*` npm 脚本；新增 `storageConfig` 与 `GET /api/health/dependencies`，先用 TCP 检查 MySQL / Redis 可达性，不引入业务数据读写变更。 |
| Slice 17：Redis session store 适配器 | 已完成 | 新增 `redis` 客户端依赖；`sessionRepository` 支持 memory / Redis 可切换实现，`SESSION_STORE=redis` 时写入 Redis 并使用 `SESSION_TTL_SECONDS`，Redis 不可达时回退 memory；鉴权链路已异步化。 |
| Slice 18：Redis 聊天 24 小时缓存适配器 | 已完成 | `chatRepository` 支持 memory / Redis 可切换实现，`CHAT_STORE=redis` 时按 conversationId 写入 Redis list，并使用 `CHAT_TTL_SECONDS` 设置过期；Redis 不可达时回退 memory，好友文本消息、游戏邀请和会话拉取链路已覆盖测试。 |
| Slice 19：Redis 活跃房间 / 房间码适配器 | 已完成 | `roomRepository` 支持 memory / Redis 可切换实现；Redis 模式下用房间快照 key、公开房索引和房间码索引支撑创建房、公开房列表、加入、房间码加入、退出、聊天邀请和 RPS 入口；REST、后台概览和 RPS WebSocket 调用链已异步化。 |
| Slice 20：RPS 实时状态 Redis 适配器 | 已完成 | `rpsMatchStore` 支持 memory / Redis 可切换实现；Redis 模式下保存 RPS 可恢复对战快照，包含阶段、回合、比分、已出拳、回合结果和整场结果；倒计时 timer 与 WebSocket listener 仍保持进程内；Redis 不可达时短暂熔断并回退 memory。 |
| Slice 21：MySQL 用户 / Profile / 登录持久化适配器 | 已完成 | `userRepository` 支持 memory / MySQL 可切换实现；MySQL 模式下保存用户、昵称唯一索引、密码哈希、官方头像和 Profile 时间戳；新增 `mysql2` 客户端、迁移定义和 `db:migrate` 脚本；auth、Profile、好友搜索、聊天摘要和后台概览调用链已异步化。 |
| Slice 22：MySQL 好友关系持久化适配器 | 已完成 | `friendRepository` 支持 memory / MySQL 可切换实现；MySQL 模式下保存好友申请和好友关系；新增 `002_friend_requests`、`003_friendships` 迁移；好友、聊天权限和邀请链路已异步化并保留 fallback。 |
| Slice 23：MySQL 战绩持久化适配器 | 已完成 | `statsRepository` 支持 memory / MySQL 可切换实现；MySQL 模式下用 `match_records.room_id` 保证房间结算幂等，并在 `user_game_stats` 中聚合每用户每游戏胜负；新增 `004_match_records`、`005_user_game_stats` 迁移；RPS 结算、个人战绩和后台概览链路已异步化并保留 fallback。 |
| Slice 24：生产部署配置与上线手册 | 已完成 | 新增生产 Dockerfile、Compose prod、Nginx 反向代理、生产环境变量样例和部署手册；生产默认启用 MySQL / Redis 存储，API 容器启动前执行编译后的 migration；已通过本地 build、Compose config 和构建产物入口检查。 |
| Slice 25：部署前冒烟验证与本地生产 Compose 试运行 | 已完成 | 本地 Docker 生产栈已启动并健康运行；`web` 通过 `8080` 暴露站点，`api`、`mysql`、`redis` 均通过健康检查；新增 `prod:smoke`，穿透 Nginx 验证注册、房间、WebSocket 对战、MySQL 结算和战绩读取。 |
| Slice 26：公网 IP HTTP 部署与冒烟 | 已完成 | 腾讯云轻量服务器 `123.207.77.114` 已运行生产 Compose；服务目录为 `/opt/grass-mini-games`，HTTP 入口为 `http://123.207.77.114`；远端 MySQL / Redis / API / Web 均 healthy；公网 `prod:smoke` 已验证注册、房间、WebSocket 对战和 MySQL 战绩链路。 |
| Slice 27：正式域名 HTTPS 部署与冒烟 | 已完成 | 生产入口新增 Caddy，监听 80 / 443 并反代内部 `web:80`；`grassesports.site` 和 `www.grassesports.site` 均已签发 Let's Encrypt 证书；HTTP 自动跳转 HTTPS，`www` 自动跳转主域名；公网 HTTPS `prod:smoke` 已验证注册、房间、WebSocket 对战和 MySQL 战绩链路。 |
| Slice 28：移动网络 WSS 问题定位与临时 IP 通道 | 已完成 | 线上排查发现未备案域名在大陆公网访问 HTTPS / WSS 时出现连接重置；服务器内部 HTTPS 访问稳定，公网 HTTP IP 入口稳定；Caddy 新增 `http://123.207.77.114` 临时入口并反代到 `web:80`，用于未备案期间移动端通过 `ws://` 验证实时对战；公网 HTTP IP `prod:smoke` 已通过。 |
| Slice 29：备案审核模式入口 | 已完成 | Caddy 将域名入口路由到 `/srv/review` 静态审核页，显示“草地互动演示 / 网站正在建设中”；IP HTTP 入口继续反代 `web:80` 提供完整 MVP；公网域名访问当前被腾讯云 / DNSPod 备案阻断页拦截，服务器内部 Host 路由和 HTTPS 路由已验证审核页可用；IP HTTP `prod:smoke` 已通过。 |
| Slice 30：上线验收与备份恢复预案 | 已完成 | 新增上线验收、备份恢复和域名模式切换运维文档；`npm run prod:backup` 可在服务器生成包含 MySQL、Redis、生产环境变量和 Compose 状态的备份包；`npm run prod:domain:review` / `npm run prod:domain:app` 可切换备案审核页和完整应用入口。 |
| Slice 31：移动端试用反馈闭环 | 已完成 | 新增 `feedback` 模块和 `POST /api/feedback`；生产 MySQL 新增 `trial_feedback` 表，开发环境保留内存 fallback；前端新增反馈面板，管理控制台展示最近反馈；生产冒烟覆盖反馈提交和后台可见性。 |
| Slice 32：域名应用模式恢复与拦截确认 | 已完成 | `Caddyfile.app` 已从自动 HTTPS 改为 HTTP-only 应用反代，`set-domain-mode.sh` 在同步配置后会重启 Caddy；远端 Caddy 已切换到 app 模式，IP 入口 `prod:smoke` 通过；公网域名请求仍被腾讯云 / DNSPod 基于 Host 重定向到备案阻断页，说明拦截发生在到达服务器之前。 |

## 4. 部署形态

### MVP 单机部署

```mermaid
flowchart TB
  Nginx["Nginx / Caddy"] --> Frontend["Vue 静态文件"]
  Nginx --> Backend["Node.js 单体服务\nREST + WebSocket"]
  Backend --> MySQL[("MySQL")]
  Backend --> Redis[("Redis")]
```

建议：

- 前端构建产物由 Nginx / Caddy 托管。
- Node.js 服务同时承载 REST API 和 WebSocket。
- MySQL 存长期数据。
- Redis 存临时房间和实时状态。
- 初期可以单机部署；正式上线后 MySQL 和 Redis 建议迁移到托管服务。

### 后续可扩展部署

```mermaid
flowchart TB
  LB["负载均衡"] --> API1["Node.js 实例 1"]
  LB --> API2["Node.js 实例 2"]
  API1 --> Redis[("Redis")]
  API2 --> Redis
  API1 --> MySQL[("MySQL")]
  API2 --> MySQL
```

后续多实例时需要注意：

- WebSocket 需要 sticky session，或使用 Redis Pub/Sub 做跨实例广播。
- 房间状态必须只以 Redis 为准。
- 结算写 MySQL 时需要幂等，避免多实例重复结算。

## 5. 前端架构

### 页面模块

```text
src/
├── pages/
│   ├── LoginPage.vue
│   ├── RegisterPage.vue
│   ├── LobbyPage.vue
│   ├── RoomPage.vue
│   ├── FriendsPage.vue
│   ├── ChatPage.vue
│   └── ProfilePage.vue
├── components/
│   ├── GameCard.vue
│   ├── RoomCard.vue
│   ├── OfficialAvatarPicker.vue
│   ├── ScoreBoard.vue
│   └── ChatPanel.vue
├── services/
│   ├── apiClient.ts
│   ├── socketClient.ts
│   └── authStore.ts
├── games/
│   └── rock-paper-scissors/
│       ├── RpsPanel.vue
│       └── rpsTypes.ts
└── assets/
    └── official-avatars/
```

当前实现中，页面尚未拆成完整路由，先由 `App.vue` 做登录门禁和大厅入口，已拆出的主要组件包括：

- `AuthPage.vue`
- `LobbyHero.vue`
- `PublicRoomsPreview.vue`
- `CreateRoomPanel.vue`

### 前端职责

- 管理页面路由和登录态。
- 展示大厅、公开房间、好友、聊天、Profile。
- 通过 REST API 创建房间、添加好友、查看战绩。
- 通过 WebSocket 发送出拳、聊天、房间事件。
- 本地不判定胜负，只展示服务端返回的结果。

### PWA 缓存策略

| 资源 | 策略 |
| --- | --- |
| 前端 JS / CSS | 构建版本缓存 |
| 官方头像 | 长缓存 |
| 游戏图标 | 长缓存 |
| API 数据 | 不强缓存 |
| WebSocket 消息 | 不缓存 |

## 6. 后端模块架构

采用模块化单体：

```text
server/
├── modules/
│   ├── auth/
│   ├── users/
│   ├── avatars/
│   ├── friends/
│   ├── games/
│   ├── rooms/
│   ├── chat/
│   ├── stats/
│   └── realtime/
├── game-engines/
│   ├── GameEngine.ts
│   └── rock-paper-scissors/
│       └── RockPaperScissorsEngine.ts
├── db/
│   ├── mysql.ts
│   └── redis.ts
├── storage/
│   └── storageAdapters.ts
└── app.ts
```

### 模块职责

| 模块 | 职责 |
| --- | --- |
| auth | 注册、登录、Token 校验、密码哈希 |
| users | 用户资料、昵称唯一性、Profile |
| avatars | 官方头像列表 |
| friends | 搜索用户、添加好友、好友列表 |
| games | 游戏配置、游戏大厅展示 |
| rooms | 创建房间、加入房间、关闭房间、房间码 |
| chat | 好友聊天、房间聊天、24 小时过期 |
| stats | 总胜负、胜率、结算写入 |
| realtime | WebSocket 连接、事件分发、在线状态 |
| game-engines | 各游戏规则、动作校验、胜负判定 |
| admin | 轻量后台管理入口，MVP 用于查看用户和房间等基础运营信息 |
| storage | Repository / Store 合同分组，区分 MySQL 持久数据和 Redis 临时实时数据 |

### 当前存储适配边界

| 分组 | 当前实现 | 后续目标 | 覆盖 |
| --- | --- | --- | --- |
| durable | 内存 Repository | MySQL | users、friends、games、avatars、stats、trial feedback |
| volatile | 内存 Store / Hub | Redis / Redis PubSub | sessions、active rooms、chat 24h、RPS match state、chat realtime hub |

当前实现细节：

- `USER_STORE=memory` 为默认值，保持本地开发不依赖 MySQL。
- `USER_STORE=mysql` 时用户数据写入 MySQL `users` 表，包含 `nickname_normalized` 唯一索引用于昵称去重。
- `FRIEND_STORE=memory` 为默认值，保持本地开发不依赖 MySQL。
- `FRIEND_STORE=mysql` 时好友申请写入 `friend_requests` 表，已接受好友关系写入 `friendships` 表，`pair_key` 唯一索引用于避免重复好友关系。
- `STATS_STORE=memory` 为默认值，保持本地开发不依赖 MySQL。
- `STATS_STORE=mysql` 时房间结算记录写入 `match_records` 表，用户每游戏聚合战绩写入 `user_game_stats` 表。
- `FEEDBACK_STORE=memory` 为默认值，保持本地开发不依赖 MySQL。
- `FEEDBACK_STORE=mysql` 时移动端试用反馈写入 `trial_feedback` 表，管理控制台展示最近 20 条反馈。
- `match_records.room_id` 是唯一结算键，用于避免同一房间因重复事件、多次断线或重放请求导致重复累计胜负。
- `npm run db:migrate` 会执行 MySQL schema migration，目前包含 `001_users`、`002_friend_requests`、`003_friendships`、`004_match_records`、`005_user_game_stats` 和 `006_trial_feedback`。
- MySQL user 适配器连接失败时短暂熔断并回退内存用户仓储，注册、登录、Profile、好友搜索、聊天摘要和后台概览仍可在本地运行。
- MySQL friend 适配器连接失败时短暂熔断并回退内存好友仓储，好友申请、接受好友、好友列表和聊天权限校验仍可在本地运行。
- MySQL stats 适配器连接失败时短暂熔断并回退内存战绩仓储，RPS 结算、个人战绩和后台用户胜率仍可在本地运行。
- 生产 Compose 中 API 服务默认设置 `USER_STORE=mysql`、`FRIEND_STORE=mysql`、`STATS_STORE=mysql`、`FEEDBACK_STORE=mysql`、`SESSION_STORE=redis`、`CHAT_STORE=redis`、`ROOM_STORE=redis`、`RPS_MATCH_STORE=redis`。
- API 容器启动命令为先执行 `npm run db:migrate:prod -w apps/api`，再执行 `npm run start -w apps/api`。
- 本地生产试运行地址为 `http://127.0.0.1:8080`；正式域名部署通过 `PRIMARY_DOMAIN`、`CORS_ORIGIN` 和 `SMOKE_BASE_URL` 切换。
- `npm run prod:smoke` 会穿透 Nginx / Caddy 执行真实 HTTP(S) / WebSocket 冒烟，覆盖注册、创建房、加入房、RPS 出拳结算和战绩读取。
- 当前公网可用入口为 `http://123.207.77.114`；域名 `grassesports.site` 已切回 Caddy app 模式，但腾讯云 / DNSPod 仍会在请求到达服务器前按 Host 重定向到备案阻断页。
- 由于服务器位于中国大陆地域，未完成入口侧放行前，域名 HTTP 会被腾讯云 / DNSPod 跳转到阻断页，HTTPS / WSS 可能被网络侧重置；当前保留 `http://123.207.77.114` 作为真实测试入口，移动端实时对战通过该入口使用 `ws://` 连接。
- `npm run prod:domain:review` 会同步备案审核页并重启 Caddy；`npm run prod:domain:app` 会恢复 Caddy 应用入口配置并重启 Caddy。当前 `Caddyfile.app` 明确使用 HTTP-only，避免自动跳转 HTTPS。
- `npm run prod:backup` 会在 `/opt/grass-mini-games/backups/` 下生成远端备份，包含 MySQL dump、Redis dump、`.env.production` 和 Compose 状态快照。
- 正式域名入口由 Caddy 承载，Caddy 使用持久卷保存证书和自动续期状态。
- 服务器为 amd64 架构；从 Apple Silicon 本机传镜像时必须使用 `docker save --platform linux/amd64 ...`，避免远端 `exec format error`。
- 服务器已新增 `/swapfile` 2GB swap，用于缓解 2GB 内存机器构建 Docker 镜像时的内存压力。
- `SESSION_STORE=memory` 为默认值，保持本地开发和测试稳定。
- `SESSION_STORE=redis` 时 session 写入 Redis，key 形如 `session:{token}`。
- `SESSION_TTL_SECONDS` 默认 604800 秒。
- Redis session 适配器关闭自动重连，连接失败会快速回退内存 session。
- `CHAT_STORE=memory` 为默认值，保持 Redis 未启动时聊天链路可用。
- `CHAT_STORE=redis` 时好友聊天写入 Redis list，key 形如 `chat:{conversationId}`。
- `CHAT_TTL_SECONDS` 默认 86400 秒，文本消息和结构化游戏邀请都按同一 TTL 过期。
- Redis chat 适配器连接失败时会快速回退内存聊天仓储，不影响当前单进程开发体验。
- `ROOM_STORE=memory` 为默认值，保持本地开发不依赖 Redis。
- `ROOM_STORE=redis` 时房间快照写入 Redis，key 形如 `room:{roomId}`。
- 公开等待房通过 `rooms:public` 索引；私密房码通过 `room:code:{code}` 索引。
- `ROOM_TTL_SECONDS` 默认 1200 秒，`ROOM_INVITE_TTL_SECONDS` 默认 180 秒，`ROOM_OPPONENT_WAIT_TTL_SECONDS` 默认 300 秒。
- Redis room 适配器连接失败时回退内存房间仓储，创建房、加入和房间码链路仍可在本地运行。
- `RPS_MATCH_STORE=memory` 为默认值，保持本地开发不依赖 Redis。
- `RPS_MATCH_STORE=redis` 时 RPS 对战快照写入 Redis，key 形如 `rps:match:{roomId}`。
- `RPS_MATCH_TTL_SECONDS` 默认 1200 秒，对应石头剪刀布房间有效期。
- RPS Redis 快照包含 room、phase、round、roundDeadlineAt、lastRound、finalResult、双方比分和 choices；进程内对象仍负责 timer、WebSocket listener 和当前连接集合。
- Redis RPS 对战状态连接失败时会进入短暂熔断并回退内存状态，避免 Redis 不可达时阻断本地单进程对战。

### MVP 校验常量

| 规则 | 默认值 |
| --- | --- |
| 昵称长度 | 2-16 位 |
| 昵称字符 | 中文、英文、数字、下划线 |
| 密码长度 | 6-32 位 |
| BO 可选值 | 1 / 3 / 5 / 7 / 9 / 11 |
| BO 默认值 | 3 |
| BO 最大值 | 11 |
| 聊天过期 | 好友聊天和房间聊天均为 24 小时 |

## 7. 统一游戏引擎接口

MVP 只实现石头剪刀布，但后续要能新增“没有没有、十五二十、吹牛、lucky”。

```ts
interface GameEngine {
  gameKey: string;
  createInitialState(config: RoomConfig, players: Player[]): GameState;
  validateAction(state: GameState, action: GameAction): boolean;
  applyAction(state: GameState, action: GameAction): GameState;
  getRoundResult(state: GameState): RoundResult | null;
  getMatchResult(state: GameState): MatchResult | null;
}
```

石头剪刀布实现：

- `gameKey = rock_paper_scissors`
- 房间配置：`bo`
- 玩家动作：`rock / paper / scissors`
- 回合结果：胜 / 负 / 平
- 整场结果：先达到 BO 胜场的一方获胜

## 8. 核心数据流

### 注册 / 登录

```mermaid
sequenceDiagram
  participant U as 用户
  participant FE as Vue 前端
  participant API as Node API
  participant DB as MySQL

  U->>FE: 输入昵称和密码
  FE->>API: POST /auth/register 或 /auth/login
  API->>DB: 校验昵称 / 密码哈希
  DB-->>API: 用户数据
  API-->>FE: Token + 用户信息
  FE-->>U: 进入游戏大厅
```

### 创建房间

```mermaid
sequenceDiagram
  participant FE as Vue 前端
  participant API as Node API
  participant R as Redis
  participant DB as MySQL

  FE->>API: POST /rooms 创建房间
  API->>DB: 写入 game_room 基础记录
  API->>R: 写入房间实时状态 TTL 20 分钟
  API->>R: 写入 invite_token TTL 3 分钟
  API-->>FE: room_id / room_code / invite_url
```

### 石头剪刀布出拳

```mermaid
sequenceDiagram
  participant A as 玩家 A
  participant B as 玩家 B
  participant WS as WebSocket
  participant R as Redis
  participant E as RPS Engine
  participant DB as MySQL

  A->>WS: rps:choose rock
  WS->>R: 记录玩家 A 出拳
  WS-->>B: 玩家 A 已出拳
  B->>WS: rps:choose scissors
  WS->>R: 记录玩家 B 出拳
  WS->>E: 判定回合结果
  E-->>WS: A 本回合胜
  WS->>R: 更新比分
  WS-->>A: 广播回合结果
  WS-->>B: 广播回合结果
  alt 达到 BO 胜场
    WS->>DB: 写 MatchRecord + UserStats
    WS->>R: 删除房间状态
    WS-->>A: 广播整场结算
    WS-->>B: 广播整场结算
  end
```

## 9. Redis 设计

| Key | 示例 | TTL | 用途 |
| --- | --- | --- | --- |
| room:{roomId} | room:123 | 20 分钟 | 房间实时状态 |
| room_code:{code} | room_code:839201 | 20 分钟 | 私密房码映射 |
| invite:{token} | invite:abc123 | 3 分钟 | 邀请链接 |
| user_socket:{userId} | user_socket:42 | 连接期 | 用户在线连接 |
| chat:friend:{pairId} | chat:friend:1_2 | 24 小时 | 好友临时聊天 |
| chat:room:{roomId} | chat:room:123 | 24 小时 | 房间临时聊天 |
| settle_lock:{roomId} | settle_lock:123 | 5 分钟 | 防止重复结算 |

房间状态示例：

```json
{
  "roomId": "123",
  "gameKey": "rock_paper_scissors",
  "roomType": "private",
  "status": "playing",
  "config": {
    "bo": 5,
    "winTarget": 3
  },
  "players": [
    { "userId": "1", "score": 2, "choice": "rock", "connected": true },
    { "userId": "2", "score": 1, "choice": null, "connected": true }
  ],
  "round": 4,
  "roundDeadlineAt": "2026-06-22T12:00:15.000Z"
}
```

## 10. MySQL 表草案

### users

| 字段 | 说明 |
| --- | --- |
| id | 用户 ID |
| nickname | 唯一昵称 |
| password_hash | 密码哈希 |
| avatar_id | 官方头像 ID |
| created_at | 创建时间 |
| updated_at | 更新时间 |

### official_avatars

| 字段 | 说明 |
| --- | --- |
| id | avatar-01 / avatar-02 / avatar-03 |
| url | 头像资源路径 |
| sort_order | 展示顺序 |

### friendships

| 字段 | 说明 |
| --- | --- |
| id | 好友关系 ID |
| user_id | 发起用户 |
| friend_id | 目标用户 |
| status | pending / accepted / rejected |
| created_at | 创建时间 |

### games

| 字段 | 说明 |
| --- | --- |
| id | 游戏 ID |
| game_key | 游戏唯一 key |
| name | 游戏名 |
| description | 简介 |
| min_players | 最少人数 |
| max_players | 最多人数 |
| status | enabled / coming_soon |
| sort_order | 展示顺序 |

### game_rooms

| 字段 | 说明 |
| --- | --- |
| id | 房间 ID |
| game_id | 游戏 ID |
| room_type | public / private |
| room_code | 私密房码 |
| host_user_id | 房主 |
| guest_user_id | 对手 |
| config_json | BO 配置 |
| status | waiting / playing / ended / closed |
| created_at | 创建时间 |
| ended_at | 结束时间 |

### match_records

| 字段 | 说明 |
| --- | --- |
| room_id | 房间 ID，主键，保证唯一结算 |
| game_id | 游戏 ID |
| game_key | 游戏 key |
| winner_user_id | 胜者 |
| loser_user_id | 败者 |
| host_score | 房主最终分数 |
| guest_score | 对手最终分数 |
| end_reason | normal / quit / disconnect / timeout |
| created_at | 创建时间 |

### user_game_stats

| 字段 | 说明 |
| --- | --- |
| user_id | 用户 ID |
| game_id | 游戏 ID |
| game_key | 游戏 key |
| wins | 胜场 |
| losses | 负场 |
| updated_at | 更新时间 |

## 11. REST API 草案

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | /auth/register | 注册 |
| POST | /auth/login | 登录 |
| GET | /me | 获取当前用户 |
| GET | /health/dependencies | 检查 MySQL / Redis 连通性 |
| PATCH | /me/profile | 更新昵称 / 官方头像 |
| GET | /avatars | 获取官方头像 |
| GET | /games | 获取游戏列表 |
| GET | /rooms/public | 获取大厅公开房间 |
| POST | /rooms | 创建房间 |
| POST | /rooms/:id/join | 加入公开房间 |
| POST | /rooms/join-by-code | 房间码加入私密房 |
| GET | /friends | 好友列表 |
| GET | /friends/search | 按昵称搜索用户 |
| POST | /friends/request | 发起好友申请 |
| POST | /friends/requests/:id/accept | 接受好友申请 |
| GET | /chat/friends/:friendId/messages | 拉取好友会话消息 |
| POST | /chat/friends/:friendId/messages | 发送好友文本消息 |
| POST | /chat/friends/:friendId/game-invites | 发送好友游戏邀请卡片 |
| GET | /stats/me | 我的战绩 |
| GET | /admin/overview | 轻量管理概览，查看用户和房间基础运营信息 |

当前已实现：

- `GET /api/health`
- `GET /api/health/dependencies`
- `GET /api/games`
- `GET /api/avatars`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/me`
- `PATCH /api/me/profile`
- `POST /api/rooms`
- `GET /api/rooms/public`
- `GET /api/rooms/:id`
- `POST /api/rooms/:id/join`
- `POST /api/rooms/join-by-code`
- `POST /api/rooms/:id/leave`
- `GET /api/ws/rooms/:id` WebSocket
- `GET /api/stats/me`
- `GET /api/admin/overview`
- `GET /api/friends/search`
- `GET /api/friends`
- `POST /api/friends/request`
- `POST /api/friends/requests/:id/accept`
- `GET /api/chat/friends/:friendId/messages`
- `POST /api/chat/friends/:friendId/messages`
- `POST /api/chat/friends/:friendId/game-invites`
- `GET /api/ws/chat` WebSocket

## 12. WebSocket 事件草案

### 客户端发送

| 事件 | 说明 |
| --- | --- |
| room:join | 加入房间频道 |
| room:leave | 离开房间 |
| room:ready | 准备 |
| game:action | 游戏动作，例如石头剪刀布出拳 |
| chat:send | 发送聊天消息 |
| invite:send | 发送游戏邀请 |

### 服务端推送

| 事件 | 说明 |
| --- | --- |
| room:state | 房间状态更新 |
| room:closed | 房间关闭 / 解散 |
| game:round_result | 回合结果 |
| game:match_result | 整场结算 |
| chat:message | 聊天消息 |
| invite:received | 收到游戏邀请 |
| error | 错误提示 |

## 13. 轻量化取舍

MVP 暂不做：

- 微服务拆分
- 独立消息队列
- 复杂后台管理系统
- 排行榜实时计算
- 图片聊天
- 自定义头像上传
- 多区域部署
- 自动扩缩容
- 观战和群聊

保留扩展点：

- 游戏引擎接口
- game_key 游戏配置
- room_config JSON
- Redis 房间状态
- MatchRecord 幂等结算
- WebSocket 事件白名单
- 官方头像表
- 轻量 admin 模块，后续用于查看用户、房间和基础运营状态

## 14. 风险与后续演进

| 阶段 | 触发条件 | 演进方向 |
| --- | --- | --- |
| MVP | 小规模内测 | 单体部署，Redis 管房间 |
| 用户增长 | WebSocket 连接数明显上升 | 多 Node 实例 + sticky session |
| 房间增长 | 单机 Redis 压力上升 | Redis 托管或集群 |
| 游戏增多 | 游戏规则复杂 | 每个游戏独立 engine 文件夹 |
| 社交增强 | 聊天需要长期保存 | 消息写 MySQL 或专用消息存储 |
| 内容开放 | 自定义头像 / 图片聊天 | 对象存储 + 审核 + 举报 |
