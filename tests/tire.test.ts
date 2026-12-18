import { describe, expect, it } from 'vitest';
import { formatTireSize, parseTireSize } from '../src/core/tire';
import { scaleMeasuredBySpanPx } from '../src/core/frontSilhouette';

describe('tire size → wheel diameter (T6.3)', () => {
  it('parses 225/55 R17: D = 17*25.4 + 2*225*0.55 = 679.3 mm', () => {
    const t = parseTireSize('225/55 R17')!;
    expect(t).toMatchObject({ widthMm: 225, profilePct: 55, rimIn: 17 });
    expect(t.diameterM).toBeCloseTo(0.6793, 4);
    expect(formatTireSize(t)).toBe('225/55 R17');
  });

  it('accepts spaces, ZR and comma decimal rim', () => {
    expect(parseTireSize('205 / 55 ZR16')?.diameterM).toBeCloseTo(0.6319, 4);
    expect(parseTireSize('195/65 R15')?.diameterM).toBeCloseTo(0.6345, 4);
  });

  it('rejects malformed or out-of-range sizes', () => {
    for (const bad of ['', '225/55', 'abc', '225/55 R9', '999/55 R17', '225/10 R17', undefined, null]) {
      expect(parseTireSize(bad as string)).toBeNull();
    }
  });

  it('scales a measured silhouette by a marked span (tire diameter on the photo)', () => {
    const r = scaleMeasuredBySpanPx({ widthPx: 1000, heightPx: 500, areaPx2: 400000 }, 250, 0.6793)!;
    expect(r.scaleMperPx).toBeCloseTo(0.6793 / 250, 8);
    expect(r.widthM).toBeCloseTo(2.7172, 4);
    expect(r.heightM).toBeCloseTo(1.3586, 4);
    expect(r.areaM2).toBeCloseTo(400000 * (0.6793 / 250) ** 2, 6);
    expect(scaleMeasuredBySpanPx({ widthPx: 10, heightPx: 10 }, 0, 0.6)).toBeNull();
    expect(scaleMeasuredBySpanPx({ widthPx: 10, heightPx: 10 }, 10, 0)).toBeNull();
  });
});
