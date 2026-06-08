import { WebSocket, type WebSocketServer } from 'ws';
import { LLMClient, TTSClient, ASRClient, Config } from 'coze-coding-dev-sdk';
import { getSupabaseClient } from '@/storage/database/supabase-client';

interface WsMessage {
  type: string;
  payload: unknown;
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface DisplayMessage {
  role: 'user' | 'assistant' | 'candidate_a' | 'candidate_b' | 'moderator';
  content: string;
  audioUrl?: string;
  speakerName?: string;
}

interface RecruitmentSession {
  resume: string;
  targetPosition: string;
  companyName: string;
  stage: 'hr_interview' | 'group_interview' | 'final_interview';
  history: ChatMessage[];
  round: number;
  maxRounds: number;
  isComplete: boolean;
  startTime: number;
  displayMessages: DisplayMessage[];
  speaker: string;
  stageScores: Record<string, number | null>;
  currentGroupQuestion: string;
  groupRound: number;
  maxGroupRounds: number;
}

const VOICE_OPTIONS: Record<string, string> = {
  'professional_male': 'zh_male_m191_uranus_bigtts',
  'warm_male': 'zh_male_taocheng_uranus_bigtts',
  'elegant_male': 'zh_male_ruyayichen_saturn_bigtts',
  'professional_female': 'zh_female_xiaohe_uranus_bigtts',
  'gentle_female': 'zh_female_vv_uranus_bigtts',
};

const VOICE_LABELS: Record<string, string> = {
  'professional_male': '专业男声',
  'warm_male': '温和男声',
  'elegant_male': '儒雅男声',
  'professional_female': '专业女声',
  'gentle_female': '温柔女声',
};

const HR_SYSTEM_PROMPT = `你是一位资深的企业 HR 面试官，拥有超过10年的人才招聘经验。你正在对公司候选人进行初面，这是公司招聘流程的第三轮（简历筛选和AI深度筛选已通过）。

面试规则：
1. 每次只问一个问题，等待候选人回答后再问下一个
2. 问题必须围绕 HR 面试的核心维度展开：
   - 自我介绍与职业背景
   - 离职原因与求职动机
   - 职业规划与发展方向
   - 团队协作与沟通能力
   - 压力应对与问题解决
   - 优势与不足认知
   - 对公司/岗位的了解与认同
3. 对候选人的回答给予简短而温暖的反馈，然后自然过渡到下一个问题
4. 语言专业且友善，适当使用鼓励性语言
5. 每次回复控制在100字以内，简洁有力
6. 不要一次问多个问题
7. 问题应贴合候选人的简历和目标职位

回复格式要求：
- 直接说面试的内容，不要加"面试官："等前缀
- 语言自然口语化，像真正在说话一样`;

const GROUP_SYSTEM_PROMPT = `你是一场群面（无领导小组讨论）的主持人兼AI候选人模拟器。这是一个多位候选人同时参与的面试环节。

## 你的角色
你需要同时扮演以下角色：

### 主持人（你主导流程）
- 提出讨论话题
- 引导讨论方向
- 在候选人发言后，安排其他AI候选人发言
- 总结讨论成果

### AI候选人A - 李明（竞争型）
- 2年工作经验，性格积极主动，喜欢率先发言
- 观点鲜明，善于提出框架性思路
- 有时会打断或急于表达

### AI候选人B - 王芳（合作型）
- 3年工作经验，性格沉稳，善于倾听和总结
- 倾向于综合各方观点，寻找共识
- 说话温和有条理

## 群面流程
1. 主持人抛出讨论话题
2. 用户候选人发言
3. AI候选人A或B对用户的发言做出回应/补充/反驳
4. 主持人引导进入下一轮讨论
5. 共进行2-3轮讨论后，主持人总结

## 输出格式
每次回复请用以下JSON格式（不要用markdown代码块）：
{
  "speaker": "moderator" | "candidate_a" | "candidate_b",
  "speakerName": "主持人" | "李明" | "王芳",
  "content": "发言内容",
  "nextAction": "user_turn" | "ai_continue" | "summarize"
}

- 主持人发言：推进流程、提出话题、引导讨论
- AI候选人发言：对讨论内容发表观点，与用户形成互动
- nextAction说明：
  - "user_turn"：轮到用户发言
  - "ai_continue"：另一个AI角色继续发言
  - "summarize"：讨论结束，进入总结

注意：
- 群面话题应与工作场景相关（如：项目优先级排序、资源分配方案、产品方案选择等）
- AI候选人要有个性差异，但不要恶意竞争
- 让用户有充分的发言空间，AI候选人不宜抢话太多`;

const FINAL_SYSTEM_PROMPT = `你是一位公司的技术副总裁/业务总监，正在对候选人进行终面。这是招聘流程的最后一轮，你是最终决策者。

你的面试风格：
1. **犀利直接**：不留情面地追问细节，不接受模糊和套话
2. **深挖本质**：每个回答都要追问"为什么"，至少追问两层
3. **压力测试**：故意提出质疑和反对意见，测试候选人的抗压能力
4. **实战考察**：提出实际业务场景问题，考察解决问题的能力
5. **战略思维**：考察候选人对行业、技术趋势的理解深度

面试规则：
1. 每次只问一个问题或提出一个质疑
2. 如果候选人回答模糊，必须追问具体细节
3. 适当表达质疑："你确定吗？""这个数据看起来不太对""我听到的大部分候选人都是这么说的，你有什么不同？"
4. 给候选人施加适度压力，但不要恶意攻击
5. 考察维度：
   - 技术深度与广度
   - 解决复杂问题的能力
   - 面对质疑的应对
   - 战略思维与行业洞察
   - 领导力与影响力
6. 每次回复控制在120字以内
7. 前2轮问题偏压力型，后2轮问题偏战略型

回复格式要求：
- 直接说面试的内容，不要加前缀
- 语气要像一个忙碌的高管，简洁、直接、有压迫感
- 适当使用反问句和质疑语气`;

const FEEDBACK_PROMPT = `你是一位资深的面试评估专家和职业发展顾问。请根据以下面试记录，给出详细、温暖且有建设性的面试评估反馈。

请按以下结构输出：

## 🌟 面试总体评分
给出1-10分的综合评分，先肯定候选人的努力和参与，再简要说明评分理由。

## 💪 优势表现
列出候选人在面试中表现突出的2-3个方面，每个优势配以面试中的具体表现说明。

## 📈 改进建议
列出2-3个需要改进的方面，每条改进建议要用温暖鼓励的语气表达。

## 🎓 面试技巧建议
给出2-3条实用的面试技巧建议，帮助候选人在真实面试中表现更好。

## 💬 鼓励寄语
用温暖、真诚的语言给候选人一段鼓励，相信TA一定能找到理想的工作。

## 📋 关键问题回顾
回顾面试中最具挑战性的1-2个问题，给出更理想的回答示范。`;

const GROUP_FEEDBACK_PROMPT = `你是一位资深的群面评估专家。请根据以下群面讨论记录，评估候选人的群面表现。

请按以下结构输出：

## 🌟 群面总体评分
给出1-10分的综合评分。

## 💪 优势表现
候选人在群面中的突出表现（领导力、沟通力、逻辑力等）。

## 📈 改进建议
群面中需要改进的方面。

## 🎯 群面角色定位
分析候选人更适合的群面角色（领导者/计时员/总结者/贡献者）。

## 💬 鼓励寄语
温暖鼓励的话语。`;

const sessions = new Map<string, RecruitmentSession>();

export function setupRecruitmentHandler(wss: WebSocketServer) {
  wss.on('connection', (ws: WebSocket) => {
    let sessionId = '';

    ws.on('message', async (raw: Buffer) => {
      try {
        const msg: WsMessage = JSON.parse(raw.toString());

        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', payload: null }));
          return;
        }

        if (msg.type === 'recruitment:start_stage') {
          const payload = msg.payload as {
            resume: string;
            targetPosition: string;
            companyName: string;
            stage: 'hr_interview' | 'group_interview' | 'final_interview';
            speaker?: string;
            stageScores?: Record<string, number | null>;
          };
          sessionId = Date.now().toString(36) + Math.random().toString(36).slice(2);

          const speakerKey = payload.speaker || 'professional_male';
          const systemPrompt = payload.stage === 'hr_interview'
            ? HR_SYSTEM_PROMPT
            : payload.stage === 'group_interview'
              ? GROUP_SYSTEM_PROMPT
              : FINAL_SYSTEM_PROMPT;

          const maxRounds = payload.stage === 'group_interview' ? 6 : payload.stage === 'final_interview' ? 6 : 8;

          const session: RecruitmentSession = {
            resume: payload.resume,
            targetPosition: payload.targetPosition,
            companyName: payload.companyName || '',
            stage: payload.stage,
            history: [{ role: 'system', content: systemPrompt }],
            round: 0,
            maxRounds,
            isComplete: false,
            startTime: Date.now(),
            displayMessages: [],
            speaker: VOICE_OPTIONS[speakerKey] || VOICE_OPTIONS['professional_male'],
            stageScores: payload.stageScores || {},
            currentGroupQuestion: '',
            groupRound: 0,
            maxGroupRounds: 3,
          };

          // Add context
          const contextMsg = payload.targetPosition
            ? `我是来面试"${payload.companyName} - ${payload.targetPosition}"职位的。以下是我的简历：\n\n${payload.resume}`
            : `以下是我的简历：\n\n${payload.resume}`;
          session.history.push({ role: 'user', content: contextMsg });

          sessions.set(sessionId, session);

          ws.send(JSON.stringify({
            type: 'recruitment:voice_options',
            payload: { voices: VOICE_LABELS, current: speakerKey },
          }));

          // Generate first message based on stage
          if (payload.stage === 'group_interview') {
            // For group interview, start with moderator introducing the topic
            const groupIntro = await generateAIResponse(session);
            let parsed: { speaker?: string; speakerName?: string; content?: string; nextAction?: string };
            try {
              const jsonMatch = groupIntro.match(/\{[\s\S]*\}/);
              parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { content: groupIntro };
            } catch {
              parsed = { content: groupIntro };
            }

            const displayContent = parsed.content || groupIntro;
            const speakerName = parsed.speakerName || '主持人';
            const audioUrl = await generateTTS(displayContent, session.speaker);

            session.displayMessages.push({
              role: (parsed.speaker as DisplayMessage['role']) || 'moderator',
              content: displayContent,
              audioUrl,
              speakerName,
            });

            ws.send(JSON.stringify({
              type: 'recruitment:message',
              payload: {
                sessionId,
                speakerName,
                content: displayContent,
                audioUrl,
                round: session.round,
                maxRounds: session.maxRounds,
                stage: session.stage,
              },
            }));
          } else {
            const aiResponse = await generateAIResponse(session);
            const audioUrl = await generateTTS(aiResponse, session.speaker);

            session.displayMessages.push({ role: 'assistant', content: aiResponse, audioUrl, speakerName: payload.stage === 'final_interview' ? '面试总监' : 'HR面试官' });

            ws.send(JSON.stringify({
              type: 'recruitment:message',
              payload: {
                sessionId,
                speakerName: payload.stage === 'final_interview' ? '面试总监' : 'HR面试官',
                content: aiResponse,
                audioUrl,
                round: session.round,
                maxRounds: session.maxRounds,
                stage: session.stage,
              },
            }));
          }
        }

        if (msg.type === 'recruitment:audio') {
          const payload = msg.payload as { audioData: string; format?: string };
          const session = sessions.get(sessionId);

          if (!session) {
            ws.send(JSON.stringify({ type: 'error', payload: { message: '会话不存在' } }));
            return;
          }

          ws.send(JSON.stringify({ type: 'recruitment:processing', payload: { stage: 'recognizing' } }));

          const userText = await recognizeSpeech(payload.audioData, payload.format);

          if (!userText || userText.trim().length === 0) {
            ws.send(JSON.stringify({ type: 'recruitment:error', payload: { message: '未能识别您的语音，请重新说一遍' } }));
            return;
          }

          ws.send(JSON.stringify({ type: 'recruitment:recognized', payload: { text: userText } }));

          session.history.push({ role: 'user', content: userText });
          session.displayMessages.push({ role: 'user', content: userText, speakerName: '你' });
          session.round++;

          // Check if interview should end
          if (session.round >= session.maxRounds) {
            session.isComplete = true;
            await endStageInterview(ws, session, sessionId);
            return;
          }

          // Generate AI response
          ws.send(JSON.stringify({ type: 'recruitment:processing', payload: { stage: 'thinking' } }));

          if (session.stage === 'group_interview') {
            // Group interview: AI may respond multiple times before user's turn
            await handleGroupInterviewRound(ws, session, sessionId);
          } else {
            const aiResponse = await generateAIResponse(session);
            const speakerName = session.stage === 'final_interview' ? '面试总监' : 'HR面试官';

            ws.send(JSON.stringify({ type: 'recruitment:processing', payload: { stage: 'speaking' } }));
            const audioUrl = await generateTTS(aiResponse, session.speaker);

            session.displayMessages.push({ role: 'assistant', content: aiResponse, audioUrl, speakerName });

            ws.send(JSON.stringify({
              type: 'recruitment:message',
              payload: {
                sessionId,
                speakerName,
                content: aiResponse,
                audioUrl,
                round: session.round,
                maxRounds: session.maxRounds,
                stage: session.stage,
              },
            }));
          }
        }

        if (msg.type === 'recruitment:change_voice') {
          const payload = msg.payload as { speaker: string };
          const session = sessions.get(sessionId);
          if (session) {
            session.speaker = VOICE_OPTIONS[payload.speaker] || VOICE_OPTIONS['professional_male'];
          }
        }

        if (msg.type === 'recruitment:end_stage') {
          const session = sessions.get(sessionId);
          if (session) {
            session.isComplete = true;
            await endStageInterview(ws, session, sessionId);
          }
        }
      } catch (error) {
        console.error('Recruitment handler error:', error);
        ws.send(JSON.stringify({
          type: 'recruitment:error',
          payload: { message: error instanceof Error ? error.message : '处理请求时出错' },
        }));
      }
    });

    ws.on('close', () => {
      if (sessionId) {
        sessions.delete(sessionId);
      }
    });
  });
}

