import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pino from 'pino';
import sharp from 'sharp';
import request from 'supertest';
import { afterEach } from 'vitest';
import { loadConfig } from '../server/config.ts';
import { openDb, type AppDb } from '../server/db.ts';
import { createApp, type AppDeps } from '../server/app.ts';
import { normalizeAnalysis } from '../server/ai.ts';

export const ACCESS_CODE = 'test-access-code';

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

/** AI 调用的替身：不发网络请求，直接返回规范化后的解析结果 */
export const fakeAnalyze: NonNullable<AppDeps['analyze']> = async (input, _cfg, onUsage) => {
  onUsage?.({ promptTokens: 10, completionTokens: 20 });
  return normalizeAnalysis(
    {
      subject: '物理',
      questionText: input.questionText || '图片题目',
      analysis: { knowledgePoint: { primary: '牛顿第二定律', difficulty: 4 } },
    },
    input
  );
};

export function makeApp(
  env: Record<string, string> = {},
  analyze: AppDeps['analyze'] = fakeAnalyze,
  opts: { legacy?: unknown[] } = {}
) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mn-test-'));
  if (opts.legacy) fs.writeFileSync(path.join(dataDir, 'mistakes.json'), JSON.stringify(opts.legacy));
  const config = loadConfig({
    NODE_ENV: 'test',
    DATA_DIR: dataDir,
    APP_ACCESS_CODE: ACCESS_CODE,
    SESSION_SECRET: 'x'.repeat(40),
    AI_API_KEY: 'test-key',
    ...env,
  });
  const db: AppDb = openDb({ dbFile: config.dbFile, dataDir: config.DATA_DIR });
  const app = createApp({ config, db, logger: pino({ level: 'silent' }), analyze });
  cleanups.push(() => {
    db.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });
  return { app, db, config, dataDir };
}

/** 返回一个已登录（带会话 Cookie）的 supertest agent */
export async function loggedIn(app: ReturnType<typeof makeApp>['app']) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ code: ACCESS_CODE }).expect(200);
  return agent;
}

export function pngBuffer() {
  return sharp({ create: { width: 40, height: 30, channels: 3, background: '#3366ff' } })
    .png()
    .toBuffer();
}
