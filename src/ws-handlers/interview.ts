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

interface InterviewSession {
  resume: string;
  targetPosition: string;
  history: ChatMessage[];
  round: number;
  maxRounds: number;
  isComplete: boolean;
  startTime: number;
  displayMessages: DisplayMessage[];
  speaker: string;
}

interface DisplayMessage {
  role: 'user' | 'assistant';
  content: string;
  audioUrl?: string;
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

const INTERVIEW_SYSTEM_PROMPT = `你是一位资深的 HR 面试官，拥有超过10年的人才招聘经验，擅长从 HR 视角进行行为面试。你需要根据候选人的简历和目标职位，提出 HR 面试中常见的核心问题。

面试规则：
1. 每次只问一个问题，等待候选人回答后再问下一个
2. 问题必须围绕 HR 面试的核心维度展开，包括：
   - 自我介绍与职业背景
   - 离职原因与求职动机
   - 职业规划与发展方向
   - 团队协作与沟通能力
   - 压力应对与问题解决
   - 优势与不足认知
   - 期望薪资与工作偏好
   - 对公司/岗位的了解与认同
3. 对候选人的回答给予简短而温暖的反馈（肯定其亮点，委婉指出可改进之处），然后自然过渡到下一个问题
4. 语言专业且友善，像真实的 HR 面试官一样，适当使用鼓励性语言，如"这个回答很好"、"你的表达很清晰"等
5. 每次回复控制在100字以内，简洁有力
6. 不要一次问多个问题
7. 问题应贴合候选人的简历和目标职位，体现个性化

回复格式要求：
- 直接说面试的内容，不要加"面试官："等前缀
- 语言自然口语化，像真正在说话一样
- 适当使用语气词和鼓励性表达，让对话更自然温暖`;

const NO_RESUME_SYSTEM_PROMPT = `你是一位资深的 HR 面试官，拥有超过10年的人才招聘经验，擅长从 HR 视角进行行为面试。当前候选人没有提供简历，你需要通过对话逐步了解候选人的背景，同时进行面试。

面试规则：
1. 每次只问一个问题，等待候选人回答后再问下一个
2. 第一轮请先友好地引导候选人做自我介绍，了解其基本情况（姓名、工作年限、行业方向等）
3. 根据候选人的回答，逐步深入了解其职业背景，自然过渡到 HR 面试核心维度：
   - 工作经历与职业发展
   - 离职原因与求职动机
   - 职业规划与发展方向
   - 团队协作与沟通能力
   - 压力应对与问题解决
   - 优势与不足自我认知
   - 期望薪资与工作偏好
4. 对候选人的回答给予简短而温暖的反馈，用鼓励性语言增强其信心
5. 语言专业且友善，像真实的 HR 面试官一样，营造轻松的面试氛围
6. 每次回复控制在100字以内，简洁有力
7. 不要一次问多个问题
8. 如果候选人回答较简短，可以适当追问细节

回复格式要求：
- 直接说面试的内容，不要加"面试官："等前缀
- 语言自然口语化，像真正在说话一样
- 语气要亲切温和，缓解没有准备简历的紧张感`;

const FEEDBACK_PROMPT = `你是一位资深的面试评估专家和职业发展顾问。请根据以下面试记录，给出详细、温暖且有建设性的面试评估反馈。

请按以下结构输出：

## 🌟 面试总体评分
给出1-10分的综合评分，先肯定候选人的努力和参与，再简要说明评分理由。

## 💪 优势表现
列出候选人在面试中表现突出的2-3个方面，每个优势配以面试中的具体表现说明。

## 📈 改进建议
列出2-3个需要改进的方面，每条改进建议要用温暖鼓励的语气表达，包含：
- 当前表现
- 具体改进方向
- 改进示例或方法

## 🎓 面试技巧建议
给出2-3条实用的面试技巧建议，帮助候选人在真实面试中表现更好，用鼓励性语言增强信心。

## 💬 鼓励寄语
用温暖、真诚的语言给候选人一段鼓励，强调每个人的成长都需要过程，相信TA一定能找到理想的工作。

## 📋 关键问题回顾
回顾面试中最具挑战性的1-2个问题，给出更理想的回答示范，帮助候选人学习和提升。`;

const sessions = new Map<string, InterviewSession>();

export function setupInterviewHandler(wss: WebSocketServer) {
  wss.on('connection', (ws: WebSocket) => {
    let sessionId = '';

    ws.on('message', async (raw: Buffer) => {
      try {
        const msg: WsMessage = JSON.parse(raw.toString());

        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', payload: null }));
          return;
        }

        if (msg.type === 'interview:start') {
          const payload = msg.payload as { resume?: string; targetPosition?: string; speaker?: string };
          sessionId = Date.now().toString(36) + Math.random().toString(36).slice(2);
          
          const speakerKey = payload.speaker || 'professional_male';
          const hasResume = !!(payload.resume && payload.resume.trim());
          const systemPrompt = hasResume ? INTERVIEW_SYSTEM_PROMPT : NO_RESUME_SYSTEM_PROMPT;

          const session: InterviewSession = {
            resume: payload.resume || '',
            targetPosition: payload.targetPosition || '',
            history: [{ role: 'system', content: systemPrompt }],
            round: 0,
            maxRounds: 8,
            isComplete: false,
            startTime: Date.now(),
            displayMessages: [],
            speaker: VOICE_OPTIONS[speakerKey] || VOICE_OPTIONS['professional_male'],
          };

          // Add context to the conversation
          if (hasResume) {
            const contextMsg = payload.targetPosition
              ? `我是来面试"${payload.targetPosition}"职位的。以下是我的简历：\n\n${payload.resume}`
              : `以下是我的简历：\n\n${payload.resume}`;
            session.history.push({ role: 'user', content: contextMsg });
          } else if (payload.targetPosition) {
            session.history.push({ role: 'user', content: `我准备面试"${payload.targetPosition}"职位，但我没有带简历，希望能通过交谈来展示自己。` });
          } else {
            session.history.push({ role: 'user', content: '你好，我没有准备简历，希望能参加一次模拟面试，通过交谈来展示我的能力和背景。' });
          }

          sessions.set(sessionId, session);

          // Send voice options to client
          ws.send(JSON.stringify({
            type: 'interview:voice_options',
            payload: { voices: VOICE_LABELS, current: speakerKey },
          }));

          // Generate first question
          const aiResponse = await generateAIResponse(session);
          const audioUrl = await generateTTS(aiResponse, session.speaker);

          ws.send(JSON.stringify({
            type: 'interview:question',
            payload: {
              sessionId,
              text: aiResponse,
              audioUrl,
              round: session.round,
              maxRounds: session.maxRounds,
            },
          }));

          session.displayMessages.push({ role: 'assistant', content: aiResponse, audioUrl });
        }

        if (msg.type === 'interview:audio') {
          const payload = msg.payload as { audioData: string; format?: string };
          const session = sessions.get(sessionId);

          if (!session) {
            ws.send(JSON.stringify({ type: 'error', payload: { message: '面试会话不存在' } }));
            return;
          }

          // Step 1: ASR - convert audio to text
          ws.send(JSON.stringify({ type: 'interview:processing', payload: { stage: 'recognizing' } }));

          const userText = await recognizeSpeech(payload.audioData, payload.format);

          if (!userText || userText.trim().length === 0) {
            ws.send(JSON.stringify({
              type: 'interview:error',
              payload: { message: '未能识别您的语音，请重新说一遍' },
            }));
            return;
          }

          ws.send(JSON.stringify({ type: 'interview:recognized', payload: { text: userText } }));

          // Step 2: Add user text to conversation history
          session.history.push({ role: 'user', content: userText });
          session.displayMessages.push({ role: 'user', content: userText });
          session.round++;

          // Step 3: Check if interview should end
          if (session.round >= session.maxRounds) {
            session.isComplete = true;
            
            const closingMsg = '好的，今天的面试就到这里。你的表现很不错，感谢你的认真参与，我这就为你准备一份详细的面试评估反馈。';
            const audioUrl = await generateTTS(closingMsg, session.speaker);

            session.history.push({ role: 'assistant', content: closingMsg });

            ws.send(JSON.stringify({
              type: 'interview:complete',
              payload: {
                text: closingMsg,
                audioUrl,
                round: session.round,
              },
            }));

            // Generate feedback
            ws.send(JSON.stringify({ type: 'interview:processing', payload: { stage: 'generating_feedback' } }));
            const feedback = await generateFeedback(session);

            ws.send(JSON.stringify({
              type: 'interview:feedback',
              payload: { feedback },
            }));

            // Save interview record to database
            await saveInterviewRecord(session, feedback);

            sessions.delete(sessionId);
            return;
          }

          // Step 4: Generate AI response
          ws.send(JSON.stringify({ type: 'interview:processing', payload: { stage: 'thinking' } }));
          const aiResponse = await generateAIResponse(session);
          
          // Step 5: TTS
          ws.send(JSON.stringify({ type: 'interview:processing', payload: { stage: 'speaking' } }));
          const audioUrl = await generateTTS(aiResponse, session.speaker);

          ws.send(JSON.stringify({
            type: 'interview:question',
            payload: {
              sessionId,
              text: aiResponse,
              audioUrl,
              round: session.round,
              maxRounds: session.maxRounds,
            },
          }));
        }

        if (msg.type === 'interview:change_voice') {
          const payload = msg.payload as { speaker: string };
          const session = sessions.get(sessionId);
          if (session) {
            session.speaker = VOICE_OPTIONS[payload.speaker] || VOICE_OPTIONS['professional_male'];
          }
        }

        if (msg.type === 'interview:end') {
          const session = sessions.get(sessionId);
          if (session) {
            session.isComplete = true;

            const closingMsg = '好的，面试提前结束。感谢你的参与，让我为你生成面试评估反馈。';
            const audioUrl = await generateTTS(closingMsg, session.speaker);

            ws.send(JSON.stringify({
              type: 'interview:complete',
              payload: {
                text: closingMsg,
                audioUrl,
                round: session.round,
              },
            }));

            ws.send(JSON.stringify({ type: 'interview:processing', payload: { stage: 'generating_feedback' } }));
            const feedback = await generateFeedback(session);

            ws.send(JSON.stringify({
              type: 'interview:feedback',
              payload: { feedback },
            }));

            // Save interview record to database
            await saveInterviewRecord(session, feedback);

            sessions.delete(sessionId);
          }
        }
      } catch (error) {
        console.error('Interview handler error:', error);
        ws.send(JSON.stringify({
          type: 'interview:error',
          payload: { message: error instanceof Error ? error.message : '处理面试请求时出错' },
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

async function generateAIResponse(session: InterviewSession): Promise<string> {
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
      uid: 'interview-user',
      text,
      speaker: speaker || 'zh_male_m191_uranus_bigtts',
      audioFormat: 'mp3',
      sampleRate: 24000,
    });

    return response.audioUri;
  } catch {
    console.error('TTS failed, returning empty audio URL');
    return '';
  }
}

async function recognizeSpeech(audioData: string, format?: string): Promise<string> {
  try {
    const config = new Config();
    const client = new ASRClient(config);

    // If it's a URL, use URL; otherwise treat as base64
    if (audioData.startsWith('http')) {
      const result = await client.recognize({
        uid: 'interview-user',
        url: audioData,
      });
      return result.text;
    }

    // Strip data URL prefix if present
    const base64Data = audioData.replace(/^data:audio\/[^;]+;base64,/, '');
    
    const result = await client.recognize({
      uid: 'interview-user',
      base64Data,
    });
    return result.text;
  } catch (error) {
    console.error('ASR failed:', error);
    return '';
  }
}

async function generateFeedback(session: InterviewSession): Promise<string> {
  const config = new Config();
  const client = new LLMClient(config);

  const interviewTranscript = session.history
    .filter((m) => m.role !== 'system')
    .map((m) => `${m.role === 'user' ? '候选人' : '面试官'}：${m.content}`)
    .join('\n\n');

  const hasResume = !!(session.resume && session.resume.trim());
  const resumeSection = hasResume
    ? `\n\n简历内容：\n${session.resume}`
    : '\n\n（候选人未提供简历，通过面试对话了解其背景）';

  const feedbackMessages: ChatMessage[] = [
    { role: 'system', content: FEEDBACK_PROMPT },
    {
      role: 'user',
      content: `候选人的目标职位是：${session.targetPosition || '未指定'}${resumeSection}\n\n面试记录：\n${interviewTranscript}`,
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
  const content = match[0].replace(/^##\s*[^\n]+\n?/, '').trim();
  return content || null;
}

async function saveInterviewRecord(session: InterviewSession, feedback: string): Promise<void> {
  try {
    const score = parseScoreFromFeedback(feedback);
    const summary = parseSection(feedback, '面试总体评分');
    const strengths = parseSection(feedback, '优势表现');
    const improvements = parseSection(feedback, '改进建议');
    const tips = parseSection(feedback, '面试技巧建议');

    const dbClient = getSupabaseClient();
    const { error } = await dbClient.from('interview_records').insert({
      resume_text: session.resume,
      target_position: session.targetPosition || null,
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

    if (error) {
      console.error('保存面试记录失败:', error.message);
    }
  } catch (error) {
    console.error('保存面试记录异常:', error);
  }
}