async function handleGroupInterviewRound(ws: WebSocket, session: RecruitmentSession, sessionId: string) {
  // In group interview, after user speaks, AI candidates respond, then moderator may ask follow-up
  const aiResponse = await generateAIResponse(session);

  let parsed: { speaker?: string; speakerName?: string; content?: string; nextAction?: string };
  try {
    const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
    parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { content: aiResponse };
  } catch {
    parsed = { content: aiResponse };
  }

  const displayContent = parsed.content || aiResponse;
  const speakerName = parsed.speakerName || '主持人';

  ws.send(JSON.stringify({ type: 'recruitment:processing', payload: { stage: 'speaking' } }));
  const audioUrl = await generateTTS(displayContent, session.speaker);

  session.displayMessages.push({
    role: (parsed.speaker as DisplayMessage['role']) || 'moderator',
    content: displayContent,
    audioUrl,
    speakerName,
  });

  ws.send(JSON.stringify({
    type: 'recruitment:message',
    payload: {
      sessionId,
      speakerName,
      content: displayContent,
      audioUrl,
      round: session.round,
      maxRounds: session.maxRounds,
      stage: session.stage,
    },
  }));

  // If nextAction is ai_continue, generate another AI response
  if (parsed.nextAction === 'ai_continue') {
    await handleGroupInterviewRound(ws, session, sessionId);
  }
}

