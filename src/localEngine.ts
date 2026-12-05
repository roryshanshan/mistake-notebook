import type {
  MasteryStatus,
  MistakeAnalysis,
  MistakeRecord,
  PublicAIConfig,
  StatsData,
  Subject,
} from './types';
import { SUBJECTS } from './types';

const DB_NAME = 'mistake-notebook-db';
const DB_VERSION = 1;
const STORE_MISTAKES = 'mistakes';
const AI_CONFIG_KEY = 'mistake-notebook-ai-config-v1';

interface StoredAIConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  providerName?: string;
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
              '由题意得 $k - 1 \\neq 0$ 且 $\\Delta = (2k)^2 - 4(k-1)(k+3) = -8k + 12 > 0$。\n解得 $k < \\frac{3}{2}$ 且 $k \\neq 1$。\n因此满足条件的最大整数为 $k = 0$（注意不能取 $1$！）。',
          },
          {
            source: '2024 北京海淀期中压轴改编',
            difficulty: '拔高',
            question:
              '已知关于 $x$ 的方程 $mx^2 - (2m+1)x + m + 1 = 0$ 有实数根，且两根均为整数（$m$ 为整数），求 $m$ 的值。',
            answer: '$m = 0$ 或 $m = \\pm 1$',
            solution:
              '① 当 $m = 0$ 时，方程为 $-x + 1 = 0$，解得 $x = 1$，符合题意。\n② 当 $m \\neq 0$ 时，因式分解得 $(mx - m - 1)(x - 1) = 0$，两根为 $x_1 = 1, x_2 = 1 + \\frac{1}{m}$，要使两根均为整数，则 $m = \\pm 1$。\n综上，$m = 0$ 或 $m = \\pm 1$。',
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
              '先求停车时间 $t_{\\text{停}} = \\frac{15}{5} = 3\\,\\text{s} < 4\\,\\text{s}$。\n故 $4\\,\\text{s}$ 内位移等于 $3\\,\\text{s}$ 内位移：$x = \\frac{15^2}{2\\times 5} = 22.5\\,\\text{m}$。',
          },
          {
            source: '2023 全国甲卷模拟',
            difficulty: '中等',
            question:
              '汽车以 $v_0 = 20\\,\\text{m/s}$ 刹车做匀减速直线运动，第 $1\\,\\text{s}$ 内位移为 $18\\,\\text{m}$，求汽车刹车后 $6\\,\\text{s}$ 内的位移。',
            answer: '$50\\,\\text{m}$',
            solution:
              '由第 $1\\,\\text{s}$ 内位移 $18 = 20 - 0.5a \\Rightarrow a = 4\\,\\text{m/s}^2$。\n停车时间 $t_{\\text{停}} = \\frac{20}{4} = 5\\,\\text{s} < 6\\,\\text{s}$，故总位移 $x = \\frac{20^2}{2\\times 4} = 50\\,\\text{m}$。',
          },
          {
            source: '2024 广东高一期末真题改编',
            difficulty: '拔高',
            question:
              '高铁进站前匀减速刹车，若最后 $2\\,\\text{s}$ 内的位移为 $8\\,\\text{m}$，且刹车初速度为 $24\\,\\text{m/s}$，求高铁刹车后 $7\\,\\text{s}$ 内的位移。',
            answer: '$72\\,\\text{m}$',
            solution:
              '逆向看作初速度为 $0$ 的匀加速运动：$8 = \\frac{1}{2}a \\cdot 2^2 \\Rightarrow a = 4\\,\\text{m/s}^2$。\n停车时间 $t_{\\text{停}} = \\frac{24}{4} = 6\\,\\text{s} < 7\\,\\text{s}$，故总位移 $x = \\frac{24^2}{2\\times 4} = 72\\,\\text{m}$。',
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
            '第一步：判断语态——主语 `The boy` 与 `see` 是被动关系（`was seen`）。\n第二步：感官动词 `see/hear/watch/notice` 与使役动词 `make/have/let` 在被动语态中作主语补足语的不定式必须带 `to`。\n第三步：故填 `to enter`。',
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
              '`see sb. doing` 强调动作正在进行，变被动时仍为 `be seen doing`；`see sb. do` 强调全过程/事实，变被动必须加 `to`。',
          },
          {
            name: '使役动词 make / let / have 的被动',
            relation: '高频综合',
            difference: '`make sb. do` → `be made to do` 是高考语法填空与改错最高频考点。',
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

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MISTAKES)) {
        db.createObjectStore(STORE_MISTAKES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllMistakesFromDB(): Promise<MistakeRecord[]> {
  const db = await openDB();
  const rows = await new Promise<MistakeRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_MISTAKES, 'readonly');
    const req = tx.objectStore(STORE_MISTAKES).getAll();
    req.onsuccess = () => resolve(req.result as MistakeRecord[]);
    req.onerror = () => reject(req.error);
  });

  if (rows.length === 0 && !localStorage.getItem('mistake-notebook-seeded')) {
    const seeds = createSeedRecords();
    const tx = db.transaction(STORE_MISTAKES, 'readwrite');
    const store = tx.objectStore(STORE_MISTAKES);
    for (const s of seeds) store.put(s);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    localStorage.setItem('mistake-notebook-seeded', '1');
    return seeds;
  }

  const seedMap = new Map(createSeedRecords().map((s) => [s.id, s]));
  const hydrated = rows.map((item) => {
    const seed = seedMap.get(item.id);
    if (seed && (!item.analysis?.realExamProblems || item.analysis.realExamProblems.length === 0)) {
      const next: MistakeRecord = {
        ...item,
        analysis: {
          ...item.analysis,
          realExamProblems: seed.analysis.realExamProblems,
        },
      };
      void putMistakeToDB(next);
      return next;
    }
    return item;
  });

  return hydrated.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

