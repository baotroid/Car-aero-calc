import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { assertProductionReady, loadConfig } from '../server/config';

const read = (path: string) => readFileSync(path, 'utf8');

describe('сетевой адрес сервера', () => {
  it('по умолчанию слушает только этот компьютер', () => {
    expect(loadConfig({}).host).toBe('127.0.0.1');
    expect(loadConfig({ HOST: '0.0.0.0' }).host).toBe('0.0.0.0');
    expect(loadConfig({ HOST: '192.168.1.20' }).host).toBe('192.168.1.20');
    expect(loadConfig({ HOST: '   ' }).host).toBe('127.0.0.1');
  });

  it('не принимает адрес в локальной сети без явного HOST и отвергает формат URL', () => {
    expect(loadConfig({ HOST: '0.0.0.0' }).allowedOrigins).toEqual([]);
    expect(loadConfig({ HOST: 'http://0.0.0.0' }).host).toBe('127.0.0.1');
    expect(loadConfig({ HOST: '0.0.0.0:8787' }).host).toBe('127.0.0.1');
    expect(loadConfig({ HOST: '::1' }).host).toBe('::1');
  });

  it('не подставляет ноль или NaN вместо порта и лимитов', () => {
    expect(loadConfig({ PORT: '' }).port).toBe(8787);
    expect(loadConfig({ PORT: 'abc' }).port).toBe(8787);
    expect(loadConfig({ PORT: '9000' }).port).toBe(9000);
    expect(loadConfig({ PORT: '70000' }).port).toBe(65535);
    expect(loadConfig({ RATE_LIMIT_MAX: '' }).rateLimit.max).toBe(240);
    expect(loadConfig({ LOGIN_RATE_LIMIT_MAX: '0' }).rateLimit.loginMax).toBe(8);
    expect(loadConfig({ LOGIN_RATE_LIMIT_MAX: '2' }).rateLimit.loginMax).toBe(2);
  });

  it('доверяет прокси только по явному TRUST_PROXY', () => {
    expect(loadConfig({ NODE_ENV: 'production' }).trustProxy).toBe(false);
    expect(loadConfig({ NODE_ENV: 'production', TRUST_PROXY: 'true' }).trustProxy).toBe(true);
    expect(loadConfig({ TRUST_PROXY: 'false' }).trustProxy).toBe(false);
  });

  it('допускает production с same-origin без ALLOWED_ORIGINS', () => {
    const valid = loadConfig({
      NODE_ENV: 'production',
      ADMIN_PASSWORD_HASH: `scrypt$${'a'.repeat(32)}$${'b'.repeat(64)}`,
      SESSION_SECRET: 'x'.repeat(40),
      COOKIE_SECURE: 'true',
    });
    expect(valid.allowedOrigins).toEqual([]);
    expect(valid.staticDir).toBeNull();
    expect(assertProductionReady(valid)).toEqual([]);
  });
});

describe('согласованность окружения и документации', () => {
  const documented = new Set(
    read('.env.example')
      .split(/\r?\n/)
      .map((line) => /^#?\s*([A-Z][A-Z0-9_]*)=/.exec(line.trim())?.[1])
      .filter((key): key is string => Boolean(key)),
  );
  const used = new Set([...read('server/config.ts').matchAll(/env\.([A-Z][A-Z0-9_]*)/g)].map((match) => match[1]));

  it('каждая переменная из config.ts описана в .env.example', () => {
    const missing = [...used].filter((key) => !documented.has(key)).sort();
    expect(missing).toEqual([]);
  });

  it('HOST документирован как адрес прослушивания', () => {
    const hostLine = read('.env.example')
      .split(/\r?\n/)
      .find((item) => item.trim().startsWith('HOST='));
    expect(hostLine?.trim()).toBe('HOST=127.0.0.1');
  });
});
