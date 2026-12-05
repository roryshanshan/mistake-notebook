import { describe, expect, it } from 'vitest';
import { extractJsonObject, normalizeAnalysis } from '../server/ai.ts';
import { loadConfig } from '../server/config.ts';
import { issueSessionToken, verifySessionToken } from '../server/auth.ts';
import { Semaphore } from '../server/limits.ts';

describe('AI 输出解析', () => {
  it('从 Markdown 代码块和前后废话中提取 JSON', () => {
    expect(extractJsonObject('好的，结果如下：\n```json\n{"subject":"数学"}\n```\n祝学习进步')).toEqual({ subject: '数学' });
    expect(extractJsonObject('前缀 {"a":{"b":1}} 后缀')).toEqual({ a: { b: 1 } });
  });

  it('没有 JSON 时抛错', () => {
    expect(() => extractJsonObject('抱歉，我无法识别这张图片')).toThrow();
  });

  it('规范化缺失字段、非法学科、难度范围和真题数量', () => {
    const out = normalizeAnalysis(
      {
        subject: '火星语',
        analysis: {
          knowledgePoint: { difficulty: 99 },
          pitfalls: { traps: [1, '看清单位'] },
          realExamProblems: [{}, {}, {}, {}, {}],
        },
      },
      { subjectHint: '化学', questionText: '原题' }
    );
    expect(out.subject).toBe('化学');
    expect(out.questionText).toBe('原题');
    expect(out.analysis.knowledgePoint.difficulty).toBe(5);
    expect(out.analysis.pitfalls.traps).toEqual(['1', '看清单位']);
    expect(out.analysis.realExamProblems).toHaveLength(3);
    expect(out.analysis.realExamProblems?.map((p) => p.difficulty)).toEqual(['基础', '中等', '拔高']);
    expect(out.analysisSource).toBe('ai');
  });
});

describe('配置', () => {
  it('生产环境缺少访问口令或会话密钥时拒绝启动', () => {
    expect(() => loadConfig({ NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(40) })).toThrow(/APP_ACCESS_CODE/);
    expect(() => loadConfig({ NODE_ENV: 'production', APP_ACCESS_CODE: 'abc', SESSION_SECRET: 'short' })).toThrow(
      /SESSION_SECRET/
    );
  });

  it('生产环境默认仅 HTTPS 发送 Cookie，可显式关闭', () => {
    const base = { NODE_ENV: 'production', APP_ACCESS_CODE: 'abc', SESSION_SECRET: 'x'.repeat(40) };
    expect(loadConfig(base).cookieSecure).toBe(true);
    expect(loadConfig({ ...base, COOKIE_SECURE: 'false' }).cookieSecure).toBe(false);
  });

  it('兼容旧版 OPENAI_API_KEY 变量名', () => {
    expect(loadConfig({ OPENAI_API_KEY: 'old-key' }).AI_API_KEY).toBe('old-key');
  });
});

describe('会话令牌', () => {
  const config = loadConfig({ APP_ACCESS_CODE: 'abc', SESSION_SECRET: 'y'.repeat(40), SESSION_DAYS: '1' });

  it('签名有效且未过期时通过', () => {
    const { token } = issueSessionToken(config);
    expect(verifySessionToken(token, config)).toBe(true);
  });

  it('过期、篡改或换了密钥后失效', () => {
    const now = Date.now();
    const { token } = issueSessionToken(config, now);
    expect(verifySessionToken(token, config, now + 2 * 24 * 3600 * 1000)).toBe(false);
    const tampered = token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A');
    expect(verifySessionToken(tampered, config)).toBe(false);
    const other = loadConfig({ APP_ACCESS_CODE: 'abc', SESSION_SECRET: 'z'.repeat(40) });
    expect(verifySessionToken(token, other)).toBe(false);
  });
});

describe('Semaphore', () => {
  it('同时运行的任务数不超过上限，且全部完成', async () => {
    const sem = new Semaphore(2);
    let active = 0;
    let peak = 0;
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        sem.run(async () => {
          active += 1;
          peak = Math.max(peak, active);
          await new Promise((r) => setTimeout(r, 5));
          active -= 1;
          return i;
        })
      )
    );
    expect(peak).toBe(2);
    expect(results).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('任务抛错后释放名额', async () => {
    const sem = new Semaphore(1);
    await expect(sem.run(async () => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    await expect(sem.run(async () => 'ok')).resolves.toBe('ok');
  });
});
