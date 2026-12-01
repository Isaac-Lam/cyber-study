# Cyber智学 Docker 保姆级部署与运维指南（中文版）

本指南面向个人 Linux 云服务器（Ubuntu / Debian / CentOS / Rocky 等），带你从零完成 **Cyber智学** 的代码拉取、环境配置、容器启动、HTTPS 绑定（英语跟读必需）以及备份升级。

本项目已切换为 **Node.js 24 原生内置模块（`node:http` + `node:sqlite` + `node:crypto`）**，**不需要额外安装 MySQL、PostgreSQL 或 Redis**，单容器即可同时运行前端页面、后端接口、SQLite 数据库与家长上传的图片/音频存储。

---

## 一、部署前准备

### 1. 服务器配置建议
- **配置要求**：1 核 1 GB 及以上内存（推荐 2 核 2 GB，前端打包编译更快）
- **磁盘空间**：至少预留 2 GB 可用空间
- **操作系统**：推荐 Ubuntu 22.04 / 24.04 或 Debian 12

### 2. 安装 Docker 与 Docker Compose
在服务器终端检查是否已安装：

```bash
docker --version
docker compose version
```

如未安装，运行以下命令一键安装（Ubuntu / Debian）：

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo systemctl enable --now docker
```

> 若国内服务器访问官方安装脚本较慢，可使用阿里云镜像安装：
> ```bash
> curl -fsSL https://get.docker.com | sudo sh -s -- --mirror Aliyun
> sudo systemctl enable --now docker
> ```

---

## 二、拉取项目代码

项目仓库 `https://github.com/Isaac-Lam/cyber-study` 已公开，直接在服务器执行 `git clone` 即可（无需配置 SSH Key 或 GitHub Token）：

```bash
git clone https://github.com/Isaac-Lam/cyber-study.git
cd cyber-study
```

---

## 三、配置环境变量（`.env`）—— 必做！

在 `cyber-study` 目录下复制环境变量模板并编辑：

```bash
cp .env.example .env
nano .env
```

> **重要安全规则**：当前版本启用了管理员强口令校验（`FORCE_SECURE_ADMIN=true`），**必须修改 `.env` 中的 `ADMIN_PASSWORD`**，且不能使用任何已知示例口令（如 `GzStudy@2026`、`ChangeMeToStrongPassword@2026`、`admin123`、`123456` 等），否则容器启动会直接报错退出。

完整变量说明：

| 变量名 | 默认值 | 是否必填 | 说明 |
| --- | --- | --- | --- |
| `HOST_PORT` | `3001` | 可选 | 宿主机对外开放端口，访问地址为 `http://服务器IP:端口` |
| `ADMIN_USERNAME` | `admin` | 建议保持 | 首次建库时创建的教研管理员用户名 |
| `ADMIN_PASSWORD` | 无默认（必填） | **必填** | 管理员初始密码（长度 ≥ 8 位，需自定义强密码） |
| `FORCE_SECURE_ADMIN` | `true` | 保持 `true` | 生产环境强制校验管理员密码强度 |
| `SEED_DEMO_USERS` | `false` | 保持 `false` | 是否初始化测试账号；生产环境保持 `false`，不预置任何演示账号 |
| `ENABLE_SECURE_COOKIES` | 未设置 | HTTPS 时建议开启 | 若已配置域名 **HTTPS** 反向代理，建议设为 `true` 给 Session Cookie 加 `Secure` 标记；纯 `http://IP:端口` 访问请勿设为 `true` |
| `AUTH_RATE_LIMIT_MAX` | `20` | 可选 | 登录接口每分钟按「IP + 用户名」允许的最大尝试次数 |
| `NODE_ENV` | `production` | 保持默认 | 运行环境标识 |
| `PORT` | `3001` | 保持默认 | 容器内监听端口 |
| `DB_PATH` | `/app/data/gz-study.db` | 保持默认 | 容器内 SQLite 数据库存储路径 |

编辑示例：
```env
ADMIN_USERNAME=admin
ADMIN_PASSWORD=YourOwnComplexPass#2026
HOST_PORT=3001
FORCE_SECURE_ADMIN=true
SEED_DEMO_USERS=false
```
按 `Ctrl + O` 回车保存，`Ctrl + X` 退出 `nano`。

---

## 四、创建宿主机持久化目录与权限（重要！）

为保障容器安全，镜像运行阶段默认切换到非 root 用户 `node`（`UID=1000, GID=1000`）。  
首次启动前请务必先创建 `./data/uploads` 并授权给 `1000:1000`：

```bash
mkdir -p ./data/uploads
sudo chown -R 1000:1000 ./data
```

---

## 五、一键构建并启动容器

```bash
docker compose --env-file .env up -d --build
```

首次构建需拉取 `node:24-alpine` 镜像并完成 Vite 前端打包（约 1–3 分钟）。构建完成后检查状态：

```bash
# 查看容器运行状态（正常显示 Up ... (healthy)）
docker compose ps

# 查看运行日志
docker compose logs -f gz-study

# 本地健康检查
curl http://127.0.0.1:3001/api/health
```

正常会返回：
```json
{"ok":true,"db":"sqlite","version":"1.0.0"}
```

### 放行云厂商安全组 / 防火墙
- 若通过 **`http://你的服务器IP:3001`** 直接访问：请在云厂商控制台（阿里云/腾讯云/华为云等）「安全组」入方向放行 TCP `3001` 端口（以及服务器本地防火墙 `sudo ufw allow 3001/tcp`）。
- 若配合 **Nginx / Caddy 域名 HTTPS**：只需放行 `80`、`443` 端口，**无需对外暴露 `3001`**。

