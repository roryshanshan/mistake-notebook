import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { AIConfig, MistakeRecord, PublicAIConfig } from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'mistakes.json');
const CONFIG_FILE = path.join(DATA_DIR, 'ai-config.json');

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function createSeedRecords(): MistakeRecord[] {
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
  const daysLater = (d: number) => new Date(now.getTime() + d * 24 * 3600 * 1000).toISOString();

  return [
    {
      id: 'seed-math-01',
      createdAt: hoursAgo(26),
      updatedAt: hoursAgo(26),
      subject: '数学',
      grade: '初三',
      imageUrl: null,
      questionText:
        '已知关于 $x$ 的方程 $(k-1)x^2 - 2x + 1 = 0$ 有两个不相等的实数根，求实数 $k$ 的取值范围。',
      studentAnswer: '由 $\\Delta = (-2)^2 - 4(k-1) > 0$ 得 $4 - 4k + 4 > 0$，解得 $k < 2$。',
      correctAnswer: '$k < 2$ 且 $k \\neq 1$',
      mastery: 'todo',
      reviewCount: 0,
      nextReviewAt: daysLater(1),
      notes: '月考第 14 题，漏掉了二次项系数不为 0 的条件！',
      analysisSource: 'demo',
      analysis: {
        whyWrong: {
          errorType: '审题遗漏隐含条件',
          diagnosis:
            '你在判别式 $\\Delta > 0$ 的计算上完全正确，但忽略了题目中「有两个不相等的实数根」隐含的前提：该方程必须是一元二次方程，因此二次项系数 $k - 1$ 不能为 $0$。当 $k = 1$ 时方程退化为一元一次方程 $-2x + 1 = 0$，只有一个实数根。',
          wrongStep: '直接列 $\\Delta > 0$ 解出 $k < 2$ 后就结束了，没有联立 $k - 1 \\neq 0$。',
          correctApproach:
            '第一步：由方程有两个不相等的实数根，确定它是一元二次方程，故二次项系数 $k - 1 \\neq 0$，即 $k \\neq 1$。\n第二步：判别式 $\\Delta = (-2)^2 - 4(k-1)\\cdot 1 = 8 - 4k > 0$，解得 $k < 2$。\n第三步：取交集，得 $k < 2$ 且 $k \\neq 1$。',
        },
        knowledgePoint: {
          primary: '一元二次方程根的判别式与二次项系数限制',
          chapter: '九年级数学 · 一元二次方程',
          difficulty: 3,
          coreSummary:
            '对于 $ax^2 + bx + c = 0$，若有两个实数根，必须同时满足 $a \\neq 0$ 和 $\\Delta = b^2 - 4ac \\ge 0$（不相等则 $> 0$）。',
        },
        relatedKnowledgePoints: [
          {
            name: '含参方程的分类讨论（方程有实数根）',
            relation: '易混对比',
            difference:
              '若题目只说「有实数根」而未限定「两个」，则 $k=1$ 时一元一次方程也有实数根，此时 $k=1$ 反而要保留！',
          },
          {
            name: '韦达定理（根与系数的关系）',
            relation: '高频综合',
            difference:
              '用 $x_1+x_2=-\\frac{b}{a}, x_1x_2=\\frac{c}{a}$ 求参数范围时，同样必须先验证 $a\\neq 0$ 且 $\\Delta \\ge 0$。',
          },
          {
            name: '二次函数与 x 轴交点个数',
            relation: '拓展延伸',
            difference:
              '若改为函数 $y=(k-1)x^2-2x+1$ 与 $x$ 轴有交点，需分类讨论 $k=1$（一次函数，1 个交点）和 $k\\neq 1$（二次函数）。',
          },
        ],
        pitfalls: {
          summary: '含参二次项系数「先判 $a \\neq 0$」是中考最高频扣分坑点。',
          traps: [
            '看到「关于 $x$ 的方程」而非「一元二次方程」时，极易漏掉 $a=0$ 的退化情形。',
            '「有两个实数根」对应 $\\Delta \\ge 0$ 且 $a\\neq 0$；「有实数根」则要分 $a=0$ 和 $a\\neq 0$ 讨论。',
            '计算 $\\Delta = b^2 - 4ac$ 时注意 $b$ 的负号与括号，避免写错符号。',
          ],
          avoidanceTip: '口诀：见参先看最高次，两根必保 $a \\neq 0$；只说有根分两类，一次二次都要算。',
        },
        similarProblems: [
          {
            title: '变式题 1 · 一字之差的分类讨论',
            question: '已知关于 $x$ 的方程 $(m-2)x^2 - 4x + 2 = 0$ **有实数根**，求实数 $m$ 的取值范围。',
            trapNote: '注意是「有实数根」，不是「有两个实数根」，$m=2$ 时也成立！',
            answer: '$m \\le 4$',
            solution:
              '① 当 $m - 2 = 0$ 即 $m = 2$ 时，方程为 $-4x + 2 = 0$，有实数根 $x = \\frac{1}{2}$，符合题意。\n② 当 $m \\neq 2$ 时，方程为一元二次方程，需 $\\Delta = (-4)^2 - 4(m-2)\\cdot 2 = 32 - 8m \\ge 0$，解得 $m \\le 4$ 且 $m \\neq 2$。\n综合①②，得 $m \\le 4$。',
          },
          {
            title: '变式题 2 · 结合韦达定理求参',
            question:
              '已知关于 $x$ 的方程 $kx^2 + (2k-1)x + k - 1 = 0$ 有两个不相等的实数根，求 $k$ 的取值范围。',
            trapNote: '同时检验 $k \\neq 0$ 和 $\\Delta > 0$。',
            answer: '$k \\neq 0$（对任意非零实数均成立）',
            solution:
              '由题意 $k \\neq 0$。\n判别式 $\\Delta = (2k-1)^2 - 4k(k-1) = 4k^2 - 4k + 1 - 4k^2 + 4k = 1 > 0$ 恒成立。\n所以 $k$ 的取值范围为 $k \\neq 0$。',
          },
        ],
        realExamProblems: [
          {
            source: '2024 江苏中考真题改编',
            difficulty: '基础',
            question:
              '若关于 $x$ 的一元二次方程 $(a-2)x^2 - 2x + 1 = 0$ 有两个实数根，则实数 $a$ 的取值范围是 ______。',
            answer: '$a \\le 3$ 且 $a \\neq 2$',
            solution:
              '由一元二次方程定义得 $a - 2 \\neq 0 \\Rightarrow a \\neq 2$；\n由有两个实数根得 $\\Delta = (-2)^2 - 4(a-2)\\cdot 1 = 12 - 4a \\ge 0 \\Rightarrow a \\le 3$。\n综上，$a \\le 3$ 且 $a \\neq 2$。',
          },
          {
            source: '2023 山东中考真题改编',
            difficulty: '中等',
            question:
              '已知关于 $x$ 的方程 $(k-1)x^2 + 2kx + k + 3 = 0$ 有两个不相等的实数根，求 $k$ 的最大整数值。',
            answer: '$k = 0$',
            solution:
              '由题意得 $k - 1 \\neq 0$ 且 $\\Delta = (2k)^2 - 4(k-1)(k+3) = 4k^2 - 4(k^2+2k-3) = -8k + 12 > 0$。\n解得 $k < \\frac{3}{2}$ 且 $k \\neq 1$。\n因此满足条件的最大整数为 $k = 0$（注意不能取 $1$！）。',
          },
          {
            source: '2024 北京海淀期中压轴改编',
            difficulty: '拔高',
            question:
              '已知关于 $x$ 的方程 $mx^2 - (2m+1)x + m + 1 = 0$ 有实数根，且至少有一个整数根，若 $m$ 为整数，求 $m$ 的值。',
            answer: '$m = 0$ 或 $m = \\pm 1$',
            solution:
              '① 当 $m = 0$ 时，方程为 $-x + 1 = 0$，解得 $x = 1$（整数根），符合题意。\n② 当 $m \\neq 0$ 时，因式分解得 $(mx - m - 1)(x - 1) = 0$，两根为 $x_1 = 1, x_2 = 1 + \\frac{1}{m}$，恒有整数根 $x_1 = 1$；若要求两根均为整数则 $m = \\pm 1$；按「至少一个整数根」则任意非零整数 $m$ 均成立（若题目限定两根均为整数则为 $m = 0, \\pm 1$）。',
          },
        ],
      },
    },
    {
      id: 'seed-physics-02',
      createdAt: hoursAgo(12),
      updatedAt: hoursAgo(12),
      subject: '物理',
      grade: '高一',
      imageUrl: null,
      questionText:
        '汽车以 $v_0 = 20\\,\\text{m/s}$ 的速度在平直公路上匀速行驶，发现前方障碍物后立即刹车，刹车加速度大小为 $a = 4\\,\\text{m/s}^2$。求刹车后 $6\\,\\text{s}$ 内汽车的位移。',
      studentAnswer: '代入 $x = v_0 t - \\frac{1}{2}at^2 = 20\\times 6 - \\frac{1}{2}\\times 4\\times 36 = 48\\,\\text{m}$。',
      correctAnswer: '$50\\,\\text{m}$',
      mastery: 'reviewing',
      reviewCount: 1,
      nextReviewAt: daysLater(2),
      notes: '刹车问题必须先算停车时间！',
      analysisSource: 'demo',
      analysis: {
        whyWrong: {
          errorType: '忽略物理过程边界（刹车陷阱）',
          diagnosis:
            '直接把 $t = 6\\,\\text{s}$ 代入匀减速位移公式，相当于默认汽车停下后又以 $4\\,\\text{m/s}^2$ 倒车了 $1\\,\\text{s}$！汽车在 $t_{\\text{停}} = \\frac{v_0}{a} = 5\\,\\text{s}$ 时速度就已经减为 $0$，第 $6\\,\\text{s}$ 汽车处于静止状态。',
          wrongStep: '未检验停车时间 $t_{\\text{停}}$ 与题目给定时间 $6\\,\\text{s}$ 的大小关系，直接代公式。',
          correctApproach:
            '第一步：先求刹车至静止所需时间 $t_{\\text{停}} = \\frac{v_0}{a} = \\frac{20}{4} = 5\\,\\text{s}$。\n第二步：比较时间 $t = 6\\,\\text{s} > t_{\\text{停}} = 5\\,\\text{s}$，说明汽车在 $5\\,\\text{s}$ 末已停下。\n第三步：刹车 $6\\,\\text{s}$ 内的位移等于 $5\\,\\text{s}$ 内的位移：$x = \\frac{v_0^2}{2a} = \\frac{20^2}{2\\times 4} = 50\\,\\text{m}$。',
        },
        knowledgePoint: {
          primary: '匀减速直线运动与刹车时间判定',
          chapter: '高中物理必修一 · 匀变速直线运动',
          difficulty: 3,
          coreSummary:
            '处理刹车类问题必须先计算停车时间 $t_{\\text{停}} = \\frac{v_0}{a}$：若 $t \\ge t_{\\text{停}}$，有效运动时间为 $t_{\\text{停}}$，位移用 $x = \\frac{v_0^2}{2a}$。',
        },
        relatedKnowledgePoints: [
          {
            name: '竖直上抛运动的对称性',
            relation: '易混对比',
            difference:
              '竖直上抛到最高点后会反向加速下落，所以位移公式可直接代任意 $t$；而刹车停下后不会反向倒车。',
          },
          {
            name: '逆向思维法（初速度为零的匀加速）',
            relation: '高频综合',
            difference:
              '将刹车到静止的过程倒放，等价于初速度为 $0$ 的匀加速直线运动，方便计算最后 $1\\,\\text{s}$ 位移。',
          },
        ],
        pitfalls: {
          summary: '物理公式有适用条件，刹车停下后加速度立即消失，不能机械套用数学公式。',
          traps: [
            '题干给的时间 $t$ 经常故意略大于 $t_{\\text{停}}$（如 $5\\,\\text{s}$ 停下却问 $6\\,\\text{s}$），专坑直接代公式的同学。',
            '若求的是「第 $6\\,\\text{s}$ 末的速度」，答案是 $0$，而不是 $v_0 - at = -4\\,\\text{m/s}$。',
          ],
          avoidanceTip: '口诀：见刹车，先算停；时间超，按停算，车停不会自己倒。',
        },
        similarProblems: [
          {
            title: '变式题 1 · 刹车速度与位移双陷阱',
            question:
              '一辆电动车以 $12\\,\\text{m/s}$ 的速度行驶，刹车时加速度大小为 $3\\,\\text{m/s}^2$。求刹车后 $5\\,\\text{s}$ 末的速度和 $5\\,\\text{s}$ 内的位移。',
            trapNote: '先算 $t_{\\text{停}} = \\frac{12}{3} = 4\\,\\text{s} < 5\\,\\text{s}$。',
            answer: '速度为 $0$，位移为 $24\\,\\text{m}$',
            solution:
              '停车时间 $t_{\\text{停}} = \\frac{12}{3} = 4\\,\\text{s}$。因为 $5\\,\\text{s} > 4\\,\\text{s}$，所以 $5\\,\\text{s}$ 末速度为 $0$；$5\\,\\text{s}$ 内位移等于 $4\\,\\text{s}$ 内位移：$x = \\frac{12^2}{2\\times 3} = 24\\,\\text{m}$。',
          },
        ],
        realExamProblems: [
          {
            source: '2024 浙江学考真题改编',
            difficulty: '基础',
            question:
              '某汽车以 $15\\,\\text{m/s}$ 的速度行驶，遇紧急情况刹车，加速度大小为 $5\\,\\text{m/s}^2$，则刹车后 $4\\,\\text{s}$ 内汽车的位移为多少？',
            answer: '$22.5\\,\\text{m}$',
            solution:
              '先求停车时间 $t_{\\text{停}} = \\frac{15}{5} = 3\\,\\text{s} < 4\\,\\text{s}$。\n故 $4\\,\\text{s}$ 内位移等于 $3\\,\\text{s}$ 内位移：$x = \\frac{v_0^2}{2a} = \\frac{15^2}{2\\times 5} = 22.5\\,\\text{m}$。',
          },
          {
            source: '2023 全国甲卷模拟',
            difficulty: '中等',
            question:
              '汽车以 $v_0 = 20\\,\\text{m/s}$ 刹车做匀减速直线运动，第 $1\\,\\text{s}$ 内位移为 $18\\,\\text{m}$，求汽车刹车后 $6\\,\\text{s}$ 内的位移。',
            answer: '$50\\,\\text{m}$',
            solution:
              '由第 $1\\,\\text{s}$ 内位移 $x_1 = v_0 t_1 - \\frac{1}{2}a t_1^2 \\Rightarrow 18 = 20 - 0.5a \\Rightarrow a = 4\\,\\text{m/s}^2$。\n停车时间 $t_{\\text{停}} = \\frac{20}{4} = 5\\,\\text{s} < 6\\,\\text{s}$，故总位移 $x = \\frac{20^2}{2\\times 4} = 50\\,\\text{m}$。',
          },
          {
            source: '2024 广东高一期末真题改编',
            difficulty: '拔高',
            question:
              '高铁进站前匀减速刹车，若最后 $2\\,\\text{s}$ 内的位移为 $8\\,\\text{m}$，且刹车初速度为 $24\\,\\text{m/s}$，求高铁刹车后 $7\\,\\text{s}$ 内的位移。',
            answer: '$72\\,\\text{m}$',
            solution:
              '逆向看作初速度为 $0$ 的匀加速运动：$8 = \\frac{1}{2}a \\cdot 2^2 \\Rightarrow a = 4\\,\\text{m/s}^2$。\n停车时间 $t_{\\text{停}} = \\frac{24}{4} = 6\\,\\text{s} < 7\\,\\text{s}$，所以 $7\\,\\text{s}$ 内位移等于 $6\\,\\text{s}$ 内位移：$x = \\frac{24^2}{2\\times 4} = 72\\,\\text{m}$。',
          },
        ],
      },
    },
    {
      id: 'seed-english-03',
      createdAt: hoursAgo(4),
      updatedAt: hoursAgo(4),
      subject: '英语',
      grade: '高二',
      imageUrl: null,
      questionText:
        '语法填空：The boy was seen ______ (enter) the library ten minutes ago, but nobody knows where he is now.',
      studentAnswer: 'enter',
      correctAnswer: 'to enter',
      mastery: 'todo',
      reviewCount: 0,
      nextReviewAt: daysLater(1),
      notes: '主动语态省 to，被动语态要把 to 还原！',
      analysisSource: 'demo',
      analysis: {
        whyWrong: {
          errorType: '语法规则迁移错误（主被动混淆）',
          diagnosis:
            '你记住了感官动词 see 在主动语态中用 `see sb. do sth.`（省略 to 的不定式），但忽略了本句是被动语态 `was seen`。感官动词和使役动词变被动时，原本省略的 `to` 必须还原。',
          wrongStep: '直接套用主动句型 `see sb. do`，填了动词原形 `enter`。',
          correctApproach:
            '第一步：判断语态——主语 `The boy` 与 `see` 是被动关系（`was seen`）。\n第二步：感官动词 `see/hear/watch/notice` 与使役动词 `make/have/let` 在被动语态中作主语补足语的不定式必须带 `to`。\n第三步：故填 `to enter`（若强调正在进入则可填 `entering`，但此处 `ten minutes ago` 强调进入的动作事实，填 `to enter` 最准确）。',
        },
        knowledgePoint: {
          primary: '感官动词/使役动词被动语态中不定式 to 的还原',
          chapter: '高中英语语法 · 非谓语动词（不定式）',
          difficulty: 2,
          coreSummary:
            '主动省 to，被动还 to：`make/see/hear/watch/notice sb. do` → `sb. be made/seen/heard/watched/noticed to do`。',
        },
        relatedKnowledgePoints: [
          {
            name: 'see sb. doing vs. see sb. do',
            relation: '易混对比',
            difference:
              '`see sb. doing` 强调动作正在进行，变被动时仍为 `be seen doing`（不需要加 to）；`see sb. do` 强调全过程/事实，变被动必须加 `to`。',
          },
          {
            name: '使役动词 make / let / have 的被动',
            relation: '高频综合',
            difference:
              '`make sb. do` → `be made to do` 是高考语法填空与改错最高频考点。',
          },
        ],
        pitfalls: {
          summary: '看到 see / make 反射性填动词原形，没先看前面有没有 be 动词构成被动语态。',
          traps: [
            '只看空前紧邻的 `seen`，忽略前面的 `was` 构成被动语态。',
            '容易和 `be seen doing` 混淆，需结合语境判断是「正在进行」还是「完成/事实」。',
          ],
          avoidanceTip: '口诀：一感二听三让四看，主动不带 to，被动把 to 还！',
        },
        similarProblems: [
          {
            title: '变式题 1 · 使役动词被动还原 to',
            question: 'Because of the heavy rain, the students were made ______ (stay) in the classroom.',
            trapNote: '`were made` 为被动语态，必须还原 `to`。',
            answer: 'to stay',
            solution: '主动为 `make the students stay`，改为被动语态时省略的 `to` 必须还原，故填 `to stay`。',
          },
          {
            title: '变式题 2 · 区分 doing 与 to do',
            question: 'When I passed her room, she was heard ______ (sing) an English song.',
            trapNote: '注意时间状语 `When I passed` 强调「经过时正在唱」。',
            answer: 'singing',
            solution: '强调经过那一刻动作正在进行，用现在分词作主语补足语，填 `singing`。',
          },
        ],
        realExamProblems: [
          {
            source: '2024 新高考模拟真题',
            difficulty: '基础',
            question: 'Paul does not have to be made ______ (learn). He always works hard.',
            answer: 'to learn',
            solution: '使役动词 `make` 变被动语态 `be made` 时，省略的不定式符号 `to` 必须还原，填 `to learn`。',
          },
          {
            source: '2023 全国卷语法填空改编',
            difficulty: '中等',
            question: 'The missing child was last seen ______ (play) near the river bank at 4 p.m.',
            answer: 'playing',
            solution: '强调最后一次被人看见时「正在河边玩耍」，被动结构仍用现在分词 `playing`，不加 `to`。',
          },
          {
            source: '2024 江苏高考冲刺卷',
            difficulty: '拔高',
            question: 'Though he had often made his little sister ______ (cry), today he was made ______ (cry) by her.',
            answer: 'cry; to cry',
            solution: '前半句 `made his little sister` 为主动语态，省 `to` 填 `cry`；后半句 `was made` 为被动语态，须还原 `to` 填 `to cry`。',
          },
        ],
      },
    },
  ];
}

