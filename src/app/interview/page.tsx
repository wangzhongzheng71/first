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

interface AudioPlayState {
  url: string;
  playing: boolean;
  messageId: number;
}

const PROCESSING_LABELS: Record<string, string> = {
  recognizing: "正在识别你的语音...",
  thinking: "面试官正在思考...",
  speaking: "面试官正在准备语音...",
  generating_feedback: "正在生成面试报告...",
};

const VOICE_OPTIONS = [
  { key: "professional_male", label: "专业男声", icon: "👨‍💼" },
  { key: "warm_male", label: "温和男声", icon: "🧑" },
  { key: "elegant_male", label: "儒雅男声", icon: "👨‍🏫" },
  { key: "professional_female", label: "专业女声", icon: "👩‍💼" },
  { key: "gentle_female", label: "温柔女声", icon: "👩" },
];

export default function InterviewPage() {
  const [phase, setPhase] = useState<InterviewPhase>("idle");
  const [processingStage, setProcessingStage] = useState<ProcessingStage>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [feedback, setFeedback] = useState("");
  const [round, setRound] = useState(0);
  const [maxRounds, setMaxRounds] = useState(8);
  const [isRecording, setIsRecording] = useState(false);
  const [audioState, setAudioState] = useState<AudioPlayState | null>(null);
  const [selectedVoice, setSelectedVoice] = useState("professional_male");

  const wsRef = useRef<ReturnType<typeof createWsConnection> | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [resume, setResume] = useState("");
  const [targetPosition, setTargetPosition] = useState("");
  const [positionInput, setPositionInput] = useState("");
  const [noResumeMode, setNoResumeMode] = useState(false);

  useEffect(() => {
    const savedResume = sessionStorage.getItem("interview-resume") || "";
    const savedPosition = sessionStorage.getItem("interview-position") || "";
    setResume(savedResume);
    setTargetPosition(savedPosition);
    if (!savedResume) {
      setNoResumeMode(true);
    }
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, processingStage]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const playAudio = useCallback((url: string, messageIndex: number) => {
    if (!url) return;

    // If same audio is playing, pause it
    if (audioRef.current && audioState?.playing && audioState?.messageId === messageIndex) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
      setAudioState({ url, playing: false, messageId: messageIndex });
      return;
    }

    // Stop any existing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    const audio = new Audio(url);
    audioRef.current = audio;
    setAudioState({ url, playing: true, messageId: messageIndex });

    audio.onended = () => {
      setAudioState({ url, playing: false, messageId: messageIndex });
    };
    audio.onerror = () => {
      setAudioState({ url, playing: false, messageId: messageIndex });
    };
    audio.play().catch(() => {
      setAudioState({ url, playing: false, messageId: messageIndex });
    });
  }, [audioState]);

  const replayAudio = useCallback((url: string, messageIndex: number) => {
    if (!url) return;
    playAudio(url, messageIndex);
  }, [playAudio]);

  const handleWsMessage = useCallback((msg: WsMessage) => {
    const { type, payload } = msg;

    if (type === "interview:voice_options") {
      // Voice options acknowledged
    }

    if (type === "interview:question") {
      const data = payload as {
        text: string;
        audioUrl: string;
        round: number;
        maxRounds: number;
        sessionId?: string;
      };
      setPhase("active");
      setProcessingStage("");
      setRound(data.round);
      setMaxRounds(data.maxRounds);
      const msgIndex = messages.length;
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: data.text, audioUrl: data.audioUrl },
      ]);
      // Auto-play the question audio
      setTimeout(() => {
        playAudio(data.audioUrl, msgIndex);
      }, 100);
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
      const msgIndex = messages.length;
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: data.text, audioUrl: data.audioUrl },
      ]);
      setTimeout(() => {
        playAudio(data.audioUrl, msgIndex);
      }, 100);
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
      setPhase("idle");
      setProcessingStage("");
    }
  }, [messages, playAudio]);

  const startInterview = useCallback(() => {
    setPhase("connecting");
    setMessages([]);
    setFeedback("");
    setRound(0);

    const finalTargetPosition = targetPosition || positionInput;

    const conn = createWsConnection({
      path: "/ws/interview",
      onOpen: () => {
        setPhase("processing");
        setProcessingStage("thinking");
        conn.send({
          type: "interview:start",
          payload: { resume, targetPosition: finalTargetPosition, speaker: selectedVoice },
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
  }, [resume, targetPosition, positionInput, phase, selectedVoice, handleWsMessage]);

  const changeVoice = useCallback((voiceKey: string) => {
    setSelectedVoice(voiceKey);
    if (wsRef.current) {
      wsRef.current.send({
        type: "interview:change_voice",
        payload: { speaker: voiceKey },
      });
    }
  }, []);

  const startRecording = useCallback(async () => {
    try {
      // Pause any playing audio when user starts talking
      if (audioRef.current) {
        audioRef.current.pause();
        setAudioState((prev) => prev ? { ...prev, playing: false } : null);
      }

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

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={goBack} className="gap-1.5 h-8">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m12 19-7-7 7-7" />
                <path d="M19 12H5" />
              </svg>
              返回
            </Button>
            <div className="h-4 w-px bg-border" />
            <div>
              <h1 className="text-sm font-semibold text-foreground">AI 模拟面试</h1>
              <p className="text-[11px] text-muted-foreground">
                {phase === "idle" && "准备开始"}
                {phase === "connecting" && "连接中..."}
                {phase === "active" && `第 ${round}/${maxRounds} 轮`}
                {phase === "processing" && (PROCESSING_LABELS[processingStage] || "处理中")}
                {phase === "feedback" && "面试报告"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(phase === "active" || phase === "processing") && (
              <Badge variant="outline" className="gap-1 border-primary/20 bg-primary/5 text-primary text-[11px] h-6">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
                </span>
                进行中
              </Badge>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="gap-1 h-8 text-xs"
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
              className="gap-1 h-8 text-xs"
              onClick={() => { window.location.href = "/jobs"; }}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                <path d="M16 3h-8l-2 4h12l-2-4z" />
              </svg>
              招聘
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-4">
        {phase === "idle" && (
          <div className="flex flex-col items-center justify-center gap-6 py-16">
            {/* Illustration */}
            <div className="relative">
              <div className="flex h-28 w-28 items-center justify-center rounded-full bg-primary/8">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/12">
                  <svg className="h-10 w-10 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                </div>
              </div>
              <div className="absolute inset-0 animate-ping rounded-full bg-primary/5" style={{ animationDuration: "3s" }} />
            </div>

            <div className="text-center">
              <h2 className="text-xl font-semibold text-foreground">AI 模拟面试</h2>
              <p className="mt-1.5 max-w-sm text-sm text-muted-foreground leading-relaxed">
                {resume
                  ? <>基于你的简历，HR 面试官将通过语音进行模拟面试，<br />帮助你提前适应真实面试场景</>
                  : <>HR 面试官将通过语音与你交谈，<br />即使没有简历也能进行模拟面试</>
                }
              </p>
            </div>

            {!resume ? (
              <div className="flex flex-col items-center gap-5 w-full max-w-md">
                {/* No resume mode */}
                <div className="w-full">
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block text-center">
                    目标职位（选填，帮助面试官针对性提问）
                  </label>
                  <input
                    type="text"
                    value={positionInput}
                    onChange={(e) => setPositionInput(e.target.value)}
                    placeholder="例如：前端开发工程师、产品经理、数据分析师..."
                    className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all"
                  />
                </div>

                {/* Voice selection */}
                <div className="w-full">
                  <p className="text-xs font-medium text-muted-foreground mb-2 text-center">选择面试官音色</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {VOICE_OPTIONS.map((voice) => (
                      <button
                        key={voice.key}
                        onClick={() => setSelectedVoice(voice.key)}
                        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-all border ${
                          selectedVoice === voice.key
                            ? "border-primary bg-primary/10 text-primary font-medium"
                            : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:bg-primary/5"
                        }`}
                      >
                        <span>{voice.icon}</span>
                        {voice.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1 rounded-full bg-card px-2 py-0.5 border border-border">
                    <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" x2="12" y1="19" y2="22" /></svg>
                    语音面试
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-card px-2 py-0.5 border border-border">
                    {maxRounds} 轮问答
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 border border-amber-200 text-amber-700">
                    无简历模式
                  </span>
                </div>

                <div className="flex flex-col items-center gap-2">
                  <Button size="lg" onClick={startInterview} className="gap-2 px-10 h-12 text-base">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                    开始面试
                  </Button>
                  <p className="text-[11px] text-muted-foreground/70">面试官将通过对话逐步了解你的背景</p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-5 w-full max-w-md">
                {/* Voice selection */}
                <div className="w-full">
                  <p className="text-xs font-medium text-muted-foreground mb-2 text-center">选择面试官音色</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {VOICE_OPTIONS.map((voice) => (
                      <button
                        key={voice.key}
                        onClick={() => setSelectedVoice(voice.key)}
                        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-all border ${
                          selectedVoice === voice.key
                            ? "border-primary bg-primary/10 text-primary font-medium"
                            : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:bg-primary/5"
                        }`}
                      >
                        <span>{voice.icon}</span>
                        {voice.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Info badges */}
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1 rounded-full bg-card px-2 py-0.5 border border-border">
                    <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" x2="12" y1="19" y2="22" /></svg>
                    语音面试
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-card px-2 py-0.5 border border-border">
                    {maxRounds} 轮问答
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-card px-2 py-0.5 border border-border">
                    {targetPosition || "综合面试"}
                  </span>
                </div>

                <Button size="lg" onClick={startInterview} className="gap-2 px-10 h-12 text-base">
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
          <div className="flex flex-col gap-3">
            {/* Voice changer (inline, minimal) */}
            {(phase === "active" || phase === "processing") && (
              <div className="flex items-center justify-center gap-1.5">
                <span className="text-[11px] text-muted-foreground mr-1">音色：</span>
                {VOICE_OPTIONS.map((voice) => (
                  <button
                    key={voice.key}
                    onClick={() => changeVoice(voice.key)}
                    className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] transition-all border ${
                      selectedVoice === voice.key
                        ? "border-primary/30 bg-primary/10 text-primary font-medium"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span className="text-[10px]">{voice.icon}</span>
                    {voice.label}
                  </button>
                ))}
              </div>
            )}

            {/* Chat messages */}
            <div className="min-h-[calc(100vh-260px)] max-h-[calc(100vh-260px)] overflow-y-auto rounded-xl border border-border bg-card p-4">
              <div className="flex flex-col gap-3">
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${msg.role === "ai" ? "justify-start" : "justify-end"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 ${
                        msg.role === "ai"
                          ? "rounded-tl-md bg-primary/8 text-foreground"
                          : "rounded-tr-md bg-primary text-primary-foreground"
                      }`}
                    >
                      <p className="text-[11px] font-medium mb-0.5 opacity-60">
                        {msg.role === "ai" ? "面试官" : "你"}
                      </p>
                      <div className="flex items-end gap-2">
                        <p className="text-sm leading-relaxed flex-1">{msg.text}</p>
                        {msg.role === "ai" && msg.audioUrl && (
                          <button
                            onClick={() => {
                              if (audioState?.playing && audioState.messageId === i) {
                                // Pause
                                if (audioRef.current) {
                                  audioRef.current.pause();
                                  setAudioState({ url: msg.audioUrl!, playing: false, messageId: i });
                                }
                              } else {
                                // Play/replay
                                replayAudio(msg.audioUrl!, i);
                              }
                            }}
                            className="shrink-0 flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 hover:bg-primary/25 transition-colors"
                            title={audioState?.playing && audioState.messageId === i ? "暂停" : "播放"}
                          >
                            {audioState?.playing && audioState.messageId === i ? (
                              <svg className="h-3.5 w-3.5 text-primary" viewBox="0 0 24 24" fill="currentColor">
                                <rect x="6" y="4" width="4" height="16" rx="1" />
                                <rect x="14" y="4" width="4" height="16" rx="1" />
                              </svg>
                            ) : (
                              <svg className="h-3.5 w-3.5 text-primary" viewBox="0 0 24 24" fill="currentColor">
                                <polygon points="5 3 19 12 5 21 5 3" />
                              </svg>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {processingStage && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl rounded-tl-md bg-primary/8 px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="flex gap-1">
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary/50" style={{ animationDelay: "0ms" }} />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary/50" style={{ animationDelay: "150ms" }} />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary/50" style={{ animationDelay: "300ms" }} />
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
            <div className="flex flex-col items-center gap-2 py-1">
              {phase === "active" && !processingStage && (
                <div className="flex items-center gap-4">
                  <button
                    onMouseDown={startRecording}
                    onMouseUp={stopRecording}
                    onTouchStart={startRecording}
                    onTouchEnd={stopRecording}
                    className={`relative flex h-14 w-14 items-center justify-center rounded-full transition-all duration-200 select-none ${
                      isRecording
                        ? "bg-destructive text-white scale-110 shadow-lg shadow-destructive/25"
                        : "bg-primary text-primary-foreground hover:scale-105 hover:shadow-lg hover:shadow-primary/25"
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <div className="absolute inset-0 animate-ping rounded-full bg-destructive/25" />
                        <svg className="relative h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
                          <rect x="6" y="6" width="12" height="12" rx="2" />
                        </svg>
                      </>
                    ) : (
                      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                        <line x1="12" x2="12" y1="19" y2="22" />
                      </svg>
                    )}
                  </button>
                </div>
              )}
              <div className="flex items-center gap-3">
                {phase === "active" && !processingStage && (
                  <p className="text-[11px] text-muted-foreground">
                    {isRecording ? "松开结束录音" : "按住说话"}
                  </p>
                )}
                {(phase === "active" || phase === "processing") && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={endInterview}
                    className="gap-1 text-destructive hover:text-destructive h-7 text-xs"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="6" width="20" height="12" rx="2" />
                      <path d="M12 12h.01" />
                      <path d="M17 12h.01" />
                      <path d="M7 12h.01" />
                    </svg>
                    结束面试
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {phase === "feedback" && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-foreground">面试评估报告</h2>
                <p className="text-xs text-muted-foreground">共 {round} 轮问答</p>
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
                }} className="h-8">
                  再次面试
                </Button>
                <Button size="sm" onClick={goBack} className="h-8">返回首页</Button>
              </div>
            </div>

            <Card>
              <CardContent className="prose prose-sm max-w-none p-5">
                <MarkdownRenderer content={feedback} />
              </CardContent>
            </Card>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-foreground">面试对话记录</h3>
              <Card>
                <CardContent className="max-h-[350px] overflow-y-auto p-3">
                  <div className="flex flex-col gap-2">
                    {messages.map((msg, i) => (
                      <div key={i} className={`flex ${msg.role === "ai" ? "justify-start" : "justify-end"}`}>
                        <div className={`max-w-[80%] rounded-xl px-3 py-2 ${
                          msg.role === "ai"
                            ? "rounded-tl-sm bg-primary/8"
                            : "rounded-tr-sm bg-muted"
                        }`}>
                          <p className="text-[11px] font-medium text-muted-foreground mb-0.5">
                            {msg.role === "ai" ? "面试官" : "你"}
                          </p>
                          <p className="text-sm leading-relaxed">{msg.text}</p>
                          {msg.role === "ai" && msg.audioUrl && (
                            <button
                              onClick={() => replayAudio(msg.audioUrl!, i)}
                              className="mt-1 flex items-center gap-1 text-[11px] text-primary hover:underline"
                            >
                              <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor">
                                <polygon points="5 3 19 12 5 21 5 3" />
                              </svg>
                              重听
                            </button>
                          )}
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
      elements.push(<br key={i} />);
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
