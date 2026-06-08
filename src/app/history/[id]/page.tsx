'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

interface DisplayMessage {
  role: 'user' | 'assistant';
  content: string;
  audioUrl?: string;
}

interface InterviewDetail {
  id: string;
  resume_text: string;
  target_position: string | null;
  score: number | null;
  summary: string | null;
  strengths: string | null;
  improvements: string | null;
  tips: string | null;
  messages: DisplayMessage[];
  question_count: number | null;
  duration_seconds: number | null;
  status: string;
  created_at: string;
}

export default function HistoryDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [record, setRecord] = useState<InterviewDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [playingAudio, setPlayingAudio] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);

  const fetchRecord = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/interview-records/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '获取记录失败');
      setRecord(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取记录失败');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchRecord();
  }, [fetchRecord]);

  useEffect(() => {
    return () => {
      if (audioEl) {
        audioEl.pause();
      }
    };
  }, [audioEl]);

  const playAudio = (url: string, msgIdx: string) => {
    if (audioEl) {
      audioEl.pause();
    }
    if (playingAudio === msgIdx) {
      setPlayingAudio(null);
      return;
    }
    const audio = new Audio(url);
    audio.onended = () => setPlayingAudio(null);
    audio.onerror = () => setPlayingAudio(null);
    audio.play();
    setAudioEl(audio);
    setPlayingAudio(msgIdx);
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '--';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}分${s}秒`;
  };

  const getScoreColor = (score: number | null) => {
    if (!score) return 'text-gray-400';
    if (score >= 8) return 'text-emerald-600';
    if (score >= 6) return 'text-amber-600';
    if (score >= 4) return 'text-orange-500';
    return 'text-red-500';
  };

  const getScoreRing = (score: number | null) => {
    if (!score) return 'from-gray-200 to-gray-300';
    if (score >= 8) return 'from-emerald-400 to-emerald-600';
    if (score >= 6) return 'from-amber-400 to-amber-600';
    if (score >= 4) return 'from-orange-400 to-orange-600';
    return 'from-red-400 to-red-600';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAF8] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#D97706] border-t-transparent" />
        <span className="ml-3 text-[#6B7280]">加载中...</span>
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="min-h-screen bg-[#FAFAF8] flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 mb-4">{error || '记录不存在'}</div>
          <Link href="/history" className="text-[#D97706] hover:underline">返回历史记录</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF8]">
      {/* Header */}
      <header className="border-b border-[#E5E5E0] bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-4">
          <Link href="/history" className="text-[#6B7280] hover:text-[#D97706] transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
          </Link>
          <h1 className="text-xl font-semibold text-[#1A1A1A]">面试详情</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Overview Card */}
        <div className="bg-white rounded-xl border border-[#E5E5E0] p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-[#1A1A1A] mb-1">
                {record.target_position || '通用面试'}
              </h2>
              <div className="flex items-center gap-4 text-sm text-[#6B7280] mt-2">
                <span>{formatDate(record.created_at)}</span>
                <span>面试时长 {formatDuration(record.duration_seconds)}</span>
                <span>{record.question_count || 0} 轮问答</span>
              </div>
            </div>

            {/* Score Ring */}
            <div className="flex-shrink-0 text-center">
              <div className={`w-20 h-20 rounded-full bg-gradient-to-br ${getScoreRing(record.score)} flex items-center justify-center shadow-lg`}>
                <div className="w-16 h-16 rounded-full bg-white flex flex-col items-center justify-center">
                  <span className={`text-2xl font-bold ${getScoreColor(record.score)}`}>
                    {record.score || '--'}
                  </span>
                  <span className="text-[10px] text-[#6B7280]">/10分</span>
                </div>
              </div>
            </div>
          </div>

          {/* Summary */}
          {record.summary && (
            <div className="mt-4 p-4 bg-[#FAFAF8] rounded-lg">
              <p className="text-sm text-[#1A1A1A] leading-relaxed">{record.summary}</p>
            </div>
          )}
        </div>

        {/* Feedback Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Strengths */}
          <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="font-medium text-[#1A1A1A]">优势表现</h3>
            </div>
            <p className="text-sm text-[#6B7280] leading-relaxed whitespace-pre-line">
              {record.strengths || '暂无评估'}
            </p>
          </div>

          {/* Improvements */}
          <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                </svg>
              </div>
              <h3 className="font-medium text-[#1A1A1A]">改进建议</h3>
            </div>
            <p className="text-sm text-[#6B7280] leading-relaxed whitespace-pre-line">
              {record.improvements || '暂无评估'}
            </p>
          </div>

          {/* Tips */}
          <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" />
                </svg>
              </div>
              <h3 className="font-medium text-[#1A1A1A]">面试技巧</h3>
            </div>
            <p className="text-sm text-[#6B7280] leading-relaxed whitespace-pre-line">
              {record.tips || '暂无建议'}
            </p>
          </div>
        </div>

        {/* Interview Transcript */}
        <div className="bg-white rounded-xl border border-[#E5E5E0] p-6">
          <h3 className="font-medium text-[#1A1A1A] mb-4 flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-[#D97706]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 01-.825-.242m9.345-8.334a2.126 2.126 0 00-.476-.095 48.64 48.64 0 00-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0011.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
            </svg>
            面试对话记录
          </h3>
          <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
            {record.messages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-[#D97706] text-white rounded-br-md'
                    : 'bg-[#F5F5F0] text-[#1A1A1A] rounded-bl-md'
                }`}>
                  <div className="flex items-start gap-2">
                    <p className="text-sm leading-relaxed whitespace-pre-line">{msg.content}</p>
                    {msg.role === 'assistant' && msg.audioUrl && (
                      <button
                        onClick={() => playAudio(msg.audioUrl!, `msg-${idx}`)}
                        className="flex-shrink-0 mt-1 w-7 h-7 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"
                        title="播放语音"
                      >
                        {playingAudio === `msg-${idx}` ? (
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                          </svg>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Resume */}
        <details className="bg-white rounded-xl border border-[#E5E5E0] overflow-hidden">
          <summary className="p-5 cursor-pointer hover:bg-[#FAFAF8] transition-colors flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-[#6B7280]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
            </svg>
            <span className="font-medium text-[#1A1A1A]">查看原始简历</span>
          </summary>
          <div className="px-5 pb-5">
            <pre className="text-sm text-[#6B7280] whitespace-pre-wrap leading-relaxed bg-[#FAFAF8] p-4 rounded-lg font-mono">
              {record.resume_text}
            </pre>
          </div>
        </details>
      </main>
    </div>
  );
}