async function putMistakeToDB(record: MistakeRecord): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MISTAKES, 'readwrite');
    tx.objectStore(STORE_MISTAKES).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteMistakeFromDB(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MISTAKES, 'readwrite');
    tx.objectStore(STORE_MISTAKES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function fileToCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1400;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const scale = maxSide / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const FIXED_BASE_URL = 'https://zero.cat/v1';
const FIXED_MODEL = 'gpt-6.1-sol';
const FIXED_PROVIDER = 'ZeroCat (gpt-6.1-sol)';

function loadLocalAIConfig(): StoredAIConfig {
  const fallback: StoredAIConfig = {
    baseUrl: FIXED_BASE_URL,
    apiKey: '',
    model: FIXED_MODEL,
    providerName: FIXED_PROVIDER,
  };
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredAIConfig>;
    return {
      baseUrl: FIXED_BASE_URL,
      apiKey: parsed.apiKey ?? '',
      model: FIXED_MODEL,
      providerName: FIXED_PROVIDER,
    };
  } catch {
    return fallback;
  }
}

function toPublicConfig(cfg: StoredAIConfig): PublicAIConfig {
  const k = cfg.apiKey || '';
  return {
    baseUrl: cfg.baseUrl,
    model: cfg.model,
    providerName: cfg.providerName,
    hasApiKey: k.length > 0,
    apiKeyPreview: k.length > 8 ? `${k.slice(0, 4)}••••${k.slice(-4)}` : k ? '••••••••' : '',
  };
}

