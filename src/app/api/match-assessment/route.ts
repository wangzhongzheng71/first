import { NextRequest } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";
import type { JobPost } from "@/data/jobs";

const MATCH_ASSESSMENT_PROMPT = `你是一位资深的大厂猎头和职业规划师，拥有超过10年的互联网行业人才评估经验。你擅长分析候选人与目标岗位的匹配程度，并给出建设性的评估和建议。

请根据候选人简历和目标岗位信息，输出以下评估内容：

## 🌟 亮点肯定
先用1-2句积极的话肯定候选人的优势，让TA看到自己的闪光点。

## 📊 适配度评估
对候选人与目标岗位的整体匹配度进行评分（0-100%），并从以下维度分别打分：
- **技能匹配度**：核心技能与岗位要求的吻合程度
- **经验匹配度**：工作经历和项目经验的相关性
- **学历匹配度**：学历背景是否满足要求
- **软技能匹配度**：沟通、协作、领导力等软实力

每个维度用百分比评分，并简要说明评分理由。

## 🎯 投递成功率评估
基于综合分析，给出投递成功率评分（0-100%），并分析以下因素：
- **加分项**：候选人有哪些突出优势
- **减分项**：哪些方面可能成为短板
- **竞争分析**：该岗位的竞争激烈程度和候选人相对位置

## 💡 提升建议
给出3-5条具体的提升建议，帮助候选人提高适配度和投递成功率：
- 短期内可以优化的简历策略
- 面试中如何扬长避短
- 中长期可以提升的方向

## 💬 鼓励寄语
用真诚的语言鼓励候选人，相信TA有能力获得理想的 offer。

评估原则：
1. 客观公正，既不过度乐观也不过度悲观
2. 建设性反馈，每条减分项都配以改进建议
3. 基于行业真实标准，参考大厂招聘实际要求
4. 语气温暖鼓励，像职业导师一样给出建议`;

interface MatchAssessmentRequest {
  resume: string;
  job: JobPost;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as MatchAssessmentRequest;
    const { resume, job } = body;

    if (!resume || resume.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: "请输入简历内容" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    const jobDescription = `
【目标岗位】
公司：${job.company}
职位：${job.position}
部门：${job.department}
地点：${job.location}
薪资：${job.salary}
经验要求：${job.experience}
学历要求：${job.education}
岗位类型：${job.type}
技能标签：${job.tags.join("、")}

【岗位职责】
${job.responsibilities.map((r, i) => `${i + 1}. ${r}`).join("\n")}

【岗位要求】
${job.requirements.map((r) => `${r.category}：\n${r.items.map((item) => `  - ${item}`).join("\n")}`).join("\n")}
`.trim();

    const userContent = `以下是我的简历内容，请评估我与上述岗位的适配度和投递成功率：

---
${resume}
---`;

    const messages = [
      { role: "system" as const, content: MATCH_ASSESSMENT_PROMPT },
      {
        role: "user" as const,
        content: `${jobDescription}\n\n${userContent}`,
      },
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
            error instanceof Error ? error.message : "生成评估时出错";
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
