"use client";

import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type OptimizeStatus = "idle" | "loading" | "streaming" | "done" | "error";

export default function Home() {
  const [resume, setResume] = useState("");
  const [targetPosition, setTargetPosition] = useState("");
  const [result, setResult] = useState("");
  const [status, setStatus] = useState<OptimizeStatus>("idle");
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleOptimize = useCallback(async () => {
    if (!resume.trim()) return;

    setResult("");
    setStatus("loading");

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const response = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume: resume.trim(),
          targetPosition: targetPosition.trim() || undefined,
        }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        const errorData = (await response.json()) as { error?: string };
        throw new Error(errorData.error || "请求失败");
      }

      setStatus("streaming");

      const reader = response.body?.getReader();
      if (!reader) throw new Error("无法读取响应流");

      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);
            if (data === "[DONE]") {
              setStatus("done");
              return;
            }
            try {
              const parsed = JSON.parse(data) as {
                content?: string;
                error?: string;
              };
              if (parsed.error) {
                throw new Error(parsed.error);
              }
              if (parsed.content) {
                accumulated += parsed.content;
                setResult(accumulated);
              }
            } catch {
              // skip malformed lines
            }
          }
        }
      }

      setStatus("done");
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatus("idle");
        return;
      }
      const errorMessage =
        error instanceof Error ? error.message : "优化失败，请重试";
      setResult(`优化出错：${errorMessage}`);
      setStatus("error");
    }
  }, [resume, targetPosition]);

  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort();
    setStatus("idle");
  }, []);

  const handleClear = useCallback(() => {
    setResume("");
    setTargetPosition("");
    setResult("");
    setStatus("idle");
  }, []);

  const handleCopy = useCallback(async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
    } catch {
      // fallback
      const textarea = document.createElement("textarea");
      textarea.value = result;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
  }, [result]);

  const isLoading = status === "loading" || status === "streaming";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                <path d="M14 2v6h6" />
                <path d="M16 13H8" />
                <path d="M16 17H8" />
                <path d="M10 9H8" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-foreground">
                ResumeAI
              </h1>
              <p className="hidden text-xs text-muted-foreground sm:block">
                AI 简历优化助手
              </p>
            </div>
          </div>
          <Badge
            variant="secondary"
            className="gap-1.5 border border-primary/20 bg-primary/5 text-primary"
          >
            <span className="relative flex h-2 w-2">
              {isLoading && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              )}
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            {status === "idle" && "就绪"}
            {status === "loading" && "分析中"}
            {status === "streaming" && "生成中"}
            {status === "done" && "已完成"}
            {status === "error" && "出错"}
          </Badge>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Feature hints */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { icon: "🎯", title: "精准匹配", desc: "针对目标职位优化" },
            { icon: "📊", title: "专业评分", desc: "全方位简历诊断" },
            { icon: "✨", title: "智能重写", desc: "动作动词+量化成果" },
            { icon: "💡", title: "优化建议", desc: "逐条改进指导" },
          ].map((feature) => (
            <div
              key={feature.title}
              className="rounded-xl border border-border bg-card p-3 transition-shadow hover:shadow-sm"
            >
              <div className="mb-1 text-lg">{feature.icon}</div>
              <div className="text-sm font-medium text-foreground">
                {feature.title}
              </div>
              <div className="text-xs text-muted-foreground">
                {feature.desc}
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left: Input */}
          <div className="flex flex-col gap-4">
            <Card className="flex-1">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">简历内容</CardTitle>
                <CardDescription>
                  粘贴你的简历全文，AI 将为你深度优化
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <Textarea
                  placeholder="在此粘贴你的简历内容...&#10;&#10;示例：&#10;张三 | 前端开发工程师&#10;3年工作经验 | 北京&#10;&#10;工作经历：&#10;XX公司 - 前端开发 (2021-2024)&#10;- 负责公司官网的开发和维护&#10;- 参与了几个项目的开发&#10;&#10;教育背景：&#10;XX大学 - 计算机科学本科"
                  className="min-h-[320px] resize-y font-mono text-sm leading-relaxed"
                  value={resume}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setResume(e.target.value)
                  }
                />
                <div className="flex items-center gap-3">
                  <Input
                    placeholder="目标职位（可选，如：高级前端工程师）"
                    className="flex-1"
                    value={targetPosition}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setTargetPosition(e.target.value)
                    }
                    onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                      if (e.key === "Enter" && !isLoading && resume.trim()) {
                        handleOptimize();
                      }
                    }}
                  />
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="shrink-0 text-muted-foreground"
                          onClick={handleClear}
                          disabled={!resume && !result}
                        >
                          清空
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>清空所有内容</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <div className="flex gap-3">
                  <Button
                    className="flex-1"
                    onClick={handleOptimize}
                    disabled={!resume.trim() || isLoading}
                  >
                    {isLoading ? (
                      <>
                        <svg
                          className="mr-2 h-4 w-4 animate-spin"
                          viewBox="0 0 24 24"
                          fill="none"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                          />
                        </svg>
                        {status === "loading" ? "分析中..." : "生成中..."}
                      </>
                    ) : (
                      <>
                        <svg
                          className="mr-2 h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 3v18" />
                          <path d="m18 9-6-6-6 6" />
                        </svg>
                        开始优化
                      </>
                    )}
                  </Button>
                  {isLoading && (
                    <Button variant="outline" onClick={handleStop}>
                      停止
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right: Result */}
          <div className="flex flex-col">
            <Card className="flex-1">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">优化结果</CardTitle>
                    <CardDescription>
                      {status === "idle" && "优化结果将在此展示"}
                      {status === "loading" && "正在分析你的简历..."}
                      {status === "streaming" && "正在生成优化建议..."}
                      {status === "done" && "优化完成"}
                      {status === "error" && "优化过程中出现错误"}
                    </CardDescription>
                  </div>
                  {result && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={handleCopy}
                            className="shrink-0"
                          >
                            <svg
                              className="mr-1.5 h-3.5 w-3.5"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <rect
                                width="14"
                                height="14"
                                x="8"
                                y="8"
                                rx="2"
                                ry="2"
                              />
                              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                            </svg>
                            复制
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>复制优化结果到剪贴板</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
              </CardHeader>
              <Separator />
              <CardContent className="pt-4">
                {status === "idle" && !result && (
                  <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 text-center">
                    <div className="rounded-2xl bg-muted p-6">
                      <svg
                        className="h-12 w-12 text-muted-foreground"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                        <path d="M14 2v6h6" />
                        <path d="M16 13H8" />
                        <path d="M16 17H8" />
                        <path d="M10 9H8" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        等待输入
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        在左侧输入简历内容，点击「开始优化」
                      </p>
                    </div>
                  </div>
                )}

                {status === "loading" && !result && (
                  <div className="flex min-h-[400px] flex-col items-center justify-center gap-4">
                    <div className="relative">
                      <div className="h-16 w-16 animate-pulse rounded-2xl bg-primary/10" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                      </div>
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-medium text-foreground">
                        正在分析简历
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        AI 正在审阅你的简历，请稍候...
                      </p>
                    </div>
                  </div>
                )}

                {result && (
                  <div className="min-h-[400px] max-h-[calc(100vh-320px)] overflow-y-auto">
                    <div className="prose prose-sm max-w-none">
                      <MarkdownRenderer content={result} />
                    </div>
                    {status === "streaming" && (
                      <span className="inline-block h-4 w-0.5 animate-pulse bg-primary" />
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Footer tips */}
        <div className="mt-6 text-center text-xs text-muted-foreground">
          AI 生成内容仅供参考，建议结合实际情况调整
        </div>
      </main>
    </div>
  );
}

/** Simple Markdown renderer for streaming content */
function MarkdownRenderer({ content }: { content: string }) {
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Headings
    if (line.startsWith("## ")) {
      elements.push(
        <h2
          key={`h2-${i}`}
          className="mb-3 mt-5 border-b border-border pb-2 text-lg font-semibold text-foreground first:mt-0"
        >
          {line.slice(3)}
        </h2>
      );
      i++;
      continue;
    }

    if (line.startsWith("### ")) {
      elements.push(
        <h3
          key={`h3-${i}`}
          className="mb-2 mt-4 text-base font-semibold text-foreground"
        >
          {line.slice(4)}
        </h3>
      );
      i++;
      continue;
    }

    // List items
    if (line.startsWith("- ") || line.startsWith("* ")) {
      const listItems: React.ReactNode[] = [];
      while (
        i < lines.length &&
        (lines[i].startsWith("- ") || lines[i].startsWith("* "))
      ) {
        listItems.push(
          <li key={`li-${i}`} className="ml-4 list-disc text-foreground">
            <InlineMarkdown text={lines[i].slice(2)} />
          </li>
        );
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} className="mb-3 space-y-1.5">
          {listItems}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s/.test(line)) {
      const listItems: React.ReactNode[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        const text = lines[i].replace(/^\d+\.\s/, "");
        listItems.push(
          <li key={`oli-${i}`} className="ml-4 list-decimal text-foreground">
            <InlineMarkdown text={text} />
          </li>
        );
        i++;
      }
      elements.push(
        <ol key={`ol-${i}`} className="mb-3 space-y-1.5">
          {listItems}
        </ol>
      );
      continue;
    }

    // Empty line
    if (line.trim() === "") {
      elements.push(<div key={`br-${i}`} className="h-2" />);
      i++;
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={`p-${i}`} className="mb-2 leading-relaxed text-foreground">
        <InlineMarkdown text={line} />
      </p>
    );
    i++;
  }

  return <>{elements}</>;
}

/** Inline markdown: bold, italic, code */
function InlineMarkdown({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  // Process bold **text**
  const boldRegex = /\*\*(.+?)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = boldRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <span key={`t-${lastIndex}`}>{text.slice(lastIndex, match.index)}</span>
      );
    }
    parts.push(
      <strong key={`b-${match.index}`} className="font-semibold">
        {match[1]}
      </strong>
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push(<span key={`t-end`}>{text.slice(lastIndex)}</span>);
  }

  return <>{parts}</>;
}
