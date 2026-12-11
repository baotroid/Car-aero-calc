import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../server/app';
import { hashPassword } from '../server/auth';
import type { ServerConfig } from '../server/config';

const PASSWORD = 'correct-horse-battery';

function config(overrides: Partial<ServerConfig> = {}): ServerConfig {
  return {
    port: 0,
    host: '127.0.0.1',
    nodeEnv: 'test',
    adminUsername: 'admin',
    adminPasswordHash: hashPassword(PASSWORD),
    sessionSecret: 'test-secret-'.repeat(4),
    sessionTtlMinutes: 30,
    allowedOrigins: [],
    cookieSecure: false,
    dataFile: './data/test-models.json',
    seedFile: '',
    staticDir: null,
    trustProxy: false,
    rateLimit: { windowMs: 60_000, max: 5000, loginWindowMs: 60_000, loginMax: 3 },
    ...overrides,
  };
}

describe('ограничение попыток входа', () => {
  it('не обходится подменой X-Forwarded-For, если прокси не разрешён', async () => {
    const { app } = createTestApp(config());
    const statuses: number[] = [];
    for (let i = 0; i < 5; i++) {
      const response = await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', `203.0.113.${i}`)
        .send({ username: 'admin', password: 'wrong-password' });
      statuses.push(response.status);
    }
    expect(statuses.slice(0, 3)).toEqual([401, 401, 401]);
    expect(statuses.at(-1)).toBe(429);
  });

  it('работает и за доверенным прокси: адрес клиента берётся из заголовка', async () => {
    const { app } = createTestApp(config({ trustProxy: true }));
    const attempt = (ip: string) => request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ username: 'admin', password: 'wrong-password' });

    for (let i = 0; i < 3; i++) expect((await attempt('203.0.113.7')).status).toBe(401);
    expect((await attempt('203.0.113.7')).status).toBe(429);
    expect((await attempt('203.0.113.8')).status).toBe(401);
  });

  it('пустой и неверный X-Forwarded-For не обходит лимит', async () => {
    const { app } = createTestApp(config());
    for (let i = 0; i < 3; i++) {
      await request(app).post('/api/auth/login').set('X-Forwarded-For', 'not-an-ip')
        .send({ username: 'admin', password: 'wrong-password' });
    }
    const blocked = await request(app).post('/api/auth/login')
      .send({ username: 'admin', password: 'wrong-password' });
    expect(blocked.status).toBe(429);
  });
});
