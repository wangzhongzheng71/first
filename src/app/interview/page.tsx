"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createWsConnection, type WsMessage } from "@/lib/ws-client";

type InterviewPhase = "idle" | "connecting" | "active" | "processing" | "feedback";
type ProcessingStage = "recognizing" | "thinking" | "speaking" | "generating_feedback" | "";

interface ChatMessage {
  role: "ai" | "user";
  text: string;
  audioUrl?: string;
}

const PROCESSING_LABELS: Record<string, string> = {
  recognizing: "语音识别中...",
  thinking: "思考中...",
  speaking: "生成语音中...",
  generating_feedback: "生成面试报告...",
};

export default function InterviewPage() {
  const [phase, setPhase] = useState<InterviewPhase>("idle");
  const [processingStage, setProcessingStage] = useState<ProcessingStage>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [feedback, setFeedback] = useState("");
  const [round, setRound] = useState(0);
  const [maxRounds, setMaxRounds] = useState(8);
  const [isRecording, setIsRecording] = useState(false);
  const [currentAudio, setCurrentAudio] = useState<string>("");
  const [audioPlaying, setAudioPlaying] = useState(false);

  const wsRef = useRef<ReturnType<typeof createWsConnection> | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Get resume from session storage (set by home page)
  const [resume, setResume] = useState("");
  const [targetPosition, setTargetPosition] = useState("");

  useEffect(() => {
    const savedResume = sessionStorage.getItem("interview-resume") || "";
    const savedPosition = sessionStorage.getItem("interview-position") || "";
    setResume(savedResume);
    setTargetPosition(savedPosition);
  }, []);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, processingStage]);

  // Audio playback
  useEffect(() => {
    if (currentAudio && !audioPlaying) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(currentAudio);
      audioRef.current = audio;
      setAudioPlaying(true);
      audio.onended = () => setAudioPlaying(false);
      audio.onerror = () => setAudioPlaying(false);
      audio.play().catch(() => setAudioPlaying(false));
    }
  }, [currentAudio, audioPlaying]);

  const startInterview = useCallback(() => {
    setPhase("connecting");
    setMessages([]);
    setFeedback("");
    setRound(0);

    const conn = createWsConnection({
      path: "/ws/interview",
      onOpen: () => {
        setPhase("processing");
        setProcessingStage("thinking");
        conn.send({
          type: "interview:start",
          payload: { resume, targetPosition },
        });
      },
      onMessage: (msg: WsMessage) => {
        handleWsMessage(msg);
      },
      onClose: () => {
        if (phase === "active" || phase === "processing") {
          setPhase("idle");
        }
      },
      reconnect: false,
    });

    wsRef.current = conn;
  }, [resume, targetPosition, phase]);

  const handleWsMessage = useCallback((msg: WsMessage) => {
    const { type, payload } = msg;

    if (type === "interview:question") {
      const data = payload as {
        text: string;
        audioUrl: string;
        round: number;
        maxRounds: number;
      };
      setPhase("active");
      setProcessingStage("");
      setRound(data.round);
      setMaxRounds(data.maxRounds);
      setCurrentAudio(data.audioUrl);
      setAudioPlaying(false);
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: data.text, audioUrl: data.audioUrl },
      ]);
    }

    if (type === "interview:processing") {
      const data = payload as { stage: string };
      setPhase("processing");
      setProcessingStage(data.stage as ProcessingStage);
    }

    if (type === "interview:recognized") {
      const data = payload as { text: string };
      setMessages((prev) => [...prev, { role: "user", text: data.text }]);
    }

    if (type === "interview:complete") {
      const data = payload as { text: string; audioUrl: string };
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: data.text, audioUrl: data.audioUrl },
      ]);
      setCurrentAudio(data.audioUrl);
      setAudioPlaying(false);
    }

    if (type === "interview:feedback") {
      const data = payload as { feedback: string };
      setPhase("feedback");
      setProcessingStage("");
      setFeedback(data.feedback);
    }

    if (type === "interview:error") {
      const data = payload as { message: string };
      setPhase("active");
      setProcessingStage("");
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: `[提示] ${data.message}` },
      ]);
    }

    if (type === "error") {
      const data = payload as { message: string };
      setPhase("idle");
      setProcessingStage("");
    }
  }, []);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm",
      });
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64Data = (reader.result as string).split(",")[1];
          if (base64Data && wsRef.current) {
            wsRef.current.send({
              type: "interview:audio",
              payload: { audioData: base64Data, format: "webm" },
            });
          }
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setIsRecording(true);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: "[提示] 无法访问麦克风，请检查浏览器权限设置" },
      ]);
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  }, []);

  const endInterview = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.send({ type: "interview:end", payload: null });
    }
  }, []);

  const goBack = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    window.location.href = "/";
  }, []);

  const playAudio = useCallback((url: string) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(url);
    audioRef.current = audio;
    setAudioPlaying(true);
    audio.onended = () => setAudioPlaying(false);
    audio.onerror = () => setAudioPlaying(false);
    audio.play().catch(() => setAudioPlaying(false));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={goBack} className="gap-1.5">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m12 19-7-7 7-7" />
                <path d="M19 12H5" />
              </svg>
              返回
            </Button>
            <div className="h-5 w-px bg-border" />
            <div>
              <h1 className="text-base font-semibold text-foreground">AI 模拟面试</h1>
              <p className="text-xs text-muted-foreground">
                {phase === "idle" && "准备开始"}
                {phase === "connecting" && "连接中..."}
                {phase === "active" && `第 ${round}/${maxRounds} 轮`}
                {phase === "processing" && PROCESSING_LABELS[processingStage] || "处理中"}
                {phase === "feedback" && "面试报告"}
              </p>
            </div>
          </div>
          {(phase === "active" || phase === "processing") && (
            <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
              </span>
              面试进行中
            </Badge>
          )}
          {(phase === "idle" || phase === "feedback") && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => { window.location.href = "/history"; }}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 8v4l3 3" />
                <path d="M3.05 11a9 9 0 1 1 .5 4" />
                <path d="M3 16V11h5" />
              </svg>
              历史记录
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        {phase === "idle" && (
          <div className="flex flex-col items-center justify-center gap-8 py-20">
            {/* Phone illustration */}
            <div className="relative">
              <div className="flex h-32 w-32 items-center justify-center rounded-full bg-primary/10">
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/15">
                  <svg className="h-12 w-12 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                </div>
              </div>
              {/* Decorative rings */}
              <div className="absolute inset-0 animate-ping rounded-full bg-primary/5" style={{ animationDuration: "3s" }} />
            </div>

            <div className="text-center">
              <h2 className="text-2xl font-semibold text-foreground">AI 模拟面试</h2>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                基于你的简历，AI 面试官将通过语音进行模拟面试，帮助你提前适应真实面试场景
              </p>
            </div>

            {!resume ? (
              <Card className="w-full max-w-md border-dashed">
                <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
                  <svg className="h-8 w-8 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                    <path d="M14 2v6h6" />
                  </svg>
                  <p className="text-sm font-medium text-foreground">请先在首页输入简历</p>
                  <p className="text-xs text-muted-foreground">返回首页粘贴简历或上传文件后，再开始面试</p>
                  <Button variant="outline" onClick={goBack} className="mt-2">返回首页</Button>
                </CardContent>
              </Card>
            ) : (
              <div className="flex flex-col items-center gap-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 border border-border">
                    <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" x2="12" y1="19" y2="22" /></svg>
                    语音面试
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 border border-border">
                    {maxRounds} 轮问答
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 border border-border">
                    {targetPosition || "综合面试"}
                  </span>
                </div>
                <Button size="lg" onClick={startInterview} className="gap-2 px-8">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  开始面试
                </Button>
              </div>
            )}
          </div>
        )}

        {(phase === "active" || phase === "processing" || phase === "connecting") && (
          <div className="flex flex-col gap-4">
            {/* Chat messages */}
            <div className="min-h-[calc(100vh-280px)] max-h-[calc(100vh-280px)] overflow-y-auto rounded-xl border border-border bg-card p-4">
              <div className="flex flex-col gap-4">
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${msg.role === "ai" ? "justify-start" : "justify-end"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                        msg.role === "ai"
                          ? "rounded-tl-sm bg-primary/10 text-foreground"
                          : "rounded-tr-sm bg-primary text-primary-foreground"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <p className="text-sm leading-relaxed">{msg.text}</p>
                        {msg.role === "ai" && msg.audioUrl && (
                          <button
                            onClick={() => playAudio(msg.audioUrl!)}
                            className="shrink-0 mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 hover:bg-primary/30 transition-colors"
                          >
                            <svg className="h-3 w-3 text-primary" viewBox="0 0 24 24" fill="currentColor">
                              <polygon points="5 3 19 12 5 21 5 3" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {processingStage && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl rounded-tl-sm bg-primary/10 px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex gap-1">
                          <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60" style={{ animationDelay: "0ms" }} />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60" style={{ animationDelay: "150ms" }} />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60" style={{ animationDelay: "300ms" }} />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {PROCESSING_LABELS[processingStage]}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-4 py-2">
              {phase === "active" && !processingStage && (
                <div className="flex items-center gap-4">
                  {/* Mic button */}
                  <button
                    onMouseDown={startRecording}
                    onMouseUp={stopRecording}
                    onTouchStart={startRecording}
                    onTouchEnd={stopRecording}
                    className={`relative flex h-16 w-16 items-center justify-center rounded-full transition-all duration-200 select-none ${
                      isRecording
                        ? "bg-destructive text-white scale-110 shadow-lg shadow-destructive/30"
                        : "bg-primary text-primary-foreground hover:scale-105 hover:shadow-lg hover:shadow-primary/30"
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <div className="absolute inset-0 animate-ping rounded-full bg-destructive/30" />
                        <svg className="relative h-7 w-7" viewBox="0 0 24 24" fill="currentColor">
                          <rect x="6" y="6" width="12" height="12" rx="2" />
                        </svg>
                      </>
                    ) : (
                      <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                        <line x1="12" x2="12" y1="19" y2="22" />
                      </svg>
                    )}
                  </button>
                  <p className="text-xs text-muted-foreground">
                    {isRecording ? "松开结束录音" : "按住说话"}
                  </p>
                </div>
              )}

              {/* End interview button */}
              {(phase === "active" || phase === "processing") && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={endInterview}
                  className="gap-1.5 text-destructive hover:text-destructive border-destructive/30 hover:border-destructive/50"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m18 6-12 12" />
                    <path d="m6 6 12 12" />
                  </svg>
                  结束面试
                </Button>
              )}
            </div>

            {/* Audio playing indicator */}
            {audioPlaying && (
              <div className="flex items-center justify-center gap-2 text-xs text-primary">
                <div className="flex items-end gap-0.5 h-4">
                  <span className="w-1 bg-primary rounded-full animate-pulse" style={{ height: "40%", animationDelay: "0ms" }} />
                  <span className="w-1 bg-primary rounded-full animate-pulse" style={{ height: "70%", animationDelay: "100ms" }} />
                  <span className="w-1 bg-primary rounded-full animate-pulse" style={{ height: "100%", animationDelay: "200ms" }} />
                  <span className="w-1 bg-primary rounded-full animate-pulse" style={{ height: "50%", animationDelay: "300ms" }} />
                  <span className="w-1 bg-primary rounded-full animate-pulse" style={{ height: "80%", animationDelay: "400ms" }} />
                </div>
                AI 正在说话...
              </div>
            )}
          </div>
        )}

        {phase === "feedback" && (
          <div className="flex flex-col gap-6">
            {/* Feedback header */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-foreground">面试评估报告</h2>
                <p className="text-sm text-muted-foreground">共 {round} 轮问答</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => {
                  setPhase("idle");
                  setMessages([]);
                  setFeedback("");
                  setRound(0);
                  if (wsRef.current) {
                    wsRef.current.close();
                    wsRef.current = null;
                  }
                }}>
                  再次面试
                </Button>
                <Button size="sm" onClick={goBack}>返回首页</Button>
              </div>
            </div>

            {/* Feedback content */}
            <Card>
              <CardContent className="prose prose-sm max-w-none p-6">
                <MarkdownRenderer content={feedback} />
              </CardContent>
            </Card>

            {/* Chat transcript */}
            <div>
              <h3 className="mb-3 text-sm font-semibold text-foreground">面试记录</h3>
              <Card>
                <CardContent className="max-h-[400px] overflow-y-auto p-4">
                  <div className="flex flex-col gap-3">
                    {messages.map((msg, i) => (
                      <div key={i} className={`flex ${msg.role === "ai" ? "justify-start" : "justify-end"}`}>
                        <div className={`max-w-[80%] rounded-xl px-3 py-2 ${
                          msg.role === "ai"
                            ? "rounded-tl-sm bg-primary/10"
                            : "rounded-tr-sm bg-muted"
                        }`}>
                          <p className="text-xs font-medium text-muted-foreground mb-0.5">
                            {msg.role === "ai" ? "面试官" : "你"}
                          </p>
                          <p className="text-sm leading-relaxed">{msg.text}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// Simple Markdown renderer
function MarkdownRenderer({ content }: { content: string }) {
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith("## ")) {
      elements.push(
        <h2 key={i} className="mt-6 mb-3 text-lg font-bold text-foreground first:mt-0">
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith("### ")) {
      elements.push(
        <h3 key={i} className="mt-4 mb-2 text-base font-semibold text-foreground">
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
        <p key={i} className="font-semibold text-foreground">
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
      elements.push(<br key={i} />);
    }
  }

  return <>{elements}</>;
}

function renderInlineMarkdown(text: string): React.ReactNode {
  // Bold
  const parts = text.split(/\*\*(.*?)\*\*/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-foreground">{part}</strong>
    ) : (
      part
    )
  );
}
