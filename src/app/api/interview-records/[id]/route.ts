import { NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// GET /api/interview-records/[id] - 获取单条面试记录详情
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('interview_records')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(`查询面试记录失败: ${error.message}`);
    if (!data) {
      return NextResponse.json({ error: '面试记录不存在' }, { status: 404 });
    }

    return NextResponse.json({ data });
  } catch (error) {
    console.error('获取面试记录详情失败:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '获取面试记录详情失败' },
      { status: 500 }
    );
  }
}

// DELETE /api/interview-records/[id] - 删除面试记录
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const client = getSupabaseClient();
    const { error } = await client
      .from('interview_records')
      .delete()
      .eq('id', id);

    if (error) throw new Error(`删除面试记录失败: ${error.message}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除面试记录失败:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '删除面试记录失败' },
      { status: 500 }
    );
  }
}
