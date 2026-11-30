# 备份与恢复（SQLite + 上传媒体）

家庭部署以 Docker 卷中的 SQLite 与 `uploads/` 为主。建议每周至少做一次冷备份，升级镜像前再加一次。

## 需要备份的内容

| 路径（容器内 / 宿主机卷） | 说明 |
| --- | --- |
| `data/gz-study.db`（及可能的 `-wal`/`-shm`） | 用户、会话、自定义题、`exam_records` / `user_mistakes`、state 镜像 |
| `data/uploads/`（或配置的媒体目录） | 家长上传的配图 / 听力音频 |

应用本身无状态；丢库等于丢学习记录。

## 推荐：停写后拷贝

```bash
# 在 compose 项目目录
docker compose stop app   # 服务名以实际为准
tar -czf "gz-study-backup-$(date +%Y%m%d).tgz" ./data
docker compose start app
```

不停机时可用 SQLite Online Backup API 或 `sqlite3 .backup`，但家庭场景优先「短暂停服拷贝」更简单可靠。

## 恢复演练

1. 在空目录解压备份到 `./data`。
2. `docker compose up -d`，确认健康检查通过。
3. 用家长账号登录，抽查成绩记录、错题本、自定义题与一条媒体 URL。

## Compose 侧车思路（可选）

可增加一个 cron 侧车容器挂载同一 `data` 卷，定期 `tar` 到外部对象存储。本仓库不强制该侧车，以免家庭部署复杂度上升；需要时把备份脚本挂进侧车即可。
