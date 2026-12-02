# Cyber智学

面向小学 1–6 年级与初中 7–9 年级学生的**全科同步教材练习册与沉浸式刷题平台**。整体界面采用「实体纸质练习册 + 日系文具美学」视觉体系（米白作业本网格底纹、黑板松绿主色、教师红笔批改印章、荧光笔重点高亮、宋体标题与等宽数字计时）。

支持纯前端静态体验，并内置基于 **Node.js 24 原生 `node:sqlite`** 的完整前后端、多媒体题库存储与 **Docker Compose 一键部署方案**，无需额外配置 MySQL / PostgreSQL / Redis。

> **开源仓库**：`https://github.com/Isaac-Lam/cyber-study`（已公开）  
> **服务器部署与运维指南**：**[DEPLOY_DOCKER.md](./DEPLOY_DOCKER.md)** · **[数据备份与恢复](./docs/BACKUP_AND_RESTORE.md)** · **[打印与托管说明](./docs/HOSTING.md)**

---

## 核心功能模块

### 1. 小初全科同步出题（`/`）
- **教材目录全面对齐 [`siknet/FreePEP`](https://github.com/siknet/FreePEP)**（人教社义务教育六三学制 2024–2026 新课标最新书目），共覆盖 **99 册教材、580 个同步单元、8,155 道内置练习题**，并按年级动态懒加载，首屏加载轻量流畅：
  - **小学 1–2 年级**：语文、数学、道德与法治、科学
  - **小学 3–6 年级**：语文、数学、英语（PEP 三年级起点）、道德与法治、科学
  - **七年级（初一）**：语文、数学、英语、道德与法治、历史、地理、生物学
  - **八年级（初二）**：语文、数学、英语、道德与法治、历史、地理、生物学、物理
  - **九年级（初三）**：语文、数学、英语、道德与法治、历史、物理、化学
- 支持 **单选 / 判断 / 填空 / 英语听力 / 英语跟读** 5 类题型、三档难度（基础巩固 / 同步提升 / 培优拓展）、5/10/20 题量、即时批改练 / 全卷模拟考，以及 **A4 纸质版直接打印**。
- 提供课本全称、官方书号徽标及「人教社官方查阅（`jc.pep.com.cn`）」入口。

### 2. 英语听力、英语跟读与全科看图题
- **英语听力题（`listening`）**：支持家长上传 MP3 / M4A / WAV / OGG / WebM 音频文件；未上传音频时自动调用浏览器 `Web Speech API` 英文朗读听力原文，支持 `0.75x / 1.0x` 倍速切换、重听次数统计与可折叠听力原文（交卷批改及打印解析自动展开）。
- **英语跟读题（`speaking`）**：支持示范朗读 + 浏览器语音识别（`SpeechRecognition`）小学生友好宽容判分（忽略大小写与标点，关键词命中率 ≥70% 即过关并逐词标绿/标红高亮，支持无限次重读）；非 HTTPS 或不支持语音识别的设备自动降级为 `MediaRecorder` 录音回放 + 自评过关。
- **三科/理科看图应用题**：内置 **21 套学科 SVG 示意图**（小学数学钟表/几何/分数/数轴/路线图、语文阅读写话场景、英语日常主题图，以及初中物理串联电路、生物植物细胞、化学实验装置、地理五带纬线、历史朝代时间轴），并支持家长上传本地配图（持久化在 `./data/uploads/`）或粘贴图片 URL，答题时可点击放大预览。

### 3. 家长「一键复制 AI 出题模板」+ 宽容智能导入
- 在「导入题库」或后台 `/admin` 中，家长选择年级、学科、题型（含看图/听力/跟读）与题量，点击 **「一键复制 AI 出题模板」**，即可直接粘贴给豆包 / DeepSeek / ChatGPT / Kimi / Claude 等 AI 助手生成高质量题目。
- **不强求特定 JSON 格式**：智能解析器可自动识别 **Markdown / 自然文本题单**（`1. ... A. ... B. ... 答案：... 解析：...`、`【听力原文】`、`【跟读句子】`、`【配图】`）、带 AI 寒暄文字或中文字段名的容错 JSON，以及标准 JSON / CSV；导入前先进入预览校对台，支持逐题补传本地图片/音频、调整 SVG 预设后一键入库。

### 4. 沉浸刷题工作室（`/quiz`）与自定义刷题（`/custom`）
- **沉浸刷题**：支持即时批改练与全卷模拟考、专注模式、键盘快捷键（`A–D`/`1–4`、`←`/`→`、`Enter`、`M` 折角、`S` 草稿纸、`P` 暂停）、离屏缓存方格演草纸、折角存疑标记与三档字号调节；交卷后显示红笔手批印章与 **「考点提示 + 一步步讲明白 + 生活小例子」** 三段式通俗解析。
- **自定义刷题**：聚合家长在后台上传的题目与公开题库，支持按关键词、年级、学科、难度、题型（含听力/跟读）与 48 个 K12 知识点标签筛选，支持按条件随机抽题或手动勾选组卷。

### 5. 成绩分析（`/records`）、红笔错题本（`/mistakes`）与家庭后台（`/admin`）
- **学情统计与双写存储**：展示累计练习题量、平均正确率、连续打卡天数、10 学科分科近 7 天趋势图与薄弱知识点诊断；后端同时写入 `exam_records` / `user_mistakes` 关系表与状态快照，并通过 `revision` 版本号防止多标签页覆盖。
- **红笔错题本**：错题自动归档与频次统计，支持隐藏答案自测、A4 错题单打印、一键错题重练与移出。
- **家庭后台与账号导出**：家长可录题/批导/管理题目、修改孩子昵称与年级、按需导出学习数据（JSON）或验证密码后自助注销账号；管理员可管理全站账号与公开/私有自定义题库。

---

## 账号体系与初始配置说明

本项目采用 **「强制先登录/注册 + 家长单入口家庭账号 + 隐私隔离」** 机制，**不内置任何硬编码演示账号或免密快捷入口**：

1. **教研管理员账号（`admin`，不可前端注册）**
   - 仅在数据库首次初始化时，根据环境变量 `ADMIN_USERNAME`（默认 `admin`）与 `ADMIN_PASSWORD` 自动创建。
   - 开启安全校验后（`docker-compose.yml` 已默认启用 `FORCE_SECURE_ADMIN=true`），**必须在 `.env` 中配置不少于 8 位且非默认弱口令的 `ADMIN_PASSWORD`**，否则服务将拒绝启动初始化。
   - 管理员拥有全站用户管理（启停账号、改角色、重置密码并强制吊销旧 Session）与全站自定义题库管理权限；出于家庭隐私保护，管理员列表仅统计其他家庭的练习次数与错题总数，**不可翻看其他家庭孩子的做题明细与错题内容**。
2. **家庭家长账号（`parent`，唯一注册入口）**
   - 打开网站未登录时展示门户页，点击 **「家长注册」** 即可自助创建家庭账号：填写家长用户名、密码（8–128 位）、孩子姓名与孩子年级（1–9 年级）。
   - 登录后孩子可直接在同设备刷题、看成绩与错题本；家长也可进入 `/admin` 管理自己上传的题目（可选全站公开或仅自己家庭可见）并修改孩子姓名/年级。
3. **可选 4 位 PIN 防误触锁（默认关闭）**
   - 新注册家庭账号默认关闭 PIN 锁；家长可在「家长设置」按需开启并设置 4 位 PIN（服务端 `scrypt` 加盐哈希存储）。开启后，进入 `/admin` 或修改年级/每日目标需先输 PIN 解锁，避免孩子同设备误点。

---

## 技术栈与项目结构

- **前端**：React 19 + TypeScript + Vite 6 + Tailwind CSS + React Router 7 + Lucide Icons
- **后端**：Node.js 24 原生内置模块（`node:http` + `node:sqlite` + `node:crypto`），无 C++ 原生编译依赖
- **质量保障**：GitHub Actions CI、ESLint（Flat Config）、Vitest 单元测试、题库结构校验与 API 集成测试
- **容器部署**：Docker 多阶段构建（`node:24-alpine`，非 root `USER node` 运行） + `docker-compose.yml`

```text
cyber-study/
├── .github/workflows/ci.yml   # 自动执行 typecheck / lint / vitest / test:data / test:api / build
├── docs/                      # 设计方案与备份、托管、打印说明文档
├── public/                    # favicon、404 回退页与家庭隐私说明 (privacy.html)
├── scripts/
│   ├── sync-freepep.mjs       # 从 siknet/FreePEP 同步最新教材目录与书号索引
│   ├── check-data.mjs         # 全量校验 50 个题库包、580 单元、48 知识点与 21 套 SVG 预设
│   └── test-api.mjs           # 后端鉴权、注册同步、媒体上传与旧库无损迁移集成测试
├── server/
│   ├── auth.mjs               # 异步 scrypt 密码哈希、Bearer & HttpOnly Cookie Session 鉴权
│   ├── db.mjs                 # SQLite 建表与旧库无损迁移
│   ├── security.mjs           # 强口令检查、PIN 哈希与 CSP 安全响应头
│   ├── userRecords.mjs        # exam_records / user_mistakes 双写与 revision 并发校验
│   ├── routes/apiRouter.mjs   # REST API 路由、媒体上传/分发与 dist/ 静态资源托管
│   └── index.mjs              # HTTP 服务入口与优雅退出
├── src/
│   ├── api/client.ts          # API 封装与 401/403 统一失效清理
│   ├── components/            # 答题 / 听力 / 跟读 / SVG 看图 / 智能导入 / 后台管理组件
│   ├── data/
│   │   ├── packs/             # 50 个分年级分学科按需懒加载 JSON 题库（8,155 题）
│   │   ├── freepepCatalog.json # 99 册人教社教材元数据索引
│   │   ├── textbookTree.json  # 1–9 年级 580 单元同步教材树
│   │   ├── taxonomy.json      # 48 个 K12 知识点标签映射表
│   │   ├── svgPresets.ts      # 21 套小初学科 SVG 示意图库
│   │   └── aiPromptTemplates.ts # 家长一键复制 AI 出题提示词生成器
│   ├── hooks/                 # useStudyStore（含 studyStore 子模块）与弹窗无障碍 Hook
│   ├── utils/                 # smartParse 智能解析模块、answer 归一化与单元测试
│   └── pages/                 # 同步出题 / 自定义刷题 / 沉浸刷题 / 成绩 / 错题本 / 后台管理
├── Dockerfile                 # 多阶段构建文件（非 root 运行）
├── docker-compose.yml         # Docker Compose 编排文件
├── .env.example               # 生产环境变量模板
└── DEPLOY_DOCKER.md           # 详细中文 Docker 部署与运维指南
```

---

## 快速开始

### 方式一：服务器 Docker 一键部署（推荐）

无需任何 GitHub 私有密钥，公开仓库直接拉取部署：

```bash
# 1. 克隆仓库并进入目录
git clone https://github.com/Isaac-Lam/cyber-study.git
cd cyber-study

# 2. 复制环境变量模板并修改强密码 ADMIN_PASSWORD
cp .env.example .env
nano .env

# 3. 创建宿主机持久化目录并授权给容器内 node 用户（UID 1000）
mkdir -p ./data/uploads
sudo chown -R 1000:1000 ./data

# 4. 构建镜像并后台启动
docker compose --env-file .env up -d --build
```

启动后访问：`http://你的服务器IP:3001`（健康检查：`GET /api/health`）。  
完整的防火墙放行、Nginx / Caddy HTTPS 配置、数据备份恢复与排错指南请阅读 **[DEPLOY_DOCKER.md](./DEPLOY_DOCKER.md)**。

### 方式二：本地前后端开发联调（需要 Node.js 24+）

```bash
npm install
# 开发联调需设置管理员密码环境变量（如 PowerShell：$env:ADMIN_PASSWORD="MyDevAdmin#2026"）
npm run dev:full
```

- 前端开发地址：`http://localhost:5173`（已代理 `/api` 至 `127.0.0.1:3001`）
- 后端服务地址：`http://localhost:3001`

### 常用开发与测试命令

```bash
npm run typecheck   # TypeScript 严格类型检查
npm run lint        # ESLint 代码静态检查
npm test            # Vitest 单元测试
npm run test:data   # 全量校验 1–9 年级 50 个题库包与教材树
npm run test:api    # 运行后端全套集成与旧库迁移测试
npm run build       # 构建生产静态资源至 dist/
npm run server      # 启动生产 Node 后端服务
```
