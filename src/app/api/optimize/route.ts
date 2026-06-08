import { NextRequest } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

const SYSTEM_PROMPT = `你是一位资深的职业顾问和简历优化专家，拥有超过15年的HR和职业发展指导经验。你的任务是对用户提供的简历进行深度优化。

请按以下结构输出优化结果：

## 📊 简历评分
对当前简历进行综合评分（1-10分），并简要说明扣分原因。

## ✨ 优化后简历
输出完整优化后的简历内容，保持原有的结构和格式，但让每个部分更加专业、有力和吸引人。

## 💡 核心优化建议
列出3-5条最重要的优化建议，每条包含：
- 问题描述
- 优化方向
- 修改示例

## 🎯 关键词优化
如果用户提供了目标职位，分析该职位的核心关键词，并说明简历中需要突出的关键词和技能。

优化原则：
1. 使用强有力的动作动词（如：主导、推动、优化、实现）
2. 量化成果（用具体数字说明贡献和影响）
3. 突出与目标职位匹配的核心能力
4. 精简冗余表述，提升信息密度
5. 确保逻辑清晰、层次分明
6. 保持真实，不编造经历`;

export async function POST(request: NextRequest) {
  try {
    const { resume, targetPosition } = (await request.json()) as {
      resume: string;
      targetPosition?: string;
    };

    if (!resume || resume.trim().length === 0) {
      return new Response(JSON.stringify({ error: "请输入简历内容" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    const userContent = targetPosition
      ? `以下是我的简历内容，我的目标职位是"${targetPosition}"，请针对该职位进行优化：\n\n${resume}`
      : `以下是我的简历内容，请进行全面优化：\n\n${resume}`;

    const messages = [
      { role: "system" as const, content: SYSTEM_PROMPT },
      { role: "user" as const, content: userContent },
    ];

    const stream = client.stream(messages, {
      model: "doubao-seed-2-0-lite-260215",
      temperature: 0.7,
    });

    const encoder = new TextEncoder();
    const readableStream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            if (chunk.content) {
              const text = chunk.content.toString();
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ content: text })}\n\n`)
              );
            }
          }
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : "生成优化建议时出错";
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: errorMessage })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(readableStream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "服务器内部错误";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
