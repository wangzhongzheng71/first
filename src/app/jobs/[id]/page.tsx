"use client";

import { useState, useRef, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { JOB_LISTINGS, COMPANY_COLORS } from "@/data/jobs";

export default function JobDetailPage() {
  const params = useParams();
  const jobId = params.id as string;
  const job = JOB_LISTINGS.find((j) => j.id === jobId);

  const [resume, setResume] = useState("");
  const [assessmentResult, setAssessmentResult] = useState("");
  const [isAssessing, setIsAssessing] = useState(false);
  const [showAssessment, setShowAssessment] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const startAssessment = useCallback(async () => {
    if (!resume.trim() || !job) return;

    setIsAssessing(true);
    setAssessmentResult("");
    setShowAssessment(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/match-assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume, job }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const err = await response.json();
        setAssessmentResult(`评估失败: ${(err as { error?: string }).error || "未知错误"}`);
        setIsAssessing(false);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) return;

      const decoder = new TextDecoder();
      let result = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value, { stream: true });
        const lines = text.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);
            if (data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data);
              if (parsed.content) {
                result += parsed.content;
                setAssessmentResult(result);
              }
              if (parsed.error) {
                result += `\n\n❌ 错误: ${parsed.error}`;
                setAssessmentResult(result);
              }
            } catch {
              // skip
            }
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setAssessmentResult("评估请求失败，请稍后重试");
    } finally {
      setIsAssessing(false);
    }
  }, [resume, job]);

  const stopAssessment = useCallback(() => {
    abortRef.current?.abort();
    setIsAssessing(false);
  }, []);

  if (!job) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#FAFAF8" }}>
        <div className="text-center">
          <p className="text-gray-500 mb-4">职位不存在</p>
          <Link href="/jobs" className="text-sm font-medium" style={{ color: "#D97706" }}>
            返回招聘列表
          </Link>
        </div>
      </div>
    );
  }

  const colors = COMPANY_COLORS[job.company] || { bg: "bg-gray-50", text: "text-gray-700", border: "border-gray-200" };

  return (
    <div className="min-h-screen" style={{ background: "#FAFAF8" }}>
      {/* Header */}
      <header className="sticky top-0 z-50 border-b" style={{ borderColor: "#E5E5E0", background: "rgba(255,255,255,0.92)", backdropFilter: "blur(12px)" }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/jobs" className="text-sm font-semibold" style={{ color: "#D97706" }}>
              ← 大厂招聘
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="text-xs text-gray-500 hover:text-gray-700 transition-colors">首页</Link>
            <Link href="/interview" className="text-xs text-gray-500 hover:text-gray-700 transition-colors">AI 面试</Link>
            <Link href="/history" className="text-xs text-gray-500 hover:text-gray-700 transition-colors">历史</Link>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Left: Job Detail (3 cols) */}
          <div className="lg:col-span-3 space-y-4">
            {/* Job Header Card */}
            <div className="rounded-xl border p-6" style={{ background: "#FFFFFF", borderColor: "#E5E5E0" }}>
              <div className="flex items-start gap-4 mb-4">
                <div className={`w-14 h-14 rounded-xl flex items-center justify-center text-2xl font-bold flex-shrink-0 ${colors.bg} ${colors.text}`}>
                  {job.companyLogo}
                </div>
                <div>
                  <h1 className="text-xl font-semibold" style={{ color: "#1A1A1A" }}>{job.position}</h1>
                  <p className="text-sm mt-1" style={{ color: "#6B7280" }}>
                    {job.company} · {job.department}
                  </p>
                </div>
              </div>

              {/* Meta Tags */}
              <div className="flex flex-wrap gap-2 mb-4">
                <span className="px-3 py-1 rounded-full text-xs font-medium" style={{ background: "#FEF3C7", color: "#92400E" }}>
                  {job.salary}
                </span>
                <span className="px-3 py-1 rounded-full text-xs" style={{ background: "#F5F5F0", color: "#6B7280" }}>
                  {job.location}
                </span>
                <span className="px-3 py-1 rounded-full text-xs" style={{ background: "#F5F5F0", color: "#6B7280" }}>
                  {job.experience}
                </span>
                <span className="px-3 py-1 rounded-full text-xs" style={{ background: "#F5F5F0", color: "#6B7280" }}>
                  {job.education}
                </span>
                <span className="px-3 py-1 rounded-full text-xs" style={{ background: "#F5F5F0", color: "#6B7280" }}>
                  {job.type}
                </span>
              </div>

              {/* Skill Tags */}
              <div className="flex flex-wrap gap-1.5">
                {job.tags.map((tag) => (
                  <span key={tag} className="px-2.5 py-0.5 rounded text-xs font-medium" style={{ background: "#FEF3C7", color: "#92400E" }}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Responsibilities */}
            <div className="rounded-xl border p-6" style={{ background: "#FFFFFF", borderColor: "#E5E5E0" }}>
              <h2 className="text-sm font-semibold mb-3" style={{ color: "#1A1A1A" }}>岗位职责</h2>
              <ul className="space-y-2">
                {job.responsibilities.map((r, i) => (
                  <li key={i} className="flex gap-2 text-sm" style={{ color: "#374151" }}>
                    <span className="flex-shrink-0 mt-1 w-1.5 h-1.5 rounded-full" style={{ background: "#D97706" }} />
                    {r}
                  </li>
                ))}
              </ul>
            </div>

            {/* Requirements */}
            <div className="rounded-xl border p-6" style={{ background: "#FFFFFF", borderColor: "#E5E5E0" }}>
              <h2 className="text-sm font-semibold mb-4" style={{ color: "#1A1A1A" }}>岗位要求</h2>
              <div className="space-y-4">
                {job.requirements.map((req) => (
                  <div key={req.category}>
                    <h3 className="text-xs font-semibold mb-2 px-2 py-0.5 rounded inline-block" style={{ background: "#FEF3C7", color: "#92400E" }}>
                      {req.category}
                    </h3>
                    <ul className="space-y-1.5 mt-2">
                      {req.items.map((item, i) => (
                        <li key={i} className="flex gap-2 text-sm" style={{ color: "#374151" }}>
                          <span className="flex-shrink-0 mt-1.5 w-1 h-1 rounded-full bg-gray-300" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            {/* Benefits */}
            <div className="rounded-xl border p-6" style={{ background: "#FFFFFF", borderColor: "#E5E5E0" }}>
              <h2 className="text-sm font-semibold mb-3" style={{ color: "#1A1A1A" }}>福利待遇</h2>
              <div className="flex flex-wrap gap-2">
                {job.benefits.map((b) => (
                  <span key={b} className="px-3 py-1 rounded-full text-xs" style={{ background: "#ECFDF5", color: "#059669" }}>
                    {b}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Assessment (2 cols) */}
          <div className="lg:col-span-2 space-y-4">
            {/* Resume Input */}
            <div className="rounded-xl border p-5" style={{ background: "#FFFFFF", borderColor: "#E5E5E0" }}>
              <h2 className="text-sm font-semibold mb-3" style={{ color: "#1A1A1A" }}>
                简历适配度评估
              </h2>
              <p className="text-xs mb-3" style={{ color: "#6B7280" }}>
                粘贴你的简历，AI 将评估你与该岗位的适配度和投递成功率
              </p>
              <textarea
                value={resume}
                onChange={(e) => setResume(e.target.value)}
                placeholder="在此粘贴你的简历内容..."
                className="w-full h-40 px-3 py-2.5 rounded-lg border text-sm outline-none resize-none transition-all"
                style={{ borderColor: "#E5E5E0" }}
                onFocus={(e) => { e.target.style.borderColor = "#D97706"; e.target.style.boxShadow = "0 0 0 3px rgba(217,119,6,0.1)"; }}
                onBlur={(e) => { e.target.style.borderColor = "#E5E5E0"; e.target.style.boxShadow = "none"; }}
              />
              <div className="flex gap-2 mt-3">
                {!isAssessing ? (
                  <button
                    onClick={startAssessment}
                    disabled={!resume.trim()}
                    className="flex-1 py-2.5 rounded-lg text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{ background: "#D97706", color: "#FFFFFF" }}
                    onMouseEnter={(e) => { if (!e.currentTarget.disabled) e.currentTarget.style.background = "#B45309"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "#D97706"; }}
                  >
                    开始评估
                  </button>
                ) : (
                  <button
                    onClick={stopAssessment}
                    className="flex-1 py-2.5 rounded-lg text-sm font-medium border transition-all"
                    style={{ borderColor: "#EF4444", color: "#EF4444", background: "#FEF2F2" }}
                  >
                    停止评估
                  </button>
                )}
              </div>
            </div>

            {/* Assessment Result */}
            {showAssessment && (
              <div className="rounded-xl border p-5" style={{ background: "#FFFFFF", borderColor: "#E5E5E0" }}>
                <div className="flex items-center gap-2 mb-3">
                  <h2 className="text-sm font-semibold" style={{ color: "#1A1A1A" }}>评估结果</h2>
                  {isAssessing && (
                    <span className="flex items-center gap-1 text-xs" style={{ color: "#D97706" }}>
                      <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#D97706" }} />
                      分析中...
                    </span>
                  )}
                </div>
                {assessmentResult ? (
                  <div className="prose prose-sm max-w-none text-sm leading-relaxed" style={{ color: "#374151" }}>
                    <MarkdownContent content={assessmentResult} />
                  </div>
                ) : (
                  <div className="flex items-center justify-center py-8">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 rounded-full animate-bounce" style={{ background: "#D97706", animationDelay: "0ms" }} />
                      <span className="w-2 h-2 rounded-full animate-bounce" style={{ background: "#D97706", animationDelay: "150ms" }} />
                      <span className="w-2 h-2 rounded-full animate-bounce" style={{ background: "#D97706", animationDelay: "300ms" }} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MarkdownContent({ content }: { content: string }) {
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let key = 0;

  for (const line of lines) {
    if (line.startsWith("## ")) {
      elements.push(
        <h2 key={key++} className="text-base font-semibold mt-4 mb-2" style={{ color: "#1A1A1A" }}>
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith("### ")) {
      elements.push(
        <h3 key={key++} className="text-sm font-semibold mt-3 mb-1" style={{ color: "#1A1A1A" }}>
          {line.slice(4)}
        </h3>
      );
    } else if (line.startsWith("- ")) {
      const text = line.slice(2);
      elements.push(
        <div key={key++} className="flex gap-2 my-0.5">
          <span className="flex-shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full" style={{ background: "#D97706" }} />
          <span dangerouslySetInnerHTML={{ __html: formatBold(text) }} />
        </div>
      );
    } else if (/^\d+\.\s/.test(line)) {
      const match = line.match(/^(\d+\.)\s(.*)$/);
      if (match) {
        elements.push(
          <div key={key++} className="flex gap-2 my-0.5">
            <span className="flex-shrink-0 font-medium" style={{ color: "#D97706" }}>{match[1]}</span>
            <span dangerouslySetInnerHTML={{ __html: formatBold(match[2]) }} />
          </div>
        );
      }
    } else if (line.trim() === "") {
      elements.push(<div key={key++} className="h-2" />);
    } else {
      elements.push(
        <p key={key++} className="my-1" dangerouslySetInnerHTML={{ __html: formatBold(line) }} />
      );
    }
  }

  return <>{elements}</>;
}

function formatBold(text: string): string {
  return text.replace(/\*\*(.*?)\*\*/g, '<strong style="color:#1A1A1A;font-weight:600">$1</strong>');
}
