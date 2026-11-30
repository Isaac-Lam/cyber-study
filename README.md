# Cyber智学 // GZ-STUDY

面向中国小学 1–6 年级与初中 7–9 年级学生的同步教材智能出题与沉浸式刷题平台，采用 **「实体纸质练习册 + 日系文具美学」** 视觉体系（米白练习纸网格底纹、黑板松绿主色、教师红笔批改印章、荧光笔高亮、宋体标题与等宽数字计时）。

内置基于 **Node 24 原生 `node:sqlite`** 的完整前后端与 **Docker 一键部署方案**（零外部数据库依赖、零 C++ 原生编译）。仓库里的 `vercel.json` **仅用于静态 UI 预览**，完整登录/同步/媒体能力见 **[docs/HOSTING.md](./docs/HOSTING.md)**。

> 详细保姆级服务器部署手册（含私有仓库拉取、权限配置、Nginx/Caddy HTTPS、数据备份与常见排错）请直接阅读：**[DEPLOY_DOCKER.md](./DEPLOY_DOCKER.md)**。备份演练摘要：**[docs/BACKUP_AND_RESTORE.md](./docs/BACKUP_AND_RESTORE.md)**。

---

## 核心功能模块

1. **同步出题（`/`）**
   - 教材目录全面对齐 **`siknet/FreePEP`** 人教社官方电子教材结构（`小学 / 初中 → 1–9 年级 → 10 大学科 → 统编/人教版 → 上/下册 → 单元章节`），支持直达官方在线电子课本（`https://book.pep.com.cn/{bookId}/`）。
   - 覆盖 **10 大学科**：
     - **小学（1–6 年级）**：语文（统编/人教版）、数学（人教版）、英语（3–6 年级人教版 PEP，含听力与跟读）、道德与法治（统编/人教版）、科学（人教版）
     - **初中（7–9 年级）**：语文、数学、英语（人教版 Go for it!）、道德与法治、历史（7–9 年级）、地理 & 生物学（7–8 年级）、物理（8–9 年级）、化学（9 年级）
   - 支持 **单选 / 判断 / 填空 / 英语听力 / 英语跟读** 5 类题型、三档难度（基础巩固 / 同步提升 / 培优拓展）、5/10/20 题量、即时批改练/全卷模拟考，以及 **A4 纸质版直接打印**（自动附带配图、SVG 示意图与解析版听力原文/跟读打分格）。

2. **英语听力题、跟读题 & 全学科看图题**
   - **英语听力题（`listening`）**：支持上传真实 MP3/M4A/WAV 音频；未上传音频时自动调用浏览器 `Web Speech API` 英文朗读听力原文，支持 `0.75x / 1.0x` 倍速切换、重听次数统计与可折叠听力原文。
   - **英语跟读题（`speaking`）**：支持听示范读音 + 浏览器语音识别（`SpeechRecognition`）友好宽容判分（忽略大小写与标点，关键词命中率 ≥70% 即过关并逐词标绿/标红高亮，支持无限次重读）；不支持语音识别的设备自动降级为录音回放与家长/学生自评过关。
   - **全学科看图题 / 图文应用题**：内置 **21 套学科 SVG 示意图库**（数学钟表/长方形/正方形/分数/数轴/路线/三角形、语文公园/古诗小舟/阅览室/丰收场景、英语天气/水果篮/动物园/教室课桌、初中物理串联电路/生物植物细胞/化学实验装置/地理五带经纬/历史朝代时间轴），并支持家长上传本地图片（存入 Docker 持久化卷 `./data/uploads/`）或粘贴图片 URL，答题时可点击放大查看。

3. **家长「一键复制 AI 出题模板」+ 宽容智能导入**
   - 在顶部「导入题库」或后台 `/admin` 中，家长按学科、年级、题型（含看图/听力/跟读）与题量 **一键复制 AI 出题提示词**，直接发给豆包 / DeepSeek / ChatGPT / Kimi / Claude 即可生成题目。
   - **无需手写固定 JSON 格式**：智能解析器自动兼容 **Markdown / 自然文本题单**（`1. ... A. ... 答案：... 解析：...`、`【听力原文】`、`【跟读句子】`、`【配图】`）、带 AI 寒暄文字或中文字段名的容错 JSON，以及标准 JSON / CSV；导入前支持可视化预览、逐题补传本地图片/MP3 与剔除异常项后再一键入库。

4. **自定义刷题（`/custom`）**
   - 聚合家长/管理员在后台录入的题目与本地导入题目，支持按关键词、学科、年级、难度、题型（含听力/跟读）与 K12 知识点标签（`knowledgeTag`）筛选，支持随机抽题或手动勾选指定题目组卷。

5. **沉浸刷题工作室（`/quiz`）**
   - 支持 **「即时批改练」** 与 **「全卷模拟考」**，内置专注模式、键盘快捷键（`A–D`/`1–4`、`←`/`→`、`Enter`、`M` 折角、`S` 草稿纸、`P` 暂停）、增量缓存方格草稿板、折角存疑标记与三档字号调节。
   - 交卷后展示教师红笔手批得分印章与 **「考点提示 + 一步步讲明白 + 生活小例子」** 三段式通俗解析。