const SYSTEM_PROMPT = `你是一位经验丰富的中国中小学/高中全科金牌辅导老师，擅长从学生上传的错题照片或文字中，精准诊断错因、提炼考点、指出命题陷阱，并编写举一反三的同类变式题。
请严格只输出一个合法 JSON 对象，结构如下：
{
  "subject": "数学|物理|化学|英语|语文|生物|历史|地理|政治|其他",
  "grade": "如：初三 / 高一",
  "questionText": "完整题干（公式用 LaTeX $...$）",
  "studentAnswer": "学生错误作答",
  "correctAnswer": "最终正确答案",
  "analysis": {
    "whyWrong": { "errorType": "错因标签", "diagnosis": "详细错因诊断", "wrongStep": "出错卡点", "correctApproach": "分步正解" },
    "knowledgePoint": { "primary": "核心知识点", "chapter": "所属章节", "difficulty": 3, "coreSummary": "考点浓缩" },
    "relatedKnowledgePoints": [{ "name": "同类知识点", "relation": "易混对比|前置基础|高频综合|拓展延伸", "difference": "联系或区别" }],
    "pitfalls": { "summary": "核心坑点总结", "traps": ["坑点1", "坑点2"], "avoidanceTip": "避坑口诀" },
    "similarProblems": [{ "title": "变式题 1", "question": "题目", "trapNote": "防坑提示", "answer": "答案", "solution": "解析" }],
    "realExamProblems": [{ "source": "2024 某地真题改编", "difficulty": "基础|中等|拔高", "question": "真题题干", "answer": "标准答案", "solution": "规范解析" }]
  }
}
要求：realExamProblems 必须严格输出 3 道按「基础」「中等」「拔高」梯度递增的同类真题。`;

function extractJson(raw: string): Record<string, unknown> {
  const fenced = raw.trim().match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw.trim();
  const s = candidate.indexOf('{');
  const e = candidate.lastIndexOf('}');
  if (s === -1 || e === -1 || e <= s) throw new Error('AI 返回内容未包含合法 JSON');
  return JSON.parse(candidate.slice(s, e + 1));
}

function extractResponsesText(data: Record<string, unknown>): string {
  if (typeof data.output_text === 'string' && data.output_text.trim()) return data.output_text;
  const output = Array.isArray(data.output) ? data.output : [];
  const chunks: string[] = [];
  for (const item of output) {
    const obj = item as Record<string, unknown>;
    if (obj.type === 'message' && Array.isArray(obj.content)) {
      for (const c of obj.content) {
        const co = c as Record<string, unknown>;
        if (typeof co.text === 'string') chunks.push(co.text);
      }
    }
  }
  return chunks.join('\n').trim();
}

function buildDemoAnalysis(
  subject: Subject,
  grade: string,
  questionText: string,
  studentAnswer: string,
  hasImage: boolean
): MistakeAnalysis {
  return {
    whyWrong: {
      errorType: '隐含条件遗漏 / 思路偏差',
      diagnosis: hasImage
        ? '（演示模式）已保存你上传的错题照片！点击右上角「AI 设置」填入 OpenAI / 通义千问 Qwen-VL / Gemini 等 API Key 后，点击「重新 AI 解析」即可自动识图解题。'
        : '（演示模式）当前未配置 AI 密钥，展示标准五维解析模板。配置密钥后即可针对本题精准诊断。',
      wrongStep: studentAnswer ? `你的作答「${studentAnswer}」中关键限定条件未完整校验。` : '关键边界条件未校验。',
      correctApproach:
        '第一步：圈画题干关键词与隐含限制条件。\n第二步：按核心定理分步列式推导。\n第三步：求出结果后代回原条件检验。',
    },
    knowledgePoint: {
      primary: `${subject}核心考点综合应用`,
      chapter: `${grade}${subject} · 高频易错专题`,
      difficulty: 3,
      coreSummary: '先明确定理与公式的适用前提，再进行计算与分类讨论。',
    },
    relatedKnowledgePoints: [
      {
        name: '等价转化与边界检验',
        relation: '易混对比',
        difference: '变形过程可能引入增根或丢失解，必须检验边界值。',
      },
      {
        name: '分类讨论思想',
        relation: '高频综合',
        difference: '遇到含参、临界、绝对值等情形需不重不漏分类讨论。',
      },
    ],
    pitfalls: {
      summary: '只关注主干计算，容易忽略题干中的隐含限制条件。',
      traps: ['漏看关键限定词或边界条件。', '公式套用前未确认适用前提。'],
      avoidanceTip: '口诀：先审限定再动笔，含参边界要分类，算完一定回头验。',
    },
    similarProblems: [
      {
        title: '变式题 1 · 边界条件巩固',
        question: questionText || '请配置 AI 密钥后自动生成紧扣原题的专属变式题。',
        trapNote: '注意先列出全部隐含限制条件再求解。',
        answer: '配置 AI 密钥后自动生成精准答案',
        solution: '在右上角「AI 设置」填入支持视觉识别的 API Key 后，点击「重新 AI 解析」即可生成专属同类变式题与详解。',
      },
    ],
  };
}

