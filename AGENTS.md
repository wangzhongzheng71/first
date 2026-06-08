# AGENTS.md

## 项目概览

ResumeAI - AI 简历优化助手。用户粘贴简历内容和目标职位，AI 流式输出优化后的简历、评分及建议。

## 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **AI**: coze-coding-dev-sdk (LLM 流式调用)

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
├── src/
│   ├── app/
│   │   ├── api/optimize/   # 简历优化 API（SSE 流式）
│   │   │   └── route.ts
│   │   ├── globals.css     # 全局样式（琥珀金暖色调主题）
│   │   ├── layout.tsx      # 根布局
│   │   └── page.tsx        # 主页面（分栏布局：输入+结果）
│   ├── components/ui/      # shadcn/ui 组件库
│   ├── hooks/
│   └── lib/
├── DESIGN.md               # 设计规范
└── package.json
```

## 构建与测试命令

- 开发：`pnpm dev`（端口 5000，HMR）
- 构建：`pnpm build`
- TypeScript 检查：`pnpm ts-check`
- Lint：`pnpm lint`
- 生产启动：`pnpm start`

## 关键实现说明

### API 路由 `/api/optimize`

- POST 方法，接收 `{ resume: string, targetPosition?: string }`
- 返回 SSE 流（`text/event-stream`），逐块输出优化结果
- 使用 `coze-coding-dev-sdk` 的 `LLMClient.stream()` 方法
- 模型：`doubao-seed-2-0-lite-260215`
- 必须通过 `HeaderUtils.extractForwardHeaders` 转发请求头

### 前端流式消费

- 使用 `fetch` + `body.getReader()` 读取 SSE 流
- 逐块解析 `data: {content: "..."}` 格式
- 打字机效果实时渲染，支持中断（AbortController）

### 设计风格

- 琥珀金暖色调主题（详见 DESIGN.md）
- 分栏布局：左栏输入、右栏结果
- 无深色模式

## 编码规范

- 严格 TypeScript，禁止隐式 any
- React 组件使用函数式组件 + Hooks
- shadcn/ui 组件优先，不在 UI 目录外创建重复组件
- 使用 'use client' 处理客户端状态和副作用
- pnpm 作为唯一包管理器