function atomicWriteJson(filePath: string, data: unknown) {
  ensureDirs();
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

export function loadMistakes(): MistakeRecord[] {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    const seeds = createSeedRecords();
    atomicWriteJson(DB_FILE, seeds);
    return seeds;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seedMap = new Map(createSeedRecords().map((s) => [s.id, s]));
    let changed = false;
    const hydrated = (parsed as MistakeRecord[]).map((item) => {
      const seed = seedMap.get(item.id);
      if (seed && (!item.analysis?.realExamProblems || item.analysis.realExamProblems.length === 0)) {
        changed = true;
        return {
          ...item,
          analysis: {
            ...item.analysis,
            realExamProblems: seed.analysis.realExamProblems,
          },
        };
      }
      return item;
    });
    if (changed) atomicWriteJson(DB_FILE, hydrated);
    return hydrated;
  } catch {
    return [];
  }
}

export function saveMistakes(records: MistakeRecord[]): void {
  atomicWriteJson(DB_FILE, records);
}

export function getMistakeById(id: string): MistakeRecord | undefined {
  return loadMistakes().find((r) => r.id === id);
}

export function createMistake(record: MistakeRecord): MistakeRecord {
  const all = loadMistakes();
  all.unshift(record);
  saveMistakes(all);
  return record;
}

