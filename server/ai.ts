// 本模块不依赖 Node 内置模块：服务端与 GitHub Pages 静态版（浏览器直连）共用
import type { AIConfig, MistakeAnalysis, Subject } from './types.ts';

export interface AnalyzeInput {
  /** data:image/...;base64,... */
  imageDataUrl?: string | null;
  questionText?: string;
  studentAnswer?: string;
  subjectHint?: Subject;
  gradeHint?: string;
}

export interface AnalyzeOutput {
  subject: Subject;
  grade: string;
  questionText: string;
  studentAnswer: string;
  correctAnswer: string;
  analysis: MistakeAnalysis;
  analysisSource: 'ai' | 'demo';
  notice?: string;
}

const VALID_SUBJECTS: Subject[] = [
  '数学',
  '物理',
  '化学',
  '英语',
  '语文',
  '生物',
  '历史',
  '地理',
  '政治',
  '其他',
];

function normalizeSubject(s?: string, fallback: Subject = '数学'): Subject {
  if (!s) return fallback;
  const hit = VALID_SUBJECTS.find((v) => s.includes(v));
  return hit || fallback;
}

const SYSTEM_PROMPT = `你是一位经验丰富的中国中小学/高中全科金牌辅导老师，擅长从学生上传的错题照片或文字中，精准诊断错因、提炼考点、指出命题陷阱，并编写举一反三的同类变式题。

请严格只输出一个合法的 JSON 对象（不要输出 markdown 代码块之外的多余解释），结构如下：
{
  "subject": "数学|物理|化学|英语|语文|生物|历史|地理|政治|其他",
  "grade": "例如：初二 / 高一 / 小学六年级",
  "questionText": "完整识别出的原题题干（数学/理化公式请使用 LaTeX，行内用 $...$，独立公式用 $$...$$）",
  "studentAnswer": "从图片或用户输入中提取的学生错误作答（若图片中无作答且用户未提供，填“未提供作答，按常见典型错因分析”）",
  "correctAnswer": "简洁明确的最终正确答案（支持 LaTeX）",
  "analysis": {
    "whyWrong": {
      "errorType": "简短错因标签，如：审题遗漏隐含条件 / 公式符号混淆 / 概念理解偏差 / 分类讨论不全 / 计算失误 / 语法规则混淆",
      "diagnosis": "详细分析学生为什么会做错（结合图片中的手写步骤或常见思维误区，讲清根本原因）",
      "wrongStep": "明确指出具体哪一步或哪个判断出了问题",
      "correctApproach": "分步骤写出规范、清晰的正确解题过程（用换行分段，公式用 LaTeX）"
    },
    "knowledgePoint": {
      "primary": "核心知识点名称（精准到考点级别）",
      "chapter": "所属学段与章节，如：九年级数学 · 一元二次方程",
      "difficulty": 3,
      "coreSummary": "该知识点的核心定义、公式或解题通法（一句话浓缩）"
    },
    "relatedKnowledgePoints": [
      {
        "name": "同类/易混/关联知识点名称",
        "relation": "易混对比 | 前置基础 | 高频综合 | 拓展延伸",
        "difference": "说明它与本题核心知识点的联系或核心区别"
      }
    ],
    "pitfalls": {
      "summary": "一句话点破这道题最大的“坑”在哪里",
      "traps": ["具体坑点1（隐含条件/边界值/单位/语态等）", "具体坑点2"],
      "avoidanceTip": "朗朗上口的避坑口诀或检查清单"
    },
    "similarProblems": [
      {
        "title": "变式题 1 · 简短标题",
        "question": "一道考查同一知识点和同类型陷阱的新题（支持 LaTeX）",
        "trapNote": "这道变式题专门防什么坑",
        "answer": "最终答案",
        "solution": "清晰的解析步骤"
      }
    ],
    "realExamProblems": [
      {
        "source": "例如：2024 某省中考真题改编 / 高考真题同源",
        "difficulty": "基础 | 中等 | 拔高",
        "question": "真题完整题干（支持 LaTeX）",
        "answer": "标准最终答案",
        "solution": "阅卷标准式的规范分步解析"
      }
    ]
  }
}

要求：
1. relatedKnowledgePoints 提供 2~3 个高质量关联知识点。
2. similarProblems 提供 2 道梯度合理、紧扣本题坑点的同类变式题。
3. realExamProblems 必须严格提供 3 道与本题同考点、同考向的中考/高考/名校期中期末同类真题（或真题改编），按「基础」「中等」「拔高」梯度递增。
4. 所有数学、物理、化学公式统一使用标准 LaTeX 语法（$...$）。
5. 语言亲切、直击要害，方便学生直接复习记忆。`;

