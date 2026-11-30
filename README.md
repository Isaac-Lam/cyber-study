# Cyber智学 // GZ-STUDY

面向广州小学 1–6 年级学生的同步教材智能出题与沉浸式刷题平台，采用 **「实体纸质练习册 + 日系文具美学」** 视觉体系（米白练习纸网格底纹、黑板松绿主色、教师红笔批改印章、荧光笔高亮、宋体标题与等宽数字计时）。

支持纯前端静态体验，也内置基于 **Node 24 原生 `node:sqlite`** 的完整前后端分离 + Docker 一键部署方案。

---

## 核心功能模块

1. **同步出题（`/`）**
   - 教材目录严格对齐 `TapXWorld/ChinaTextbook` 小学分级树形结构（`小学/ → 年级 → 学科 → 教材版本 → 上/下册 → 单元章节`）。
   - 默认内置广州小学主流教材版本与全册 261 个完整单元（内置题库 **2,088 题**）：
     - **语文**：统编/人教版（1–6 年级上下册）
     - **数学**：人教版（1–6 年级上下册）
     - **英语**：广州教科版（1–2 年级口语启蒙 + 3–6 年级同步教材）
   - 支持单选/判断/填空三类题型、三档难度（基础巩固 / 同步提升 / 培优拓展）、5/10/20 题量、即时批改练/全卷模拟考选择，以及 **A4 纸质版直接打印**。
2. **自定义刷题（`/custom`）**
   - 聚合家长/管理员在后台录入的题目与本地导入题目，支持按关键词、学科、年级、难度、题型与 K12 知识点标签（`knowledgeTag`）筛选。
   - 支持**按条件随机抽题**或**手动勾选指定题目组卷**，一键进入沉浸刷题。
3. **沉浸刷题工作室（`/quiz`）**
   - 支持 **「即时批改练」**（每题当场红笔/青印批改 + 连对计数 + 暂停计时）与 **「全卷模拟考」**（限时统一交卷）。
   - 内置 **专注模式**、全套键盘快捷键（`A–D`/`1–4`、`←`/`→`、`Enter`、`M` 折角、`S` 草稿纸、`P` 暂停）、**高分屏方格演草纸（草稿板）**、**折角存疑标记**、三档字号调节与中英文语音朗读（Web Speech API）。
   - 交卷后展示教师红笔手批得分印章与 **「考点提示 + 一步步讲明白 + 生活小例子」** 三段式通俗解析。
4. **成绩记录与知识点诊断（`/records`）**
   - 展示累计练习题量、平均正确率、连续打卡天数与近 7 天正确率趋势图（支持分学科筛选）。
   - 内置 **K12 薄弱知识点诊断表**（基于 `src/data/taxonomy.json` 29 个核心知识点标签自动归因），支持点击历史答卷回看原题与三步解析。
5. **红笔专属错题本（`/mistakes`）**
   - 答错题目自动归档并记录错答次数；支持按学科、薄弱知识点、教材单元与错题频次筛选，提供 **隐藏答案自测**、**A4 错题单打印**、一键错题重练与「我已掌握」移出。
6. **后台管理与家长控制（`/admin`）**
   - 支持新用户注册（学生 / 家长）与密码登录（`scrypt` 加盐哈希 + Bearer Session Token），所有成绩、错题、自定义题库与家长设置同步保存至服务端 SQLite。
   - 家长/管理员可在后台录入、编辑、删除、批量导入（JSON / CSV）自定义题目并控制全站公开或私有；管理员可管理全部注册用户、启停账号、调整角色与重置密码。
   - 同步保留右上角 **4 位 PIN 家长锁**（默认 PIN：`1234`），可锁定孩子默认年级、刷题难度与每日目标题量。

---

## 技术栈与目录结构

- **前端**：React 19 + TypeScript + Vite 6 + Tailwind CSS + React Router 7 + Lucide Icons
- **后端**：Node.js 24 原生内置模块（`node:http` + `node:sqlite` `DatabaseSync` + `node:crypto`），零 C++ 原生编译依赖
- **部署**：Docker 多阶段构建（`node:24-alpine`） + `docker-compose.yml` 持久化卷

```text
gz-study/
├── public/                 # 站点图标、SPA 路由回退配置 (_redirects / 404.html)
├── server/                 # Node 24 原生后端与 SQLite 数据库层
│   ├── auth.mjs            # scrypt 密码哈希与 Session 鉴权
│   ├── db.mjs              # SQLite 建表、初始账号与示范题库初始化
│   └── index.mjs           # REST API 服务与 dist/ 静态资源托管
├── src/
│   ├── api/client.ts       # 前端 API 请求封装
│   ├── components/         # 模块化文具风组件（quiz / custom / admin / 通用组件）
│   ├── data/
│   │   ├── packs/          # 18 个分年级分学科模块化 JSON 题库（2,088 题）
│   │   ├── textbookTree.json # 树形教材目录（261 单元，含 textbookPdfPath）
│   │   └── taxonomy.json   # K12 知识点标签映射表（29 个核心标签）
│   ├── hooks/useStudyStore.ts # 云端同步 + localStorage 离线降级状态管理
│   └── pages/              # Generator / CustomPractice / Quiz / Records / Mistakes / Admin
├── Dockerfile              # 多阶段 Docker 构建文件
├── docker-compose.yml      # 一键编排与 SQLite 卷持久化配置
├── DEPLOY_DOCKER.md        # 详细服务器 Docker 部署与运维指南
└── DESIGN.md               # 实体纸质练习册 + 日系文具美学设计规范
```

---

## 默认初始账号

首次启动后端并初始化 SQLite 数据库时，会自动生成以下演示/管理账号（**上线公网前请务必修改管理员密码**）：

| 角色 | 用户名 | 默认密码 | 说明 |
| --- | --- | --- | --- |
| 教研管理员 (`admin`) | `admin` | `GzStudy@2026` | 可通过 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 环境变量自定义；可管理全站题库与所有用户 |
| 示范学生 (`student`) | `xiaoman` | `123456` | 三年级「林小满」，内置示例练习记录与错题本 |
| 示范家长 (`parent`) | `parent_lin` | `123456` | 家长端账号，可在后台录题并同步家长控制设置 |

---

## 快速开始

### 1. 服务器 Docker 一键部署（推荐）

需要服务器安装 Docker 与 Docker Compose：

```bash
cp .env.example .env
# 编辑 .env 修改 ADMIN_PASSWORD 为强密码后启动：
docker compose --env-file .env up -d --build
```

启动后访问：`http://你的服务器IP:3001`（健康检查：`GET /api/health`）。详细运维、Nginx HTTPS 反向代理与数据备份请查看 **[DEPLOY_DOCKER.md](./DEPLOY_DOCKER.md)**。

### 2. 本地前后端联调（Node.js 24+）

```bash
npm install
npm run dev:full
```

- 前端开发地址：`http://localhost:5173`（已配置自动将 `/api` 代理至 `127.0.0.1:3001`）
- 后端服务地址：`http://localhost:3001`

### 3. 常用脚本

```bash
npm run typecheck   # TypeScript 严格类型检查
npm run build       # 构建前端静态产物至 dist/
npm run server      # 启动 Node 后端（同时托管 dist/ 与 /api/*）
npm run dev:full    # 同时启动前后端本地开发环境
```