6. **成绩记录、红笔错题本与后台管理（`/records`、`/mistakes`、`/admin`）**
   - 支持近 7 天正确率趋势、29 个 K12 知识点薄弱诊断、错题自动归档与隐藏答案自测/重练/A4 错题单打印。
   - 支持新用户注册（学生 / 家长）、`scrypt` 异步加盐哈希登录、多端云端数据同步、多媒体题库管理、用户启停/改角色/重置密码，以及右上角 **4 位 PIN 家长锁**（默认 PIN：`1234`）。

---

## 技术栈与目录结构

- **前端**：React 19 + TypeScript + Vite 6 + Tailwind CSS + React Router 7 + Lucide Icons
- **后端**：Node.js 24 原生内置模块（`node:http` + `node:sqlite` + `node:crypto`），无外部数据库服务依赖
- **部署**：Docker 多阶段构建（`node:24-alpine`，非 root `USER node` 运行） + `docker-compose.yml` 卷持久化

```text
cyber-study/
├── docs/plans/             # 功能设计与架构文档
├── public/                 # 站点图标、SPA 路由回退配置
├── scripts/
│   ├── check-data.mjs      # 题库结构、知识点与 SVG 预设全量校验脚本
│   └── test-api.mjs        # 后端鉴权、同步、媒体上传与题库 CRUD 集成测试
├── server/
│   ├── auth.mjs            # 异步 scrypt 密码哈希与 Session 鉴权
│   ├── db.mjs              # SQLite 建表、增量列迁移与初始数据初始化
│   └── index.mjs           # REST API、图片/音频上传托管与 dist/ 静态服务
├── src/
│   ├── api/client.ts       # 前端 API 封装（含 401/403 统一失效清理与媒体上传）
│   ├── components/         # 答题/听力/跟读/SVG 看图/导入/后台管理组件
│   ├── data/
│   │   ├── packs/          # 分年级（1–9 年级）分学科按需懒加载 JSON 题库
│   │   ├── svgPresets.ts   # 21 套内置中小学学科 SVG 示意图库
│   │   ├── aiPromptTemplates.ts # 家长一键复制 AI 出题提示词生成器
│   │   ├── textbookTree.json    # 261 单元树形教材目录
│   │   └── taxonomy.json        # 29 个 K12 知识点标签映射表
│   ├── hooks/useStudyStore.ts   # 云端同步 + localStorage 离线降级状态管理
│   ├── utils/smartQuestionParser.ts # 自然文本 / Markdown / 容错 JSON / CSV 智能解析器
│   └── pages/              # 同步出题 / 自定义刷题 / 沉浸刷题 / 成绩 / 错题本 / 后台管理
├── Dockerfile              # 多阶段 Docker 构建文件（非 root 运行）
├── docker-compose.yml      # Docker Compose 一键编排配置
├── .env.example            # 生产环境变量模板
└── DEPLOY_DOCKER.md        # 保姆级中文 Docker 部署与运维指南
```

---

## 默认初始账号说明

| 角色 | 用户名 | 默认密码 | 生效环境与说明 |
| --- | --- | --- | --- |
| 教研管理员 (`admin`) | `admin`（或 `ADMIN_USERNAME`） | **仅 `.env` 中的 `ADMIN_PASSWORD`（必填，≥8 位，禁止文档默认口令）** | 首次初始化数据库时自动创建；未设置强密码时生产/Compose 会拒绝启动 |
| 示范学生 (`student`) | `xiaoman` | `123456` | 仅本地开发或 `.env` 设置 `SEED_DEMO_USERS=true` 时创建 |
| 示范家长 (`parent`) | `parent_lin` | `123456` | 仅本地开发或 `.env` 设置 `SEED_DEMO_USERS=true` 时创建 |

---

## 快速开始

### 方式一：服务器 Docker 一键部署（推荐）

```bash
# 1. 拉取代码并进入项目目录
git clone https://github.com/Isaac-Lam/cyber-study.git
cd cyber-study

# 2. 复制环境变量并修改管理员密码
cp .env.example .env
nano .env

# 3. 创建持久化目录并授权给容器内 node 用户（UID 1000）
mkdir -p ./data/uploads
sudo chown -R 1000:1000 ./data

# 4. 构建镜像并后台启动
docker compose --env-file .env up -d --build
```

启动后访问：`http://你的服务器IP:3001`（健康检查：`GET /api/health`）。  
完整的私有仓库拉取、防火墙放行、Nginx/Caddy HTTPS 配置（英语跟读麦克风必需）、备份恢复与故障排查请查看 **[DEPLOY_DOCKER.md](./DEPLOY_DOCKER.md)**。

### 方式二：本地前后端开发联调（需要 Node.js 24+）

```bash
npm install
npm run dev:full
```

- 前端开发地址：`http://localhost:5173`（自动将 `/api` 代理到 `127.0.0.1:3001`）
- 后端服务地址：`http://localhost:3001`

### 常用命令

```bash
npm run typecheck   # TypeScript 类型检查
npm run lint        # ESLint（前端）
npm run test        # Vitest 单元测试
npm run build       # 构建前端静态产物至 dist/
npm run server      # 启动 Node 后端（需已设置 ADMIN_PASSWORD；同时托管 dist/ 与 /api/*）
npm run dev:full    # 同时启动前后端本地开发服务
npm run test:data   # 校验全部 18 个题库包、教材目录与知识点映射（含质量 WARN）
npm run test:api    # 运行后端全套 API 冒烟、鉴权与媒体上传回归测试
```

本地首次启动后端示例：

```bash
export ADMIN_PASSWORD='ReplaceWithYourOwnStrongPass#2026'
npm run server
```

