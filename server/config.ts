import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';

const bool = z
  .union([z.boolean(), z.string()])
  .transform((v) => (typeof v === 'boolean' ? v : ['1', 'true', 'yes', 'on'].includes(v.toLowerCase())));

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  HOST: z.string().default('0.0.0.0'),
  DATA_DIR: z.string().default('data').transform((d) => path.resolve(process.cwd(), d)),
  LOG_LEVEL: z.string().default('info'),
  TRUST_PROXY: z.string().default('loopback'),

  // 访问控制
  APP_ACCESS_CODE: z.string().default(''),
  SESSION_SECRET: z.string().default(''),
  SESSION_DAYS: z.coerce.number().positive().default(30),
  COOKIE_SECURE: bool.optional(),

  // AI 服务（OpenAI 兼容接口）
  AI_API_KEY: z.string().default(''),
  AI_BASE_URL: z.string().url().default('https://zero.cat/v1'),
  AI_MODEL: z.string().default('gpt-6.1-sol'),
  AI_FALLBACK_MODEL: z.string().default(''),
  AI_PROVIDER_NAME: z.string().default('ZeroCat'),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(150_000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  AI_MAX_CONCURRENCY: z.coerce.number().int().positive().default(3),

  // 限流
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(120),
  AI_RATE_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(30),
  AI_DAILY_CAP: z.coerce.number().int().min(0).default(200),
  LOGIN_ATTEMPTS_PER_15MIN: z.coerce.number().int().positive().default(10),

  // 上传
  UPLOAD_MAX_MB: z.coerce.number().positive().default(15),
  IMAGE_MAX_EDGE: z.coerce.number().int().positive().default(2000),
});

export type AppConfig = ReturnType<typeof loadConfig>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  // 兼容旧版变量名
  const merged = {
    ...env,
    AI_API_KEY: env.AI_API_KEY || env.OPENAI_API_KEY1 || env.OPENAI_API_KEY || '',
  };
  const parsed = EnvSchema.safeParse(merged);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`环境变量配置错误：${issues}`);
  }
  const c = parsed.data;
  const isProd = c.NODE_ENV === 'production';

  if (isProd && !c.APP_ACCESS_CODE) {
    throw new Error('生产环境必须设置 APP_ACCESS_CODE（访问口令），否则任何人都能访问数据并消耗 AI 额度');
  }
  if (isProd && c.SESSION_SECRET.length < 32) {
    throw new Error('生产环境必须设置至少 32 位的 SESSION_SECRET');
  }

  return {
    ...c,
    isProd,
    authEnabled: Boolean(c.APP_ACCESS_CODE),
    // 开发环境未设置时生成临时密钥（重启后需重新登录）
    sessionSecret: c.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    cookieSecure: c.COOKIE_SECURE ?? isProd,
    uploadsDir: path.join(c.DATA_DIR, 'uploads'),
    dbFile: path.join(c.DATA_DIR, 'mistake-notebook.db'),
  };
}