async function runBrowserAI(params: {
  imageDataUrl: string | null;
  questionText: string;
  studentAnswer: string;
  subject: Subject;
  grade: string;
}): Promise<{
  subject: Subject;
  grade: string;
  questionText: string;
  studentAnswer: string;
  correctAnswer: string;
  analysis: MistakeAnalysis;
  analysisSource: 'ai' | 'demo';
  notice?: string;
}> {
  const cfg = loadLocalAIConfig();
  if (!cfg.apiKey) {
    return {
      subject: params.subject,
      grade: params.grade,
      questionText:
        params.questionText ||
        (params.imageDataUrl
          ? '【已上传错题照片】当前为演示模式，在右上角「AI 设置」配置密钥后点击「重新 AI 解析」即可真正识图解题。'
          : '（未填写题干）'),
      studentAnswer: params.studentAnswer || '未填写',
      correctAnswer: '配置 AI 密钥后自动生成精准答案',
      analysis: buildDemoAnalysis(
        params.subject,
        params.grade,
        params.questionText,
        params.studentAnswer,
        Boolean(params.imageDataUrl)
      ),
      analysisSource: 'demo',
      notice: '未配置 AI API Key，已使用演示模式保存。配置密钥后可点击「重新 AI 解析」。',
    };
  }

  const prompt = [
    '请帮学生分析这道错题，严格输出 JSON。',
    `学科提示：${params.subject}`,
    `年级提示：${params.grade}`,
    params.questionText ? `题干：${params.questionText}` : '',
    params.studentAnswer ? `学生错答：${params.studentAnswer}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const base = cfg.baseUrl.replace(/\/+$/, '');
  const useResponses = base.toLowerCase().includes('xingchiapi.com');

  let text = '';
  if (useResponses) {
    const content: Array<Record<string, unknown>> = [{ type: 'input_text', text: prompt }];
    if (params.imageDataUrl) {
      content.push({ type: 'input_image', image_url: params.imageDataUrl });
    }
    const resp = await fetch(`${base}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({
        model: cfg.model,
        instructions: SYSTEM_PROMPT,
        input: [{ role: 'user', content }],
      }),
    });
    if (!resp.ok) {
      const err = await resp.text().catch(() => '');
      throw new Error(`AI 接口调用失败 (${resp.status}): ${err.slice(0, 260)}`);
    }
    text = extractResponsesText((await resp.json()) as Record<string, unknown>);
  } else {
    const userContent: Array<Record<string, unknown>> = [{ type: 'text', text: prompt }];
    if (params.imageDataUrl) {
      userContent.push({ type: 'image_url', image_url: { url: params.imageDataUrl } });
    }
    let resp: Response;
    try {
      resp = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0.3,
          stream: true,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userContent },
          ],
        }),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/load failed|failed to fetch|networkerror|network request failed/i.test(msg)) {
        throw new Error('直连 AI 接口网络中断（可能是手机信号波动或接口超时），请检查网络后重试');
      }
      throw err;
    }
    if (!resp.ok) {
      const err = await resp.text().catch(() => '');
      throw new Error(`AI 接口调用失败 (${resp.status}): ${err.slice(0, 260)}`);
    }

    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('text/event-stream') && resp.body) {
      const reader = resp.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      const chunks: string[] = [];
      try {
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
              };
              const piece =
                parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content ?? '';
              if (piece) chunks.push(piece);
            } catch {
              // ignore partial/keep-alive frames
            }
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/load failed|network/i.test(msg) && chunks.length === 0) {
          throw new Error('AI 解析响应中途断开，请稍后重试');
        }
        if (chunks.length === 0) throw err;
      }
      text = chunks.join('');
    } else {
      const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
      text = data?.choices?.[0]?.message?.content || '';
    }
  }

  const raw = extractJson(text);
  const hitSubject = SUBJECTS.find((s) => String(raw.subject || '').includes(s)) || params.subject;
  const a = (raw.analysis as Record<string, unknown>) || {};
  const ww = (a.whyWrong as Record<string, unknown>) || {};
  const kp = (a.knowledgePoint as Record<string, unknown>) || {};
  const pf = (a.pitfalls as Record<string, unknown>) || {};

  return {
    subject: hitSubject,
    grade: String(raw.grade || params.grade),
    questionText: String(raw.questionText || params.questionText || '（图片题目）'),
    studentAnswer: String(raw.studentAnswer || params.studentAnswer || '未填写'),
    correctAnswer: String(raw.correctAnswer || '见解析'),
    analysisSource: 'ai',
    analysis: {
      whyWrong: {
        errorType: String(ww.errorType || '思路/审题偏差'),
        diagnosis: String(ww.diagnosis || ''),
        wrongStep: String(ww.wrongStep || ''),
        correctApproach: String(ww.correctApproach || ''),
      },
      knowledgePoint: {
        primary: String(kp.primary || '核心知识点'),
        chapter: String(kp.chapter || `${params.grade}${hitSubject}`),
        difficulty: Math.min(5, Math.max(1, Number(kp.difficulty) || 3)),
        coreSummary: String(kp.coreSummary || ''),
      },
      relatedKnowledgePoints: Array.isArray(a.relatedKnowledgePoints)
        ? a.relatedKnowledgePoints.map((r: unknown) => {
            const o = (r as Record<string, unknown>) || {};
            return {
              name: String(o.name || ''),
              relation: String(o.relation || '易混对比'),
              difference: String(o.difference || ''),
            };
          })
        : [],
      pitfalls: {
        summary: String(pf.summary || ''),
        traps: Array.isArray(pf.traps) ? pf.traps.map(String) : [],
        avoidanceTip: String(pf.avoidanceTip || ''),
      },
      similarProblems: Array.isArray(a.similarProblems)
        ? a.similarProblems.map((p: unknown, idx: number) => {
            const o = (p as Record<string, unknown>) || {};
            return {
              title: String(o.title || `变式题 ${idx + 1}`),
              question: String(o.question || ''),
              trapNote: String(o.trapNote || ''),
              answer: String(o.answer || ''),
              solution: String(o.solution || ''),
            };
          })
        : [],
      realExamProblems: Array.isArray(a.realExamProblems)
        ? a.realExamProblems.slice(0, 3).map((p: unknown, idx: number) => {
            const o = (p as Record<string, unknown>) || {};
            const fallbackDiff = idx === 0 ? '基础' : idx === 1 ? '中等' : '拔高';
            return {
              source: String(o.source || `同类真题演练 ${idx + 1}`),
              difficulty: String(o.difficulty || fallbackDiff),
              question: String(o.question || ''),
              answer: String(o.answer || ''),
              solution: String(o.solution || ''),
            };
          })
        : [],
    },
  };
}

