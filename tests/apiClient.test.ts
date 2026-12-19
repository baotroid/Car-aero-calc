import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '../src/api/client';

const stubFetch = (body: string, status = 200) => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status, headers: { 'Content-Type': 'text/html' } })));
};

describe('API health check on static hosting', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('accepts the real JSON health response', async () => {
    stubFetch(JSON.stringify({ status: 'ok', service: 'caraero', time: '2026-12-15T00:00:00.000Z' }));
    await expect(api.health()).resolves.toMatchObject({ status: 'ok' });
  });

  it('rejects a 200 HTML page returned by SPA fallback instead of JSON', async () => {
    // Cloudflare Pages `_redirects` и похожие fallback отдают index.html на /api/health.
    stubFetch('<!doctype html><html><body>CarAero</body></html>');
    await expect(api.health()).rejects.toBeInstanceOf(ApiError);
  });

  it('rejects JSON without status "ok" and non-2xx responses', async () => {
    stubFetch(JSON.stringify({ error: 'not found' }), 404);
    await expect(api.health()).rejects.toBeInstanceOf(ApiError);
    stubFetch(JSON.stringify({ service: 'caraero' }));
    await expect(api.health()).rejects.toBeInstanceOf(ApiError);
  });
});