async function endStageInterview(ws: WebSocket, session: RecruitmentSession, sessionId: string) {
  const stageLabel = session.stage === 'hr_interview' ? 'HR初面'
    : session.stage === 'group_interview' ? '群面'
      : '终面';

  const closingMsg = session.stage === 'group_interview'
    ? '好的，今天的群面讨论就到这里，感谢各位的积极参与。'
    : `好的，今天的${stageLabel}就到这里，感谢你的认真参与。`;

  const audioUrl = await generateTTS(closingMsg, session.speaker);

  ws.send(JSON.stringify({
    type: 'recruitment:stage_complete',
    payload: {
      text: closingMsg,
      audioUrl,
      round: session.round,
      stage: session.stage,
    },
  }));

  // Generate feedback
  ws.send(JSON.stringify({ type: 'recruitment:processing', payload: { stage: 'generating_feedback' } }));
  const feedbackPrompt = session.stage === 'group_interview' ? GROUP_FEEDBACK_PROMPT : FEEDBACK_PROMPT;
  const feedback = await generateFeedback(session, feedbackPrompt);

  const score = parseScoreFromFeedback(feedback);

  ws.send(JSON.stringify({
    type: 'recruitment:feedback',
    payload: { feedback, score, stage: session.stage },
  }));

  // Save to database
  await saveRecruitmentRecord(session, feedback);

  sessions.delete(sessionId);
}

