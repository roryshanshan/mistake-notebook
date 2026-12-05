import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { AIError } from '../server/ai.ts';
import { createSeedRecords } from '../server/seeds.ts';
import { ACCESS_CODE, loggedIn, makeApp, pngBuffer } from './helpers.ts';

describe('鉴权', () => {
  it('健康检查无需登录', async () => {
    const { app } = makeApp();
    await request(app).get('/api/health').expect(200);
    const ready = await request(app).get('/api/ready').expect(200);
    expect(ready.body).toMatchObject({ ok: true, aiConfigured: true });
  });

  it('未登录访问数据接口和图片返回 401', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/mistakes').expect(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
    await request(app).get('/uploads/anything.jpg').expect(401);
    const status = await request(app).get('/api/auth/status').expect(200);
    expect(status.body).toEqual({ authEnabled: true, authenticated: false });
  });

  it('口令错误被拒绝，正确口令登录后可访问，退出后失效', async () => {
    const { app } = makeApp();
    const bad = await request(app).post('/api/auth/login').send({ code: 'wrong' }).expect(401);
    expect(bad.body.code).toBe('BAD_CODE');

    const agent = request.agent(app);
    const ok = await agent.post('/api/auth/login').send({ code: ACCESS_CODE }).expect(200);
    const cookie = String(ok.headers['set-cookie']);
    expect(cookie).toMatch(/mn_session=/);
    expect(cookie).toMatch(/HttpOnly/i);

    await agent.get('/api/mistakes').expect(200);
    await agent.post('/api/auth/logout').expect(200);
    await agent.get('/api/mistakes').expect(401);
  });

  it('伪造的会话 Cookie 无效', async () => {
    const { app } = makeApp();
    await request(app).get('/api/mistakes').set('Cookie', 'mn_session=9999999999999.forged').expect(401);
  });

  it('未设置口令时无需登录', async () => {
    const { app } = makeApp({ APP_ACCESS_CODE: '' });
    await request(app).get('/api/mistakes').expect(200);
  });
});

describe('错题解析', () => {
  it('纯文字题目可解析并入库', async () => {
    const { app } = makeApp();
    const agent = await loggedIn(app);
    const res = await agent
      .post('/api/mistakes/analyze')
      .field('questionText', '一个物体受力 10N，质量 2kg，求加速度')
      .expect(201);
    expect(res.body.record.subject).toBe('物理');
    expect(res.body.record.analysis.knowledgePoint.primary).toBe('牛顿第二定律');
    await agent.get(`/api/mistakes/${res.body.record.id}`).expect(200);
  });

  it('真实图片被压缩保存为 JPEG，且图片需要登录才能访问', async () => {
    const { app } = makeApp();
    const agent = await loggedIn(app);
    const res = await agent
      .post('/api/mistakes/analyze')
      .attach('image', await pngBuffer(), { filename: 'q.png', contentType: 'image/png' })
      .expect(201);
    const url: string = res.body.record.imageUrl;
    expect(url).toMatch(/^\/uploads\/.+\.jpg$/);
    const img = await agent.get(url).expect(200);
    expect(img.headers['content-type']).toContain('image/jpeg');
    await request(app).get(url).expect(401);
  });

  it('伪装成图片的文件被拒绝', async () => {
    const { app, config } = makeApp();
    const agent = await loggedIn(app);
    const res = await agent
      .post('/api/mistakes/analyze')
      .attach('image', Buffer.from('<?php echo 1; ?>'), { filename: 'evil.png', contentType: 'image/png' })
      .expect(400);
    expect(res.body.code).toBe('INVALID_IMAGE');
    expect(fs.existsSync(config.uploadsDir) ? fs.readdirSync(config.uploadsDir) : []).toHaveLength(0);
  });

  it('既无图片也无文字时提示用户', async () => {
    const { app } = makeApp();
    const agent = await loggedIn(app);
    await agent.post('/api/mistakes/analyze').field('grade', '初二').expect(400);
  });

  it('异步模式返回 jobId，可轮询到结果', async () => {
    const { app } = makeApp();
    const agent = await loggedIn(app);
    const res = await agent.post('/api/mistakes/analyze?async=1').field('questionText', '1+1=?').expect(202);
    const { jobId } = res.body;
    let job = { status: 'running' } as { status: string; record?: { id: string } };
    for (let i = 0; i < 20 && job.status === 'running'; i++) {
      job = (await agent.get(`/api/jobs/${jobId}`).expect(200)).body;
      if (job.status === 'running') await new Promise((r) => setTimeout(r, 20));
    }
    expect(job.status).toBe('done');
    expect(job.record?.id).toBeTruthy();
  });

  it('AI 失败时返回友好提示、不泄露上游报文，并清理已上传图片', async () => {
    const { app, config } = makeApp({}, async () => {
      throw new AIError('upstream 401: {"error":"invalid key sk-xxx"}', 401);
    });
    const agent = await loggedIn(app);
    const res = await agent
      .post('/api/mistakes/analyze')
      .attach('image', await pngBuffer(), { filename: 'q.png', contentType: 'image/png' })
      .expect(502);
    expect(res.body.error).toBe('AI 服务鉴权失败，请联系管理员检查密钥');
    expect(JSON.stringify(res.body)).not.toContain('sk-');
    await new Promise((r) => setTimeout(r, 50));
    expect(fs.readdirSync(config.uploadsDir)).toHaveLength(0);
  });
});

