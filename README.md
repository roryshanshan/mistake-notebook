# 错题智析 · 学生智能错题本

拍照 / 上传 / 粘贴截图录入错题，AI 自动给出**五维解析**（错因诊断、核心考点、关联知识点、防坑提示、举一反三变式题）和同类真题演练，配合间隔复习与薄弱点统计。

- 服务端版本：Node.js + SQLite，AI 密钥只保存在服务器上，带访问口令、限流和每日调用上限，可直接 Docker 部署。
- GitHub Pages 版：纯前端，数据存在各自浏览器里，无需服务器。在仓库 **Settings → Secrets and variables → Actions** 添加 `AI_API_KEY` 后，部署出的网页会在浏览器里直连 AI 真实解析；不配置则只生成示例解析。
  > ⚠️ 该密钥会被打包进网页 JS，任何访问者都能看到，只适合自己或几个人用。建议为它单独创建一个设有额度上限的密钥。

## 功能

| 模块 | 说明 |
| --- | --- |
| 录题 | 手机拍照、电脑上传、Ctrl+V / ⌘+V 粘贴截图，也可只输入文字 |
| AI 解析 | 视觉大模型识图解题，输出结构化五维解析与三道梯度真题 |
| 复习 | 待复习 / 巩固中 / 已掌握，按 1/3/7/15/30 天间隔安排下次复习 |
| 分析 | 学科分布、错因类型、薄弱知识点排行 |
| 数据 | JSON 备份导出、合并或覆盖恢复 |
| 安全 | 访问口令登录（httpOnly 签名 Cookie）、按 IP 限流、全站每日 AI 上限、上传图片校验与去除 EXIF/GPS |
| 运维 | 结构化日志与请求 ID、`/api/health` 存活检查、`/api/ready` 就绪检查、优雅停机 |

## 本地开发

需要 Node.js 22 及以上。

```bash
npm install
```

```bash
cp .env.example .env
```

编辑 `.env`，至少填写 `AI_API_KEY`。开发环境可以不填 `APP_ACCESS_CODE`（此时不需要登录）。

```bash
npm run dev
```

前端在 http://localhost:5173 ，接口在 http://localhost:3001 。

常用命令：

| 命令 | 作用 |
| --- | --- |
| `npm run typecheck` | TypeScript 类型检查 |
| `npm test` | 运行测试（AI 调用使用模拟数据，不消耗额度） |
| `npm run build` | 构建前端到 `dist/` |
| `npm start` | 生产模式启动（同时提供前端页面与接口） |
| `npm run build:demo` | 构建纯前端演示版 |

## Docker 部署（推荐）

1. 在服务器上准备配置：

```bash
cp .env.example .env
```

必须填写 `AI_API_KEY`、`APP_ACCESS_CODE`、`SESSION_SECRET`（可用下面的命令生成）：

```bash
openssl rand -hex 32
```

2. 准备数据目录（容器以 uid 1000 的 `node` 用户运行）：

```bash
mkdir -p data && sudo chown 1000:1000 data
```

3. 启动：

```bash
docker compose up -d --build
```

服务默认只监听 `127.0.0.1:3001`，请用 Nginx / Caddy 反向代理并配置 HTTPS。Caddy 示例：

```
cuoti.example.com {
  reverse_proxy 127.0.0.1:3001
}
```

Nginx 需要放宽上传大小和超时：

```
client_max_body_size 20m;
proxy_read_timeout 300s;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
```

> 没有 HTTPS（例如只在内网用 http 访问）时，需要在 `.env` 中设置 `COOKIE_SECURE=false`，否则浏览器不会保存登录状态。

查看日志、升级：

```bash
docker compose logs -f
```

```bash
git pull && docker compose up -d --build
```

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `AI_API_KEY` | — | AI 服务密钥（必填，否则只能生成演示解析） |
| `APP_ACCESS_CODE` | — | 访问口令，生产环境必填；修改后所有已登录设备需重新登录 |
| `SESSION_SECRET` | — | 会话签名密钥，生产环境必填，至少 32 字符 |
| `AI_BASE_URL` | `https://zero.cat/v1` | OpenAI 兼容接口地址 |
| `AI_MODEL` | `gpt-6.1-sol` | 需支持图片输入的模型 |
| `AI_FALLBACK_MODEL` | 空 | 主模型失败时的备用模型 |
| `AI_TIMEOUT_MS` | `150000` | 单次 AI 请求超时 |
| `AI_MAX_RETRIES` | `2` | 429 / 5xx / 网络错误时的重试次数（指数退避） |
| `AI_MAX_CONCURRENCY` | `3` | 同时进行的 AI 调用数 |
| `RATE_LIMIT_PER_MINUTE` | `120` | 每个 IP 每分钟接口请求数 |
| `AI_RATE_LIMIT_PER_HOUR` | `30` | 每个 IP 每小时 AI 解析次数 |
| `AI_DAILY_CAP` | `200` | 全站每日 AI 解析总次数（存数据库，重启不清零） |
| `LOGIN_ATTEMPTS_PER_15MIN` | `10` | 每个 IP 每 15 分钟口令错误次数 |
| `DATA_DIR` | `./data` | 数据库与图片存放目录 |
| `TRUST_PROXY` | `loopback` | 信任的反向代理（Docker 中为 `1`），用于识别真实 IP |
| `COOKIE_SECURE` | 生产环境 `true` | 是否仅通过 HTTPS 发送登录 Cookie |
| `UPLOAD_MAX_MB` | `15` | 单张图片大小上限 |
| `IMAGE_MAX_EDGE` | `2000` | 图片长边压缩到的像素 |
| `LOG_LEVEL` | `info` | 日志级别 |

## 数据与备份

所有数据都在 `DATA_DIR` 下：

- `mistake-notebook.db`：SQLite 数据库（错题、解析任务、AI 用量）
- `uploads/`：错题照片（已压缩并去除 EXIF）

完整备份就是复制整个 `data/` 目录。在线热备份数据库可以用：

```bash
sqlite3 data/mistake-notebook.db ".backup data/backup-$(date +%F).db"
```

应用内「备份」按钮可导出 / 导入 JSON（不含照片原图），适合迁移或给学生自己留存。

旧版本的 `data/mistakes.json` 会在首次启动时自动导入数据库，导入后改名为 `mistakes.json.migrated`。

## 安全说明

- AI 密钥只存在服务器环境变量中，浏览器拿不到，也没有在页面上修改密钥的入口。
- 除健康检查与登录接口外，所有接口和图片都需要登录。
- 密钥如曾在聊天、截图或代码中泄露，请到服务商后台重新生成，替换 `.env` 中的 `AI_API_KEY` 后执行 `docker compose up -d`。

## 项目结构

```
server/
  index.ts    启动、日志、优雅停机
  app.ts      路由、校验、错误处理
  config.ts   环境变量校验
  db.ts       SQLite 数据层与迁移
  auth.ts     访问口令与会话
  limits.ts   限流与并发控制
  images.ts   上传图片校验与压缩
  ai.ts       AI 调用、重试与结果规范化
src/          React 前端
tests/        Vitest 测试
```
