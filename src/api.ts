import { localEngine } from './localEngine';
import type { MasteryStatus, MistakeRecord, PublicAIConfig, StatsData, Subject } from './types';

export const IS_STATIC_MODE = import.meta.env.VITE_STATIC_MODE === 'true';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string
  ) {
    super(message);
  }
}

/** 会话失效时通知 App 切回登录页 */
export const UNAUTHORIZED_EVENT = 'mn:unauthorized';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { credentials: 'same-origin', ...init });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/load failed|failed to fetch|networkerror|network request failed/i.test(msg)) {
      throw new Error('网络连接中断（手机信号波动或连接超时），请检查网络后重试');
    }
    throw err;
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    if (res.status === 401 && data.code === 'UNAUTHORIZED') {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw new ApiError(data.error || `请求失败 (${res.status})`, res.status, data.code);
  }
  return res.json() as Promise<T>;
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export async function fetchAuthStatus(): Promise<{ authEnabled: boolean; authenticated: boolean }> {
  if (IS_STATIC_MODE) return { authEnabled: false, authenticated: true };
  return request('/api/auth/status');
}

export async function login(code: string): Promise<void> {
  await request('/api/auth/login', jsonInit('POST', { code }));
}

export async function logout(): Promise<void> {
  if (IS_STATIC_MODE) return;
  await request('/api/auth/logout', { method: 'POST' });
}

async function pollAnalyzeJob(jobId: string): Promise<{ record: MistakeRecord; notice?: string }> {
  const maxAttempts = 150; // 最长约 5 分钟（含服务端超时重试）
  let consecutiveNetErrors = 0;

  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    try {
      const job = await request<{
        status: 'running' | 'done' | 'error';
        record?: MistakeRecord;
        notice?: string;
        error?: string;
      }>(`/api/jobs/${jobId}`);
      consecutiveNetErrors = 0;
      if (job.status === 'done' && job.record) {
        return { record: job.record, notice: job.notice };
      }
      if (job.status === 'error') {
        throw new Error(job.error || 'AI 解析失败，请重试');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('网络连接中断') && consecutiveNetErrors < 3) {
        consecutiveNetErrors += 1;
        continue;
      }
      throw err;
    }
  }
  throw new Error('AI 解析时间较长，请稍后刷新错题列表查看结果');
}

export async function fetchMistakes(params?: {
  subject?: string;
  mastery?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<{ items: MistakeRecord[]; total: number }> {
  if (IS_STATIC_MODE) {
    const all = await localEngine.fetchMistakes(params);
    const offset = params?.offset ?? 0;
    return { items: all.items.slice(offset, offset + (params?.limit ?? all.items.length)), total: all.total };
  }
  const sp = new URLSearchParams();
  if (params?.subject && params.subject !== '全部') sp.set('subject', params.subject);
  if (params?.mastery && params.mastery !== 'all') sp.set('mastery', params.mastery);
  if (params?.q) sp.set('q', params.q);
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.offset) sp.set('offset', String(params.offset));
  const qs = sp.toString();
  return request(`/api/mistakes${qs ? `?${qs}` : ''}`);
}

export async function analyzeMistake(form: {
  image?: File | null;
  questionText?: string;
  studentAnswer?: string;
  subject?: Subject;
  grade?: string;
  notes?: string;
}): Promise<{ record: MistakeRecord; notice?: string }> {
  if (IS_STATIC_MODE) return localEngine.analyzeMistake(form);
  const fd = new FormData();
  if (form.image) fd.append('image', form.image);
  if (form.questionText) fd.append('questionText', form.questionText);
  if (form.studentAnswer) fd.append('studentAnswer', form.studentAnswer);
  if (form.subject) fd.append('subject', form.subject);
  if (form.grade) fd.append('grade', form.grade);
  if (form.notes) fd.append('notes', form.notes);

  const started = await request<{ jobId?: string; record?: MistakeRecord; notice?: string }>(
    '/api/mistakes/analyze?async=1',
    {
      method: 'POST',
      body: fd,
    }
  );
  if (started.jobId) return pollAnalyzeJob(started.jobId);
  if (started.record) return { record: started.record, notice: started.notice };
  throw new Error('服务器未返回解析结果，请重试');
}

export async function reanalyzeMistake(
  id: string
): Promise<{ record: MistakeRecord; notice?: string }> {
  if (IS_STATIC_MODE) return localEngine.reanalyzeMistake(id);
  const started = await request<{ jobId?: string; record?: MistakeRecord; notice?: string }>(
    `/api/mistakes/${id}/reanalyze?async=1`,
    { method: 'POST' }
  );
  if (started.jobId) return pollAnalyzeJob(started.jobId);
  if (started.record) return { record: started.record, notice: started.notice };
  throw new Error('服务器未返回解析结果，请重试');
}

export async function updateMistake(
  id: string,
  patch: Partial<MistakeRecord> & { incrementReview?: boolean }
): Promise<MistakeRecord> {
  if (IS_STATIC_MODE) return localEngine.updateMistake(id, patch);
  return request(`/api/mistakes/${id}`, jsonInit('PATCH', patch));
}

export async function deleteMistake(id: string): Promise<{ ok: boolean }> {
  if (IS_STATIC_MODE) return localEngine.deleteMistake(id);
  return request(`/api/mistakes/${id}`, { method: 'DELETE' });
}

export async function fetchStats(): Promise<StatsData> {
  if (IS_STATIC_MODE) return localEngine.fetchStats();
  return request('/api/stats');
}

export async function exportBackup(): Promise<void> {
  if (IS_STATIC_MODE) {
    await localEngine.exportBackup();
    return;
  }
  window.location.href = '/api/export';
}

/** 从备份文件恢复。兼容 v1（{ items } 或数组）与 v2 导出格式 */
export async function importBackup(file: File, mode: 'merge' | 'replace'): Promise<{ imported: number }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('备份文件不是有效的 JSON');
  }
  const items = Array.isArray(parsed) ? parsed : (parsed as { items?: unknown })?.items;
  if (!Array.isArray(items)) throw new Error('备份文件中没有找到错题数据');
  if (IS_STATIC_MODE) return localEngine.importBackup(items as MistakeRecord[], mode);
  return request('/api/import', jsonInit('POST', { items, mode }));
}

export async function fetchAIConfig(): Promise<PublicAIConfig> {
  if (IS_STATIC_MODE) return localEngine.fetchAIConfig();
  return request('/api/settings/ai');
}

export async function testAIConfig(): Promise<{ ok: boolean; message: string; latencyMs?: number }> {
  if (IS_STATIC_MODE) return localEngine.testAIConfig();
  return request('/api/settings/ai/test', { method: 'POST' });
}

export function masteryLabel(status: MasteryStatus): string {
  switch (status) {
    case 'todo':
      return '待复习';
    case 'reviewing':
      return '巩固中';
    case 'mastered':
      return '已掌握';
  }
}
