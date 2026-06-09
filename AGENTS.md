# AGENTS.md

## 项目概览

ResumeAI - AI 简历优化与模拟招聘流程助手。用户可粘贴简历或上传文件，AI 流式输出优化结果；支持完整招聘流程模拟（简历筛选→HR初面→群面→终面）；AI 语音模拟面试，实时语音交互；面试记录自动保存至 Supabase，支持查看历史和评分详情；大厂招聘信息浏览，简历适配度与投递成功率评估。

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
│   ├── data/
│   │   └── jobs.ts         # 大厂招聘数据（字节/腾讯/阿里等12个岗位）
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
│   │   │   ├── match-assessment/ # 适配度评估 API（SSE 流式）
│   │   │   │   └── route.ts
│   │   │   ├── recruitment/    # 招聘流程 API
│   │   │   │   └── screen/     # 简历筛选 API
│   │   │   │       └── route.ts
│   │   │   └── interview-records/  # 面试记录 CRUD API
│   │   │       ├── route.ts         # GET 列表 / POST 创建
│   │   │       └── [id]/
│   │   │           └── route.ts     # GET 详情 / DELETE 删除
│   │   ├── interview/      # AI 面试页面
│   │   │   └── page.tsx
│   │   ├── recruitment/    # 招聘流程模拟页面
│   │   │   └── page.tsx
│   │   ├── history/        # 面试历史列表页面
│   │   │   └── page.tsx
│   │   ├── history/[id]/   # 面试详情页面
│   │   │   └── page.tsx
│   │   ├── jobs/           # 大厂招聘列表页面
│   │   │   └── page.tsx
│   │   ├── jobs/[id]/      # 职位详情与适配度评估页面
│   │   │   └── page.tsx
│   │   ├── globals.css     # 全局样式（琥珀金暖色调主题）
│   │   ├── layout.tsx      # 根布局
│   │   └── page.tsx        # 主页面（分栏布局：输入+结果）
│   ├── ws-handlers/
│   │   ├── interview.ts    # 面试 WebSocket 处理器
│   │   └── recruitment.ts  # 招聘流程 WebSocket 处理器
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
- 注册两个 WS 端点：`/ws/interview`（独立面试）、`/ws/recruitment`（招聘流程）
- 开发环境通过 `npx tsx watch` 启动，生产环境通过 `tsup` 编译为 CJS

### API 路由 `/api/optimize`

- POST 方法，接收 `{ resume: string, targetPosition?: string, isImage?: boolean, imageDataUri?: string }`
- 返回 SSE 流（`text/event-stream`），逐块输出优化结果
- 使用 `coze-coding-dev-sdk` 的 `LLMClient.stream()` 方法
- 图片模式使用视觉模型 `doubao-seed-2-0-pro-260215` 提取文字后再优化
- 结果包含鼓励与肯定、简历评分、优化后简历、核心优化建议、关键词优化、打气寄语

### API 路由 `/api/parse-resume`

- POST 方法，接收 multipart/form-data 文件上传
- 支持 PDF（pdfjs-dist）、Word（mammoth）、图片（png/jpg/jpeg/webp）
- 图片类型返回 base64 数据供视觉模型识别

### API 路由 `/api/match-assessment`

- POST 方法，接收 `{ resume: string, job: JobPost }`
- 返回 SSE 流式评估结果
- 评估内容：亮点肯定、适配度评估（技能/经验/学历/软技能四维度）、投递成功率评估、提升建议、鼓励寄语

### API 路由 `/api/recruitment/screen`

- POST 方法，接收 `{ resume: string, job?: { company, position, requirements, experience, education } }`
- 两阶段筛选：第一阶段检查基本匹配度（学历/经验/方向），第二阶段深度评估（5维度打分）
- 返回筛选结果：是否通过、评分详情、优劣势分析、改进建议、通过概率

### API 路由 `/api/interview-records`

- GET：获取面试历史列表（按时间倒序，最新20条）
- POST：创建面试记录，字段包括简历文本、目标职位、评分、评估摘要、优势/改进/技巧、对话消息、问题数、时长
- `/api/interview-records/[id]` GET：获取面试详情（含完整对话记录）
- `/api/interview-records/[id]` DELETE：删除面试记录

### WebSocket 面试 `/ws/interview`

