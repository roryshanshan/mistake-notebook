import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import pinoHttp from 'pino-http';
import type { Logger } from 'pino';
import { z, ZodError } from 'zod';
import type { AppConfig } from './config.ts';
import type { AppDb } from './db.ts';
import { clearSessionCookie, isAuthenticated, requireAuth, setSessionCookie, verifyAccessCode } from './auth.ts';
import { createLimiters, Semaphore } from './limits.ts';
import { InvalidImageError, processUpload, uploadPathFromUrl } from './images.ts';
import { AIError, analyzeMistakeWithAI, testAIConnection, type AnalyzeInput, type AnalyzeOutput } from './ai.ts';
import type { AIConfig, MasteryStatus, MistakeRecord, PublicAIConfig, Subject } from './types.ts';

const SUBJECTS = ['数学', '物理', '化学', '英语', '语文', '生物', '历史', '地理', '政治', '其他'] as const;
const MASTERY = ['todo', 'reviewing', 'mastered'] as const;
const REVIEW_INTERVAL_DAYS = [1, 3, 7, 15, 30];

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string
  ) {
    super(message);
  }
}

const optionalText = (max: number) => z.string().trim().max(max, `内容过长（最多 ${max} 字）`).optional();

const AnalyzeBody = z.object({
  questionText: optionalText(5000),
  studentAnswer: optionalText(5000),
  subject: z.enum(SUBJECTS).optional().or(z.literal('').transform(() => undefined)),
  grade: optionalText(50),
  notes: optionalText(2000),
});

const PatchBody = z.object({
  notes: z.string().max(5000).optional(),
  questionText: z.string().max(5000).optional(),
  studentAnswer: z.string().max(5000).optional(),
  correctAnswer: z.string().max(5000).optional(),
  grade: z.string().max(50).optional(),
  subject: z.enum(SUBJECTS).optional(),
  mastery: z.enum(MASTERY).optional(),
  reviewCount: z.number().int().min(0).max(10_000).optional(),
  incrementReview: z.boolean().optional(),
});

