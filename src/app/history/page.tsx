'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

interface InterviewListItem {
  id: string;
  target_position: string | null;
  score: number | null;
  question_count: number | null;
  duration_seconds: number | null;
  status: string;
  created_at: string;
}

export default function HistoryPage() {
  const [records, setRecords] = useState<InterviewListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRecords = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/interview-records');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '获取记录失败');
      setRecords(data.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取记录失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这条面试记录吗？')) return;
    try {
      const res = await fetch(`/api/interview-records/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('删除失败');
      setRecords((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : '删除失败');
    }
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '--';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}分${s}秒`;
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

  const getScoreColor = (score: number | null) => {
    if (!score) return 'text-gray-400';
    if (score >= 8) return 'text-emerald-600';
    if (score >= 6) return 'text-amber-600';
    if (score >= 4) return 'text-orange-500';
    return 'text-red-500';
  };

  const getScoreBg = (score: number | null) => {
    if (!score) return 'bg-gray-100';
    if (score >= 8) return 'bg-emerald-50 border-emerald-200';
    if (score >= 6) return 'bg-amber-50 border-amber-200';
    if (score >= 4) return 'bg-orange-50 border-orange-200';
    return 'bg-red-50 border-red-200';
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8]">
      {/* Header */}
      <header className="border-b border-[#E5E5E0] bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-[#6B7280] hover:text-[#D97706] transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
              </svg>
            </Link>
            <h1 className="text-xl font-semibold text-[#1A1A1A]">面试历史记录</h1>
          </div>
          <Link
            href="/jobs"
            className="text-xs px-3 py-1.5 rounded-lg border border-[#E5E5E0] hover:bg-[#FEF3C7] hover:border-[#D97706] text-[#6B7280] hover:text-[#92400E] transition-all"
          >
            大厂招聘
          </Link>
          <Link
            href="/interview"
            className="px-4 py-2 bg-[#D97706] text-white rounded-lg hover:bg-[#B45309] transition-all hover:-translate-y-0.5 hover:shadow-md text-sm font-medium"
          >
            开始新面试
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#D97706] border-t-transparent" />
            <span className="ml-3 text-[#6B7280]">加载中...</span>
          </div>
        ) : error ? (
          <div className="text-center py-20">
            <div className="text-red-500 mb-4">{error}</div>
            <button
              onClick={fetchRecords}
              className="px-4 py-2 bg-[#D97706] text-white rounded-lg hover:bg-[#B45309] transition-colors text-sm"
            >
              重试
            </button>
          </div>
        ) : records.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-amber-50 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-[#D97706]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-[#1A1A1A] mb-2">暂无面试记录</h3>
            <p className="text-[#6B7280] mb-6">完成一次 AI 模拟面试后，记录会自动保存在这里</p>
            <Link
              href="/interview"
              className="inline-flex items-center px-5 py-2.5 bg-[#D97706] text-white rounded-lg hover:bg-[#B45309] transition-all hover:-translate-y-0.5 hover:shadow-md text-sm font-medium"
            >
              开始面试
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {records.map((record) => (
              <div
                key={record.id}
                className={`rounded-xl border p-5 bg-white hover:shadow-md transition-all ${getScoreBg(record.score)}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-medium text-[#1A1A1A] truncate">
                        {record.target_position || '通用面试'}
                      </h3>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[#FEF3C7] text-[#D97706]">
                        {record.question_count || 0} 轮问答
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-[#6B7280]">
                      <span className="flex items-center gap-1">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        {formatDuration(record.duration_seconds)}
                      </span>
                      <span className="flex items-center gap-1">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                        </svg>
                        {formatDate(record.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 ml-4">
                    {/* Score */}
                    {record.score ? (
                      <div className="text-center">
                        <div className={`text-3xl font-bold ${getScoreColor(record.score)}`}>
                          {record.score}
                        </div>
                        <div className="text-xs text-[#6B7280] mt-0.5">/10分</div>
                      </div>
                    ) : (
                      <div className="text-center">
                        <div className="text-3xl font-bold text-gray-300">--</div>
                        <div className="text-xs text-[#6B7280] mt-0.5">/10分</div>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-col gap-2">
                      <Link
                        href={`/history/${record.id}`}
                        className="px-3 py-1.5 text-xs font-medium text-[#D97706] bg-[#FEF3C7] rounded-lg hover:bg-[#FDE68A] transition-colors text-center"
                      >
                        查看详情
                      </Link>
                      <button
                        onClick={() => handleDelete(record.id)}
                        className="px-3 py-1.5 text-xs font-medium text-red-500 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                      >
                        删除
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