- 消息格式：`{ type: string, payload: unknown }`
- 流程：start → question → audio(用户语音) → processing → question → ... → complete → feedback
- ASR：用户语音 base64 → `ASRClient.recognize()` → 文字
- LLM：`LLMClient.invoke()` 生成面试问题（HR 场景话术）
- TTS：`TTSClient.synthesize()` 将 AI 回复转为语音（支持4种音色选择）
- 无简历模式：使用引导式话术，先让候选人自我介绍
- 面试结束后生成评估反馈，自动保存到 Supabase

### WebSocket 招聘流程 `/ws/recruitment`

- 消息格式与 `/ws/interview` 一致
- 支持4个阶段：`screening`（已由API处理）、`hr_interview`、`group_interview`、`final_interview`
- **HR初面**：5轮 HR 行为面试（求职动机/团队协作/压力应对等），温和专业风格
- **群面**：3个虚拟候选人+1个面试官，无领导小组讨论场景，6轮交互
  - 面试官提出讨论话题，3个候选人依次发言，用户穿插发言
  - 考察协作力、领导力、表达能力
- **终面**：4轮总监级深度面试，犀利风格
  - 追问细节、质疑观点、压力测试、战略思维考察
  - 使用 `professional_male` 音色（沉稳但犀利）
- 每阶段结束生成评估反馈和评分

### 大厂招聘数据 `src/data/jobs.ts`

- 包含12个岗位：字节跳动(3)、腾讯(2)、阿里巴巴(2)、美团、小米、拼多多、百度、华为
- 涵盖前端、后端、AI、产品、数据、嵌入式等方向
- 每个岗位包含完整的职责、要求（分维度）、福利待遇
- 支持公司筛选、类型筛选、关键词搜索

### 数据库表 `interview_records`

- 使用 Drizzle ORM + Supabase
- 字段：id(uuid), resume_text, target_position, score, summary, strengths, improvements, tips, messages(jsonb), question_count, duration_seconds, status, created_at
- RLS 已启用，使用 service_role_key 访问

### 前端页面

- 主页：分栏布局，左栏输入、右栏结果，顶部导航含 AI 面试、历史、大厂招聘、招聘流程入口
- 面试页：电话风格 UI，聊天气泡布局，按住说话录音，音色选择
- 招聘流程页：4步骤流程导航（简历筛选→HR初面→群面→终面），逐步推进
- 招聘列表页：公司/类型筛选，搜索，卡片式展示
- 招聘详情页：岗位信息 + 简历适配度评估（SSE 流式）
- 历史列表页：卡片式展示，显示职位/评分/日期，支持删除
- 历史详情页：完整面试回顾，评分雷达图，评估报告，对话记录，音频回放

### 设计风格

- 琥珀金暖色调主题（详见 DESIGN.md）
- 分栏布局：左栏输入、右栏结果
- 面试页：电话风格 UI，聊天气泡布局
- 招聘流程：步骤导航，卡片式结果展示
- 无深色模式

## 编码规范

- 严格 TypeScript，禁止隐式 any
- React 组件使用函数式组件 + Hooks
- shadcn/ui 组件优先，不在 UI 目录外创建重复组件
- 使用 'use client' 处理客户端状态和副作用
- pnpm 作为唯一包管理器

## 已知问题与优化方向

### 性能
- 招聘流程页 `/recruitment` 是单文件大组件（约700行），应拆分为子组件
- 面试页 `/interview` 同样是大型单文件（约500行），建议拆分聊天区/控制区/结果区
- WS 重连逻辑在 `ws-client.ts` 中，断线后用户体验可优化（增加重连提示UI）

### 体验
- 群面阶段当前用户发言是按住说话，无法打字输入，可增加文字输入选项
- 历史详情页的雷达图用 CSS 手写实现，可用 recharts 等图表库替代更美观
- 移动端适配不完善，招聘流程页在窄屏下布局会错位
- 面试结束后的反馈报告可以导出为 PDF

### 功能
- 招聘流程的筛选结果仅存内存，刷新即丢失，可存入 Supabase
- 面试记录仅保存独立面试，招聘流程的面试记录未单独保存
- 大厂招聘数据是静态数据，可接入真实招聘 API
- 缺少用户登录体系，当前面试记录无用户关联
- 缺少简历模板库，用户可从模板开始编辑
