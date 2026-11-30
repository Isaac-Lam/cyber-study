# Cyber智学 // GZ-STUDY 多媒体题型与宽容智能导入设计方案

日期：2026-11-30  
状态：已获用户确认，进入实现阶段

## 1. 目标范围
1. **英语新增两大题型**：
   - `listening`（听力题）：支持上传真实 MP3/M4A/WAV 音频，未上传音频时自动降级使用 `Web Speech API` (`en-US`) 朗读 `listeningText`；支持 `0.75x / 1.0x` 语速切换、重听计数、可折叠听力原文；作答形式支持单选或填空。
   - `speaking`（跟读题）：展示标准英文句 `speakingTarget`、可选 `speakingPhonetic` 及示范朗读；支持浏览器 `SpeechRecognition` 实时识别与小学生友好宽容判分（忽略大小写/标点，关键词命中率 ≥70% 即过关，逐词绿/红高亮，无限次重读）；不支持语音识别时自动降级为 `MediaRecorder` 录音回放 + 家长/学生自评过关。
2. **语数英三科看图题 / 图文应用题**：
   - 任意题型支持附加 `imageUrl`（本地上传或外链 URL）、`imageCaption` 或 `svgPreset`（内置学科 SVG 示意图 ID）。
   - 后端提供 `POST /api/media/upload`（仅 `parent` / `admin`，JSON base64 上传，图片 ≤5MB、音频 ≤10MB，存于 Docker 卷 `./data/uploads/`）与 `GET /api/media/:filename`。
3. **宽容智能导入 + 家长「一键复制 AI 出题模板」**：
   - 家长可按学科/年级/题型/题量一键复制适配任意 Agent（豆包、DeepSeek、ChatGPT、Claude 等）的出题提示词模板。
   - 宽容解析器支持 Markdown/自然文本题单、带寒暄或中文字段名的容错 JSON，以及原有标准 JSON/CSV；导入前提供可视化预览列表，支持单题补传图片/音频与删除后一键入库。
4. **精选示范题库 & A4 打印适配**：
   - 跨 1–6 年级补充约 42–48 道示范题（英语听力/跟读 + 语数英 SVG 看图题），同步纳入 `scripts/check-data.mjs` 与 `scripts/test-api.mjs`。
   - A4 打印渲染题目配图/SVG，听力题在解析/错题单附听力原文，跟读题附跟读句与家长打分格。

## 2. 共享数据契约

### QuestionType & 可选媒体字段
```ts
export type QuestionType = 'single' | 'boolean' | 'fill' | 'listening' | 'speaking';

// Optional fields on Question & CustomQuestion:
imageUrl?: string;
imageCaption?: string;
svgPreset?: string;
audioUrl?: string;
listeningText?: string;
speakingTarget?: string;
speakingPhonetic?: string;
```

### 后端 SQLite `custom_questions` 新增列（增量 ALTER TABLE）
- `image_url TEXT`
- `image_caption TEXT`
- `svg_preset TEXT`
- `audio_url TEXT`
- `listening_text TEXT`
- `speaking_target TEXT`
- `speaking_phonetic TEXT`

### 后端媒体上传契约
- `POST /api/media/upload` (Bearer token, role in `['parent', 'admin']`)
  - Request JSON: `{ filename: string, mimeType: string, dataBase64: string }`
  - Response 201 JSON: `{ url: "/api/media/<safeName>", kind: "image" | "audio", size: number, filename: string }`
- `GET /api/media/:filename`
  - Streams file from `path.join(path.dirname(DB_PATH), 'uploads')` with strict filename regex `^[a-zA-Z0-9._-]+$`.

### 内置 SVG 示意图预设 ID（16 个）
- 数学：`math-clock-3-15`, `math-clock-8-30`, `math-rect-8x5`, `math-square-6`, `math-fraction-3-4`, `math-numberline-0-10`, `math-route-school`, `math-triangle-angle`
- 语文：`cn-spring-park`, `cn-poem-boat`, `cn-library-read`, `cn-autumn-harvest`
- 英语：`en-weather-sunny`, `en-fruit-basket`, `en-zoo-animals`, `en-classroom-desk`
