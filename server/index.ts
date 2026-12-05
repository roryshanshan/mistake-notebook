import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import {
  UPLOADS_DIR,
  createMistake,
  deleteMistake,
  getMistakeById,
  loadAIConfig,
  loadMistakes,
  saveAIConfig,
  toPublicAIConfig,
  updateMistake,
} from './store.ts';
import { analyzeMistakeWithAI, testAIConnection } from './ai.ts';
import type { MasteryStatus, MistakeRecord, Subject } from './types.ts';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '10mb' }));

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOADS_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'].includes(ext) ? ext : '.png';
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
});

interface AnalyzeJob {
  status: 'running' | 'done' | 'error';
  record?: MistakeRecord;
  notice?: string;
  error?: string;
  createdAt: number;
}

const analyzeJobs = new Map<string, AnalyzeJob>();

function pruneJobs() {
  const cutoff = Date.now() - 30 * 60 * 1000;
  for (const [id, job] of analyzeJobs.entries()) {
    if (job.createdAt < cutoff) analyzeJobs.delete(id);
  }
}

app.get('/api/jobs/:id', (req, res) => {
  pruneJobs();
  const job = analyzeJobs.get(req.params.id);
  if (!job) {
    res.status(404).json({ error: '解析任务已过期或不存在，请重试' });
    return;
  }
  res.json(job);
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/mistakes', (req, res) => {
  const { subject, mastery, q } = req.query as Record<string, string | undefined>;
  let items = loadMistakes();

  if (subject && subject !== '全部') {
    items = items.filter((m) => m.subject === subject);
  }
  if (mastery && mastery !== 'all') {
    items = items.filter((m) => m.mastery === mastery);
  }
  if (q && q.trim()) {
    const kw = q.trim().toLowerCase();
    items = items.filter((m) => {
      const haystack = [
        m.questionText,
        m.studentAnswer,
        m.correctAnswer,
        m.notes,
        m.subject,
        m.grade,
        m.analysis.knowledgePoint.primary,
        m.analysis.knowledgePoint.chapter,
        m.analysis.whyWrong.errorType,
        m.analysis.whyWrong.diagnosis,
        m.analysis.pitfalls.summary,
        ...m.analysis.relatedKnowledgePoints.map((r) => r.name),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(kw);
    });
  }

  res.json({ items, total: items.length });
});

app.get('/api/mistakes/:id', (req, res) => {
  const item = getMistakeById(req.params.id);
  if (!item) {
    res.status(404).json({ error: '未找到该错题' });
    return;
  }
  res.json(item);
});

app.post('/api/mistakes/analyze', upload.single('image'), async (req, res) => {
  try {
    const file = req.file;
    const questionText = String(req.body.questionText || '').trim();
    const studentAnswer = String(req.body.studentAnswer || '').trim();
    const subjectHint = (req.body.subject as Subject) || undefined;
    const gradeHint = String(req.body.grade || '').trim() || undefined;
    const notes = String(req.body.notes || '').trim();

    if (!file && !questionText) {
      res.status(400).json({ error: '请拍照/上传错题图片，或输入题目文字' });
      return;
    }

    const config = loadAIConfig();
    const runAnalyze = async () => {
      const result = await analyzeMistakeWithAI(
        {
          imagePath: file ? file.path : null,
          imageMimeType: file ? file.mimetype : null,
          questionText,
          studentAnswer,
          subjectHint,
          gradeHint,
        },
        config
      );

      const now = new Date();
      const nextReview = new Date(now.getTime() + 24 * 3600 * 1000).toISOString();

      const record: MistakeRecord = {
        id: `m-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        subject: result.subject,
        grade: result.grade,
        imageUrl: file ? `/uploads/${file.filename}` : null,
        questionText: result.questionText,
        studentAnswer: result.studentAnswer,
        correctAnswer: result.correctAnswer,
        mastery: 'todo',
        reviewCount: 0,
        nextReviewAt: nextReview,
        notes,
        analysisSource: result.analysisSource,
        analysis: result.analysis,
      };

      createMistake(record);
      return { record, notice: result.notice };
    };

    if (req.query.async === '1') {
      pruneJobs();
      const jobId = `job-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      analyzeJobs.set(jobId, { status: 'running', createdAt: Date.now() });
      runAnalyze()
        .then(({ record, notice }) => {
          analyzeJobs.set(jobId, {
            status: 'done',
            record,
            notice,
            createdAt: Date.now(),
          });
        })
        .catch((err) => {
          console.error('Async analyze error:', err);
          analyzeJobs.set(jobId, {
            status: 'error',
            error: err instanceof Error ? err.message : '分析错题失败，请稍后重试',
            createdAt: Date.now(),
          });
        });
      res.status(202).json({ jobId });
      return;
    }

    const { record, notice } = await runAnalyze();
    res.status(201).json({ record, notice });
  } catch (err) {
    console.error('Analyze error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : '分析错题失败，请稍后重试',
    });
  }
});

app.post('/api/mistakes/:id/reanalyze', async (req, res) => {
  try {
    const existing = getMistakeById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: '未找到该错题' });
      return;
    }

    const imagePath =
      existing.imageUrl && existing.imageUrl.startsWith('/uploads/')
        ? path.join(UPLOADS_DIR, path.basename(existing.imageUrl))
        : null;

    const config = loadAIConfig();
    const runReanalyze = async () => {
      const result = await analyzeMistakeWithAI(
        {
          imagePath,
          questionText: existing.questionText,
          studentAnswer: existing.studentAnswer,
          subjectHint: existing.subject,
          gradeHint: existing.grade,
        },
        config
      );

      const updated = updateMistake(existing.id, {
        subject: result.subject,
        grade: result.grade,
        questionText: result.questionText,
        studentAnswer: result.studentAnswer,
        correctAnswer: result.correctAnswer,
        analysisSource: result.analysisSource,
        analysis: result.analysis,
      });
      if (!updated) throw new Error('保存解析结果失败');
      return { record: updated, notice: result.notice };
    };

    if (req.query.async === '1') {
      pruneJobs();
      const jobId = `job-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      analyzeJobs.set(jobId, { status: 'running', createdAt: Date.now() });
      runReanalyze()
        .then(({ record, notice }) => {
          analyzeJobs.set(jobId, {
            status: 'done',
            record,
            notice,
            createdAt: Date.now(),
          });
        })
        .catch((err) => {
          console.error('Async reanalyze error:', err);
          analyzeJobs.set(jobId, {
            status: 'error',
            error: err instanceof Error ? err.message : '重新分析失败',
            createdAt: Date.now(),
          });
        });
      res.status(202).json({ jobId });
      return;
    }

    const { record, notice } = await runReanalyze();
    res.json({ record, notice });
  } catch (err) {
    console.error('Reanalyze error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : '重新分析失败',
    });
  }
});

app.patch('/api/mistakes/:id', (req, res) => {
  const existing = getMistakeById(req.params.id);
  if (!existing) {
    res.status(404).json({ error: '未找到该错题' });
    return;
  }

  const patch: Partial<MistakeRecord> = {};
  if (typeof req.body.notes === 'string') patch.notes = req.body.notes;
  if (typeof req.body.questionText === 'string') patch.questionText = req.body.questionText;
  if (typeof req.body.studentAnswer === 'string') patch.studentAnswer = req.body.studentAnswer;
  if (typeof req.body.correctAnswer === 'string') patch.correctAnswer = req.body.correctAnswer;
  if (typeof req.body.grade === 'string') patch.grade = req.body.grade;
  if (typeof req.body.subject === 'string') patch.subject = req.body.subject as Subject;

  if (req.body.mastery && ['todo', 'reviewing', 'mastered'].includes(req.body.mastery)) {
    const nextMastery = req.body.mastery as MasteryStatus;
    patch.mastery = nextMastery;
    const nextCount =
      typeof req.body.reviewCount === 'number'
        ? req.body.reviewCount
        : existing.reviewCount + (req.body.incrementReview ? 1 : 0);
    patch.reviewCount = nextCount;
    const intervals = [1, 3, 7, 15, 30];
    const days =
      nextMastery === 'mastered'
        ? 30
        : intervals[Math.min(nextCount, intervals.length - 1)];
    patch.nextReviewAt = new Date(Date.now() + days * 24 * 3600 * 1000).toISOString();
  }

  const updated = updateMistake(existing.id, patch);
  res.json(updated);
});

app.delete('/api/mistakes/:id', (req, res) => {
  const ok = deleteMistake(req.params.id);
  if (!ok) {
    res.status(404).json({ error: '未找到该错题' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/stats', (_req, res) => {
  const items = loadMistakes();
  const bySubject: Record<string, number> = {};
  const byMastery: Record<MasteryStatus, number> = { todo: 0, reviewing: 0, mastered: 0 };
  const byErrorType: Record<string, number> = {};
  const byKnowledgePoint: Record<string, { count: number; subject: Subject; unmastered: number }> =
    {};

  const now = Date.now();
  let dueForReview = 0;

  for (const m of items) {
    bySubject[m.subject] = (bySubject[m.subject] || 0) + 1;
    byMastery[m.mastery] = (byMastery[m.mastery] || 0) + 1;

    const errType = m.analysis?.whyWrong?.errorType || '其他';
    byErrorType[errType] = (byErrorType[errType] || 0) + 1;

    const kp = m.analysis?.knowledgePoint?.primary || '未归类';
    if (!byKnowledgePoint[kp]) {
      byKnowledgePoint[kp] = { count: 0, subject: m.subject, unmastered: 0 };
    }
    byKnowledgePoint[kp].count += 1;
    if (m.mastery !== 'mastered') byKnowledgePoint[kp].unmastered += 1;

    if (m.mastery !== 'mastered' && (!m.nextReviewAt || new Date(m.nextReviewAt).getTime() <= now)) {
      dueForReview += 1;
    }
  }

  const weakKnowledgePoints = Object.entries(byKnowledgePoint)
    .map(([name, info]) => ({ name, ...info }))
    .sort((a, b) => b.unmastered - a.unmastered || b.count - a.count)
    .slice(0, 8);

  const topErrorTypes = Object.entries(byErrorType)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  res.json({
    total: items.length,
    bySubject,
    byMastery,
    dueForReview,
    weakKnowledgePoints,
    topErrorTypes,
  });
});

app.get('/api/export', (_req, res) => {
  const items = loadMistakes();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="mistake-notebook-backup.json"');
  res.send(JSON.stringify({ exportedAt: new Date().toISOString(), items }, null, 2));
});

app.get('/api/settings/ai', (_req, res) => {
  res.json(toPublicAIConfig(loadAIConfig()));
});

app.put('/api/settings/ai', (req, res) => {
  const { baseUrl, apiKey, model, providerName } = req.body || {};
  const saved = saveAIConfig({
    ...(typeof baseUrl === 'string' ? { baseUrl } : {}),
    ...(typeof apiKey === 'string' && apiKey !== '' ? { apiKey } : {}),
    ...(req.body?.clearApiKey ? { apiKey: '' } : {}),
    ...(typeof model === 'string' ? { model } : {}),
    ...(typeof providerName === 'string' ? { providerName } : {}),
  });
  res.json(toPublicAIConfig(saved));
});

app.post('/api/settings/ai/test', async (req, res) => {
  const stored = loadAIConfig();
  const cfg = {
    baseUrl: req.body?.baseUrl || stored.baseUrl,
    apiKey: req.body?.apiKey || stored.apiKey,
    model: req.body?.model || stored.model,
  };
  const result = await testAIConnection(cfg);
  res.json(result);
});

const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Mistake Notebook API listening on http://localhost:${PORT}`);
});
