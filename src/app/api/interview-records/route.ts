import { NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export interface InterviewRecord {
  id: string;
  resume_text: string;
  target_position: string | null;
  score: number | null;
  summary: string | null;
  strengths: string | null;
  improvements: string | null;
  tips: string | null;
  messages: ChatMessageDb[];
  question_count: number | null;
  duration_seconds: number | null;
  status: string;
  created_at: string;
}

export interface ChatMessageDb {
  role: 'user' | 'assistant' | 'system';
  content: string;
  audioUrl?: string;
}

// GET /api/interview-records - 获取面试历史列表
export async function GET() {
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('interview_records')
      .select('id, target_position, score, question_count, duration_seconds, status, created_at')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw new Error(`查询面试记录失败: ${error.message}`);

    return NextResponse.json({ data });
  } catch (error) {
    console.error('获取面试记录失败:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '获取面试记录失败' },
      { status: 500 }
    );
  }
}

// POST /api/interview-records - 创建面试记录
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      resume_text,
      target_position,
      score,
      summary,
      strengths,
      improvements,
      tips,
      messages,
      question_count,
      duration_seconds,
    } = body;

    if (!resume_text) {
      return NextResponse.json({ error: '简历内容不能为空' }, { status: 400 });
    }

    const client = getSupabaseClient();
    const { data, error } = await client
      .from('interview_records')
      .insert({
        resume_text,
        target_position: target_position || null,
        score: score || null,
        summary: summary || null,
        strengths: strengths || null,
        improvements: improvements || null,
        tips: tips || null,
        messages: messages || [],
        question_count: question_count || 0,
        duration_seconds: duration_seconds || 0,
        status: 'completed',
      })
      .select('id')
      .single();

    if (error) throw new Error(`保存面试记录失败: ${error.message}`);

    return NextResponse.json({ data: { id: data?.id } });
  } catch (error) {
    console.error('保存面试记录失败:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '保存面试记录失败' },
      { status: 500 }
    );
  }
}
