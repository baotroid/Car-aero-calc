import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { pathToFileURL } from 'node:url';

/**
 * Открывает страницу только после того, как сервер ответил на /api/health.
 * Раньше лаунчер открывал браузер до готовности сервера, и пользователь видел ошибку.
 */

export interface ProbeResult {
  ok: boolean;
  reason?: string;
}

export interface WaitOptions {
  /** Адрес страницы, которую нужно открыть. */
  url: string;
  /** Чем открывать страницу; по умолчанию — браузер системы. */
  openUrl?: (url: string) => void;
  /** Проверка готовности; по умолчанию — GET /api/health. */
  probe?: (healthUrl: string) => Promise<ProbeResult>;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  attempts?: number;
  timeoutMs?: number;
  intervalMs?: number;
}

export interface WaitResult {
  ready: boolean;
  attempts: number;
  opened: boolean;
  lastError?: string;
}

export const HEALTH_PATH = '/api/health';

export function healthUrl(pageUrl: string): string {
  return new URL(HEALTH_PATH, pageUrl).toString();
}

export interface AddressInfo {
  address: string;
  family: string;
  internal: boolean;
}

/** Первый адрес машины в локальной сети; null, если интерфейсов нет.
 *  Предпочитает домашние диапазоны: VPN- и служебные интерфейсы не годятся для телефона. */
export function lanAddress(
  interfaces: Record<string, readonly AddressInfo[] | undefined> = networkInterfaces(),
): string | null {
  const candidates: string[] = [];
  for (const list of Object.values(interfaces)) {
    for (const item of list ?? []) {
      if (item.family !== 'IPv4' || item.internal) continue;
      if (item.address.startsWith('169.254.')) continue;
      candidates.push(item.address);
    }
  }
  const score = (address: string) => {
    if (address.startsWith('192.168.')) return 0;
    if (/^10\./.test(address)) return 1;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) return 2;
    return 3;
  };
  return candidates.sort((a, b) => score(a) - score(b))[0] ?? null;
}

export function lanUrl(pageUrl: string, address: string | null): string | null {
  if (!address) return null;
  const url = new URL(pageUrl);
  url.hostname = address;
  return url.toString();
}

async function defaultProbe(health: string): Promise<ProbeResult> {
  try {
    const response = await fetch(health, { signal: AbortSignal.timeout(1500) });
    if (!response.ok) return { ok: false, reason: `HTTP ${response.status}` };
    const body = await response.json().catch(() => null) as { service?: string } | null;
    if (body?.service !== 'caraero') return { ok: false, reason: 'на порту отвечает другой сервис' };
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

export function openInBrowser(url: string): void {
  const [command, args] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
      : process.platform === 'darwin' ? ['open', [url]]
        : ['xdg-open', [url]];
  const child = spawn(command, args, { detached: true, stdio: 'ignore' });
  child.unref();
}

export async function waitForServer(options: WaitOptions): Promise<WaitResult> {
  const {
    url,
    openUrl = openInBrowser,
    probe = defaultProbe,
    sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
    now = Date.now,
    attempts = 240,
    timeoutMs = 90_000,
    intervalMs = 250,
  } = options;
  const health = healthUrl(url);
  const started = now();
  let made = 0;
  let lastError: string | undefined;

  while (made < attempts) {
    made++;
    try {
      const result = await probe(health);
      if (result.ok) {
        openUrl(url);
        return { ready: true, attempts: made, opened: true };
      }
      lastError = result.reason;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    if (now() - started >= timeoutMs) break;
    await sleep(intervalMs);
  }
  return { ready: false, attempts: made, opened: false, ...(lastError ? { lastError } : {}) };
}

async function main(argv: string[]): Promise<void> {
  const lan = argv.includes('--lan');
  const url = argv.find((arg) => !arg.startsWith('--')) ?? 'http://127.0.0.1:8787/';
  const target = lan ? lanUrl(url, lanAddress()) ?? url : url;
  const result = await waitForServer({ url: target });
  if (!result.ready) {
    console.error(`Сервер не ответил на ${healthUrl(target)} за отведённое время (попыток: ${result.attempts}).`);
    if (result.lastError) console.error(`  последняя ошибка: ${result.lastError}`);
    process.exitCode = 1;
    return;
  }
  console.log(`CarAero открыт: ${target}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
