import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { createSeedRecords } from './seeds.ts';
import type { MasteryStatus, MistakeAnalysis, MistakeRecord, Subject } from './types.ts';

export type JobStatus = 'running' | 'done' | 'error';

export interface JobRow {
  id: string;
  status: JobStatus;
  mistakeId: string | null;
  notice: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListQuery {
  subject?: string;
  mastery?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

const MIGRATIONS: string[] = [
  `CREATE TABLE mistakes (
     id TEXT PRIMARY KEY,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL,
     subject TEXT NOT NULL,
     grade TEXT NOT NULL DEFAULT '',
     image_url TEXT,
     question_text TEXT NOT NULL DEFAULT '',
     student_answer TEXT NOT NULL DEFAULT '',
     correct_answer TEXT NOT NULL DEFAULT '',
     mastery TEXT NOT NULL DEFAULT 'todo',
     review_count INTEGER NOT NULL DEFAULT 0,
     next_review_at TEXT,
     notes TEXT NOT NULL DEFAULT '',
     analysis_source TEXT NOT NULL DEFAULT 'ai',
     analysis TEXT NOT NULL
   );
   CREATE INDEX idx_mistakes_created ON mistakes(created_at DESC);
   CREATE INDEX idx_mistakes_subject ON mistakes(subject);
   CREATE INDEX idx_mistakes_mastery ON mistakes(mastery);
   CREATE TABLE jobs (
     id TEXT PRIMARY KEY,
     status TEXT NOT NULL,
     mistake_id TEXT,
     notice TEXT,
     error TEXT,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   );
   CREATE TABLE ai_usage_daily (
     day TEXT PRIMARY KEY,
     calls INTEGER NOT NULL DEFAULT 0,
     failures INTEGER NOT NULL DEFAULT 0,
     prompt_tokens INTEGER NOT NULL DEFAULT 0,
     completion_tokens INTEGER NOT NULL DEFAULT 0
   );`,
];

interface MistakeRow {
  id: string;
  created_at: string;
  updated_at: string;
  subject: string;
  grade: string;
  image_url: string | null;
  question_text: string;
  student_answer: string;
  correct_answer: string;
  mastery: string;
  review_count: number;
  next_review_at: string | null;
  notes: string;
  analysis_source: string;
  analysis: string;
}

function rowToRecord(r: MistakeRow): MistakeRecord {
  return {
    id: r.id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    subject: r.subject as Subject,
    grade: r.grade,
    imageUrl: r.image_url,
    questionText: r.question_text,
    studentAnswer: r.student_answer,
    correctAnswer: r.correct_answer,
    mastery: r.mastery as MasteryStatus,
    reviewCount: r.review_count,
    nextReviewAt: r.next_review_at,
    notes: r.notes,
    analysisSource: r.analysis_source === 'demo' ? 'demo' : 'ai',
    analysis: JSON.parse(r.analysis) as MistakeAnalysis,
  };
}

function recordToParams(m: MistakeRecord) {
  return {
    id: m.id,
    created_at: m.createdAt,
    updated_at: m.updatedAt,
    subject: m.subject,
    grade: m.grade ?? '',
    image_url: m.imageUrl ?? null,
    question_text: m.questionText ?? '',
    student_answer: m.studentAnswer ?? '',
    correct_answer: m.correctAnswer ?? '',
    mastery: m.mastery,
    review_count: m.reviewCount ?? 0,
    next_review_at: m.nextReviewAt ?? null,
    notes: m.notes ?? '',
    analysis_source: m.analysisSource,
    analysis: JSON.stringify(m.analysis),
  };
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export type AppDb = ReturnType<typeof openDb>;

export function openDb(opts: { dbFile: string; dataDir: string; seed?: boolean }) {
  fs.mkdirSync(path.dirname(opts.dbFile), { recursive: true });
  const db = new Database(opts.dbFile);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  const version = db.pragma('user_version', { simple: true }) as number;
  const freshDb = version === 0;
  db.transaction(() => {
    for (let v = version; v < MIGRATIONS.length; v++) {
      db.exec(MIGRATIONS[v]);
    }
    db.pragma(`user_version = ${MIGRATIONS.length}`);
  })();

  const insertStmt = db.prepare(`INSERT OR REPLACE INTO mistakes
    (id, created_at, updated_at, subject, grade, image_url, question_text, student_answer,
     correct_answer, mastery, review_count, next_review_at, notes, analysis_source, analysis)
    VALUES (@id, @created_at, @updated_at, @subject, @grade, @image_url, @question_text, @student_answer,
     @correct_answer, @mastery, @review_count, @next_review_at, @notes, @analysis_source, @analysis)`);

  const insertMany = db.transaction((records: MistakeRecord[]) => {
    for (const r of records) insertStmt.run(recordToParams(r));
  });

  if (freshDb) {
    // 从旧版 JSON 文件存储迁移
    const legacyFile = path.join(opts.dataDir, 'mistakes.json');
    let migrated = false;
    if (fs.existsSync(legacyFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(legacyFile, 'utf-8'));
        if (Array.isArray(parsed)) {
          insertMany(parsed as MistakeRecord[]);
          fs.renameSync(legacyFile, `${legacyFile}.migrated`);
          migrated = true;
        }
      } catch {
        // 旧文件损坏时保留原文件，按全新库处理
      }
    }
    if (!migrated && opts.seed !== false) insertMany(createSeedRecords());
  }

  const api = {
    raw: db,

    listMistakes(q: ListQuery = {}): { items: MistakeRecord[]; total: number } {
      const where: string[] = [];
      const params: Record<string, unknown> = {};
      if (q.subject && q.subject !== '全部') {
        where.push('subject = @subject');
        params.subject = q.subject;
      }
      if (q.mastery && q.mastery !== 'all') {
        where.push('mastery = @mastery');
        params.mastery = q.mastery;
      }
      if (q.q && q.q.trim()) {
        where.push(
          `(question_text || ' ' || student_answer || ' ' || correct_answer || ' ' || notes || ' ' ||
            subject || ' ' || grade || ' ' || analysis) LIKE @kw ESCAPE '\\'`
        );
        params.kw = `%${q.q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      }
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const total = (db.prepare(`SELECT COUNT(*) AS n FROM mistakes ${whereSql}`).get(params) as { n: number }).n;
      const limit = Math.min(Math.max(q.limit ?? 50, 1), 200);
      const offset = Math.max(q.offset ?? 0, 0);
      const rows = db
        .prepare(`SELECT * FROM mistakes ${whereSql} ORDER BY created_at DESC LIMIT @limit OFFSET @offset`)
        .all({ ...params, limit, offset }) as MistakeRow[];
      return { items: rows.map(rowToRecord), total };
    },

    allMistakes(): MistakeRecord[] {
      return (db.prepare('SELECT * FROM mistakes ORDER BY created_at DESC').all() as MistakeRow[]).map(rowToRecord);
    },

    getMistake(id: string): MistakeRecord | undefined {
      const row = db.prepare('SELECT * FROM mistakes WHERE id = ?').get(id) as MistakeRow | undefined;
      return row ? rowToRecord(row) : undefined;
    },

    insertMistake(record: MistakeRecord): MistakeRecord {
      insertStmt.run(recordToParams(record));
      return record;
    },

    importMistakes(records: MistakeRecord[], mode: 'merge' | 'replace'): number {
      db.transaction(() => {
        if (mode === 'replace') db.exec('DELETE FROM mistakes');
        insertMany(records);
      })();
      return records.length;
    },

    updateMistake(id: string, patch: Partial<MistakeRecord>): MistakeRecord | null {
      const existing = api.getMistake(id);
      if (!existing) return null;
      const updated: MistakeRecord = { ...existing, ...patch, id, updatedAt: new Date().toISOString() };
      insertStmt.run(recordToParams(updated));
      return updated;
    },

    deleteMistake(id: string): MistakeRecord | null {
      const existing = api.getMistake(id);
      if (!existing) return null;
      db.prepare('DELETE FROM mistakes WHERE id = ?').run(id);
      return existing;
    },

    isImageReferenced(imageUrl: string): boolean {
      return Boolean(db.prepare('SELECT 1 FROM mistakes WHERE image_url = ? LIMIT 1').get(imageUrl));
    },

    createJob(id: string): void {
      const now = new Date().toISOString();
      db.prepare(`INSERT INTO jobs (id, status, created_at, updated_at) VALUES (?, 'running', ?, ?)`).run(id, now, now);
    },

    finishJob(id: string, result: { status: JobStatus; mistakeId?: string; notice?: string; error?: string }): void {
      db.prepare(
        `UPDATE jobs SET status = ?, mistake_id = ?, notice = ?, error = ?, updated_at = ? WHERE id = ?`
      ).run(result.status, result.mistakeId ?? null, result.notice ?? null, result.error ?? null, new Date().toISOString(), id);
    },

    getJob(id: string): JobRow | undefined {
      const r = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id) as
        | { id: string; status: JobStatus; mistake_id: string | null; notice: string | null; error: string | null; created_at: string; updated_at: string }
        | undefined;
      if (!r) return undefined;
      return {
        id: r.id,
        status: r.status,
        mistakeId: r.mistake_id,
        notice: r.notice,
        error: r.error,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    },

    /** 服务重启后，之前未完成的任务无法继续，统一标记为失败让前端提示重试 */
    failInterruptedJobs(): number {
      return db
        .prepare(`UPDATE jobs SET status = 'error', error = '服务已重启，解析被中断，请重新提交', updated_at = ? WHERE status = 'running'`)
        .run(new Date().toISOString()).changes;
    },

    pruneJobs(olderThanMs = 24 * 3600 * 1000): void {
      db.prepare('DELETE FROM jobs WHERE updated_at < ?').run(new Date(Date.now() - olderThanMs).toISOString());
    },

    getUsage(day = today()) {
      const r = db.prepare('SELECT * FROM ai_usage_daily WHERE day = ?').get(day) as
        | { calls: number; failures: number; prompt_tokens: number; completion_tokens: number }
        | undefined;
      return {
        day,
        calls: r?.calls ?? 0,
        failures: r?.failures ?? 0,
        promptTokens: r?.prompt_tokens ?? 0,
        completionTokens: r?.completion_tokens ?? 0,
      };
    },

    /** 原子地占用一次当日额度；超出上限返回 false（cap=0 表示不限） */
    reserveDailyCall(cap: number, day = today()): boolean {
      return db.transaction(() => {
        const used = api.getUsage(day).calls;
        if (cap > 0 && used >= cap) return false;
        db.prepare(
          `INSERT INTO ai_usage_daily (day, calls) VALUES (?, 1)
           ON CONFLICT(day) DO UPDATE SET calls = calls + 1`
        ).run(day);
        return true;
      })();
    },

    recordUsage(u: { promptTokens?: number; completionTokens?: number; failed?: boolean }, day = today()): void {
      db.prepare(
        `INSERT INTO ai_usage_daily (day, failures, prompt_tokens, completion_tokens) VALUES (@day, @f, @p, @c)
         ON CONFLICT(day) DO UPDATE SET failures = failures + @f, prompt_tokens = prompt_tokens + @p,
           completion_tokens = completion_tokens + @c`
      ).run({ day, f: u.failed ? 1 : 0, p: u.promptTokens ?? 0, c: u.completionTokens ?? 0 });
    },

    ping(): boolean {
      return (db.prepare('SELECT 1 AS ok').get() as { ok: number }).ok === 1;
    },

    close(): void {
      db.close();
    },
  };

  return api;
}
