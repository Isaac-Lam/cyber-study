# Cyber智学（GZ-STUDY）Docker 保姆级部署与运维指南（中文版）

本指南面向个人 Linux 云服务器（Ubuntu / Debian / CentOS / Rocky 等），带你从零开始用 **Docker Compose** 完成 **Cyber智学**（支持小学 1–6 年级 + 初中 7–9 年级、10 大学科及 `siknet/FreePEP` 人教社电子教材目录对齐）的拉取、配置、启动、HTTPS 绑定与日常维护。

项目采用 **Node 24 原生内置模块（`node:http` + `node:sqlite` + `node:crypto`）**，**不需要额外安装 MySQL / PostgreSQL / Redis**，单容器即可同时提供前端页面、后端接口、SQLite 数据库与上传图片/音频存储。

---

## 一、部署前准备

### 1. 服务器最低配置建议
- **CPU / 内存**：1 核 1 GB 及以上即可流畅运行（推荐 2 核 2 GB，构建镜像更快）
- **硬盘空间**：至少预留 2 GB 空间（镜像 + SQLite 数据库 + 上传图片/音频）
- **操作系统**：推荐 Ubuntu 22.04 / 24.04 或 Debian 12

### 2. 安装 Docker 与 Docker Compose（如已安装可跳过）
在服务器终端执行：

```bash
# 检查是否已安装
docker --version
docker compose version
```

如果提示命令不存在，执行官方一键安装脚本（Ubuntu / Debian）：

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo systemctl enable --now docker
```

> 若国内服务器访问官方脚本较慢，可使用阿里云镜像源安装：
> ```bash
> curl -fsSL https://get.docker.com | sudo sh -s -- --mirror Aliyun
> sudo systemctl enable --now docker
> ```

---

## 二、拉取私有 GitHub 仓库代码

由于本项目是 **GitHub 私有仓库**，在服务器上执行 `git clone` 需要身份认证，推荐以下两种方式之一：

### 方式 A：使用 GitHub Personal Access Token（最简单）
1. 在电脑浏览器打开 GitHub：`Settings → Developer settings → Personal access tokens → Fine-grained tokens`，新建一个对 `cyber-study` 有 `Contents: Read-only` 权限的 Token。
2. 在服务器终端执行（将 `<你的Token>` 替换掉）：

```bash
git clone https://Isaac-Lam:<你的Token>@github.com/Isaac-Lam/cyber-study.git
cd cyber-study
```

### 方式 B：使用服务器 SSH Key（适合长期自动更新）
```bash
# 1. 在服务器生成密钥（一路回车即可）
ssh-keygen -t ed25519 -C "cyber-study-server"
cat ~/.ssh/id_ed25519.pub
```
把输出的公钥内容复制到 GitHub 仓库：`Settings → Deploy keys → Add deploy key`，然后克隆：
```bash
git clone git@github.com:Isaac-Lam/cyber-study.git
cd cyber-study
```

---

## 三、配置环境变量（`.env`）

在 `cyber-study` 目录下复制环境变量模板并编辑：

```bash
cp .env.example .env
nano .env
```

关键配置项说明：

| 变量名 | 默认值 | 必填/建议 | 说明 |
| --- | --- | --- | --- |
| `HOST_PORT` | `3001` | 可选 | 宿主机对外暴露端口，浏览器通过 `http://服务器IP:端口` 访问 |
| `ADMIN_USERNAME` | `admin` | 建议保留或自定 | 首次建库时创建的超级管理员用户名 |
| `ADMIN_PASSWORD` | （无默认值，**必填**） | **必须设置** | 首次建库管理员密码（≥8 位，禁止使用文档中出现过的默认口令）。Compose 未设置会直接拒绝启动 |
| `SEED_DEMO_USERS` | `false` | 公网保持 `false` | 是否初始化演示账号 `xiaoman` / `parent_lin`（默认密码 `123456`）；公网暴露请保持 `false` |
| `NODE_ENV` | `production` | 保持默认 | 生产环境标识 |
| `PORT` | `3001` | 保持默认 | 容器内部监听端口 |
| `DB_PATH` | `/app/data/gz-study.db` | 保持默认 | 容器内 SQLite 数据库文件路径 |

> **注意**：`ADMIN_USERNAME` 与 `ADMIN_PASSWORD` 仅在 `./data/gz-study.db` **首次创建**时生效。若数据库已初始化完成，请登录网页 `/admin` 在用户管理中修改或重置密码。

### 公网上线安全清单（务必勾选）

1. `.env` 中设置强 `ADMIN_PASSWORD`，且 `SEED_DEMO_USERS=false`
2. 反向代理启用 HTTPS；需要跟读麦克风时域名必须是 `https://`
3. 可选：`ENABLE_SECURE_COOKIES=true`（仅在 TLS 终止后开启，避免纯 HTTP IP 访问丢 Cookie）
4. 家长 PIN 已改为服务端哈希，界面不再回显；媒体 `/api/media/*` 需登录后访问
5. 注册页需勾选同意 [`/privacy.html`](./public/privacy.html)《隐私说明》
6. 定期备份 `./data`（见下文）

---

## 四、创建数据目录并设置权限（重要！）

为了容器安全，本镜像在运行阶段使用非 root 的 `node` 用户（`UID=1000, GID=1000`）。  
在 Linux 服务器上首次启动前，**请务必先创建 `./data/uploads` 并把属主设为 `1000:1000`**，否则容器内可能因权限不足无法写入数据库或保存上传的图片/音频：

```bash
mkdir -p ./data/uploads
sudo chown -R 1000:1000 ./data
```

---

## 五、一键构建并启动服务

```bash
docker compose --env-file .env up -d --build
```

