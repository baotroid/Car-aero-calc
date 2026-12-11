/**
 * Конфигурация сервера. Все секреты читаются только из окружения сервера.
 * Клиентский бандл этих значений не содержит.
 */

export interface ServerConfig {
  port: number;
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
    port: Number(env.PORT ?? 8787),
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
    trustProxy: env.TRUST_PROXY === 'true' || nodeEnv === 'production',
    rateLimit: {
      windowMs: 60_000,
      max: Number(env.RATE_LIMIT_MAX ?? 240),
      loginWindowMs: 5 * 60_000,
      loginMax: Number(env.LOGIN_RATE_LIMIT_MAX ?? 8),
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
    if (config.allowedOrigins.length === 0 && !config.staticDir) {
      problems.push('ALLOWED_ORIGINS пуст: клиент с другого домена не сможет обращаться к API');
    }
  }
  return problems;
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