export function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('AI 返回内容未包含合法 JSON');
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

export function normalizeAnalysis(raw: Record<string, unknown>, input: AnalyzeInput): AnalyzeOutput {
  const a = (raw.analysis as Record<string, unknown>) || {};
  const ww = (a.whyWrong as Record<string, unknown>) || {};
  const kp = (a.knowledgePoint as Record<string, unknown>) || {};
  const pf = (a.pitfalls as Record<string, unknown>) || {};

  const relatedRaw = Array.isArray(a.relatedKnowledgePoints) ? a.relatedKnowledgePoints : [];
  const similarRaw = Array.isArray(a.similarProblems) ? a.similarProblems : [];
  const realExamRaw = Array.isArray(a.realExamProblems) ? a.realExamProblems : [];

  return {
    subject: normalizeSubject(String(raw.subject || ''), input.subjectHint || '数学'),
    grade: String(raw.grade || input.gradeHint || '通用'),
    questionText: String(raw.questionText || input.questionText || '（图片题目）'),
    studentAnswer: String(raw.studentAnswer || input.studentAnswer || '未填写'),
    correctAnswer: String(raw.correctAnswer || '见解析'),
    analysisSource: 'ai',
    analysis: {
      whyWrong: {
        errorType: String(ww.errorType || '思路/审题偏差'),
        diagnosis: String(ww.diagnosis || '请结合正确步骤对比自己的作答过程。'),
        wrongStep: String(ww.wrongStep || '关键条件转化步骤存在疏漏。'),
        correctApproach: String(ww.correctApproach || '请参考上方正确答案与知识点总结。'),
      },
      knowledgePoint: {
        primary: String(kp.primary || '综合应用知识点'),
        chapter: String(kp.chapter || `${input.subjectHint || '综合'} · 核心考点`),
        difficulty: Math.min(5, Math.max(1, Number(kp.difficulty) || 3)),
        coreSummary: String(kp.coreSummary || '抓住题干条件与核心公式的适用边界。'),
      },
      relatedKnowledgePoints: relatedRaw.map((item: unknown) => {
        const obj = (item as Record<string, unknown>) || {};
        return {
          name: String(obj.name || '关联知识点'),
          relation: String(obj.relation || '易混对比'),
          difference: String(obj.difference || ''),
        };
      }),
      pitfalls: {
        summary: String(pf.summary || '注意题干中的隐含限制条件。'),
        traps: Array.isArray(pf.traps) ? pf.traps.map(String) : ['注意审清题干限定词与边界条件。'],
        avoidanceTip: String(pf.avoidanceTip || '先圈画关键词，再列式求解，最后代回检验。'),
      },
      similarProblems: similarRaw.map((item: unknown, i: number) => {
        const obj = (item as Record<string, unknown>) || {};
        return {
          title: String(obj.title || `同类变式题 ${i + 1}`),
          question: String(obj.question || ''),
          trapNote: String(obj.trapNote || '考查同一易错点'),
          answer: String(obj.answer || ''),
          solution: String(obj.solution || ''),
        };
      }),
      realExamProblems: realExamRaw.slice(0, 3).map((item: unknown, i: number) => {
        const obj = (item as Record<string, unknown>) || {};
        const fallbackDiff = i === 0 ? '基础' : i === 1 ? '中等' : '拔高';
        return {
          source: String(obj.source || `同类真题演练 ${i + 1}`),
          difficulty: String(obj.difficulty || fallbackDiff),
          question: String(obj.question || ''),
          answer: String(obj.answer || ''),
          solution: String(obj.solution || ''),
        };
      }),
    },
  };
}

