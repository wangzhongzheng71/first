'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createWsConnection, type WsMessage } from '@/lib/ws-client';
import { JOB_LISTINGS, type JobPost } from '@/data/jobs';

// ─── 类型定义 ─────────────────────────────────
type Stage = 'screening' | 'hr_interview' | 'group_interview' | 'final_interview';
type Phase = 'idle' | 'connecting' | 'active' | 'processing' | 'feedback' | 'passed' | 'failed';

interface ScreenResult {
  passed: boolean;
  stage1: { passed: boolean; reason: string };
  stage2: {
    scores: { completeness: number; quantification: number; skillMatch: number; potential: number; highlights: number };
    totalScore: number;
    analysis: string;
    strengths: string[];
    weaknesses: string[];
    suggestions: string[];
  };
  overallComment: string;
  passProbability: string;
}

interface DisplayMessage {
  role: 'user' | 'assistant' | 'candidate_a' | 'candidate_b' | 'moderator';
  content: string;
  audioUrl?: string;
  speakerName?: string;
}

const STAGES: { key: Stage; label: string; icon: string; desc: string }[] = [
  { key: 'screening', label: '简历筛选', icon: '📋', desc: 'AI 筛选简历，评估基本匹配度' },
  { key: 'hr_interview', label: 'HR 初面', icon: '🤝', desc: 'HR 行为面试，考察软技能' },
  { key: 'group_interview', label: '群面', icon: '👥', desc: '无领导小组讨论，考察协作力' },
  { key: 'final_interview', label: '终面', icon: '🔥', desc: '总监级面试，压力测试+战略考察' },
];

const VOICE_OPTIONS: Record<string, string> = {
  professional_male: '专业男声',
  warm_male: '温和男声',
  elegant_male: '儒雅男声',
  professional_female: '专业女声',
  gentle_female: '温柔女声',
};