---

## 六、首次使用与账号说明

1. **家庭注册即可使用**：
   - 本系统无免密游客或预设演示账号。打开网站后点击 **「家长注册」**，填写家长用户名、密码（至少 8 位）、孩子姓名与孩子年级（小学 1–6 或初中 7–9），注册后即可同步刷题与上传自定义题库。
2. **管理员登录**：
   - 使用 `.env` 中配置的 `ADMIN_USERNAME`（默认 `admin`）与 `ADMIN_PASSWORD` 登录，即可在顶部「后台管理」（`/admin`）管理全站账号与全站公开/私有题库。
   - 出于家庭隐私保护，管理员仅可查看其他家庭账号的练习次数与错题总数，无法翻看其具体答题明细与错题内容。
3. **可选 4 位 PIN 防误触锁**：
   - 默认关闭；可在顶部「家长设置」按需开启并设置 4 位数字 PIN（服务端已做 `scrypt` 加密），开启后进入后台或修改设置需先输 PIN 解锁。

> **旧版服务器无损升级说明**：如果你此前部署过旧版（1–6 年级 / 3 学科或无 `revision` 表版本），直接 `git pull` 后重建容器即可。启动时后端会自动在事务内无损迁移表约束与记录双写表，原有账号、成绩、错题与自定义题目全部保留。

---

## 七、绑定域名与配置 HTTPS（推荐，英语跟读麦克风必需）

现代浏览器出于安全限制，仅允许 **`https://` 域名** 或 `http://localhost` 调用麦克风。如果希望在手机或电脑上使用英语「跟读题」的麦克风语音识别与录音功能，建议配置域名 HTTPS：

### 方案 A：使用 Caddy（最省心，自动申请与续期免费 SSL 证书）
1. 将域名（如 `study.example.com`）解析到服务器 IP，放行 `80` 和 `443` 端口。
2. 安装 Caddy 后编辑 `/etc/caddy/Caddyfile`：
   ```caddyfile
   study.example.com {
       reverse_proxy 127.0.0.1:3001
   }
   ```
3. 重载配置：`sudo systemctl reload caddy`

### 方案 B：使用 Nginx + Certbot
创建 `/etc/nginx/sites-available/cyber-study.conf`（注意设置 `client_max_body_size 20m;` 以支持上传题目图片与 MP3 音频）：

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

启用站点并申请免费 HTTPS 证书：
```bash
sudo ln -s /etc/nginx/sites-available/cyber-study.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d study.example.com
```

> 配好 HTTPS 后，可在 `.env` 中补充 `ENABLE_SECURE_COOKIES=true` 并执行 `docker compose --env-file .env up -d` 让登录 Cookie 同步启用 `Secure` 属性。

---

## 八、日常更新升级、数据备份与恢复

### 1. 拉取最新代码并重新部署（数据不丢失）
```bash
cd cyber-study
git pull origin main
docker compose --env-file .env up -d --build
```

### 2. 完整备份与恢复（包含 SQLite 数据库与上传的图片/音频）
更细粒度的维护命令可参考 [docs/BACKUP_AND_RESTORE.md](./docs/BACKUP_AND_RESTORE.md)：

```bash
# 备份前建议先停止容器，确保 SQLite WAL 日志完整落盘
docker compose stop
tar -czvf cyber-study-backup-$(date +%F).tar.gz ./data
docker compose start

# 恢复备份
docker compose stop
tar -xzvf cyber-study-backup-2026-12-01.tar.gz
sudo chown -R 1000:1000 ./data
docker compose start
```

---

## 九、常见问题排查（FAQ）

1. **启动报错 `必须通过环境变量 ADMIN_PASSWORD 设置管理员密码` 或提示已知默认/弱口令**
   - 原因：未设置 `.env` 中的 `ADMIN_PASSWORD`，或使用了示例文档中的占位口令。
   - 解决：编辑 `.env` 设置长度 ≥ 8 位的独立强密码后执行 `docker compose --env-file .env up -d`。
2. **启动报错 `EACCES: permission denied, open '/app/data/gz-study.db'` 或上传图片失败**
   - 原因：宿主机 `./data` 目录属主为 `root`，容器内 `node`（UID 1000）无权限写入。
   - 解决：`sudo chown -R 1000:1000 ./data && docker compose restart`。
3. **英语跟读提示切换为自评模式 / 无法开启麦克风**
   - 原因：通过纯 `http://IP:端口` 访问时，浏览器会禁用麦克风 API。
   - 解决：按第七节绑定域名并启用 HTTPS 即可正常调用麦克风。
4. **上传图片或 MP3 时报 `413 Request Entity Too Large`**
   - 原因：宿主机 Nginx 默认请求体上限为 `1MB`。
   - 解决：在 Nginx 配置添加 `client_max_body_size 20m;` 并重载（服务端允许单张图片 ≤ 5MB、单个音频 ≤ 10MB）。
5. **开启 `ENABLE_SECURE_COOKIES=true` 后在 `http://IP:端口` 无法保持登录**
   - 原因：带 `Secure` 标记的 Cookie 仅在 HTTPS 下由浏览器发送。
   - 解决：仅在使用 HTTPS 域名时开启该变量；通过 HTTP IP 访问时请删除或设为 `false`。
