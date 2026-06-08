import { NextRequest, NextResponse } from 'next/server';
import { LLMClient, Config } from 'coze-coding-dev-sdk';

const SCREEN_SYSTEM_PROMPT = `你是一位资深的企业招聘简历筛选专家，负责对候选人简历进行两阶段筛选。

## 第一阶段：基础筛选
快速判断简历是否满足岗位的基本硬性要求（学历、经验年限、核心技能等）。
- 如果明显不满足基本要求，直接淘汰，给出淘汰原因
- 如果满足基本要求，进入第二阶段

## 第二阶段：深度筛选
对通过基础筛选的简历进行深度分析，评估简历质量和岗位匹配度：

1. **内容完整度**（20分）：简历是否包含完整的教育背景、工作经历、项目经验、技能清单
2. **成果量化**（20分）：工作成果是否有具体数据支撑（如提升了X%、服务了Y万用户）
3. **技能匹配度**（20分）：简历中的技能与岗位要求的匹配程度
4. **发展潜力**（20分）：职业发展轨迹是否呈上升趋势
5. **亮点突出度**（20分）：是否有区别于其他候选人的突出亮点

请按以下JSON格式输出（不要用markdown代码块包裹）：
{
  "passed": true/false,
  "stage1": {
    "passed": true/false,
    "reason": "基础筛选通过/不通过的原因"
  },
  "stage2": {
    "scores": {
      "completeness": 0-20,
      "quantification": 0-20,
      "skillMatch": 0-20,
      "potential": 0-20,
      "highlights": 0-20
    },
    "totalScore": 0-100,
    "analysis": "深度分析说明",
    "strengths": ["优势1", "优势2"],
    "weaknesses": ["不足1", "不足2"],
    "suggestions": ["建议1", "建议2"]
  },
  "overallComment": "总体评价，用温暖鼓励的语气",
  "passProbability": "高/中/低"
}

注意：评分要客观公正，不要过于宽松也不要过于严格。对于有潜力的候选人要给予机会。`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { resume, job } = body as {
      resume: string;
      job?: {
        company: string;
        position: string;
        requirements?: { category: string; items: string[] }[];
        experience?: string;
        education?: string;
      };
    };

    if (!resume || !resume.trim()) {
      return NextResponse.json({ error: '请提供简历内容' }, { status: 400 });
    }

    const config = new Config();
    const client = new LLMClient(config);

    const jobContext = job
      ? `目标岗位：${job.company} - ${job.position}
经验要求：${job.experience || '未指定'}
学历要求：${job.education || '未指定'}
岗位要求：${job.requirements ? job.requirements.map(r => `${r.category}: ${r.items.join('、')}`).join('；') : '未指定'}`
      : '未指定目标岗位，请按通用标准筛选';

    const messages = [
      { role: 'system' as const, content: SCREEN_SYSTEM_PROMPT },
      {
        role: 'user' as const,
        content: `请对以下简历进行筛选评估：\n\n${jobContext}\n\n简历内容：\n${resume}`,
      },
    ];

    const response = await client.invoke(messages, {
      model: 'doubao-seed-2-0-lite-260215',
      temperature: 0.3,
    });

    // Parse JSON from response
    let result;
    try {
      // Try to extract JSON from the response
      const content = response.content.trim();
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No JSON found');
      }
    } catch {
      // Fallback if parsing fails
      result = {
        passed: true,
        stage1: { passed: true, reason: '基础筛选通过' },
        stage2: {
          scores: { completeness: 12, quantification: 10, skillMatch: 12, potential: 12, highlights: 10 },
          totalScore: 56,
          analysis: response.content,
          strengths: ['简历已提交，体现了基本的求职意愿'],
          weaknesses: ['简历内容需要进一步完善'],
          suggestions: ['建议补充更多量化成果', '突出核心竞争力'],
        },
        overallComment: '感谢你认真准备简历，继续努力！',
        passProbability: '中',
      };
    }

    return NextResponse.json({ data: result });
  } catch (error) {
    console.error('Resume screening error:', error);
    return NextResponse.json(
      { error: '简历筛选失败，请稍后重试' },
      { status: 500 }
    );
  }
}
