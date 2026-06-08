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

interface ParsedFile {
  text: string;
  isImage: boolean;
  imageDataUri?: string;
  fileName: string;
}

const ACCEPTED_EXTENSIONS = ".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.gif";

function getFileIcon(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "📄";
  if (ext === "doc" || ext === "docx") return "📝";
  return "🖼️";
}

export default function Home() {
  const [resume, setResume] = useState("");
  const [targetPosition, setTargetPosition] = useState("");
  const [result, setResult] = useState("");
  const [status, setStatus] = useState<OptimizeStatus>("idle");
  const [parsedFile, setParsedFile] = useState<ParsedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = useCallback(async (file: File) => {
    setUploading(true);
    setUploadError("");
    setParsedFile(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/parse-resume", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json()) as {
        text?: string;
        isImage?: boolean;
        imageDataUri?: string;
        fileName?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || "文件解析失败");
      }

      const parsed: ParsedFile = {
        text: data.text || "",
        isImage: data.isImage || false,
        imageDataUri: data.imageDataUri,
        fileName: data.fileName || file.name,
      };

      setParsedFile(parsed);
      if (parsed.text) {
        setResume(parsed.text);
      }
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "文件上传失败");
    } finally {
      setUploading(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      const files = e.dataTransfer.files;
      if (files.length > 0) handleFileUpload(files[0]);
    },
    [handleFileUpload]
  );

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files && files.length > 0) handleFileUpload(files[0]);
      e.target.value = "";
    },
    [handleFileUpload]
  );

  const handleOptimize = useCallback(async () => {
    const hasContent = resume.trim() || (parsedFile?.isImage && parsedFile?.imageDataUri);
    if (!hasContent) return;

    setResult("");
    setStatus("loading");

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const body: Record<string, unknown> = {
        targetPosition: targetPosition.trim() || undefined,
      };

      if (parsedFile?.isImage && parsedFile.imageDataUri) {
        body.isImage = true;
        body.imageDataUri = parsedFile.imageDataUri;
        body.resume = resume.trim();
      } else {
        body.resume = resume.trim();
        body.isImage = false;
      }

      const response = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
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
              const parsed = JSON.parse(data) as { content?: string; error?: string };
              if (parsed.error) throw new Error(parsed.error);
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
      setResult(`优化出错：${error instanceof Error ? error.message : "请重试"}`);
      setStatus("error");
    }
  }, [resume, targetPosition, parsedFile]);

  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort();
    setStatus("idle");
  }, []);

  const handleClear = useCallback(() => {
    setResume("");
    setTargetPosition("");
    setResult("");
    setStatus("idle");
    setParsedFile(null);
    setUploadError("");
  }, []);

  const handleRemoveFile = useCallback(() => {
    setParsedFile(null);
    setUploadError("");
    if (parsedFile?.text) setResume("");
  }, [parsedFile]);

  const handleCopy = useCallback(async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = result;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
  }, [result]);

  const isLoading = status === "loading" || status === "streaming";
  const canOptimize =
    resume.trim().length > 0 || (parsedFile?.isImage === true && !!parsedFile.imageDataUri);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                <path d="M14 2v6h6" />
              </svg>
            </div>
            <h1 className="text-base font-semibold text-foreground">ResumeAI</h1>
            <span className="hidden text-xs text-muted-foreground sm:inline">AI 简历优化与模拟面试</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 h-8 text-xs"
              onClick={() => {
                sessionStorage.setItem("interview-resume", resume);
                sessionStorage.setItem("interview-position", targetPosition);
                window.location.href = "/interview";
              }}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              AI 面试
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 h-8 text-xs"
              onClick={() => { window.location.href = "/history"; }}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 8v4l3 3" />
                <path d="M3.05 11a9 9 0 1 1 .5 4" />
                <path d="M3 16V11h5" />
              </svg>
              历史
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 h-8 text-xs"
              onClick={() => { window.location.href = "/jobs"; }}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                <path d="M16 3h-8l-2 4h12l-2-4z" />
              </svg>
              大厂招聘
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 h-8 text-xs"
              onClick={() => { window.location.href = "/recruitment"; }}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <path d="M22 4 12 14.01l-3-3" />
              </svg>
              招聘流程
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Left: Input */}
          <div className="flex flex-col gap-4">
            <Card className="flex-1 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">简历内容</CardTitle>
                <CardDescription className="text-xs">上传简历文件或直接粘贴内容</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {/* File Upload Zone */}
                <div
                  className={`relative rounded-lg border-2 border-dashed transition-all duration-200 ${
                    isDragging
                      ? "border-primary bg-primary/5"
                      : parsedFile
                        ? "border-primary/30 bg-primary/5"
                        : "border-border hover:border-primary/30 hover:bg-muted/30"
                  }`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  {parsedFile ? (
                    <div className="flex items-center gap-2.5 p-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-base">
                        {getFileIcon(parsedFile.fileName)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-foreground">{parsedFile.fileName}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {parsedFile.isImage ? "图片简历 - AI 将自动识别" : "已提取文字"}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="shrink-0 h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                        onClick={handleRemoveFile}
                        disabled={isLoading}
                      >
                        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                        </svg>
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="flex w-full flex-col items-center gap-1.5 p-4 text-center"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                    >
                      {uploading ? (
                        <>
                          <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                          <p className="text-xs font-medium text-foreground">解析中...</p>
                        </>
                      ) : (
                        <>
                          <svg className="h-6 w-6 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="17 8 12 3 7 8" />
                            <line x1="12" x2="12" y1="3" y2="15" />
                          </svg>
                          <div>
                            <p className="text-xs font-medium text-foreground">拖拽或点击上传</p>
                            <p className="text-[11px] text-muted-foreground">PDF / Word / 图片</p>
                          </div>
                        </>
                      )}
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ACCEPTED_EXTENSIONS}
                    className="hidden"
                    onChange={handleFileInputChange}
                  />
                </div>

                {uploadError && (
                  <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-xs text-destructive">
                    {uploadError}
                  </div>
                )}

                <Textarea
                  placeholder={
                    parsedFile?.isImage
                      ? "图片简历将自动识别，也可补充说明..."
                      : "在此粘贴你的简历内容..."
                  }
                  className="min-h-[260px] resize-y font-mono text-sm leading-relaxed"
                  value={resume}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setResume(e.target.value)}
                />

                <div className="flex items-center gap-2">
                  <Input
                    placeholder="目标职位（可选）"
                    className="flex-1 h-9 text-sm"
                    value={targetPosition}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTargetPosition(e.target.value)}
                    onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                      if (e.key === "Enter" && !isLoading && canOptimize) handleOptimize();
                    }}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="shrink-0 text-xs text-muted-foreground h-9"
                    onClick={handleClear}
                    disabled={!resume && !result && !parsedFile}
                  >
                    清空
                  </Button>
                </div>

                <Button
                  className="w-full h-10"
                  onClick={handleOptimize}
                  disabled={!canOptimize || isLoading}
                >
                  {isLoading ? (
                    <>
                      <svg className="mr-2 h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      {status === "loading" ? "分析中..." : "生成中..."}
                    </>
                  ) : (
                    "开始优化"
                  )}
                </Button>
                {isLoading && (
                  <Button variant="outline" size="sm" onClick={handleStop} className="w-full h-8 text-xs">
                    停止生成
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right: Result */}
          <div className="flex flex-col">
            <Card className="flex-1 shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-semibold">优化结果</CardTitle>
                    <CardDescription className="text-xs">
                      {status === "idle" && "AI 将为你深度优化简历"}
                      {status === "loading" && "正在分析简历..."}
                      {status === "streaming" && "正在生成优化建议..."}
                      {status === "done" && "优化完成"}
                      {status === "error" && "出现错误"}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {status !== "idle" && (
                      <Badge variant="outline" className={`text-[10px] h-5 ${
                        status === "done" ? "border-emerald-200 bg-emerald-50 text-emerald-700" :
                        status === "error" ? "border-destructive/30 bg-destructive/5 text-destructive" :
                        "border-primary/20 bg-primary/5 text-primary"
                      }`}>
                        {status === "loading" && "分析中"}
                        {status === "streaming" && "生成中"}
                        {status === "done" && "已完成"}
                        {status === "error" && "出错"}
                      </Badge>
                    )}
                    {result && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button size="sm" variant="ghost" onClick={handleCopy} className="h-7 w-7 p-0">
                              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                                <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                              </svg>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>复制</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </div>
                </div>
              </CardHeader>
              <Separator />
              <CardContent className="pt-4">
                {status === "idle" && !result && (
                  <div className="flex min-h-[400px] flex-col items-center justify-center gap-3 text-center">
                    <div className="rounded-2xl bg-muted/50 p-5">
                      <svg className="h-10 w-10 text-muted-foreground/50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                        <path d="M14 2v6h6" />
                        <path d="M16 13H8" /><path d="M16 17H8" /><path d="M10 9H8" />
                      </svg>
                    </div>
                    <p className="text-xs text-muted-foreground">输入简历内容后点击优化</p>
                  </div>
                )}

                {(result || isLoading) && (
                  <div className="min-h-[400px] max-h-[calc(100vh-220px)] overflow-y-auto">
                    <div className="prose prose-sm max-w-none">
                      <MarkdownRenderer content={result} />
                      {status === "streaming" && (
                        <span className="inline-block h-4 w-0.5 animate-pulse bg-primary" />
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

function MarkdownRenderer({ content }: { content: string }) {
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith("## ")) {
      elements.push(
        <h2 key={i} className="mt-5 mb-2 text-base font-bold text-foreground first:mt-0">
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith("### ")) {
      elements.push(
        <h3 key={i} className="mt-3 mb-1.5 text-sm font-semibold text-foreground">
          {line.slice(4)}
        </h3>
      );
    } else if (line.startsWith("- ")) {
      elements.push(
        <li key={i} className="ml-4 text-sm leading-relaxed text-foreground">
          {renderInlineMarkdown(line.slice(2))}
        </li>
      );
    } else if (line.startsWith("**") && line.endsWith("**")) {
      elements.push(
        <p key={i} className="font-semibold text-foreground text-sm">
          {line.slice(2, -2)}
        </p>
      );
    } else if (line.trim()) {
      elements.push(
        <p key={i} className="text-sm leading-relaxed text-foreground">
          {renderInlineMarkdown(line)}
        </p>
      );
    } else {
      elements.push(<div key={i} className="h-2" />);
    }
  }

  return <>{elements}</>;
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-foreground">{part}</strong>
    ) : (
      part
    )
  );
}
