import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AppConfig } from './config.ts';

export const SESSION_COOKIE = 'mn_session';

// 签名密钥混入访问口令：修改口令后所有旧会话立即失效
function signingKey(config: AppConfig): string {
  return `${config.sessionSecret}:${config.APP_ACCESS_CODE}`;
}

function sign(data: string, config: AppConfig): string {
  return crypto.createHmac('sha256', signingKey(config)).update(data).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  // 先做哈希，保证长度一致，避免通过耗时推断口令
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function verifyAccessCode(input: string, config: AppConfig): boolean {
  return safeEqual(input, config.APP_ACCESS_CODE);
}

export function issueSessionToken(config: AppConfig, now = Date.now()): { token: string; expiresAt: number } {
  const expiresAt = now + config.SESSION_DAYS * 24 * 3600 * 1000;
  const payload = Buffer.from(JSON.stringify({ exp: expiresAt, n: crypto.randomBytes(8).toString('hex') })).toString(
    'base64url'
  );
  return { token: `${payload}.${sign(payload, config)}`, expiresAt };
}

export function verifySessionToken(token: string | undefined, config: AppConfig, now = Date.now()): boolean {
  if (!token) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  if (!safeEqual(sig, sign(payload, config))) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as { exp: number };
    return typeof exp === 'number' && exp > now;
  } catch {
    return false;
  }
}

export function setSessionCookie(res: Response, config: AppConfig) {
  const { token, expiresAt } = issueSessionToken(config);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    expires: new Date(expiresAt),
    path: '/',
  });
}

export function clearSessionCookie(res: Response, config: AppConfig) {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: config.cookieSecure, sameSite: 'lax', path: '/' });
}

export function isAuthenticated(req: Request, config: AppConfig): boolean {
  if (!config.authEnabled) return true;
  return verifySessionToken(req.cookies?.[SESSION_COOKIE], config);
}

export function requireAuth(config: AppConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (isAuthenticated(req, config)) {
      next();
      return;
    }
    res.status(401).json({ error: '登录已失效，请重新输入访问口令', code: 'UNAUTHORIZED' });
  };
}
