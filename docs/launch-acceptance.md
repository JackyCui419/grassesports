# 上线验收清单

## 当前阶段

当前处于 ICP 备案审核期间：

- 域名入口：`grassesports.site` 展示备案审核页或腾讯云 / DNSPod 备案阻断页。
- 测试入口：`http://123.207.77.114` 承载完整 MVP。
- 正式恢复：备案通过后再切回域名完整应用入口。

## 备案期间验收

- 域名入口不暴露完整小游戏、聊天、登录注册和对战功能。
- 服务器内部 Host 路由能返回审核页：

```bash
curl -H "Host: grassesports.site" http://127.0.0.1/
```

- IP 测试入口健康检查可用：

```bash
curl http://123.207.77.114/api/health
curl http://123.207.77.114/api/health/dependencies
```

- IP 测试入口端到端冒烟通过：

```bash
SMOKE_BASE_URL=http://123.207.77.114 npm run prod:smoke
```

## 备案通过后验收

1. 切换域名入口到完整应用：

```bash
npm run prod:domain:app
```

2. 检查域名访问：

```bash
curl -I https://grassesports.site/
curl https://grassesports.site/api/health
curl https://grassesports.site/api/health/dependencies
```

3. 跑 HTTPS / WSS 冒烟：

```bash
SMOKE_BASE_URL=https://grassesports.site npm run prod:smoke
```

4. 确认 `www` 跳转主域名：

```bash
curl -I https://www.grassesports.site/
```

5. 在页面底部展示 ICP 备案号并链接到：

```text
https://beian.miit.gov.cn/
```

## 核心功能验收

- 注册：昵称唯一、密码长度校验、官方头像选择。
- 登录：正确账号可登录，错误密码提示明确。
- 个人页：昵称和头像可编辑，重复昵称被拒绝。
- 好友：按昵称搜索、发送申请、接受申请、好友列表刷新。
- 聊天：只有好友可发文本消息，邀请卡片可显示。
- 建房：公开房 / 私密房都能创建，BO1 到 BO11 可选。
- 入房：公开房可加入，私密房可通过房间码加入。
- 对战：双方进入后自动开局，15 秒倒计时正常。
- 判定：石头剪刀布胜负和平局正确。
- 断线：退出或断线判负并解散房间。
- 战绩：整场结束后胜负和胜率刷新。
- 移动端：4G/5G 下至少完成一局完整对战。
- 试用反馈：登录用户可提交反馈，管理控制台可看到最近反馈。

## 阻断项

以下问题出现时，不建议公开分享：

- 域名 HTTPS / WSS 不稳定。
- 注册或登录失败率明显异常。
- 房间无法加入或加入后双方状态不同步。
- 对战结果不一致或战绩重复累计。
- 数据库 / Redis 健康检查失败。
- 备份脚本无法生成可下载备份包。
