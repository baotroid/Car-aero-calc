import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp, createTestApp } from '../server/app';
import { hashPassword } from '../server/auth';
import type { ServerConfig } from '../server/config';
import type { StoredModel } from '../server/store';

const PASSWORD = 'correct-horse-battery';

function testConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  return {
    port: 0,
    host: '127.0.0.1',
    nodeEnv: 'test',
    adminUsername: 'admin',
    adminPasswordHash: hashPassword(PASSWORD),
    sessionSecret: 'test-secret-'.repeat(4),
    sessionTtlMinutes: 30,
    allowedOrigins: ['https://app.example.com'],
    cookieSecure: true,
    dataFile: './data/test-models.json',
    seedFile: '',
    staticDir: null,
    trustProxy: false,
    rateLimit: { windowMs: 60_000, max: 5000, loginWindowMs: 60_000, loginMax: 5 },
    ...overrides,
  };
}

const seed = (overrides: Partial<StoredModel> = {}): StoredModel => ({
  id: 'tesla-model-3-2021',
  brand: 'Tesla',
  model: 'Model 3',
  year: 2021,
  bodyType: 'sedan',
  cd: 0.23,
  cdSource: 'manufacturer',
  frontalAreaM2: 2.22,
  widthM: 1.849,
  heightM: 1.443,
  massKg: 1750,
  clearanceM: 0.14,
  powertrain: 'ev',
  fuel: 'petrol',
  powerKw: 208,
  drivetrainEff: 0.94,
  engineEff: 0.36,
  evEff: 0.9,
  verified: true,
  imageUrl: null,
  updatedAt: new Date().toISOString(),
  ...overrides,
});

const validModel = {
  brand: 'Skoda',
  model: 'Octavia',
  year: 2021,
  bodyType: 'liftback',
  cd: 0.26,
  cdSource: 'manufacturer',
  frontalAreaM2: 2.24,
  widthM: 1.829,
  heightM: 1.47,
  massKg: 1350,
  clearanceM: 0.145,
  powertrain: 'ice',
  fuel: 'petrol',
  powerKw: 110,
  drivetrainEff: 0.93,
  engineEff: 0.36,
  evEff: 0.9,
  verified: false,
  imageUrl: null,
};

function cookieFrom(response: request.Response): string {
  const raw = response.headers['set-cookie'];
  const list = Array.isArray(raw) ? raw : [raw];
  const session = list.find((value) => value?.startsWith('ca_session='));
  if (!session) throw new Error('Cookie сессии отсутствует');
  return session.split(';')[0];
}

async function login(app: ReturnType<typeof createApp>['app'], password = PASSWORD) {
  const response = await request(app).post('/api/auth/login').send({ username: 'admin', password });
  return { response, cookie: response.status === 200 ? cookieFrom(response) : null, csrf: response.body?.csrfToken };
}

