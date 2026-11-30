# 托管说明：Docker 完整功能 vs Vercel 静态预览

- **完整产品**（家庭登录、同步、媒体、Admin、PIN）需要 **Node API + SQLite**，请按 `DEPLOY_DOCKER.md` 使用 Docker / 自建 Node。
- 仓库中的 `vercel.json` 仅做 **SPA rewrite 静态预览**（前端壳）。**不要**把 Vercel 静态部署当成可替代后端的生产方案：无 API 时无法注册/登录/同步题库。
- 若只想给教研看 UI，可用静态预览；面向真实孩子数据，必须 Docker（或等价的 Node 服务）并配置 HTTPS、强 `ADMIN_PASSWORD`、关闭演示种子。