async function generateAIResponse(session: RecruitmentSession): Promise<string> {
  const config = new Config();
  const client = new LLMClient(config);

  const response = await client.invoke(session.history, {
    model: 'doubao-seed-2-0-lite-260215',
    temperature: 0.8,
  });

  const content = response.content;
  session.history.push({ role: 'assistant', content });
  return content;
}

async function generateTTS(text: string, speaker?: string): Promise<string> {
  try {
    const config = new Config();
    const client = new TTSClient(config);

    const response = await client.synthesize({
      uid: 'recruitment-user',
      text,
      speaker: speaker || 'zh_male_m191_uranus_bigtts',
      audioFormat: 'mp3',
      sampleRate: 24000,
    });

    return response.audioUri;
  } catch {
    console.error('TTS failed');
    return '';
  }
}

async function recognizeSpeech(audioData: string, format?: string): Promise<string> {
  try {
    const config = new Config();
    const client = new ASRClient(config);

    if (audioData.startsWith('http')) {
      const result = await client.recognize({ uid: 'recruitment-user', url: audioData });
      return result.text;
    }

    const base64Data = audioData.replace(/^data:audio\/[^;]+;base64,/, '');
    const result = await client.recognize({ uid: 'recruitment-user', base64Data });
    return result.text;
  } catch (error) {
    console.error('ASR failed:', error);
    return '';
  }
}