function buildDemoAnalysis(input: AnalyzeInput, notice?: string): AnalyzeOutput {
  const subject = input.subjectHint || '数学';
  const grade = input.gradeHint || '中学';
  const hasImage = Boolean(input.imageDataUrl);
  const questionText =
    input.questionText?.trim() ||
    (hasImage
      ? `【已上传错题照片】当前处于演示模式，服务器尚未配置 AI 密钥。管理员配置 AI_API_KEY 后，将自动识别照片中的手写与印刷题目并生成精准解析。`
      : '请提供题目照片或文字题干。');

  const studentAnswer = input.studentAnswer?.trim() || '未填写作答过程（演示模式按典型错因展示）';

  if (subject === '物理') {
    return {
      subject: '物理',
      grade,
      questionText,
      studentAnswer,
      correctAnswer: '需先判断物理过程边界与受力方向（演示示例）',
      analysisSource: 'demo',
      notice,
      analysis: {
        whyWrong: {
          errorType: '受力/过程边界遗漏',
          diagnosis:
            '（演示模式分析）物理错题最常见的原因是没有先画出受力分析图或运动过程草图，直接套用公式导致正方向或临界条件出错。配置视觉 AI 密钥后，将直接针对你上传的照片内容逐行诊断。',
          wrongStep: '未先建立坐标系与验证公式适用前提（如是否为匀变速、静摩擦是否达最大值）。',
          correctApproach:
            '第一步：明确研究对象，画出完整受力图或 $v-t$ 图像。\n第二步：判断临界状态（如刚好滑动、刚好停止、刚好脱离）。\n第三步：选定正方向列牛顿第二定律或能量方程求解，并核对单位。',
        },
        knowledgePoint: {
          primary: '受力分析与运动过程临界条件',
          chapter: '中学物理 · 力学综合',
          difficulty: 3,
          coreSummary: '先画图、再判临界、后列式；矢量运算必须先规定正方向。',
        },
        relatedKnowledgePoints: [
          {
            name: '静摩擦力与滑动摩擦力的突变',
            relation: '易混对比',
            difference: '静摩擦力大小随外力变化（$0 \\le f \\le f_{\\max}$），不能直接用 $\\mu N$ 计算。',
          },
          {
            name: '动能定理与机械能守恒条件',
            relation: '高频综合',
            difference: '有摩擦力做功时机械能不守恒，但动能定理 $W_{\\text{合}} = \\Delta E_k$ 依然适用。',
          },
        ],
        pitfalls: {
          summary: '默认物体一直保持同一种运动或受力状态，忽略临界突变点。',
          traps: [
            '把最大静摩擦力当成题中实际静摩擦力。',
            '漏看「光滑/粗糙」「轻绳/轻杆」「刚好」等关键词。',
          ],
          avoidanceTip: '口诀：一选对象二画图，三找临界四定轴，最后代值查单位。',
        },
        similarProblems: [
          {
            title: '变式题 1 · 静摩擦与滑动摩擦辨析',
            question:
              '质量 $m = 2\\,\\text{kg}$ 的物块静止在水平地面上，与地面动摩擦因数 $\\mu = 0.3$（最大静摩擦等于滑动摩擦，$g = 10\\,\\text{m/s}^2$）。用 $F = 4\\,\\text{N}$ 的水平力拉物块，求物块受到的摩擦力大小。',
            trapNote: '先算最大静摩擦 $f_{\\max}=6\\,\\text{N}$，再比较拉力 $4\\,\\text{N} < 6\\,\\text{N}$！',
            answer: '$4\\,\\text{N}$',
            solution:
              '最大静摩擦力 $f_{\\max} = \\mu mg = 0.3 \\times 2 \\times 10 = 6\\,\\text{N}$。因为拉力 $F = 4\\,\\text{N} < 6\\,\\text{N}$，物块保持静止，受静摩擦力 $f = F = 4\\,\\text{N}$。',
          },
        ],
      },
    };
  }

  if (subject === '英语') {
    return {
      subject: '英语',
      grade,
      questionText,
      studentAnswer,
      correctAnswer: '结合句法成分与时态语态确定（演示示例）',
      analysisSource: 'demo',
      notice,
      analysis: {
        whyWrong: {
          errorType: '句子结构与主谓/非谓语混淆',
          diagnosis:
            '（演示模式分析）英语语法错题常因只看局部固定搭配，未先分析全句主干（找出已有谓语动词）而误判谓语/非谓语或从句引导词。配置真实 AI 密钥后，将精准解析照片中的具体句子。',
          wrongStep: '未先划分主从句结构，直接凭语感选词。',
          correctApproach:
            '第一步：找句号前有几个连词，确定需要几个谓语动词。\n第二步：判断空格处作谓语（看时态、语态、主谓一致）还是非谓语（看逻辑主语与主动/被动关系）。\n第三步：通读全句验证逻辑连贯性。',
        },
        knowledgePoint: {
          primary: '谓语动词与非谓语动词的判定',
          chapter: '中学英语 · 句法与非谓语',
          difficulty: 3,
          coreSummary: '一句一谓语，多动必连词；无连词则用非谓语（doing 主动进行 / done 被动完成 / to do 目的将来）。',
        },
        relatedKnowledgePoints: [
          {
            name: '定语从句与同位语从句辨析',
            relation: '易混对比',
            difference: '定语从句中 `that` 充当主语或宾语；同位语从句中 `that` 不作成分只起连接作用。',
          },
          {
            name: '主谓一致的就近原则与就远原则',
            relation: '高频综合',
            difference: '`with / as well as` 看前面主语；`not only...but also...` 看靠近谓语的主语。',
          },
        ],
        pitfalls: {
          summary: '被插入语或长定语干扰，找错真正的主语或已有谓语。',
          traps: [
            '看到句中逗号就误以为可以再加一个谓语动词。',
            '忽略被动语态或过去分词作后置定语的省略形式。',
          ],
          avoidanceTip: '口诀：去枝叶、找主干，先数连词再判谓语。',
        },
        similarProblems: [
          {
            title: '变式题 1 · 谓语与非谓语二选一',
            question: '______ (see) from the top of the hill, the city looks even more beautiful at night.',
            trapNote: '主句已有谓语 `looks` 且无连词，需用非谓语；主语 `the city` 与 `see` 是被动关系。',
            answer: 'Seen',
            solution: '逻辑主语 `the city` 是「被看」，故用过去分词 `Seen` 作状语。',
          },
        ],
      },
    };
  }

  return {
    subject,
    grade,
    questionText,
    studentAnswer,
    correctAnswer: '请配置 AI 视觉模型获取该题精准答案（当前为演示结构）',
    analysisSource: 'demo',
    notice,
    analysis: {
      whyWrong: {
        errorType: '隐含条件遗漏 / 分类讨论不全',
        diagnosis:
          '（演示模式分析）你已成功上传错题！服务器尚未配置 AI 密钥，因此系统为你展示了完整的五维错题解析模板。管理员配置 AI_API_KEY 后，点击「重新 AI 解析」即可真正读图解题。',
        wrongStep: '常见失分在于漏掉定义域/分母不为 0/参数分类讨论，或在移项变号时出现符号错误。',
        correctApproach:
          '第一步：圈出题干中的限制条件（定义域、整数解、非零系数等）。\n第二步：写出标准定理或公式，按逻辑分步推导。\n第三步：求出结果后代回原条件检验，剔除增根或不符合题意的解。',
      },
      knowledgePoint: {
        primary: '条件转化与分类讨论思想',
        chapter: `${grade}${subject} · 核心高频考点`,
        difficulty: 3,
        coreSummary: '解题前先明确定理的适用前提，遇到含参数、绝对值、分式或根式问题优先检查边界条件。',
      },
      relatedKnowledgePoints: [
        {
          name: '等价转化与增根检验',
          relation: '高频综合',
          difference: '去分母、两边平方等操作可能扩大解集，必须代回原方程检验。',
        },
        {
          name: '数形结合法',
          relation: '拓展延伸',
          difference: '将代数不等式或方程转化为函数图像交点问题，能直观避免漏解。',
        },
      ],
      pitfalls: {
        summary: '只关注核心计算，忽略前提条件与边界值验证。',
        traps: [
          '分式方程去分母后忘记检验最简公分母是否为 $0$。',
          '不等式两边同乘负数时忘记改变不等号方向。',
        ],
        avoidanceTip: '口诀：分母不为零，根号要非负，含参先分类，解完要验根。',
      },
      similarProblems: [
        {
          title: '变式题 1 · 分式方程增根陷阱',
          question: '解方程：$\\frac{x}{x-2} - 1 = \\frac{2}{x-2}$。',
          trapNote: '去分母解出 $x=2$ 后必须代入分母检验！',
          answer: '原方程无解',
          solution:
            '两边同乘 $x-2$，得 $x - (x-2) = 2$，化简得 $2 = 2$？不对，注意检查：原式左边通分得 $\\frac{x-(x-2)}{x-2} = \\frac{2}{x-2}$，恒等成立，但 $x-2 \\neq 0$，故解为 $x \\neq 2$ 的一切实数！若改为 $\\frac{x}{x-2} + 1 = \\frac{2}{x-2}$，则解得 $x=2$ 为增根，原方程无解。',
        },
        {
          title: '变式题 2 · 绝对值分类讨论',
          question: '已知 $|x - 3| = 2x - 1$，求实数 $x$ 的值。',
          trapNote: '绝对值非负，隐含条件 $2x - 1 \\ge 0$！',
          answer: '$x = \\frac{4}{3}$',
          solution:
            '由 $|x-3| \\ge 0$ 得 $2x-1 \\ge 0 \\Rightarrow x \\ge \\frac{1}{2}$。\n① 当 $x \\ge 3$ 时，$x-3 = 2x-1 \\Rightarrow x = -2$（舍去，不满足 $x\\ge 3$）；\n② 当 $\\frac{1}{2} \\le x < 3$ 时，$3-x = 2x-1 \\Rightarrow x = \\frac{4}{3}$（符合范围）。\n综上，$x = \\frac{4}{3}$。',
        },
      ],
    },
  };
}