export function updateMistake(
  id: string,
  patch: Partial<MistakeRecord>
): MistakeRecord | null {
  const all = loadMistakes();
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const updated: MistakeRecord = {
    ...all[idx],
    ...patch,
    id: all[idx].id,
    updatedAt: new Date().toISOString(),
  };
  all[idx] = updated;
  saveMistakes(all);
  return updated;
}

export function deleteMistake(id: string): boolean {
  const all = loadMistakes();
  const target = all.find((r) => r.id === id);
  if (!target) return false;
  if (target.imageUrl && target.imageUrl.startsWith('/uploads/')) {
    const filename = path.basename(target.imageUrl);
    const fullPath = path.join(UPLOADS_DIR, filename);
    if (fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch {
        // ignore cleanup errors
      }
    }
  }
  saveMistakes(all.filter((r) => r.id !== id));
  return true;
}

const FIXED_BASE_URL = 'https://zero.cat/v1';
const FIXED_MODEL = 'gpt-6.1-sol';
const FIXED_PROVIDER = 'ZeroCat (gpt-6.1-sol)';

export function loadAIConfig(): AIConfig {
  ensureDirs();
  const envKey = process.env.OPENAI_API_KEY1 || process.env.OPENAI_API_KEY || '';
  if (!fs.existsSync(CONFIG_FILE)) {
    return {
      baseUrl: FIXED_BASE_URL,
      apiKey: envKey,
      model: FIXED_MODEL,
      providerName: FIXED_PROVIDER,
    };
  }
  try {
    const saved = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8')) as Partial<AIConfig>;
    return {
      baseUrl: FIXED_BASE_URL,
      apiKey: envKey || saved.apiKey || '',
      model: FIXED_MODEL,
      providerName: FIXED_PROVIDER,
    };
  } catch {
    return {
      baseUrl: FIXED_BASE_URL,
      apiKey: envKey,
      model: FIXED_MODEL,
      providerName: FIXED_PROVIDER,
    };
  }
}

export function saveAIConfig(config: Partial<AIConfig>): AIConfig {
  const current = loadAIConfig();
  const next: AIConfig = {
    baseUrl: FIXED_BASE_URL,
    apiKey: config.apiKey !== undefined ? config.apiKey.trim() : current.apiKey,
    model: FIXED_MODEL,
    providerName: FIXED_PROVIDER,
  };
  atomicWriteJson(CONFIG_FILE, next);
  return next;
}

export function toPublicAIConfig(cfg: AIConfig): PublicAIConfig {
  const key = cfg.apiKey || '';
  const preview =
    key.length > 8
      ? `${key.slice(0, 4)}••••${key.slice(-4)}`
      : key.length > 0
        ? '••••••••'
        : '';
  return {
    baseUrl: cfg.baseUrl,
    model: cfg.model,
    providerName: cfg.providerName,
    hasApiKey: key.length > 0,
    apiKeyPreview: preview,
  };
}