等待构建完成后（首次构建会拉取 `node:24-alpine` 并编译前端，通常耗时 1–3 分钟），检查运行状态：

```bash
# 查看容器状态（正常显示 Up ... (healthy)）
docker compose ps

# 查看运行日志
docker compose logs -f gz-study

# 本地测试健康检查接口
curl http://127.0.0.1:3001/api/health
```

如果返回如下 JSON，说明服务已完全就绪：
```json
{"ok":true,"db":"sqlite","version":"1.0.0"}
```

### 放行防火墙与云服务器安全组
如果你希望直接用 `http://服务器IP:3001` 访问，请确认：
1. **云厂商控制台（阿里云 / 腾讯云 / 华为云等）**：在「安全组 / 防火墙」入方向放行 TCP `3001` 端口（如果配置了 Nginx/Caddy 反向代理，则只需放行 `80` 和 `443`，**无需对外开放 `3001`**）。
2. **系统防火墙（如启用了 UFW）**：
   ```bash
   sudo ufw allow 3001/tcp
   ```

访问入口：
- 同步出题首页：`http://你的服务器IP:3001`
- 自定义刷题：`http://你的服务器IP:3001/custom`
- 后端管理台：`http://你的服务器IP:3001/admin`

---

## 六、绑定域名与配置 HTTPS（英语跟读麦克风强烈推荐！）

> **为什么要配 HTTPS？**  
> 现代浏览器（Chrome / Edge / Safari）出于隐私安全策略，仅在 `https://` 或 `http://localhost` 下允许网页调用麦克风。如果通过纯 `http://服务器IP:3001` 访问，英语「跟读题」无法启用麦克风语音识别，会自动降级为自评模式；**绑定域名并开启 HTTPS 后，电脑和手机即可正常使用麦克风跟读与录音回放！**

### 方案 A：使用 Caddy（最省心，3 行自动申请并续期免费 HTTPS 证书）
1. 将你的域名（如 `study.example.com`）A 记录解析到服务器公网 IP，并放行 `80`、`443` 端口。
2. 安装 Caddy 后编辑 `/etc/caddy/Caddyfile`：
   ```caddyfile
   study.example.com {
       reverse_proxy 127.0.0.1:3001
   }
   ```
3. 重载生效：`sudo systemctl reload caddy`

### 方案 B：使用 Nginx + Certbot
在 `/etc/nginx/sites-available/cyber-study.conf` 写入（注意 `client_max_body_size 20m;` 以支持上传图片和 MP3 音频）：

```nginx
server {
    listen 80;
    server_name study.example.com;

    client_max_body_size 20m;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

启用配置并一键签发免费 SSL 证书：
```bash
sudo ln -s /etc/nginx/sites-available/cyber-study.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d study.example.com
```

---

## 七、日常运维、更新与数据备份

### 1. 拉取新代码并重新部署（数据不丢失）
因为 `./data` 挂载在宿主机，重建镜像不会清空数据库或上传的图片/音频：
```bash
cd cyber-study
git pull origin main
docker compose --env-file .env up -d --build
```

### 2. 停止 / 重启 / 查看实时日志
```bash
docker compose restart              # 重启服务
docker compose stop                 # 暂停服务
docker compose start                # 恢复服务
docker compose logs --tail=100 -f   # 查看最近 100 行日志并持续追踪
```

### 3. 完整备份与恢复（包含数据库 + 上传的图片/音频）

> 另见精简版：[docs/BACKUP_AND_RESTORE.md](./docs/BACKUP_AND_RESTORE.md)（含恢复演练检查项）。
```bash
# 备份（建议先短暂停止容器，确保 SQLite WAL 完全落盘）
docker compose stop
tar -czvf cyber-study-backup-$(date +%F).tar.gz ./data
docker compose start

# 恢复备份（在项目根目录执行）
docker compose stop
tar -xzvf cyber-study-backup-2026-11-30.tar.gz
sudo chown -R 1000:1000 ./data
docker compose start
```

---

## 八、常见问题排查（FAQ）

1. **启动报错 `EACCES: permission denied, open '/app/data/gz-study.db'` 或上传图片失败**
   - 原因：宿主机 `./data` 目录属主是 `root`，容器内 `node`（UID 1000）无写权限。
   - 解决：在宿主机执行 `sudo chown -R 1000:1000 ./data && docker compose restart`。

2. **修改了 `.env` 里的 `ADMIN_PASSWORD`，但登录后台还是旧密码**
   - 原因：环境变量仅在数据库首次建库时初始化管理员。
   - 解决：用旧密码登录 `/admin` 后在后台修改；如确实忘记密码且尚未存重要数据，可停服删除 `./data/gz-study.db*` 后重启重新初始化。

3. **英语跟读题提示“无法使用麦克风 / 已切换自评模式”**
   - 原因：浏览器限制 `http://IP:端口` 访问麦克风，或未授予浏览器麦克风权限。
   - 解决：按第六节配置域名 + HTTPS 访问，并在浏览器地址栏允许麦克风权限。

4. **国内服务器执行 `docker compose up --build` 拉取 `node:24-alpine` 超时**
   - 解决：在 `/etc/docker/daemon.json` 配置可用镜像加速地址后执行 `sudo systemctl daemon-reload && sudo systemctl restart docker`，再重新构建。

5. **上传图片或 MP3 时提示 `413 Request Entity Too Large`**
   - 原因：宿主机 Nginx 默认限制请求体为 `1MB`。
   - 解决：在 Nginx `server {}` 块中添加 `client_max_body_size 20m;` 并执行 `sudo nginx -s reload`（应用层已允许图片 ≤5MB、音频 ≤10MB）。