const ListQuery = z.object({
  subject: z.string().max(20).optional(),
  mastery: z.string().max(20).optional(),
  q: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const ImportRecord = z
  .object({
    id: z.string().min(1).max(100),
    createdAt: z.string(),
    updatedAt: z.string().optional(),
    subject: z.enum(SUBJECTS).catch('其他'),
    grade: z.string().default(''),
    imageUrl: z.string().nullable().default(null),
    questionText: z.string().default(''),
    studentAnswer: z.string().default(''),
    correctAnswer: z.string().default(''),
    mastery: z.enum(MASTERY).catch('todo'),
    reviewCount: z.number().int().min(0).catch(0),
    nextReviewAt: z.string().nullable().default(null),
    notes: z.string().default(''),
    analysisSource: z.enum(['ai', 'demo']).catch('ai'),
    analysis: z.object({
      whyWrong: z.record(z.string(), z.unknown()),
      knowledgePoint: z.record(z.string(), z.unknown()),
      relatedKnowledgePoints: z.array(z.unknown()).default([]),
      pitfalls: z.record(z.string(), z.unknown()),
      similarProblems: z.array(z.unknown()).default([]),
      realExamProblems: z.array(z.unknown()).optional(),
    }).passthrough(),
  })
  .transform((r) => ({ ...r, updatedAt: r.updatedAt ?? r.createdAt }) as unknown as MistakeRecord);

const ImportBody = z.object({
  items: z.array(ImportRecord).max(20_000),
  mode: z.enum(['merge', 'replace']).default('merge'),
});

function newId(prefix: string) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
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

export interface AppDeps {
  config: AppConfig;
  db: AppDb;
  logger: Logger;
  /** 测试时可注入，替换真实 AI 调用 */
  analyze?: (input: AnalyzeInput, cfg: AIConfig, onUsage?: Parameters<typeof analyzeMistakeWithAI>[2]) => Promise<AnalyzeOutput>;
}

export function createApp({ config, db, logger, analyze = analyzeMistakeWithAI }: AppDeps) {
  const app = express();
  const limiters = createLimiters(config);
  const aiSemaphore = new Semaphore(config.AI_MAX_CONCURRENCY);
  const aiConfig: AIConfig = {
    baseUrl: config.AI_BASE_URL,
    apiKey: config.AI_API_KEY,
    model: config.AI_MODEL,
    fallbackModel: config.AI_FALLBACK_MODEL || undefined,
    providerName: config.AI_PROVIDER_NAME,
    timeoutMs: config.AI_TIMEOUT_MS,
    maxRetries: config.AI_MAX_RETRIES,
  };

  app.disable('x-powered-by');
  const tp = config.TRUST_PROXY.trim();
  app.set('trust proxy', tp === 'true' ? true : tp === 'false' ? false : /^\d+$/.test(tp) ? Number(tp) : tp);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = (req.headers['x-request-id'] as string) || crypto.randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url === '/api/health' || !req.url?.startsWith('/api') },
      // 只记录排查所需字段，不落盘请求头（含 Cookie）
      serializers: {
        req: (req: { id: unknown; method: string; url: string; remoteAddress?: string }) => ({
          id: req.id,
          method: req.method,
          url: req.url,
          ip: req.remoteAddress,
        }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
    })
  );

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'img-src': ["'self'", 'data:', 'blob:'],
          'style-src': ["'self'", "'unsafe-inline'"],
          'font-src': ["'self'", 'data:'],
          'connect-src': ["'self'"],
          'worker-src': ["'self'", 'blob:'],
          'upgrade-insecure-requests': config.cookieSecure ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
      hsts: config.cookieSecure,
    })
  );
  app.use(cookieParser());

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.UPLOAD_MAX_MB * 1024 * 1024, files: 1, fields: 20 },
  });

  // ---------- 公开接口 ----------
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, time: new Date().toISOString() });
  });

  app.get('/api/ready', (_req, res) => {
    try {
      res.json({ ok: db.ping(), aiConfigured: Boolean(config.AI_API_KEY) });
    } catch {
      res.status(503).json({ ok: false });
    }
  });

  app.use('/api', express.json({ limit: '25mb' }));
  app.use('/api', limiters.api);

  app.get('/api/auth/status', (req, res) => {
    res.json({ authEnabled: config.authEnabled, authenticated: isAuthenticated(req, config) });
  });

  app.post('/api/auth/login', limiters.login, (req, res) => {
    if (!config.authEnabled) {
      res.json({ ok: true });
      return;
    }
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!code || !verifyAccessCode(code, config)) {
      res.status(401).json({ error: '访问口令错误', code: 'BAD_CODE' });
      return;
    }
    setSessionCookie(res, config);
    res.json({ ok: true });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res, config);
    res.json({ ok: true });
  });

  // ---------- 以下全部需要登录 ----------
  const auth = requireAuth(config);
  app.use('/api', auth);
  app.use(
    '/uploads',
    auth,
    express.static(config.uploadsDir, { maxAge: '30d', immutable: true, index: false, dotfiles: 'deny' })
  );

  function reserveAI() {
    if (!config.AI_API_KEY) return; // 演示模式不消耗额度
    if (!db.reserveDailyCall(config.AI_DAILY_CAP)) {
      throw new HttpError(429, `今日 AI 解析次数已用完（上限 ${config.AI_DAILY_CAP} 次），明天再来吧`, 'DAILY_CAP');
    }
  }

  async function runAnalysis(input: AnalyzeInput) {
    return aiSemaphore.run(async () => {
      try {
        return await analyze(input, aiConfig, (u) => db.recordUsage(u));
      } catch (err) {
        db.recordUsage({ failed: true });
        throw err;
      }
    });
  }

  /** 统一处理同步 / 异步（?async=1 返回 jobId 供轮询）两种模式 */
  async function respondWithJob(
    req: Request,
    res: Response,
    work: () => Promise<{ record: MistakeRecord; notice?: string }>,
    onError?: () => void,
    successStatus = 200
  ) {
    if (req.query.async === '1') {
      db.pruneJobs();
      const jobId = newId('job');
      db.createJob(jobId);
      work()
        .then(({ record, notice }) => db.finishJob(jobId, { status: 'done', mistakeId: record.id, notice }))
        .catch((err) => {
          req.log.error({ err }, 'analyze job failed');
          onError?.();
          db.finishJob(jobId, { status: 'error', error: userFacingAIError(err) });
        });
      res.status(202).json({ jobId });
      return;
    }
    try {
      const result = await work();
      res.status(successStatus).json(result);
    } catch (err) {
      onError?.();
      req.log.error({ err }, 'analyze failed');
      throw new HttpError(502, userFacingAIError(err), 'AI_FAILED');
    }
  }

  app.get('/api/jobs/:id', (req, res) => {
    const job = db.getJob(req.params.id);
    if (!job) throw new HttpError(404, '解析任务已过期或不存在，请重试');
    res.json({
      status: job.status,
      notice: job.notice ?? undefined,
      error: job.error ?? undefined,
      record: job.mistakeId ? db.getMistake(job.mistakeId) : undefined,
    });
  });

  app.get('/api/mistakes', (req, res) => {
    const q = ListQuery.parse(req.query);
    res.json(db.listMistakes(q));
  });

  app.get('/api/mistakes/:id', (req, res) => {
    const item = db.getMistake(req.params.id);
    if (!item) throw new HttpError(404, '未找到该错题');
    res.json(item);
  });

  app.post('/api/mistakes/analyze', limiters.ai, upload.single('image'), async (req, res) => {
    const body = AnalyzeBody.parse(req.body ?? {});
    if (!req.file && !body.questionText) {
      throw new HttpError(400, '请拍照/上传错题图片，或输入题目文字');
    }
    const image = req.file
      ? await processUpload(req.file.buffer, { uploadsDir: config.uploadsDir, maxEdge: config.IMAGE_MAX_EDGE })
      : null;
    try {
      reserveAI();
    } catch (err) {
      if (image) fs.promises.unlink(image.fullPath).catch(() => {});
      throw err;
    }

    await respondWithJob(
      req,
      res,
      async () => {
        const result = await runAnalysis({
          imagePath: image?.fullPath ?? null,
          imageMimeType: image?.mimeType ?? null,
          questionText: body.questionText,
          studentAnswer: body.studentAnswer,
          subjectHint: body.subject as Subject | undefined,
          gradeHint: body.grade,
        });
        const now = new Date();
        const record: MistakeRecord = {
          id: newId('m'),
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
          subject: result.subject,
          grade: result.grade,
          imageUrl: image ? `/uploads/${image.filename}` : null,
          questionText: result.questionText,
          studentAnswer: result.studentAnswer,
          correctAnswer: result.correctAnswer,
          mastery: 'todo',
          reviewCount: 0,
          nextReviewAt: new Date(now.getTime() + 24 * 3600 * 1000).toISOString(),
          notes: body.notes ?? '',
          analysisSource: result.analysisSource,
          analysis: result.analysis,
        };
        db.insertMistake(record);
        return { record, notice: result.notice };
      },
      () => {
        if (image) fs.promises.unlink(image.fullPath).catch(() => {});
      },
      201
    );
  });

  app.post('/api/mistakes/:id/reanalyze', limiters.ai, async (req: Request<{ id: string }>, res) => {
    const existing = db.getMistake(req.params.id);
    if (!existing) throw new HttpError(404, '未找到该错题');
    reserveAI();

    await respondWithJob(req, res, async () => {
      const result = await runAnalysis({
        imagePath: uploadPathFromUrl(existing.imageUrl, config.uploadsDir),
        questionText: existing.questionText,
        studentAnswer: existing.studentAnswer,
        subjectHint: existing.subject,
        gradeHint: existing.grade,
      });
      const updated = db.updateMistake(existing.id, {
        subject: result.subject,
        grade: result.grade,
        questionText: result.questionText,
        studentAnswer: result.studentAnswer,
        correctAnswer: result.correctAnswer,
        analysisSource: result.analysisSource,
        analysis: result.analysis,
      });
      if (!updated) throw new Error('该错题已被删除');
      return { record: updated, notice: result.notice };
    });
  });

  app.patch('/api/mistakes/:id', (req, res) => {
    const existing = db.getMistake(req.params.id);
    if (!existing) throw new HttpError(404, '未找到该错题');
    const body = PatchBody.parse(req.body ?? {});

    const { mastery, reviewCount, incrementReview, ...fields } = body;
    const patch: Partial<MistakeRecord> = { ...fields };
    if (mastery) {
      const nextCount = reviewCount ?? existing.reviewCount + (incrementReview ? 1 : 0);
      const days =
        mastery === 'mastered' ? 30 : REVIEW_INTERVAL_DAYS[Math.min(nextCount, REVIEW_INTERVAL_DAYS.length - 1)];
      patch.mastery = mastery as MasteryStatus;
      patch.reviewCount = nextCount;
      patch.nextReviewAt = new Date(Date.now() + days * 24 * 3600 * 1000).toISOString();
    }
    res.json(db.updateMistake(existing.id, patch));
  });

  app.delete('/api/mistakes/:id', (req, res) => {
    const removed = db.deleteMistake(req.params.id);
    if (!removed) throw new HttpError(404, '未找到该错题');
    const file = uploadPathFromUrl(removed.imageUrl, config.uploadsDir);
    if (file && removed.imageUrl && !db.isImageReferenced(removed.imageUrl)) {
      fs.promises.unlink(file).catch(() => {});
    }
    res.json({ ok: true });
  });

  app.get('/api/stats', (_req, res) => {
    const items = db.allMistakes();
    const bySubject: Record<string, number> = {};
    const byMastery: Record<MasteryStatus, number> = { todo: 0, reviewing: 0, mastered: 0 };
    const byErrorType: Record<string, number> = {};
    const byKnowledgePoint: Record<string, { count: number; subject: Subject; unmastered: number }> = {};
    const now = Date.now();
    let dueForReview = 0;

    for (const m of items) {
      bySubject[m.subject] = (bySubject[m.subject] || 0) + 1;
      byMastery[m.mastery] = (byMastery[m.mastery] || 0) + 1;
      const errType = m.analysis?.whyWrong?.errorType || '其他';
      byErrorType[errType] = (byErrorType[errType] || 0) + 1;
      const kp = m.analysis?.knowledgePoint?.primary || '未归类';
      byKnowledgePoint[kp] ??= { count: 0, subject: m.subject, unmastered: 0 };
      byKnowledgePoint[kp].count += 1;
      if (m.mastery !== 'mastered') byKnowledgePoint[kp].unmastered += 1;
      if (m.mastery !== 'mastered' && (!m.nextReviewAt || new Date(m.nextReviewAt).getTime() <= now)) {
        dueForReview += 1;
      }
    }

    res.json({
      total: items.length,
      bySubject,
      byMastery,
      dueForReview,
      weakKnowledgePoints: Object.entries(byKnowledgePoint)
        .map(([name, info]) => ({ name, ...info }))
        .sort((a, b) => b.unmastered - a.unmastered || b.count - a.count)
        .slice(0, 8),
      topErrorTypes: Object.entries(byErrorType)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
    });
  });

  app.get('/api/export', (_req, res) => {
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="mistake-notebook-backup-${stamp}.json"`);
    res.send(JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), items: db.allMistakes() }, null, 2));
  });

  app.post('/api/import', (req, res) => {
    const body = ImportBody.parse(req.body ?? {});
    const count = db.importMistakes(body.items, body.mode);
    res.json({ ok: true, imported: count });
  });

  app.get('/api/settings/ai', (_req, res) => {
    const payload: PublicAIConfig = {
      model: config.AI_MODEL,
      providerName: config.AI_PROVIDER_NAME,
      hasApiKey: Boolean(config.AI_API_KEY),
      usage: { calls: db.getUsage().calls, dailyCap: config.AI_DAILY_CAP },
    };
    res.json(payload);
  });

  app.post('/api/settings/ai/test', limiters.ai, async (_req, res) => {
    res.json(await testAIConnection(aiConfig));
  });

  app.use('/api', (_req, _res, next) => next(new HttpError(404, '接口不存在')));

  // ---------- 前端静态资源 ----------
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), { maxAge: '1y', immutable: true, fallthrough: false })
    );
    app.use(express.static(distDir, { index: false, maxAge: 0 }));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/uploads')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // ---------- 统一错误处理 ----------
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    if (err instanceof ZodError) {
      res.status(400).json({ error: err.issues[0]?.message || '请求参数不合法', code: 'VALIDATION' });
      return;
    }
    if (err instanceof InvalidImageError) {
      res.status(400).json({ error: err.message, code: 'INVALID_IMAGE' });
      return;
    }
    if (err instanceof multer.MulterError) {
      const tooLarge = err.code === 'LIMIT_FILE_SIZE';
      res
        .status(tooLarge ? 413 : 400)
        .json({ error: tooLarge ? `图片不能超过 ${config.UPLOAD_MAX_MB} MB` : '上传格式错误', code: err.code });
      return;
    }
    const e = err as { type?: string; status?: number };
    if (e?.type === 'entity.too.large') {
      res.status(413).json({ error: '提交内容过大' });
      return;
    }
    if (e?.type === 'entity.parse.failed') {
      res.status(400).json({ error: '请求格式错误' });
      return;
    }
    req.log?.error({ err }, 'unhandled error');
    res.status(500).json({ error: '服务器开小差了，请稍后重试', code: 'INTERNAL' });
  });

  return app;
}
