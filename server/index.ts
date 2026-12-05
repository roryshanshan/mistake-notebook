import fs from 'node:fs';
import pino from 'pino';
import { loadConfig } from './config.ts';
import { openDb } from './db.ts';
import { createApp } from './app.ts';

// 本地运行时读取 .env（已存在的环境变量优先，Docker 中由 env_file 注入）
if (fs.existsSync('.env')) process.loadEnvFile('.env');

const config = loadConfig();
const logger = pino({
  level: config.LOG_LEVEL,
  ...(config.isProd ? {} : { transport: { target: 'pino-pretty', options: { colorize: true } } }),
});

const db = openDb({ dbFile: config.dbFile, dataDir: config.DATA_DIR });
const interrupted = db.failInterruptedJobs();
if (interrupted) logger.warn({ interrupted }, '已将重启前未完成的解析任务标记为失败');

if (!config.AI_API_KEY) logger.warn('未配置 AI_API_KEY，AI 解析将以演示模式运行');
if (!config.authEnabled) logger.warn('未设置 APP_ACCESS_CODE，访问口令保护已关闭（仅限本地开发）');

const app = createApp({ config, db, logger });
const server = app.listen(config.PORT, config.HOST, () => {
  logger.info(`错题智析服务已启动：http://localhost:${config.PORT}`);
});
// AI 解析可能较慢，放宽连接超时
server.requestTimeout = config.AI_TIMEOUT_MS * 3;
server.headersTimeout = 65_000;
server.keepAliveTimeout = 61_000;

let shuttingDown = false;
function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, '正在优雅停机…');
  server.close(() => {
    db.close();
    logger.info('已停止');
    process.exit(0);
  });
  setTimeout(() => {
    logger.error('停机超时，强制退出');
    process.exit(1);
  }, 15_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => logger.error({ err }, 'unhandledRejection'));