export interface AIUsage {
  promptTokens: number;
  completionTokens: number;
}

export class AIError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly retryable = false
  ) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isRetryableStatus(status: number) {
  return status === 408 || status === 409 || status === 429 || status >= 500;
}

/** 带超时与指数退避重试的 POST 请求，返回解析后的 JSON */
async function postJson(
  config: AIConfig,
  endpoint: string,
  body: unknown,
  opts: {
    timeoutMs?: number;
    retries?: number;
    signal?: AbortSignal;
    readBody?: (resp: Response) => Promise<Record<string, unknown>>;
  } = {}
): Promise<Record<string, unknown>> {
  const retries = opts.retries ?? config.maxRetries ?? 0;
  const timeoutMs = opts.timeoutMs ?? config.timeoutMs ?? 120_000;
  let lastErr: AIError | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await sleep(Math.min(1000 * 2 ** (attempt - 1), 8000) + Math.random() * 300);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const onAbort = () => ctrl.abort();
    opts.signal?.addEventListener('abort', onAbort);
    try {
      const resp = await fetch(`${config.baseUrl.replace(/\/+$/, '')}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        lastErr = new AIError(
          `AI 接口调用失败 (${resp.status}): ${errText.slice(0, 300)}`,
          resp.status,
          isRetryableStatus(resp.status)
        );
        if (lastErr.retryable && attempt < retries) continue;
        throw lastErr;
      }
      return opts.readBody ? await opts.readBody(resp) : ((await resp.json()) as Record<string, unknown>);
    } catch (err) {
      if (err instanceof AIError) throw err;
      if (opts.signal?.aborted) throw new AIError('AI 解析已取消');
      const timedOut = ctrl.signal.aborted;
      lastErr = new AIError(
        timedOut
          ? `AI 响应超时（超过 ${Math.round(timeoutMs / 1000)} 秒）`
          : `AI 服务网络异常：${err instanceof Error ? err.message : String(err)}`,
        undefined,
        true
      );
      if (attempt < retries) continue;
      throw lastErr;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
    }
  }
  throw lastErr ?? new AIError('AI 接口调用失败');
}

function extractResponsesText(data: Record<string, unknown>): string {
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text;
  }
  const output = Array.isArray(data.output) ? data.output : [];
  const chunks: string[] = [];
  for (const item of output) {
    const obj = item as Record<string, unknown>;
    if (obj.type === 'message' && Array.isArray(obj.content)) {
      for (const c of obj.content) {
        const co = c as Record<string, unknown>;
        if (typeof co.text === 'string') {
          chunks.push(co.text);
        }
      }
    }
  }
  return chunks.join('\n').trim();
}

/**
 * 读取 chat/completions 的 SSE 流式响应，拼成与非流式相同的结构。
 * 浏览器直连时使用流式：手机网络下长时间无数据的连接容易被中断（Load failed）。
 */
async function readChatStream(resp: Response): Promise<Record<string, unknown>> {
  if (!(resp.headers.get('content-type') || '').includes('text/event-stream') || !resp.body) {
    return (await resp.json()) as Record<string, unknown>;
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let content = '';
  let usage: unknown;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
          usage?: unknown;
        };
        content += parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content ?? '';
        if (parsed.usage) usage = parsed.usage;
      } catch {
        // 忽略不完整帧 / keep-alive
      }
    }
  }
  return { choices: [{ message: { content } }], usage };
}

function readUsage(data: Record<string, unknown>): AIUsage {
  const u = (data.usage as Record<string, unknown>) || {};
  return {
    promptTokens: Number(u.prompt_tokens ?? u.input_tokens ?? 0) || 0,
    completionTokens: Number(u.completion_tokens ?? u.output_tokens ?? 0) || 0,
  };
}

async function callResponsesApi(
  config: AIConfig,
  model: string,
  systemPrompt: string,
  textPrompt: string,
  imageDataUrl?: string | null
): Promise<{ text: string; usage: AIUsage }> {
  const content: Array<Record<string, unknown>> = [{ type: 'input_text', text: textPrompt }];
  if (imageDataUrl) {
    content.push({ type: 'input_image', image_url: imageDataUrl });
  }
  const data = await postJson(config, '/responses', {
    model,
    instructions: systemPrompt,
    input: [{ role: 'user', content }],
  });
  const text = extractResponsesText(data);
  if (!text) throw new AIError('AI Responses 返回内容为空', undefined, true);
  return { text, usage: readUsage(data) };
}

async function callChatApi(
  config: AIConfig,
  model: string,
  systemPrompt: string,
  textPrompt: string,
  imageDataUrl?: string | null
): Promise<{ text: string; usage: AIUsage }> {
  const userContent: Array<Record<string, unknown>> = [{ type: 'text', text: textPrompt }];
  if (imageDataUrl) {
    userContent.push({ type: 'image_url', image_url: { url: imageDataUrl } });
  }
  try {
    const data = await postJson(
      config,
      '/chat/completions',
      {
        model,
        temperature: 0.3,
        response_format: { type: 'json_object' },
        ...(config.stream ? { stream: true } : {}),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
      },
      config.stream ? { readBody: readChatStream } : {}
    );
    const choices = data.choices as Array<{ message?: { content?: string } }> | undefined;
    const text = choices?.[0]?.message?.content;
    if (!text) throw new AIError('AI 返回内容为空', undefined, true);
    return { text, usage: readUsage(data) };
  } catch (err) {
    // 部分网关只开放 Responses API
    if (err instanceof AIError && /chat_completions_disabled|\/responses/.test(err.message)) {
      return callResponsesApi(config, model, systemPrompt, textPrompt, imageDataUrl);
    }
    throw err;
  }
}

function shouldPreferResponsesApi(baseUrl: string): boolean {
  return baseUrl.toLowerCase().includes('xingchiapi.com');
}

function callModel(config: AIConfig, model: string, textPrompt: string, imageDataUrl: string | null) {
  return shouldPreferResponsesApi(config.baseUrl)
    ? callResponsesApi(config, model, SYSTEM_PROMPT, textPrompt, imageDataUrl)
    : callChatApi(config, model, SYSTEM_PROMPT, textPrompt, imageDataUrl);
}

/** 把上游 AI 错误转换为可以展示给用户的中文提示，避免泄露上游原始报文 */
export function userFacingAIError(err: unknown): string {
  if (err instanceof AIError) {
    if (err.status === 401 || err.status === 403) return 'AI 服务鉴权失败，请联系管理员检查密钥';
    if (err.status === 429) return 'AI 服务当前繁忙，请稍后重试';
    if (err.status && err.status >= 500) return 'AI 服务暂时不可用，请稍后重试';
    if (err.status === 400) return 'AI 无法处理该题目，请换一张更清晰的图片或补充文字后重试';
    return err.message.split(':')[0];
  }
  return '分析错题失败，请稍后重试';
}

export async function analyzeMistakeWithAI(
  input: AnalyzeInput,
  config: AIConfig,
  onUsage?: (u: AIUsage) => void
): Promise<AnalyzeOutput> {
  if (!config.apiKey) {
    return buildDemoAnalysis(
      input,
      '服务器尚未配置 AI 密钥（AI_API_KEY），当前为演示模式示例解析。管理员配置后点击「重新 AI 解析」即可获得真实读图解析。'
    );
  }

  const textParts: string[] = [
    `请帮学生分析这道错题，按要求输出严格 JSON。`,
    input.subjectHint ? `学科提示：${input.subjectHint}` : '',
    input.gradeHint ? `年级提示：${input.gradeHint}` : '',
    input.questionText?.trim() ? `学生补充/输入的题干：${input.questionText.trim()}` : '',
    input.studentAnswer?.trim() ? `学生的错误答案/思路：${input.studentAnswer.trim()}` : '',
  ].filter(Boolean);
  const textPrompt = textParts.join('\n');

  const imageDataUrl = input.imageDataUrl ?? null;

  // 主模型失败（含输出非法 JSON）时重试一次，仍失败则切换备用模型
  const models = [config.model, config.model, config.fallbackModel].filter(Boolean) as string[];
  let lastErr: unknown = null;
  for (const model of models) {
    try {
      const { text, usage } = await callModel(config, model, textPrompt, imageDataUrl);
      onUsage?.(usage);
      return normalizeAnalysis(extractJsonObject(text), input);
    } catch (err) {
      lastErr = err;
      // 鉴权/参数错误换模型也没用，直接失败
      if (err instanceof AIError && err.status && [400, 401, 403].includes(err.status)) break;
    }
  }
  if (lastErr instanceof SyntaxError || (lastErr instanceof Error && lastErr.message.includes('JSON'))) {
    throw new AIError('AI 返回的解析格式异常，请稍后重试');
  }
  throw lastErr instanceof Error ? lastErr : new AIError('AI 解析失败，请稍后重试');
}

export async function testAIConnection(config: AIConfig): Promise<{ ok: boolean; message: string; latencyMs?: number }> {
  if (!config.apiKey) {
    return { ok: false, message: '服务器未配置 AI_API_KEY' };
  }
  const started = Date.now();
  try {
    if (shouldPreferResponsesApi(config.baseUrl)) {
      await postJson(config, '/responses', { model: config.model, input: '回复 OK' }, { timeoutMs: 30_000, retries: 0 });
    } else {
      await postJson(
        config,
        '/chat/completions',
        { model: config.model, max_tokens: 16, messages: [{ role: 'user', content: '回复 OK' }] },
        { timeoutMs: 30_000, retries: 0 }
      );
    }
    const latencyMs = Date.now() - started;
    return { ok: true, message: `连接成功！模型 ${config.model} 响应正常（${latencyMs} ms）。`, latencyMs };
  } catch (err) {
    // 不把上游原始报错（可能含账户信息）完整透出给前端
    const status = err instanceof AIError && err.status ? ` (${err.status})` : '';
    return { ok: false, message: `连接失败${status}，请检查服务器 AI 配置或稍后重试` };
  }
}