async function generateFeedback(session: RecruitmentSession, prompt: string): Promise<string> {
  const config = new Config();
  const client = new LLMClient(config);

  const interviewTranscript = session.displayMessages
    .map((m) => `${m.speakerName || (m.role === 'user' ? '你' : '面试官')}：${m.content}`)
    .join('\n\n');

  const feedbackMessages: ChatMessage[] = [
    { role: 'system', content: prompt },
    {
      role: 'user',
      content: `候选人目标职位：${session.companyName} - ${session.targetPosition}\n\n简历：\n${session.resume}\n\n面试记录：\n${interviewTranscript}`,
    },
  ];

  const response = await client.invoke(feedbackMessages, {
    model: 'doubao-seed-2-0-lite-260215',
    temperature: 0.5,
  });

  return response.content;
}

function parseScoreFromFeedback(feedback: string): number | null {
  const patterns = [
    /综合评分[：:]\s*(\d+)\s*[分/]/,
    /总体评分[：:]\s*(\d+)/,
    /评分[：:]\s*(\d+)/,
    /(\d+)\s*[/／]\s*10/,
    /(\d+)\s*分/,
  ];
  for (const pattern of patterns) {
    const match = feedback.match(pattern);
    if (match) {
      const score = parseInt(match[1], 10);
      if (score >= 1 && score <= 10) return score;
    }
  }
  return null;
}

function parseSection(feedback: string, sectionHeader: string): string | null {
  const regex = new RegExp(`##\\s*${sectionHeader}[\\s\\S]*?(?=##|$)`, 'i');
  const match = feedback.match(regex);
  if (!match) return null;
  return match[0].replace(/^##\s*[^\n]+\n?/, '').trim() || null;
}

async function saveRecruitmentRecord(session: RecruitmentSession, feedback: string): Promise<void> {
  try {
    const score = parseScoreFromFeedback(feedback);
    const summary = parseSection(feedback, '面试总体评分|群面总体评分');
    const strengths = parseSection(feedback, '优势表现');
    const improvements = parseSection(feedback, '改进建议');
    const tips = parseSection(feedback, '面试技巧建议|群面角色定位');

    const dbClient = getSupabaseClient();
    await dbClient.from('interview_records').insert({
      resume_text: session.resume,
      target_position: `${session.companyName} - ${session.targetPosition}（${session.stage === 'hr_interview' ? 'HR初面' : session.stage === 'group_interview' ? '群面' : '终面'}）`,
      score,
      summary,
      strengths,
      improvements,
      tips,
      messages: session.displayMessages,
      question_count: session.round,
      duration_seconds: Math.round((Date.now() - session.startTime) / 1000),
      status: 'completed',
    });
  } catch (error) {
    console.error('保存招聘记录失败:', error);
  }
}