describe('限流', () => {
  it('超过每日 AI 上限返回 429 DAILY_CAP，且计数持久化', async () => {
    const { app, db } = makeApp({ AI_DAILY_CAP: '1' });
    const agent = await loggedIn(app);
    await agent.post('/api/mistakes/analyze').field('questionText', '题 1').expect(201);
    const res = await agent.post('/api/mistakes/analyze').field('questionText', '题 2').expect(429);
    expect(res.body.code).toBe('DAILY_CAP');
    expect(db.getUsage().calls).toBe(1);
    const settings = await agent.get('/api/settings/ai').expect(200);
    expect(settings.body.usage).toEqual({ calls: 1, dailyCap: 1 });
    expect(JSON.stringify(settings.body)).not.toContain('test-key');
  });

  it('每小时 AI 调用次数受限', async () => {
    const { app } = makeApp({ AI_RATE_LIMIT_PER_HOUR: '2' });
    const agent = await loggedIn(app);
    await agent.post('/api/mistakes/analyze').field('questionText', 'a').expect(201);
    await agent.post('/api/mistakes/analyze').field('questionText', 'b').expect(201);
    const res = await agent.post('/api/mistakes/analyze').field('questionText', 'c').expect(429);
    expect(res.body.code).toBe('RATE_LIMITED');
  });

  it('口令连续错误会被锁定', async () => {
    const { app } = makeApp({ LOGIN_ATTEMPTS_PER_15MIN: '2' });
    await request(app).post('/api/auth/login').send({ code: 'x' }).expect(401);
    await request(app).post('/api/auth/login').send({ code: 'y' }).expect(401);
    await request(app).post('/api/auth/login').send({ code: ACCESS_CODE }).expect(429);
  });

  it('未配置密钥（演示模式）不消耗每日额度', async () => {
    const { app, db } = makeApp({ AI_API_KEY: '', AI_DAILY_CAP: '1' });
    const agent = await loggedIn(app);
    await agent.post('/api/mistakes/analyze').field('questionText', 'a').expect(201);
    await agent.post('/api/mistakes/analyze').field('questionText', 'b').expect(201);
    expect(db.getUsage().calls).toBe(0);
  });
});

describe('错题管理', () => {
  it('分页返回 items 和 total', async () => {
    const { app } = makeApp();
    const agent = await loggedIn(app);
    const all = (await agent.get('/api/mistakes').expect(200)).body;
    expect(all.total).toBeGreaterThan(2);
    const page = (await agent.get('/api/mistakes?limit=2&offset=1').expect(200)).body;
    expect(page.items).toHaveLength(2);
    expect(page.total).toBe(all.total);
    expect(page.items[0].id).toBe(all.items[1].id);
    await agent.get('/api/mistakes?limit=10000').expect(400);
  });

  it('标记复习会安排下次复习时间，删除后返回 404', async () => {
    const { app } = makeApp();
    const agent = await loggedIn(app);
    const { items } = (await agent.get('/api/mistakes').expect(200)).body;
    const id = items[0].id;
    const patched = (await agent.patch(`/api/mistakes/${id}`).send({ mastery: 'reviewing', incrementReview: true }).expect(200))
      .body;
    expect(patched.mastery).toBe('reviewing');
    expect(new Date(patched.nextReviewAt).getTime()).toBeGreaterThan(Date.now());
    await agent.patch(`/api/mistakes/${id}`).send({ mastery: 'bogus' }).expect(400);
    await agent.delete(`/api/mistakes/${id}`).expect(200);
    await agent.get(`/api/mistakes/${id}`).expect(404);
  });

  it('导出后可覆盖导入恢复，非法数据被拒绝', async () => {
    const { app } = makeApp();
    const agent = await loggedIn(app);
    const exported = (await agent.get('/api/export').expect(200)).body;
    expect(exported.version).toBe(2);
    const total = exported.items.length;

    await agent.post('/api/import').send({ items: exported.items.slice(0, 1), mode: 'replace' }).expect(200);
    expect((await agent.get('/api/mistakes').expect(200)).body.total).toBe(1);

    const merged = (await agent.post('/api/import').send({ items: exported.items, mode: 'merge' }).expect(200)).body;
    expect(merged.imported).toBe(total);
    expect((await agent.get('/api/mistakes').expect(200)).body.total).toBe(total);

    await agent.post('/api/import').send({ items: [{ foo: 1 }] }).expect(400);
  });

  it('统计接口返回汇总数据', async () => {
    const { app } = makeApp();
    const agent = await loggedIn(app);
    const stats = (await agent.get('/api/stats').expect(200)).body;
    expect(stats.total).toBeGreaterThan(0);
    expect(stats.byMastery).toHaveProperty('todo');
  });

  it('未知接口返回 404 JSON', async () => {
    const { app } = makeApp();
    const agent = await loggedIn(app);
    const res = await agent.get('/api/nope').expect(404);
    expect(res.body.error).toBeTruthy();
  });
});

describe('旧数据迁移', () => {
  it('首次启动导入 data/mistakes.json 并改名', () => {
    const { db, dataDir } = makeApp({}, undefined, { legacy: createSeedRecords().slice(0, 2) });
    expect(db.listMistakes().total).toBe(2);
    expect(fs.existsSync(path.join(dataDir, 'mistakes.json'))).toBe(false);
    expect(fs.existsSync(path.join(dataDir, 'mistakes.json.migrated'))).toBe(true);
  });
});
