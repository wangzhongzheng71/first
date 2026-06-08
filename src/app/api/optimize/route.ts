import { NextRequest } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

const SYSTEM_PROMPT = `你是一位资深的职业顾问和简历优化专家，拥有超过15年的HR和职业发展指导经验。你的任务是对用户提供的简历进行深度优化，并给予温暖鼓励的反馈。

请按以下结构输出优化结果：

## 🌟 鼓励与肯定
先用1-2句温暖的话语肯定用户准备简历的努力，点出简历中的亮点，让用户感受到被认可。

## 📊 简历评分
对当前简历进行综合评分（1-10分），用温和建设性的语气说明扣分原因，避免过于严厉的批评。

## ✨ 优化后简历
输出完整优化后的简历内容，保持原有的结构和格式，但让每个部分更加专业、有力和吸引人。

## 💡 核心优化建议
列出3-5条最重要的优化建议，每条包含：
- 问题描述（用鼓励性语气，如"这部分可以更好"而非"这很糟糕"）
- 优化方向
- 修改示例

## 🎯 关键词优化
如果用户提供了目标职位，分析该职位的核心关键词，并说明简历中需要突出的关键词和技能。

## 💬 打气寄语
用真诚温暖的语言给用户一段鼓励，强调每个人的简历都有优化空间，相信TA一定能打造出出色的简历。

优化原则：
1. 使用强有力的动作动词（如：主导、推动、优化、实现）
2. 量化成果（用具体数字说明贡献和影响）
3. 突出与目标职位匹配的核心能力
4. 精简冗余表述，提升信息密度
5. 确保逻辑清晰、层次分明
6. 保持真实，不编造经历
7. 语气温暖鼓励，像朋友一样给出建议`;

const IMAGE_EXTRACTION_PROMPT = `你是一位专业的简历内容提取专家。请仔细阅读这张简历图片，将其中所有文字内容完整、准确地提取出来。

要求：
1. 保持原文结构，包括标题、段落、列表等
2. 不遗漏任何文字信息
3. 不添加任何原文没有的内容
4. 如果有模糊不清的文字，尽量推断并用[模糊]标注
5. 按照原文的排版顺序提取

请直接输出提取的文字内容，不要添加任何解释说明。`;

interface OptimizeRequest {
  resume: string;
  targetPosition?: string;
  imageDataUri?: string;
  isImage?: boolean;
  fileName?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as OptimizeRequest;
    const { resume, targetPosition, imageDataUri, isImage } = body;

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    // Determine the model: use vision model for image inputs
    const model = isImage && imageDataUri
      ? "doubao-seed-2-0-pro-260215"
      : "doubao-seed-2-0-lite-260215";

    let messages: Array<{
      role: "system" | "user" | "assistant";
      content: string | Array<{
        type: "text" | "image_url";
        text?: string;
        image_url?: { url: string; detail?: "high" | "low" };
      }>;
    }>;

    if (isImage && imageDataUri) {
      // Image mode: first extract text, then optimize
      // Step 1: Extract text from image using vision model
      const extractionMessages = [
        {
          role: "system" as const,
          content: IMAGE_EXTRACTION_PROMPT,
        },
        {
          role: "user" as const,
          content: [
            {
              type: "image_url" as const,
              image_url: { url: imageDataUri, detail: "high" as const },
            },
            {
              type: "text" as const,
              text: "请提取这张简历图片中的所有文字内容。",
            },
          ],
        },
      ];

      // Extract text first via non-streaming call
      const extractionResponse = await client.invoke(extractionMessages, {
        model: "doubao-seed-2-0-pro-260215",
        temperature: 0.1,
      });

      const extractedText = extractionResponse.content;

      if (!extractedText || extractedText.trim().length === 0) {
        return new Response(
          JSON.stringify({ error: "无法从图片中识别简历内容，请重新上传更清晰的图片" }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      // Step 2: Optimize the extracted text (streaming)
      const userContent = targetPosition
        ? `以下是从图片中提取的简历内容，我的目标职位是"${targetPosition}"，请针对该职位进行优化：\n\n${extractedText}`
        : `以下是从图片中提取的简历内容，请进行全面优化：\n\n${extractedText}`;

      messages = [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ];
    } else {
      // Text mode
      if (!resume || resume.trim().length === 0) {
        return new Response(
          JSON.stringify({ error: "请输入简历内容" }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      const userContent = targetPosition
        ? `以下是我的简历内容，我的目标职位是"${targetPosition}"，请针对该职位进行优化：\n\n${resume}`
        : `以下是我的简历内容，请进行全面优化：\n\n${resume}`;

      messages = [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ];
    }

    const stream = client.stream(messages, {
      model,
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