// ─── 主页面 ─────────────────────────────────
export default function RecruitmentPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [resume, setResume] = useState('');
  const [selectedJob, setSelectedJob] = useState<JobPost | null>(null);
  const [currentStage, setCurrentStage] = useState(0);
  const [stageResults, setStageResults] = useState<Record<string, { passed: boolean; score: number | null; feedback: string }>>({});
  const [phase, setPhase] = useState<Phase>('idle');
  const [screenResult, setScreenResult] = useState<ScreenResult | null>(null);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [processingStage, setProcessingStage] = useState('');
  const [selectedVoice, setSelectedVoice] = useState('professional_male');
  const [currentFeedback, setCurrentFeedback] = useState('');
  const [showJobPicker, setShowJobPicker] = useState(false);
  const [jobFilter, setJobFilter] = useState('');
  const [audioPlaying, setAudioPlaying] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wsRef = useRef<ReturnType<typeof createWsConnection> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<Phase>('idle');

  useEffect(() => {
    const r = searchParams.get('resume') || sessionStorage.getItem('resumeText') || '';
    setResume(r);
    const jobId = searchParams.get('jobId');
    if (jobId) {
      const job = JOB_LISTINGS.find(j => j.id === jobId);
      if (job) setSelectedJob(job);
    }
  }, [searchParams]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ─── 简历筛选 ─────────────────────────────────
  const handleScreening = useCallback(async () => {
    if (!resume.trim()) return;
    setPhase('processing');
    setProcessingStage('正在进行简历筛选...');

    try {
      const response = await fetch('/api/recruitment/screen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume,
          job: selectedJob ? {
            company: selectedJob.company,
            position: selectedJob.position,
            requirements: selectedJob.requirements,
            experience: selectedJob.experience,
            education: selectedJob.education,
          } : undefined,
        }),
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      const result: ScreenResult = data.data;
      setScreenResult(result);

      if (result.passed) {
        setStageResults(prev => ({ ...prev, screening: { passed: true, score: Math.round(result.stage2.totalScore / 10), feedback: result.overallComment } }));
        setPhase('passed');
      } else {
        setStageResults(prev => ({ ...prev, screening: { passed: false, score: Math.round(result.stage2.totalScore / 10), feedback: result.overallComment } }));
        setPhase('failed');
      }
    } catch (error) {
      console.error('Screening failed:', error);
      setPhase('idle');
    }
  }, [resume, selectedJob]);

  // ─── WebSocket 面试 ─────────────────────────────────
  const startInterview = useCallback((stage: Stage) => {
    setPhase('connecting');
    setMessages([]);
    setCurrentFeedback('');

    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = createWsConnection({
      path: '/ws/recruitment',
      onOpen: () => {
        setPhase('active');
        wsRef.current?.send({
          type: 'recruitment:start_stage',
          payload: {
            resume,
            targetPosition: selectedJob?.position || '通用岗位',
            companyName: selectedJob?.company || '某知名企业',
            stage,
            speaker: selectedVoice,
            stageScores: Object.fromEntries(Object.entries(stageResults).map(([k, v]) => [k, v.score])),
          },
        });
      },
      onMessage: (msg: WsMessage) => {
        switch (msg.type) {
          case 'recruitment:message': {
            const p = msg.payload as { speakerName: string; content: string; audioUrl?: string; round: number; maxRounds: number; stage: string };
            setMessages(prev => [...prev, { role: 'moderator', content: p.content, audioUrl: p.audioUrl, speakerName: p.speakerName }]);
            if (p.audioUrl) playAudio(p.audioUrl);
            break;
          }
          case 'recruitment:recognized': {
            const p = msg.payload as { text: string };
            setMessages(prev => [...prev, { role: 'user', content: p.text, speakerName: '你' }]);
            break;
          }
          case 'recruitment:processing': {
            const p = msg.payload as { stage: string };
            setPhase('processing');
            const stageLabels: Record<string, string> = { recognizing: '语音识别中...', thinking: 'AI 思考中...', speaking: '生成语音中...', generating_feedback: '生成评估反馈...' };
            setProcessingStage(stageLabels[p.stage] || '处理中...');
            break;
          }
          case 'recruitment:stage_complete': {
            const p = msg.payload as { text: string; audioUrl?: string; stage: string };
            setMessages(prev => [...prev, { role: 'assistant', content: p.text, audioUrl: p.audioUrl, speakerName: '面试官' }]);
            break;
          }
          case 'recruitment:feedback': {
            const p = msg.payload as { feedback: string; score: number | null; stage: string };
            setCurrentFeedback(p.feedback);
            const passed = p.score !== null ? p.score >= 6 : true;
            setStageResults(prev => ({ ...prev, [p.stage]: { passed, score: p.score, feedback: p.feedback } }));
            setPhase(passed ? 'passed' : 'failed');
            break;
          }
          case 'recruitment:error': {
            const p = msg.payload as { message: string };
            console.error('WS Error:', p.message);
            setPhase('active');
            break;
          }
        }
      },
      onClose: () => {
        if (phaseRef.current === 'active' || phaseRef.current === 'processing') {
          setPhase('idle');
        }
      },
      reconnect: false,
    });

    wsRef.current = ws;
  }, [resume, selectedJob, selectedVoice, stageResults]);

  // ─── 录音 ─────────────────────────────────
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(',')[1];
          wsRef.current?.send({ type: 'recruitment:audio', payload: { audioData: base64, format: 'webm' } });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Failed to start recording:', error);
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  }, []);

  // ─── 音频播放 ─────────────────────────────────
  const playAudio = useCallback((url: string) => {
    if (!url) return;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    const audio = new Audio(url);
    audio.onended = () => setAudioPlaying(null);
    audioRef.current = audio;
    setAudioPlaying(url);
    audio.play().catch(() => setAudioPlaying(null));
  }, []);

  const toggleAudio = useCallback((url: string) => {
    if (audioPlaying === url && audioRef.current) {
      audioRef.current.pause();
      setAudioPlaying(null);
    } else {
      playAudio(url);
    }
  }, [audioPlaying, playAudio]);

  // ─── 流程控制 ─────────────────────────────────
  const goToNextStage = useCallback(() => {
    const stages: Stage[] = ['screening', 'hr_interview', 'group_interview', 'final_interview'];
    const currentIdx = stages.indexOf(STAGES[currentStage].key as Stage);
    if (currentIdx < stages.length - 1) {
      setCurrentStage(currentIdx + 1);
      setPhase('idle');
      setMessages([]);
      setCurrentFeedback('');
      setScreenResult(null);
    }
  }, [currentStage]);

  const restartFlow = useCallback(() => {
    setCurrentStage(0);
    setPhase('idle');
    setStageResults({});
    setMessages([]);
    setCurrentFeedback('');
    setScreenResult(null);
  }, []);

  // ─── 渲染 ─────────────────────────────────
  return (
    <div className="min-h-screen bg-[#FAFAF8]">
      {/* 导航 */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur border-b border-[#E5E5E0]">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push('/')} className="text-sm text-[#6B7280] hover:text-[#D97706] transition-colors">首页</button>
            <span className="text-[#E5E5E0]">|</span>
            <span className="text-sm font-semibold text-[#1A1A1A]">模拟招聘流程</span>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/jobs')} className="text-sm text-[#6B7280] hover:text-[#D97706] transition-colors">大厂招聘</button>
            <button onClick={() => router.push('/history')} className="text-sm text-[#6B7280] hover:text-[#D97706] transition-colors">历史记录</button>
          </div>
        </div>
      </nav>

      {/* 步骤导航 */}
      <div className="bg-white border-b border-[#E5E5E0]">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            {STAGES.map((stage, idx) => {
              const stageKey = stage.key;
              const result = stageResults[stageKey];
              const isActive = idx === currentStage;
              const isCompleted = idx < currentStage || (result && result.passed);
              const isFailed = result && !result.passed;

              return (
                <div key={stage.key} className="flex items-center flex-1">
                  <div className="flex flex-col items-center flex-1">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition-all
                      ${isActive ? 'bg-[#D97706] text-white shadow-lg shadow-amber-200' : ''}
                      ${isCompleted && !isFailed ? 'bg-emerald-100 text-emerald-600' : ''}
                      ${isFailed ? 'bg-red-100 text-red-500' : ''}
                      ${!isActive && !isCompleted && !isFailed ? 'bg-gray-100 text-gray-400' : ''}
                    `}>
                      {isCompleted && !isFailed ? '✓' : isFailed ? '✗' : stage.icon}
                    </div>
                    <span className={`mt-1.5 text-xs font-medium ${isActive ? 'text-[#D97706]' : isCompleted ? 'text-emerald-600' : isFailed ? 'text-red-500' : 'text-gray-400'}`}>
                      {stage.label}
                    </span>
                    {result && result.score !== null && (
                      <span className={`text-xs ${result.passed ? 'text-emerald-600' : 'text-red-500'}`}>
                        {result.score}/10
                      </span>
                    )}
                  </div>
                  {idx < STAGES.length - 1 && (
                    <div className={`h-0.5 w-full mx-1 mt-[-12px] ${idx < currentStage ? 'bg-emerald-300' : 'bg-gray-200'}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* 简历与岗位信息 */}
        {phase === 'idle' && currentStage === 0 && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
              <h3 className="text-sm font-semibold text-[#1A1A1A] mb-3">简历内容</h3>
              <textarea
                value={resume}
                onChange={e => setResume(e.target.value)}
                placeholder="请粘贴你的简历内容..."
                className="w-full h-40 p-3 text-sm border border-[#E5E5E0] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#D97706]/30 focus:border-[#D97706]"
              />
            </div>

            <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-[#1A1A1A]">目标岗位</h3>
                <button onClick={() => setShowJobPicker(!showJobPicker)} className="text-xs text-[#D97706] hover:underline">
                  {selectedJob ? '更换岗位' : '选择岗位'}
                </button>
              </div>
              {selectedJob ? (
                <div className="flex items-center gap-3 p-3 bg-amber-50 rounded-lg">
                  <div className="w-10 h-10 rounded-lg bg-[#D97706] text-white flex items-center justify-center font-bold text-sm">{selectedJob.companyLogo}</div>
                  <div>
                    <p className="text-sm font-medium text-[#1A1A1A]">{selectedJob.company} · {selectedJob.position}</p>
                    <p className="text-xs text-[#6B7280]">{selectedJob.salary} · {selectedJob.experience}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#6B7280]">未选择岗位，将按通用标准筛选</p>
              )}

              {showJobPicker && (
                <div className="mt-3 border border-[#E5E5E0] rounded-lg overflow-hidden">
                  <input
                    value={jobFilter}
                    onChange={e => setJobFilter(e.target.value)}
                    placeholder="搜索岗位..."
                    className="w-full px-3 py-2 text-sm border-b border-[#E5E5E0] focus:outline-none focus:ring-2 focus:ring-[#D97706]/30"
                  />
                  <div className="max-h-48 overflow-y-auto">
                    {JOB_LISTINGS
                      .filter(j => !jobFilter || j.position.includes(jobFilter) || j.company.includes(jobFilter))
                      .map(job => (
                        <button key={job.id} onClick={() => { setSelectedJob(job); setShowJobPicker(false); }}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-amber-50 flex items-center gap-2 border-b border-[#E5E5E0] last:border-0">
                          <span className="w-6 h-6 rounded bg-[#D97706] text-white text-xs flex items-center justify-center font-bold">{job.companyLogo}</span>
                          <span className="text-[#1A1A1A]">{job.company} · {job.position}</span>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>

            <button onClick={handleScreening} disabled={!resume.trim()}
              className="w-full py-3 bg-[#D97706] text-white rounded-xl font-medium hover:bg-[#B45309] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg shadow-amber-200/50">
              开始简历筛选
            </button>
          </div>
        )}

        {/* 筛选结果 */}
        {screenResult && (phase === 'passed' || phase === 'failed') && currentStage === 0 && (
          <div className="space-y-4">
            <div className={`p-5 rounded-xl border ${phase === 'passed' ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl">{phase === 'passed' ? '🎉' : '❌'}</span>
                <div>
                  <h3 className={`font-semibold ${phase === 'passed' ? 'text-emerald-700' : 'text-red-700'}`}>
                    {phase === 'passed' ? '简历筛选通过' : '简历筛选未通过'}
                  </h3>
                  <p className="text-sm text-[#6B7280]">{screenResult.overallComment}</p>
                </div>
              </div>
            </div>

            {/* 评分雷达 */}
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
              <h4 className="text-sm font-semibold text-[#1A1A1A] mb-4">深度评分</h4>
              <div className="grid grid-cols-5 gap-3">
                {[
                  { label: '完整度', value: screenResult.stage2.scores.completeness, max: 20 },
                  { label: '量化度', value: screenResult.stage2.scores.quantification, max: 20 },
                  { label: '技能匹配', value: screenResult.stage2.scores.skillMatch, max: 20 },
                  { label: '发展潜力', value: screenResult.stage2.scores.potential, max: 20 },
                  { label: '亮点度', value: screenResult.stage2.scores.highlights, max: 20 },
                ].map(item => (
                  <div key={item.label} className="text-center">
                    <div className="relative w-14 h-14 mx-auto">
                      <svg className="w-14 h-14 -rotate-90" viewBox="0 0 36 36">
                        <circle cx="18" cy="18" r="14" fill="none" stroke="#F3F4F6" strokeWidth="3" />
                        <circle cx="18" cy="18" r="14" fill="none" stroke="#D97706" strokeWidth="3"
                          strokeDasharray={`${(item.value / item.max) * 88} 88`} strokeLinecap="round" />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-[#1A1A1A]">{item.value}</span>
                    </div>
                    <span className="text-xs text-[#6B7280] mt-1 block">{item.label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-[#E5E5E0] flex items-center justify-between">
                <span className="text-sm text-[#6B7280]">总分</span>
                <span className="text-lg font-bold text-[#D97706]">{screenResult.stage2.totalScore}/100</span>
              </div>
            </div>

            {/* 优劣势 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
                <h4 className="text-sm font-semibold text-emerald-600 mb-2">✓ 优势</h4>
                {screenResult.stage2.strengths.map((s, i) => (
                  <p key={i} className="text-sm text-[#1A1A1A] mb-1">• {s}</p>
                ))}
              </div>
              <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
                <h4 className="text-sm font-semibold text-red-500 mb-2">✗ 不足</h4>
                {screenResult.stage2.weaknesses.map((w, i) => (
                  <p key={i} className="text-sm text-[#1A1A1A] mb-1">• {w}</p>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              {phase === 'passed' ? (
                <button onClick={goToNextStage}
                  className="flex-1 py-3 bg-[#D97706] text-white rounded-xl font-medium hover:bg-[#B45309] transition-colors">
                  进入 HR 初面 →
                </button>
              ) : (
                <button onClick={restartFlow}
                  className="flex-1 py-3 bg-[#D97706] text-white rounded-xl font-medium hover:bg-[#B45309] transition-colors">
                  重新开始
                </button>
              )}
            </div>
          </div>
        )}

        {/* 面试阶段（HR/群面/终面） */}
        {(currentStage > 0) && (phase === 'idle' || phase === 'connecting') && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-6 text-center">
              <span className="text-4xl mb-3 block">{STAGES[currentStage].icon}</span>
              <h2 className="text-lg font-semibold text-[#1A1A1A] mb-2">{STAGES[currentStage].label}</h2>
              <p className="text-sm text-[#6B7280] mb-4">{STAGES[currentStage].desc}</p>
              {currentStage === 3 && (
                <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2 mb-4">
                  ⚠️ 终面面试官风格犀利，会深挖细节并施加压力，请做好充分准备
                </p>
              )}

              {/* 音色选择 */}
              <div className="flex items-center justify-center gap-2 mb-4">
                <span className="text-xs text-[#6B7280]">面试官音色：</span>
                <select value={selectedVoice} onChange={e => setSelectedVoice(e.target.value)}
                  className="text-sm border border-[#E5E5E0] rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[#D97706]/30">
                  {Object.entries(VOICE_OPTIONS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>

              <button onClick={() => startInterview(STAGES[currentStage].key as Stage)}
                className="px-8 py-3 bg-[#D97706] text-white rounded-xl font-medium hover:bg-[#B45309] transition-colors shadow-lg shadow-amber-200/50">
                开始{STAGES[currentStage].label}
              </button>
            </div>
          </div>
        )}

        {/* 面试进行中 */}
        {(phase === 'active' || phase === 'processing') && currentStage > 0 && (
          <div className="space-y-3">
            {/* 阶段标题 */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-lg">{STAGES[currentStage].icon}</span>
                <span className="text-sm font-semibold text-[#1A1A1A]">{STAGES[currentStage].label}进行中</span>
              </div>
              <button onClick={() => wsRef.current?.send({ type: 'recruitment:end_stage', payload: {} })}
                className="text-xs text-red-500 hover:underline">结束面试</button>
            </div>

            {/* 聊天区域 */}
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-4 h-[50vh] overflow-y-auto">
              {messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const speakerColors: Record<string, string> = {
                  user: 'bg-[#D97706] text-white',
                  assistant: 'bg-gray-100 text-[#1A1A1A]',
                  moderator: 'bg-blue-50 text-[#1A1A1A] border border-blue-200',
                  candidate_a: 'bg-purple-50 text-[#1A1A1A] border border-purple-200',
                  candidate_b: 'bg-teal-50 text-[#1A1A1A] border border-teal-200',
                };

                return (
                  <div key={idx} className={`flex mb-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] ${isUser ? '' : ''}`}>
                      {!isUser && msg.speakerName && (
                        <span className={`text-xs font-medium mb-1 block ${
                          msg.role === 'moderator' ? 'text-blue-600' :
                          msg.role === 'candidate_a' ? 'text-purple-600' :
                          msg.role === 'candidate_b' ? 'text-teal-600' :
                          'text-[#6B7280]'
                        }`}>{msg.speakerName}</span>
                      )}
                      <div className={`px-3 py-2 rounded-xl text-sm ${speakerColors[msg.role] || speakerColors.assistant}`}>
                        {msg.content}
                      </div>
                      {msg.audioUrl && (
                        <button onClick={() => toggleAudio(msg.audioUrl!)}
                          className="mt-1 text-xs text-[#D97706] hover:underline">
                          {audioPlaying === msg.audioUrl ? '⏸ 暂停' : '▶ 播放'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {phase === 'processing' && (
                <div className="flex items-center gap-2 text-sm text-[#6B7280]">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-[#D97706] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 bg-[#D97706] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 bg-[#D97706] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  <span>{processingStage}</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* 录音按钮 */}
            <div className="flex justify-center">
              <button
                onMouseDown={startRecording}
                onMouseUp={stopRecording}
                onTouchStart={startRecording}
                onTouchEnd={stopRecording}
                disabled={phase === 'processing'}
                className={`w-16 h-16 rounded-full flex items-center justify-center text-white text-xl transition-all
                  ${isRecording ? 'bg-red-500 scale-110 shadow-lg shadow-red-200' : 'bg-[#D97706] hover:bg-[#B45309] shadow-lg shadow-amber-200/50'}
                  ${phase === 'processing' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {isRecording ? '⏹' : '🎤'}
              </button>
            </div>
            <p className="text-center text-xs text-[#6B7280]">{isRecording ? '松开发送' : '按住说话'}</p>
          </div>
        )}

        {/* 阶段通过/失败 */}
        {(phase === 'passed' || phase === 'failed') && currentStage > 0 && (
          <div className="space-y-4">
            <div className={`p-5 rounded-xl border ${phase === 'passed' ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
              <div className="flex items-center gap-3">
                <span className="text-2xl">{phase === 'passed' ? '🎉' : '❌'}</span>
                <div>
                  <h3 className={`font-semibold ${phase === 'passed' ? 'text-emerald-700' : 'text-red-700'}`}>
                    {STAGES[currentStage].label}{phase === 'passed' ? '通过' : '未通过'}
                  </h3>
                  {stageResults[STAGES[currentStage].key]?.score !== null && (
                    <p className="text-sm text-[#6B7280]">
                      评分：{stageResults[STAGES[currentStage].key]?.score}/10
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* 反馈 */}
            {currentFeedback && (
              <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
                <h4 className="text-sm font-semibold text-[#1A1A1A] mb-3">评估反馈</h4>
                <div className="prose prose-sm max-w-none text-[#1A1A1A]">
                  {currentFeedback.split('\n').map((line, i) => {
                    if (line.startsWith('## ')) return <h3 key={i} className="text-base font-semibold text-[#1A1A1A] mt-3 mb-1">{line.replace('## ', '')}</h3>;
                    if (line.startsWith('- ')) return <p key={i} className="text-sm text-[#1A1A1A] pl-3">{line}</p>;
                    return line.trim() ? <p key={i} className="text-sm text-[#1A1A1A]">{line}</p> : null;
                  })}
                </div>
              </div>
            )}

            <div className="flex gap-3">
              {phase === 'passed' && currentStage < STAGES.length - 1 ? (
                <button onClick={goToNextStage}
                  className="flex-1 py-3 bg-[#D97706] text-white rounded-xl font-medium hover:bg-[#B45309] transition-colors">
                  进入{STAGES[currentStage + 1]?.label} →
                </button>
              ) : phase === 'passed' && currentStage === STAGES.length - 1 ? (
                <div className="flex-1 text-center py-3 bg-emerald-600 text-white rounded-xl font-semibold">
                  🎊 恭喜！你已通过全部面试流程！
                </div>
              ) : null}
              <button onClick={restartFlow}
                className="px-6 py-3 border border-[#E5E5E0] text-[#6B7280] rounded-xl hover:bg-gray-50 transition-colors">
                重新开始
              </button>
            </div>
          </div>
        )}

        {/* 处理中状态（简历筛选） */}
        {phase === 'processing' && currentStage === 0 && (
          <div className="bg-white rounded-xl border border-[#E5E5E0] p-8 text-center">
            <div className="flex justify-center gap-1 mb-4">
              <span className="w-2 h-2 bg-[#D97706] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 bg-[#D97706] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 bg-[#D97706] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <p className="text-sm text-[#6B7280]">{processingStage}</p>
          </div>
        )}
      </div>
    </div>
  );
}
