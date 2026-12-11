import { describe, expect, it, vi } from 'vitest';
import { healthUrl, lanAddress, lanUrl, waitForServer } from '../scripts/wait-for-server';

const sleep = () => Promise.resolve();

describe('waitForServer', () => {
  it('opens the page only after the health endpoint answers', async () => {
    let attempts = 0;
    const openUrl = vi.fn();
    const result = await waitForServer({
      url: 'http://127.0.0.1:8787/',
      openUrl,
      sleep,
      probe: async () => ({ ok: ++attempts >= 3 }),
    });
    expect(result).toMatchObject({ ready: true, attempts: 3, opened: true });
    expect(openUrl).toHaveBeenCalledWith('http://127.0.0.1:8787/');
  });

  it('does not open a browser when the server never becomes ready', async () => {
    const openUrl = vi.fn();
    const result = await waitForServer({
      url: 'http://127.0.0.1:8787/',
      openUrl,
      sleep,
      probe: async () => ({ ok: false, reason: 'ECONNREFUSED' }),
      timeoutMs: 0,
      attempts: 4,
    });
    expect(result).toMatchObject({ ready: false, opened: false });
    expect(result.attempts).toBe(1);
    expect(openUrl).not.toHaveBeenCalled();
  });

  it('treats a failing probe as not ready instead of throwing', async () => {
    const openUrl = vi.fn();
    const result = await waitForServer({
      url: 'http://127.0.0.1:8787/',
      openUrl,
      sleep,
      probe: async () => Promise.reject(new Error('boom')),
      attempts: 2,
      timeoutMs: 0,
    });
    expect(result.ready).toBe(false);
    expect(result.opened).toBe(false);
    expect(result.lastError).toBe('boom');
    expect(openUrl).not.toHaveBeenCalled();
  });

  it('builds the health URL from the page URL, keeping host and port', () => {
    expect(healthUrl('http://192.168.1.5:8787/')).toBe('http://192.168.1.5:8787/api/health');
    expect(healthUrl('http://127.0.0.1:8787/admin?tab=1#top')).toBe('http://127.0.0.1:8787/api/health');
    expect(healthUrl('http://localhost:4173')).toBe('http://localhost:4173/api/health');
  });

  it('finds the local network address instead of loopback', () => {
    const interfaces = {
      lo: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
      eth0: [{ address: '192.168.1.5', family: 'IPv4', internal: false }],
    };
    expect(lanAddress(interfaces)).toBe('192.168.1.5');
    expect(lanAddress({ lo: interfaces.lo })).toBeNull();
    expect(lanUrl('http://127.0.0.1:8787/', '192.168.1.5')).toBe('http://192.168.1.5:8787/');
    expect(lanUrl('http://127.0.0.1:8787/', null)).toBeNull();
  });

  it('prefers a home network address over VPN, corporate and link-local ones', () => {
    const iface = (address: string) => ({ address, family: 'IPv4', internal: false });
    expect(lanAddress({ vpn: [iface('10.0.7.150')], eth: [iface('192.168.100.10')] })).toBe('192.168.100.10');
    expect(lanAddress({ vpn: [iface('10.0.7.150')], corp: [iface('172.20.5.4')] })).toBe('10.0.7.150');
    expect(lanAddress({ auto: [iface('169.254.3.3')], corp: [iface('172.20.5.4')] })).toBe('172.20.5.4');
  });
});