describe('публичные эндпоинты', () => {
  const app = createTestApp(testConfig(), [seed(), seed({ id: 'vw-golf-2021', brand: 'Volkswagen', model: 'Golf', year: 2021 })]).app;

  it('GET /api/health отвечает без авторизации', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  it('поиск работает без авторизации и фильтрует по строке', async () => {
    const all = await request(app).get('/api/models/search');
    expect(all.status).toBe(200);
    expect(all.body.items).toHaveLength(2);

    const filtered = await request(app).get('/api/models/search?q=golf');
    expect(filtered.body.items).toHaveLength(1);
    expect(filtered.body.items[0].brand).toBe('Volkswagen');
  });

  it('limit ограничивает выдачу, некорректный limit — 400', async () => {
    const limited = await request(app).get('/api/models/search?limit=1');
    expect(limited.body.items).toHaveLength(1);

    const bad = await request(app).get('/api/models/search?limit=9999');
    expect(bad.status).toBe(400);
  });

  it('модель по id: найдена, не найдена, неверный id', async () => {
    const found = await request(app).get('/api/models/tesla-model-3-2021');
    expect(found.status).toBe(200);
    expect(found.body.id).toBe('tesla-model-3-2021');

    const missing = await request(app).get('/api/models/does-not-exist');
    expect(missing.status).toBe(404);

    const invalid = await request(app).get('/api/models/../../etc/passwd');
    expect([400, 404]).toContain(invalid.status);
  });

  it('неизвестный эндпоинт API — 404 JSON', async () => {
    const response = await request(app).get('/api/nope');
    expect(response.status).toBe(404);
    expect(response.body.error).toBeTruthy();
  });
});

describe('защита админ-API', () => {
  it('все админ-эндпоинты требуют сессию', async () => {
    const { app } = createTestApp(testConfig(), [seed()]);
    for (const [method, path] of [
      ['get', '/api/admin/models'],
      ['get', '/api/admin/stats'],
      ['get', '/api/admin/architecture'],
      ['get', '/api/admin/export'],
      ['post', '/api/admin/models'],
      ['put', '/api/admin/models/tesla-model-3-2021'],
      ['delete', '/api/admin/models/tesla-model-3-2021'],
      ['post', '/api/admin/import'],
    ] as const) {
      const response = await request(app)[method](path).send({});
      expect(response.status, `${method.toUpperCase()} ${path}`).toBe(401);
    }
  });

  it('техническая справка доступна только администратору и не кэшируется', async () => {
    const { app, sessions } = createTestApp(testConfig());
    const viewer = sessions.create('reader', 'viewer');
    const rejected = await request(app).get('/api/admin/architecture').set('Cookie', `ca_session=${viewer.token}`);
    expect(rejected.status).toBe(403);
    expect(rejected.body.points).toBeUndefined();

    const { cookie } = await login(app);
    const russian = await request(app).get('/api/admin/architecture').set('Cookie', cookie as string);
    expect(russian.status).toBe(200);
    expect(russian.headers['cache-control']).toBe('private, no-store');
    expect(russian.body).toMatchObject({ title: 'Безопасность и архитектура' });
    expect(russian.body.points).toHaveLength(5);
    for (const [lang, title] of [['en', 'Security and architecture'], ['es', 'Seguridad y arquitectura']]) {
      const localized = await request(app).get(`/api/admin/architecture?lang=${lang}`).set('Cookie', cookie as string);
      expect(localized.body.title).toBe(title);
    }
  });

  it('неверный пароль — 401 без раскрытия причины', async () => {
    const { app } = createTestApp(testConfig());
    const { response } = await login(app, 'wrong-password-123');
    expect(response.status).toBe(401);
    expect(response.body.error).toMatch(/Неверный логин или пароль/);
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it('короткий пароль отклоняется валидацией (400)', async () => {
    const { app } = createTestApp(testConfig());
    const response = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'short' });
    expect(response.status).toBe(400);
  });

  it('успешный вход выдаёт HttpOnly SameSite=Strict cookie и CSRF-токен', async () => {
    const { app } = createTestApp(testConfig());
    const { response, csrf } = await login(app);
    expect(response.status).toBe(200);
    expect(csrf).toBeTruthy();
    expect(response.body.user.role).toBe('admin');

    const raw = response.headers['set-cookie'][0];
    expect(raw).toContain('ca_session=');
    expect(raw).toContain('HttpOnly');
    expect(raw).toContain('SameSite=Strict');
    expect(raw).toContain('Secure');
    expect(response.body.password).toBeUndefined();
  });

  it('без CSRF-заголовка изменение отклоняется (403)', async () => {
    const { app } = createTestApp(testConfig());
    const { cookie } = await login(app);
    const response = await request(app)
      .post('/api/admin/models')
      .set('Cookie', cookie as string)
      .send(validModel);
    expect(response.status).toBe(403);
    expect(response.body.error).toMatch(/CSRF/);
  });

  it('неверный CSRF-токен отклоняется', async () => {
    const { app } = createTestApp(testConfig());
    const { cookie } = await login(app);
    const response = await request(app)
      .post('/api/admin/models')
      .set('Cookie', cookie as string)
      .set('X-CSRF-Token', 'forged-token')
      .send(validModel);
    expect(response.status).toBe(403);
  });

  it('валидная сессия без CSRF-заголовка не даёт удалить или изменить данные', async () => {
    const { app } = createTestApp(testConfig(), [seed()]);
    const { cookie } = await login(app);

    const del = await request(app).delete('/api/admin/models/tesla-model-3-2021').set('Cookie', cookie as string);
    expect(del.status).toBe(403);

    const put = await request(app)
      .put('/api/admin/models/tesla-model-3-2021')
      .set('Cookie', cookie as string)
      .send({ cd: 0.5 });
    expect(put.status).toBe(403);

    const verify = await request(app)
      .post('/api/admin/models/tesla-model-3-2021/verify')
      .set('Cookie', cookie as string)
      .send({ verified: true });
    expect(verify.status).toBe(403);

    const still = await request(app).get('/api/models/tesla-model-3-2021');
    expect(still.status).toBe(200);
    expect(still.body.cd).toBe(0.23);
  });

  it('rate limiting блокирует перебор пароля', async () => {
    const { app } = createTestApp(testConfig(), [seed()]);
    let blocked = false;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ username: 'admin', password: `wrong-password-${attempt}` });
      if (response.status === 429) {
        blocked = true;
        break;
      }
    }
    expect(blocked).toBe(true);
  });

  it('выход очищает сессию', async () => {
    const { app } = createTestApp(testConfig());
    const { cookie, csrf } = await login(app);
    const me = await request(app).get('/api/auth/me').set('Cookie', cookie as string);
    expect(me.status).toBe(200);

    const logout = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', cookie as string)
      .set('X-CSRF-Token', csrf);
    expect(logout.status).toBe(204);

    const after = await request(app).get('/api/auth/me').set('Cookie', cookie as string);
    expect(after.status).toBe(401);
  });
});

