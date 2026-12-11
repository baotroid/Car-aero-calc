/**
 * Конфигурация сервера. Все секреты читаются только из окружения сервера.
 * Клиентский бандл этих значений не содержит.
 */

import { isIP } from 'node:net';

export interface ServerConfig {
  port: number;
  /** Адрес прослушивания. По умолчанию только этот компьютер. */
  host: string;
  nodeEnv: 'development' | 'production' | 'test';
  adminUsername: string;
  /** scrypt-хэш пароля в формате scrypt$<saltHex>$<keyHex> (или plain:… только вне production) */
  adminPasswordHash: string;
  sessionSecret: string;
  sessionTtlMinutes: number;
  allowedOrigins: string[];
  cookieSecure: boolean;
  dataFile: string;
  seedFile: string;
  staticDir: string | null;
  trustProxy: boolean;
  rateLimit: {
    windowMs: number;
    max: number;
    loginWindowMs: number;
    loginMax: number;
  };
}

type Env = Record<string, string | undefined>;

export function loadConfig(env: Env = process.env): ServerConfig {
  const nodeEnv = (env.NODE_ENV === 'production' ? 'production' : env.NODE_ENV === 'test' ? 'test' : 'development') as
    | 'development'
    | 'production'
    | 'test';

  const config: ServerConfig = {
    port: positiveInt(env.PORT, 8787, 65_535),
    host: validHost(env.HOST),
    nodeEnv,
    adminUsername: env.ADMIN_USERNAME?.trim() || 'admin',
    adminPasswordHash: env.ADMIN_PASSWORD_HASH?.trim() || '',
    sessionSecret: env.SESSION_SECRET ?? '',
    sessionTtlMinutes: clampNumber(Number(env.SESSION_TTL_MINUTES ?? 120), 5, 60 * 24 * 7),
    allowedOrigins: (env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
    cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : nodeEnv === 'production',
    dataFile: env.DATA_FILE ?? './data/models.json',
    seedFile: env.SEED_FILE ?? './data/models.seed.json',
    staticDir: env.STATIC_DIR ?? null,
    // Доверяем X-Forwarded-* только по явному указанию: иначе клиент подменяет свой IP
    // и обходит ограничение попыток входа, а при прямой привязке к сети это реально.
    trustProxy: env.TRUST_PROXY === 'true',
    rateLimit: {
      windowMs: 60_000,
      max: positiveInt(env.RATE_LIMIT_MAX, 240, 100_000),
      loginWindowMs: 5 * 60_000,
      loginMax: positiveInt(env.LOGIN_RATE_LIMIT_MAX, 8, 10_000),
    },
  };

  return config;
}

/** Проверка готовности к запуску в production. */
export function assertProductionReady(config: ServerConfig): string[] {
  const problems: string[] = [];
  if (!config.adminPasswordHash) problems.push('ADMIN_PASSWORD_HASH не задан');
  if (config.adminPasswordHash && !/^scrypt\$[0-9a-f]{16,}\$[0-9a-f]{32,}$/i.test(config.adminPasswordHash)) {
    if (config.adminPasswordHash.startsWith('plain:')) {
      if (config.nodeEnv === 'production') problems.push('Пароль в открытом виде запрещён в production');
    } else {
      problems.push('ADMIN_PASSWORD_HASH должен быть scrypt-хэшем (npm run hash-password)');
    }
  }
  if (config.nodeEnv === 'production') {
    if (config.sessionSecret.length < 32) problems.push('SESSION_SECRET должен быть не короче 32 символов');
    if (!config.cookieSecure) problems.push('COOKIE_SECURE=false недопустимо в production');
  }
  return problems;
}

/** Пустое или нечисловое значение не должно превращаться в 0 или NaN. */
function positiveInt(value: string | undefined, fallback: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

/** Только адрес или имя хоста: «0.0.0.0», «127.0.0.1», «localhost», «::1». */
function validHost(value: string | undefined): string {
  const host = value?.trim();
  if (!host) return '127.0.0.1';
  if (isIP(host) !== 0) return host;
  return /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(host) ? host : '127.0.0.1';
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
