# Cyber智学（GZ-STUDY）Docker 部署与运维指南

本项目采用 **Node 24 原生内置模块（`node:http` + `node:sqlite` + `node:crypto`）** 实现零外部依赖、零 C++ 原生编译的后端服务，并在同一容器中托管前端 Vite 构建产物（`dist/`）。

---

## 1. 环境准备

- 服务器系统：Linux / macOS / Windows（推荐 Ubuntu / Debian）
- 软件要求：已安装 **Docker Engine** 与 **Docker Compose v2**（`docker compose version` 可正常输出）
- 开放端口：默认监听 **`3001`** 端口（若使用域名与 HTTPS，建议通过宿主机 Nginx / Caddy 反向代理至 `127.0.0.1:3001`）

---

## 2. 一键构建并启动（推荐）

将仓库拉取到服务器并进入项目根目录 `gz-study`：

```bash
# 1. 复制环境变量模板并修改默认管理员密码
cp .env.example .env
nano .env   # 强烈建议把 ADMIN_PASSWORD 改为高强度密码

# 2. 构建镜像并后台启动容器
docker compose --env-file .env up -d --build
```

查看运行状态与实时日志：

```bash
docker compose ps
docker compose logs -f gz-study
```

验证服务是否就绪：

- 首页入口：`http://你的服务器IP:3001`
- 自定义刷题：`http://你的服务器IP:3001/custom`
- 后端管理台：`http://你的服务器IP:3001/admin`
- 健康检查：`curl http://127.0.0.1:3001/api/health`（正常返回 `{"ok":true,"db":"sqlite","version":"1.0.0"}`）

---

## 3. 初始账号说明

当 SQLite 数据库文件（`/app/data/gz-study.db`）首次创建时，系统会自动建表并初始化 6 道示范自定义题目与以下账号：

| 身份 | 用户名 | 默认密码 | 说明 |
| --- | --- | --- | --- |
| 教研管理员 (`admin`) | `admin` | `GzStudy@2026`（或 `.env` 中的 `ADMIN_PASSWORD`） | 拥有全站题库管理、注册用户启停、角色调整与密码重置权限 |
| 示范学生 (`student`) | `xiaoman` | `123456` | 三年级「林小满」，内置示例成绩记录与错题本数据 |
| 示范家长 (`parent`) | `parent_lin` | `123456` | 可发布/管理自己录入的自定义题目，并云端同步家长设置 |

> **安全提醒**：
> 1. `ADMIN_USERNAME` 与 `ADMIN_PASSWORD` 仅在数据库**首次初始化**时写入；若数据库已存在，请登录 `/admin` 后在后台修改或重置密码。
> 2. 若服务器直接暴露公网，建议为 `xiaoman` / `parent_lin` 修改密码或在管理员后台停用演示账号。

---

## 4. 环境变量说明

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `NODE_ENV` | `production` | 运行环境标识 |
| `PORT` | `3001` | 容器内 HTTP 服务监听端口 |
| `HOST` | `0.0.0.0` | 监听网卡地址 |
| `DB_PATH` | `/app/data/gz-study.db` | SQLite 数据库文件存储路径 |
| `ADMIN_USERNAME` | `admin` | 首次初始化管理员用户名 |
| `ADMIN_PASSWORD` | `GzStudy@2026` | 首次初始化管理员密码 |

---

## 5. 数据持久化、备份与更新升级

### 数据持久化
`docker-compose.yml` 默认将宿主机 `./data` 挂载到容器内 `/app/data`：
- 所有注册用户、密码哈希、学习记录、错题本、家长配置与自定义题库均保存在宿主机 `./data/gz-study.db`。
- 容器重启、重建或拉取新代码重新构建镜像时，**数据不会丢失**。

### 备份数据库
```bash
# 方式一：停止服务后完整打包 data 目录（最稳妥）
docker compose stop
tar -czvf gz-study-backup-$(date +%F).tar.gz ./data
docker compose start

# 方式二：在线热拷贝（需包含 -wal/-shm 或在容器内执行 SQLite 导出）
cp -r ./data ./data-backup-$(date +%F)
```

### 更新代码后重新部署
```bash
git pull origin main
docker compose --env-file .env up -d --build
```

---

## 6. Nginx 反向代理与 HTTPS 示例（可选）

如果绑定了自己的域名（如 `study.example.com`），可在宿主机 Nginx 配置反向代理（并开启 Certbot SSL）：

```nginx
server {
    listen 80;
    server_name study.example.com;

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

---

## 7. 本地开发与纯静态托管对照

- **本地前后端联调（Node.js 24+）**：
  ```bash
  npm install
  npm run dev:full
  ```
- **仅前端静态构建预览**：
  ```bash
  npm run build
  npm run server
  ```
  > 注：项目同时保留了 `vercel.json`、`public/_redirects` 与 `public/404.html`，若仅需纯静态浏览器 `localStorage` 版本也可直接将 `dist/` 部署到 Vercel / Cloudflare Pages / Netlify。