describe('CRUD и синхронизация справочника', () => {
  let app: ReturnType<typeof createTestApp>['app'];
  let cookie: string;
  let csrf: string;

  beforeEach(async () => {
    const created = createTestApp(testConfig(), [seed()]);
    app = created.app;
    const session = await login(app);
    cookie = session.cookie as string;
    csrf = session.csrf as string;
  });

  const post = (payload: unknown) =>
    request(app).post('/api/admin/models').set('Cookie', cookie).set('X-CSRF-Token', csrf).send(payload as object);

  it('создание, чтение, обновление, удаление', async () => {
    const created = await post(validModel);
    expect(created.status).toBe(201);
    expect(created.body.id).toMatch(/^[a-z0-9-]+$/);
    expect(created.body.updatedAt).toBeTruthy();

    const list = await request(app).get('/api/admin/models').set('Cookie', cookie);
    expect(list.body.items).toHaveLength(2);

    const updated = await request(app)
      .put(`/api/admin/models/${created.body.id}`)
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({ cd: 0.25, verified: true });
    expect(updated.status).toBe(200);
    expect(updated.body.cd).toBe(0.25);
    expect(updated.body.verified).toBe(true);

    const removed = await request(app)
      .delete(`/api/admin/models/${created.body.id}`)
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf);
    expect(removed.status).toBe(204);

    const after = await request(app).get('/api/admin/models').set('Cookie', cookie);
    expect(after.body.items).toHaveLength(1);
  });

  it('валидация: некорректные габариты, C_d и type кузова отклоняются', async () => {
    const badWidth = await post({ ...validModel, widthM: 0.4 });
    expect(badWidth.status).toBe(400);
    expect(badWidth.body.details.some((d: { path: string }) => d.path === 'widthM')).toBe(true);

    const badCd = await post({ ...validModel, cd: 5 });
    expect(badCd.status).toBe(400);

    const badBody = await post({ ...validModel, bodyType: 'spaceship' });
    expect(badBody.status).toBe(400);

    const extraField = await post({ ...validModel, isAdmin: true });
    expect(extraField.status).toBe(400);
  });

  it('санитизация URL фото: javascript: и http отклоняются, https принимается', async () => {
    const script = await post({ ...validModel, imageUrl: 'javascript:alert(1)' });
    expect(script.status).toBe(400);

    const http = await post({ ...validModel, imageUrl: 'http://example.com/car.jpg' });
    expect(http.status).toBe(400);

    const https = await post({ ...validModel, imageUrl: 'https://cdn.example.com/car.jpg' });
    expect(https.status).toBe(201);
    expect(https.body.imageUrl).toBe('https://cdn.example.com/car.jpg');
  });

  it('изменение несуществующей модели — 404', async () => {
    const response = await request(app)
      .put('/api/admin/models/missing-model')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({ cd: 0.3 });
    expect(response.status).toBe(404);
  });

  it('экспорт отдаёт полный набор, импорт добавляет и обновляет записи', async () => {
    const exported = await request(app).get('/api/admin/export').set('Cookie', cookie);
    expect(exported.status).toBe(200);
    expect(exported.body.cars).toHaveLength(1);
    expect(exported.body.meta.count).toBe(1);

    const imported = await request(app)
      .post('/api/admin/import')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({ cars: [validModel, validModel], mode: 'merge' });
    expect(imported.status).toBe(200);
    expect(imported.body.imported).toBe(2);

    const stats = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(stats.body.total).toBe(3);
  });

  it('импорт с некорректным массивом отклоняется', async () => {
    const response = await request(app)
      .post('/api/admin/import')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({ cars: 'not-an-array' });
    expect(response.status).toBe(400);
  });
});

describe('заголовки безопасности и CORS', () => {
  it('CSP, X-Frame-Options, nosniff, Referrer-Policy', async () => {
    const { app } = createTestApp(testConfig());
    const response = await request(app).get('/api/health');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
    expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('CORS разрешает только список origin', async () => {
    const { app } = createTestApp(testConfig());
    const allowed = await request(app).get('/api/health').set('Origin', 'https://app.example.com');
    expect(allowed.headers['access-control-allow-origin']).toBe('https://app.example.com');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');

    const foreign = await request(app).get('/api/health').set('Origin', 'https://evil.example.net');
    expect(foreign.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('preflight для изменяющих запросов разрешает только нужные заголовки', async () => {
    const { app } = createTestApp(testConfig());
    const response = await request(app)
      .options('/api/admin/models')
      .set('Origin', 'https://app.example.com')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,x-csrf-token');
    expect(response.status).toBeLessThan(300);
    expect(response.headers['access-control-allow-headers']).toContain('X-CSRF-Token');
  });
});

describe('устойчивость к некорректному вводу', () => {
  it('битый JSON в теле — 400, а не падение', async () => {
    const { app } = createTestApp(testConfig());
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"username": "admin", ');
    expect(response.status).toBe(400);
  });

  it('слишком большое тело запроса отклоняется', async () => {
    const { app } = createTestApp(testConfig());
    const big = { username: 'admin', password: 'x'.repeat(200_000) };
    const response = await request(app).post('/api/auth/login').send(big);
    expect([400, 413]).toContain(response.status);
  });
});
