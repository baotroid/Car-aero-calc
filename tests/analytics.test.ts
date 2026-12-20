import { afterEach, describe, expect, it, vi } from 'vitest';
import { ANALYTICS_SITE, trackCalculation } from '../src/state/analytics';

describe('GoatCounter analytics event', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('points to the configured GoatCounter site', () => {
    expect(ANALYTICS_SITE).toBe('https://baotroid.goatcounter.com');
  });

  it('sends the calculation event when the counter script is loaded', () => {
    const count = vi.fn();
    vi.stubGlobal('window', { goatcounter: { count } });
    trackCalculation();
    expect(count).toHaveBeenCalledWith({ path: 'calculation', title: 'Расчёт выполнен', event: true });
  });

  it('never throws without the counter or outside a browser', () => {
    vi.stubGlobal('window', {});
    expect(() => trackCalculation()).not.toThrow();
    vi.unstubAllGlobals();
    expect(() => trackCalculation()).not.toThrow();
  });
});
