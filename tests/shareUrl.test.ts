import { describe, expect, it } from 'vitest';
import { defaultParams } from '../src/core/vehicle';
import { decodeShareParams, encodeShareParams } from '../src/state/shareUrl';

describe('share links', () => {
  it('keeps the generation and trim in old-compatible links', () => {
    const source = { ...defaultParams(), brand: 'Volkswagen', model: 'Golf IV', trim: '1.6 16V', year: 2004 };
    const actual = decodeShareParams(encodeShareParams(source));
    expect(actual).toMatchObject(source);
    expect(decodeShareParams(encodeShareParams(defaultParams()))?.trim).toBeUndefined();
  });

  it('preserves shape features, photo method and rated power without storing photos', () => {
    const source = { ...defaultParams(), geometry: { lengthM: 4.29, wheelbaseM: 2.63, windscreenDeg: 31, rearSlopeDeg: 59, anglesSource: 'photo' as const },
      ratedPowerKw: 234.9, areaMode: 'photo' as const, photoAreaMethod: 'outline' as const, frontalAreaM2: 2.04 };
    expect(decodeShareParams(encodeShareParams(source))).toMatchObject(source);
  });

  it('does not fill missing values in an incomplete link with sample car parameters', () => {
    const partial = btoa(JSON.stringify({ v: 1, b: 'VW', m: 'Golf', y: 2004 })).replace(/=+$/, '');
    expect(decodeShareParams(partial)).toBeNull();
  });
});
