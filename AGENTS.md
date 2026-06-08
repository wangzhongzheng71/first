# AGENTS.md

## 项目概览

ResumeAI - AI 简历优化与模拟面试助手。用户可粘贴简历或上传文件，AI 流式输出优化结果；还支持 AI 语音模拟面试，实时语音交互；面试记录自动保存至 Supabase，支持查看历史和评分详情。

## 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **AI**: coze-coding-dev-sdk (LLM + TTS + ASR)
- **数据库**: Supabase (Drizzle ORM)
- **实时通信**: WebSocket (ws 库，自定义 server.ts)

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
├── src/
│   ├── server.ts           # 自定义服务器（HTTP + WS 共用 5000 端口）
│   ├── storage/
│   │   └── database/       # Supabase 数据库层
│   │       ├── supabase-client.ts  # Supabase 客户端初始化
│   │       └── shared/
│   │           └── schema.ts       # Drizzle 表结构定义
│   ├── app/
│   │   ├── api/
│   │   │   ├── optimize/       # 简历优化 API（SSE 流式）
│   │   │   │   └── route.ts
│   │   │   ├── parse-resume/   # 文件解析 API（PDF/Word/图片）
│   │   │   │   └── route.ts
│   │   │   └── interview-records/  # 面试记录 CRUD API
│   │   │       ├── route.ts         # GET 列表 / POST 创建
│   │   │       └── [id]/
│   │   │           └── route.ts     # GET 详情 / DELETE 删除
│   │   ├── interview/      # AI 面试页面
│   │   │   └── page.tsx
│   │   ├── history/        # 面试历史列表页面
│   │   │   └── page.tsx
│   │   ├── history/[id]/   # 面试详情页面
│   │   │   └── page.tsx
│   │   ├── globals.css     # 全局样式（琥珀金暖色调主题）
│   │   ├── layout.tsx      # 根布局
│   │   └── page.tsx        # 主页面（分栏布局：输入+结果）
│   ├── ws-handlers/
│   │   └── interview.ts    # 面试 WebSocket 处理器
│   ├── components/ui/      # shadcn/ui 组件库
│   ├── hooks/
│   └── lib/
│       └── ws-client.ts    # WebSocket 客户端工具
├── DESIGN.md               # 设计规范
└── package.json
```

## 构建与测试命令

- 开发：`pnpm dev` → `npx tsx watch src/server.ts`（端口 5000，HMR）
- 构建：`pnpm build` → Next.js build + tsup 编译 server.ts
- TypeScript 检查：`pnpm ts-check`
- Lint：`pnpm lint`
- 生产启动：`pnpm start` → `node dist/server.js`

## 关键实现说明

### 自定义服务器 `src/server.ts`

- HTTP 和 WebSocket 共用 5000 端口
- WS 路径统一在 `/ws/*` 下
- 开发环境通过 `npx tsx watch` 启动，生产环境通过 `tsup` 编译为 CJS

### API 路由 `/api/optimize`

- POST 方法，接收 `{ resume: string, targetPosition?: string, isImage?: boolean, imageDataUri?: string }`
- 返回 SSE 流（`text/event-stream`），逐块输出优化结果
- 使用 `coze-coding-dev-sdk` 的 `LLMClient.stream()` 方法
- 图片模式使用视觉模型 `doubao-seed-2-0-pro-260215` 提取文字后再优化

### API 路由 `/api/parse-resume`

- POST 方法，接收 multipart/form-data 文件上传
- 支持 PDF（pdfjs-dist）、Word（mammoth）、图片（png/jpg/jpeg/webp）
- 图片类型返回 base64 数据供视觉模型识别

### API 路由 `/api/interview-records`

- GET：获取面试历史列表（按时间倒序，最新20条）
- POST：创建面试记录，字段包括简历文本、目标职位、评分、评估摘要、优势/改进/技巧、对话消息、问题数、时长
- `/api/interview-records/[id]` GET：获取面试详情（含完整对话记录）
- `/api/interview-records/[id]` DELETE：删除面试记录

### WebSocket 面试 `/ws/interview`

- 消息格式：`{ type: string, payload: unknown }`
- 流程：start → question → audio(用户语音) → processing → question → ... → complete → feedback
- ASR：用户语音 base64 → `ASRClient.recognize()` → 文字
- LLM：`LLMClient.invoke()` 生成面试问题
- TTS：`TTSClient.synthesize()` 将 AI 回复转为语音
- 面试结束后生成评估反馈，自动保存到 Supabase

### 数据库表 `interview_records`

- 使用 Drizzle ORM + Supabase
- 字段：id(uuid), resume_text, target_position, score, summary, strengths, improvements, tips, messages(jsonb), question_count, duration_seconds, status, created_at
- RLS 已启用，使用 service_role_key 访问

### 前端页面

- 主页：分栏布局，左栏输入、右栏结果，顶部导航含 AI 面试和历史入口
- 面试页：电话风格 UI，聊天气泡布局，按住说话录音
- 历史列表页：卡片式展示，显示职位/评分/日期，支持删除
- 历史详情页：完整面试回顾，评分雷达图，评估报告，对话记录，音频回放

### 设计风格

- 琥珀金暖色调主题（详见 DESIGN.md）
- 分栏布局：左栏输入、右栏结果
- 面试页：电话风格 UI，聊天气泡布局
- 无深色模式

## 编码规范

- 严格 TypeScript，禁止隐式 any
- React 组件使用函数式组件 + Hooks
- shadcn/ui 组件优先，不在 UI 目录外创建重复组件
- 使用 'use client' 处理客户端状态和副作用
- pnpm 作为唯一包管理器
