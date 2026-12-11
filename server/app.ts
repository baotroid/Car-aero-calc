import cors from 'cors';
import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ZodError, type ZodType } from 'zod';
import { readCookie, serializeCookie, SessionStore, toSessionView, verifyPassword, type Session } from './auth';
import type { ServerConfig } from './config';
import { getAdminArchitecture } from './adminArchitecture';
import {
  importSchema,
  loginSchema,
  modelInputSchema,
  modelUpdateSchema,
  searchQuerySchema,
  verifySchema,
} from './schemas';
import { createFileStore, createMemoryStore, type ModelStore, type StoredModel } from './store';

export const SESSION_COOKIE = 'ca_session';

type AuthedRequest = Request & { session?: Session };

export interface CreateAppOptions {
  config: ServerConfig;
  store?: ModelStore;
  sessions?: SessionStore;
}

export function createApp({ config, store, sessions }: CreateAppOptions) {
  const modelStore = store ?? createFileStore(config.dataFile, config.seedFile);
  const sessionStore = sessions ?? new SessionStore(config.sessionTtlMinutes);
  const app = express();

  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'", ...config.allowedOrigins],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'no-referrer' },
      hsts: config.nodeEnv === 'production' ? { maxAge: 31_536_000, includeSubDomains: true } : false,
    }),
  );

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    next();
  });

  // Строгий CORS: только перечисленные origin, с credentials для cookie-сессии.
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (config.allowedOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
      maxAge: 600,
    }),
  );

  app.use(
    express.json({
      limit: '128kb',
      strict: true,
      type: ['application/json'],
    }),
  );

  if (config.nodeEnv !== 'test') {
    app.use((req, res, next) => {
      const started = Date.now();
      res.on('finish', () => {
        const ms = Date.now() - started;
        console.log(`${req.method} ${req.originalUrl} → ${res.statusCode} (${ms} ms)`);
      });
      next();
    });
  }

  const apiLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    limit: config.rateLimit.max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: (req) => req.path === '/health',
    handler: (_req, res) => res.status(429).json({ error: 'Слишком много запросов — попробуйте позже' }),
  });
  app.use('/api', apiLimiter);

  const loginLimiter = rateLimit({
    windowMs: config.rateLimit.loginWindowMs,
    limit: config.rateLimit.loginMax,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: (_req, res) =>
      res.status(429).json({ error: 'Слишком много попыток входа. Повторите позже.' }),
  });

  /* ─────────────────────────  helpers  ───────────────────────── */

  const parseBody = <T>(schema: ZodType<T>, data: unknown, res: Response): T | null => {
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    res.status(400).json({
      error: 'Некорректные данные',
      details: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return null;
  };

  const requireSession: RequestHandler = (req, res, next) => {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    const session = sessionStore.get(token);
    if (!session) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }
    (req as AuthedRequest).session = session;
    next();
  };

  const requireAdmin: RequestHandler = (req, res, next) => {
    const session = (req as AuthedRequest).session;
    if (!session) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }
    if (session.role !== 'admin') {
      res.status(403).json({ error: 'Недостаточно прав' });
      return;
    }
    next();
  };

  // Двойная защита от CSRF: SameSite=Strict cookie + обязательный заголовок с токеном сессии.
  const requireCsrf: RequestHandler = (req, res, next) => {
    const session = (req as AuthedRequest).session;
    const provided = req.get('x-csrf-token') ?? '';
    if (!session || !provided || !safeEqual(provided, session.csrfToken)) {
      res.status(403).json({ error: 'CSRF-токен отсутствует или неверен' });
      return;
    }
    next();
  };

  const adminMutations = [requireSession, requireAdmin, requireCsrf] as RequestHandler[];

  /* ─────────────────────────  public  ───────────────────────── */

  app.get('/api/health', (_req, res) => {
    // service помогает лаунчеру отличить свой сервер от чужого на том же порту.
    res.json({ status: 'ok', service: 'caraero', time: new Date().toISOString() });
  });

  app.get('/api/version', (_req, res) => {
    res.json({ name: 'car-aero-calc', api: 'v1', physics: 'SI-1.0' });
  });

  app.get('/api/models/search', async (req, res) => {
    const parsed = searchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Некорректный запрос поиска' });
      return;
    }
    const items = await modelStore.search(parsed.data.q, parsed.data.limit);
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({ items });
  });

  app.get('/api/models/:id', async (req, res) => {
    const id = String(req.params.id);
    if (!/^[a-z0-9][a-z0-9-]{2,63}$/.test(id)) {
      res.status(400).json({ error: 'Некорректный id' });
      return;
    }
    const item = await modelStore.get(id);
    if (!item) {
      res.status(404).json({ error: 'Модель не найдена' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json(item);
  });

  /* ─────────────────────────  auth  ───────────────────────── */

  app.post('/api/auth/login', loginLimiter, (req, res) => {
    const parsed = parseBody(loginSchema, req.body, res);
    if (!parsed) return;

    const { username, password } = parsed;
    const usernameOk = safeEqual(username.toLowerCase(), config.adminUsername.toLowerCase());
    const passwordOk = verifyPassword(password, config.adminPasswordHash, config.nodeEnv !== 'production');

    if (!usernameOk || !passwordOk) {
      // Единый ответ и небольшая задержка: не раскрываем, что именно неверно.
      setTimeout(() => res.status(401).json({ error: 'Неверный логин или пароль' }), 120);
      return;
    }

    const session = sessionStore.create(config.adminUsername, 'admin');
    res.setHeader(
      'Set-Cookie',
      serializeCookie(SESSION_COOKIE, session.token, {
        maxAgeSeconds: config.sessionTtlMinutes * 60,
        secure: config.cookieSecure,
        sameSite: 'Strict',
      }),
    );
    res.json(toSessionView(session));
  });

  app.get('/api/auth/me', requireSession, (req, res) => {
    res.json(toSessionView((req as AuthedRequest).session as Session));
  });

  app.post('/api/auth/logout', requireSession, requireCsrf, (req, res) => {
    const session = (req as AuthedRequest).session;
    sessionStore.destroy(session?.token);
    res.setHeader(
      'Set-Cookie',
      serializeCookie(SESSION_COOKIE, '', { maxAgeSeconds: 0, secure: config.cookieSecure, sameSite: 'Strict' }),
    );
    res.status(204).end();
  });

  /* ─────────────────────────  admin  ───────────────────────── */

  app.get('/api/admin/architecture', requireSession, requireAdmin, (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    res.json(getAdminArchitecture(req.query.lang));
  });

  app.get('/api/admin/models', requireSession, requireAdmin, async (_req, res) => {
    res.json({ items: await modelStore.list() });
  });

  app.get('/api/admin/stats', requireSession, requireAdmin, async (_req, res) => {
    res.json(await modelStore.stats());
  });

  app.post('/api/admin/models', ...adminMutations, async (req, res) => {
    const parsed = parseBody(modelInputSchema, req.body, res);
    if (!parsed) return;
    const created = await modelStore.create(parsed);
    res.status(201).json(created);
  });

  app.put('/api/admin/models/:id', ...adminMutations, async (req, res) => {
    const parsed = parseBody(modelUpdateSchema, req.body, res);
    if (!parsed) return;
    const updated = await modelStore.update(String(req.params.id), parsed);
    if (!updated) {
      res.status(404).json({ error: 'Модель не найдена' });
      return;
    }
    res.json(updated);
  });

  app.post('/api/admin/models/:id/verify', ...adminMutations, async (req, res) => {
    const parsed = parseBody(verifySchema, req.body, res);
    if (!parsed) return;
    const updated = await modelStore.update(String(req.params.id), { verified: parsed.verified });
    if (!updated) {
      res.status(404).json({ error: 'Модель не найдена' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/admin/models/:id', ...adminMutations, async (req, res) => {
    const removed = await modelStore.remove(String(req.params.id));
    if (!removed) {
      res.status(404).json({ error: 'Модель не найдена' });
      return;
    }
    res.status(204).end();
  });

  app.get('/api/admin/export', requireSession, requireAdmin, async (_req, res) => {
    const cars = await modelStore.list();
    res.setHeader('Content-Disposition', 'attachment; filename="models-export.json"');
    res.json({
      meta: { version: 1, updatedAt: new Date().toISOString(), count: cars.length, notice: 'Экспорт справочника CarAero' },
      cars,
    });
  });

  app.post('/api/admin/import', ...adminMutations, async (req, res) => {
    const parsed = parseBody(importSchema, req.body, res);
    if (!parsed) return;
    const imported =
      parsed.mode === 'replace'
        ? await modelStore.replaceAll(parsed.cars)
        : await modelStore.mergeAll(parsed.cars);
    const stats = await modelStore.stats();
    res.json({ imported, total: stats.total, mode: parsed.mode });
  });

  /* ─────────────────────────  404 и ошибки  ───────────────────────── */

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Эндпоинт не найден' });
  });

  const staticDir = config.staticDir ? resolve(config.staticDir) : null;
  if (staticDir && existsSync(staticDir)) {
    app.use(
      express.static(staticDir, {
        index: false,
        setHeaders(res, path) {
          if (path.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
          else res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        },
      }),
    );
    // SPA-fallback: любой GET вне /api отдаёт index.html (нужно для /admin).
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      if (!req.accepts('html')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(join(staticDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({ error: 'Некорректные данные', details: err.issues });
      return;
    }
    const maybeStatus = (err as { status?: number; type?: string } | undefined)?.status;
    if ((err as { type?: string } | undefined)?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Некорректный JSON в теле запроса' });
      return;
    }
    if (typeof maybeStatus === 'number' && maybeStatus >= 400 && maybeStatus < 500) {
      res.status(maybeStatus).json({ error: 'Некорректный запрос' });
      return;
    }
    console.error('Необработанная ошибка API:', err instanceof Error ? err.message : err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  });

  return { app, store: modelStore, sessions: sessionStore };
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** Фабрика для тестов: память + отключённые внешние зависимости. */
export function createTestApp(config: ServerConfig, seed: StoredModel[] = []) {
  return createApp({ config, store: createMemoryStore(seed) });
}
