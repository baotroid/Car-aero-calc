import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Хэширование и проверка пароля администратора.
 * Пароль в открытом виде на сервере не хранится: только scrypt-хэш в окружении.
 */

export const SCRYPT_PREFIX = 'scrypt';

export function hashPassword(password: string): string {
  if (password.length < 8) throw new Error('Пароль должен быть не короче 8 символов');
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `${SCRYPT_PREFIX}$${salt.toString('hex')}$${key.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string, allowPlainInDev = false): boolean {
  if (!stored) return false;

  if (stored.startsWith('plain:')) {
    if (!allowPlainInDev) return false;
    const expected = Buffer.from(stored.slice(6), 'utf8');
    const provided = Buffer.from(password, 'utf8');
    return expected.length === provided.length && timingSafeEqual(expected, provided);
  }

  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== SCRYPT_PREFIX) return false;

  const salt = Buffer.from(parts[1], 'hex');
  const expected = Buffer.from(parts[2], 'hex');
  if (salt.length < 8 || expected.length < 16) return false;

  let actual: Buffer;
  try {
    actual = scryptSync(password, salt, expected.length, { N: 16384, r: 8, p: 1 });
  } catch {
    return false;
  }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export interface Session {
  token: string;
  username: string;
  role: 'admin' | 'viewer';
  csrfToken: string;
  createdAt: number;
  expiresAt: number;
}

export interface SessionView {
  user: { username: string; role: 'admin' | 'viewer' };
  csrfToken: string;
  expiresAt: string;
}

/** Хранилище сессий в памяти с TTL и периодической очисткой. */
export class SessionStore {
  private readonly sessions = new Map<string, Session>();
  private readonly ttlMs: number;
  private timer: NodeJS.Timeout | null = null;

  constructor(ttlMinutes: number) {
    this.ttlMs = ttlMinutes * 60_000;
    this.timer = setInterval(() => this.cleanup(), 60_000);
    this.timer.unref?.();
  }

  create(username: string, role: 'admin' | 'viewer' = 'admin'): Session {
    const token = randomBytes(32).toString('base64url');
    const session: Session = {
      token,
      username,
      role,
      csrfToken: randomBytes(18).toString('base64url'),
      createdAt: Date.now(),
      expiresAt: Date.now() + this.ttlMs,
    };
    this.sessions.set(token, session);
    return session;
  }

  get(token: string | null | undefined): Session | null {
    if (!token) return null;
    const session = this.sessions.get(token);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      this.sessions.delete(token);
      return null;
    }
    return session;
  }

  destroy(token: string | null | undefined): void {
    if (token) this.sessions.delete(token);
  }

  cleanup(): void {
    const now = Date.now();
    for (const [token, session] of this.sessions) {
      if (session.expiresAt <= now) this.sessions.delete(token);
    }
  }

  get size(): number {
    return this.sessions.size;
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

export function toSessionView(session: Session): SessionView {
  return {
    user: { username: session.username, role: session.role },
    csrfToken: session.csrfToken,
    expiresAt: new Date(session.expiresAt).toISOString(),
  };
}

/** Разбор заголовка Cookie без внешних зависимостей. */
export function readCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() !== name) continue;
    return decodeURIComponent(part.slice(index + 1).trim());
  }
  return null;
}

export function serializeCookie(
  name: string,
  value: string,
  options: { maxAgeSeconds: number; secure: boolean; httpOnly?: boolean; sameSite?: 'Strict' | 'Lax' },
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`,
    `SameSite=${options.sameSite ?? 'Strict'}`,
  ];
  if (options.httpOnly !== false) parts.push('HttpOnly');
  if (options.secure) parts.push('Secure');
  return parts.join('; ');
}
