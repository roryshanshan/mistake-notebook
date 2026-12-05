import rateLimit from 'express-rate-limit';
import type { AppConfig } from './config.ts';

const jsonHandler = (message: string) => (_req: unknown, res: { status: (n: number) => { json: (b: unknown) => void } }) => {
  res.status(429).json({ error: message, code: 'RATE_LIMITED' });
};

export function createLimiters(config: AppConfig) {
  return {
    api: rateLimit({
      windowMs: 60 * 1000,
      limit: config.RATE_LIMIT_PER_MINUTE,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      handler: jsonHandler('请求过于频繁，请稍后再试'),
    }),
    ai: rateLimit({
      windowMs: 60 * 60 * 1000,
      limit: config.AI_RATE_LIMIT_PER_HOUR,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      handler: jsonHandler(`AI 解析次数已达每小时上限（${config.AI_RATE_LIMIT_PER_HOUR} 次），请稍后再试`),
    }),
    login: rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: config.LOGIN_ATTEMPTS_PER_15MIN,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      skipSuccessfulRequests: true,
      handler: jsonHandler('口令错误次数过多，请 15 分钟后再试'),
    }),
  };
}

/** 简单的异步信号量，限制同时进行的 AI 调用数量 */
export class Semaphore {
  private active = 0;
  private queue: Array<() => void> = [];

  constructor(private readonly max: number) {}

  get pending() {
    return this.queue.length;
  }

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.max) {
      // 释放方会把名额直接交给排队者，active 不变
      await new Promise<void>((resolve) => this.queue.push(resolve));
    } else {
      this.active += 1;
    }
    try {
      return await fn();
    } finally {
      const next = this.queue.shift();
      if (next) next();
      else this.active -= 1;
    }
  }
}