export const localEngine = {
  async fetchMistakes(params?: {
    subject?: string;
    mastery?: string;
    q?: string;
  }): Promise<{ items: MistakeRecord[]; total: number }> {
    let items = await getAllMistakesFromDB();
    if (params?.subject && params.subject !== '全部') {
      items = items.filter((m) => m.subject === params.subject);
    }
    if (params?.mastery && params.mastery !== 'all') {
      items = items.filter((m) => m.mastery === params.mastery);
    }
    if (params?.q?.trim()) {
      const kw = params.q.trim().toLowerCase();
      items = items.filter((m) =>
        [
          m.questionText,
          m.studentAnswer,
          m.correctAnswer,
          m.notes,
          m.subject,
          m.grade,
          m.analysis.knowledgePoint.primary,
          m.analysis.whyWrong.errorType,
          m.analysis.pitfalls.summary,
        ]
          .join(' ')
          .toLowerCase()
          .includes(kw)
      );
    }
    return { items, total: items.length };
  },

  async analyzeMistake(form: {
    image?: File | null;
    questionText?: string;
    studentAnswer?: string;
    subject?: Subject;
    grade?: string;
    notes?: string;
  }): Promise<{ record: MistakeRecord; notice?: string }> {
    const imageDataUrl = form.image ? await fileToCompressedDataUrl(form.image) : null;
    const res = await runBrowserAI({
      imageDataUrl,
      questionText: form.questionText || '',
      studentAnswer: form.studentAnswer || '',
      subject: form.subject || '数学',
      grade: form.grade || '初三',
    });
    const now = new Date();
    const record: MistakeRecord = {
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      subject: res.subject,
      grade: res.grade,
      imageUrl: imageDataUrl,
      questionText: res.questionText,
      studentAnswer: res.studentAnswer,
      correctAnswer: res.correctAnswer,
      mastery: 'todo',
      reviewCount: 0,
      nextReviewAt: new Date(now.getTime() + 24 * 3600 * 1000).toISOString(),
      notes: form.notes || '',
      analysisSource: res.analysisSource,
      analysis: res.analysis,
    };
    await putMistakeToDB(record);
    return { record, notice: res.notice };
  },

  async reanalyzeMistake(id: string): Promise<{ record: MistakeRecord; notice?: string }> {
    const all = await getAllMistakesFromDB();
    const existing = all.find((m) => m.id === id);
    if (!existing) throw new Error('未找到该错题');
    const res = await runBrowserAI({
      imageDataUrl: existing.imageUrl,
      questionText: existing.questionText,
      studentAnswer: existing.studentAnswer,
      subject: existing.subject,
      grade: existing.grade,
    });
    const updated: MistakeRecord = {
      ...existing,
      updatedAt: new Date().toISOString(),
      subject: res.subject,
      grade: res.grade,
      questionText: res.questionText,
      studentAnswer: res.studentAnswer,
      correctAnswer: res.correctAnswer,
      analysisSource: res.analysisSource,
      analysis: res.analysis,
    };
    await putMistakeToDB(updated);
    return { record: updated, notice: res.notice };
  },

  async updateMistake(
    id: string,
    patch: Partial<MistakeRecord> & { incrementReview?: boolean }
  ): Promise<MistakeRecord> {
    const all = await getAllMistakesFromDB();
    const existing = all.find((m) => m.id === id);
    if (!existing) throw new Error('未找到该错题');
    const reviewCount =
      typeof patch.reviewCount === 'number'
        ? patch.reviewCount
        : existing.reviewCount + (patch.incrementReview ? 1 : 0);
    const mastery: MasteryStatus = patch.mastery || existing.mastery;
    const intervals = [1, 3, 7, 15, 30];
    const days = mastery === 'mastered' ? 30 : intervals[Math.min(reviewCount, intervals.length - 1)];
    const updated: MistakeRecord = {
      ...existing,
      ...patch,
      id: existing.id,
      reviewCount,
      mastery,
      nextReviewAt: new Date(Date.now() + days * 24 * 3600 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await putMistakeToDB(updated);
    return updated;
  },

  async deleteMistake(id: string): Promise<{ ok: boolean }> {
    await deleteMistakeFromDB(id);
    return { ok: true };
  },

  async fetchStats(): Promise<StatsData> {
    const items = await getAllMistakesFromDB();
    const bySubject: Record<string, number> = {};
    const byMastery: Record<MasteryStatus, number> = { todo: 0, reviewing: 0, mastered: 0 };
    const byErrorType: Record<string, number> = {};
    const byKP: Record<string, { count: number; subject: Subject; unmastered: number }> = {};
    let dueForReview = 0;
    const now = Date.now();

    for (const m of items) {
      bySubject[m.subject] = (bySubject[m.subject] || 0) + 1;
      byMastery[m.mastery] += 1;
      const err = m.analysis?.whyWrong?.errorType || '其他';
      byErrorType[err] = (byErrorType[err] || 0) + 1;
      const kp = m.analysis?.knowledgePoint?.primary || '未归类';
      if (!byKP[kp]) byKP[kp] = { count: 0, subject: m.subject, unmastered: 0 };
      byKP[kp].count += 1;
      if (m.mastery !== 'mastered') byKP[kp].unmastered += 1;
      if (m.mastery !== 'mastered' && (!m.nextReviewAt || new Date(m.nextReviewAt).getTime() <= now)) {
        dueForReview += 1;
      }
    }

    return {
      total: items.length,
      bySubject,
      byMastery,
      dueForReview,
      weakKnowledgePoints: Object.entries(byKP)
        .map(([name, info]) => ({ name, ...info }))
        .sort((a, b) => b.unmastered - a.unmastered || b.count - a.count)
        .slice(0, 8),
      topErrorTypes: Object.entries(byErrorType)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
    };
  },

  async exportBackup(): Promise<void> {
    const items = await getAllMistakesFromDB();
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), items }, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mistake-notebook-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  },

  async fetchAIConfig(): Promise<PublicAIConfig> {
    return toPublicConfig(loadLocalAIConfig());
  },

  async saveAIConfig(payload: {
    baseUrl: string;
    apiKey?: string;
    clearApiKey?: boolean;
    model: string;
    providerName?: string;
  }): Promise<PublicAIConfig> {
    const cur = loadLocalAIConfig();
    const next: StoredAIConfig = {
      baseUrl: FIXED_BASE_URL,
      model: FIXED_MODEL,
      providerName: FIXED_PROVIDER,
      apiKey: payload.clearApiKey ? '' : payload.apiKey ? payload.apiKey.trim() : cur.apiKey,
    };
    localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(next));
    return toPublicConfig(next);
  },

  async testAIConfig(payload: {
    baseUrl: string;
    apiKey?: string;
    model: string;
  }): Promise<{ ok: boolean; message: string }> {
    const cur = loadLocalAIConfig();
    const key = payload.apiKey || cur.apiKey;
    if (!key) return { ok: false, message: '请先填写 API Key' };
    const base = payload.baseUrl.replace(/\/+$/, '');
    const useResponses = base.toLowerCase().includes('xingchiapi.com');
    try {
      const resp = await fetch(`${base}/${useResponses ? 'responses' : 'chat/completions'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(
          useResponses
            ? { model: payload.model, input: '回复 OK' }
            : { model: payload.model, max_tokens: 16, messages: [{ role: 'user', content: '回复 OK' }] }
        ),
      });
      if (!resp.ok) {
        const err = await resp.text().catch(() => '');
        return { ok: false, message: `连接失败 (${resp.status}): ${err.slice(0, 180)}` };
      }
      return { ok: true, message: `连接成功！模型 ${payload.model} 响应正常。` };
    } catch (err) {
      return {
        ok: false,
        message: `浏览器直连失败（可能该接口未开启 CORS 或网络不通）：${err instanceof Error ? err.message : String(err)}`,
      };
    }
  },
};
