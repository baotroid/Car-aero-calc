import { describe, expect, it } from 'vitest';
import { MAX_OUTLINE_POINTS, measureFrontSilhouette, scaleFrontSilhouette } from '../src/core/frontSilhouette';

const points = (...coordinates: [number, number][]) => coordinates.map(([x, y]) => ({ x, y }));
const concave = points([0, 0], [200, 0], [200, 150], [100, 150], [100, 100], [0, 100]);

function concaveGeometry() {
  const geometry = measureFrontSilhouette(concave, 800, 600);
  if (!geometry.ok) throw new Error(`Unexpected invalid outline: ${geometry.reason}`);
  return geometry;
}

describe('front silhouette from an ordered polygon', () => {
  it('uses the concave polygon area rather than the bounding box, in either winding', () => {
    const expected = { ok: true, widthPx: 200, heightPx: 150, areaPx2: 25_000 };
    expect(concaveGeometry()).toEqual(expected);
    expect(measureFrontSilhouette([...concave].reverse(), 800, 600)).toEqual(expected);
  });

  it('calibrates length and square area by either full span', () => {
    const geometry = concaveGeometry();
    const byWidth = scaleFrontSilhouette(geometry, 'width', 2);
    expect(byWidth).toEqual({ widthM: 2, heightM: 1.5, areaM2: 2.5 });
    expect(scaleFrontSilhouette(geometry, 'height', 1.5)).toEqual(byWidth);
    expect(scaleFrontSilhouette(geometry, 'height', 1.8)?.areaM2).toBeCloseTo(3.6);
    for (const known of [0, -1, NaN, Infinity]) expect(scaleFrontSilhouette(geometry, 'width', known)).toBeNull();
  });

  it('is invariant to image resolution when the same contour is above the size thresholds', () => {
    const larger = measureFrontSilhouette(concave.map(({ x, y }) => ({ x: x * 4, y: y * 4 })), 3200, 2400);
    expect(larger.ok && scaleFrontSilhouette(larger, 'width', 2)).toEqual(scaleFrontSilhouette(concaveGeometry(), 'width', 2));
  });

  it.each([
    ['bow tie', points([0, 0], [200, 140], [0, 140], [200, 0])],
    ['crossing on the closing edge', points([0, 0], [200, 0], [0, 200], [200, 200])],
    ['non-adjacent contact', points([0, 0], [200, 0], [200, 100], [100, 0], [0, 100])],
    ['adjacent edges doubling back', points([0, 0], [200, 0], [100, 0], [100, 100], [0, 100])],
    ['non-adjacent overlapping edges', points([0, 0], [200, 0], [200, 100], [160, 0], [60, 0], [0, 100])],
  ] as const)('rejects %s', (_, ring) => {
    expect(measureFrontSilhouette(ring, 800, 600)).toEqual({ ok: false, reason: 'intersection' });
  });

  it('accepts straight sides made from multiple sequential segments', () => {
    expect(measureFrontSilhouette(points([0, 0], [100, 0], [200, 0], [200, 100], [0, 100]), 800, 600))
      .toEqual({ ok: true, widthPx: 200, heightPx: 100, areaPx2: 20_000 });
  });

  it('rejects too few points, excess points and tiny contours in absolute and relative terms', () => {
    expect(measureFrontSilhouette(concave.slice(0, 2), 800, 600)).toEqual({ ok: false, reason: 'tooFew' });
    expect(measureFrontSilhouette(Array(MAX_OUTLINE_POINTS + 1).fill(concave[0]), 800, 600))
      .toEqual({ ok: false, reason: 'tooMany' });
    expect(measureFrontSilhouette(points([1, 1], [6, 1], [6, 6], [1, 6]), 100, 100))
      .toEqual({ ok: false, reason: 'small' });
    expect(measureFrontSilhouette(concave, 12_000, 9000)).toEqual({ ok: false, reason: 'small' });
  });

  it('rejects repeated, out-of-bounds, non-finite, collinear, and near-zero-area contours', () => {
    const invalid = [
      [concave[0], ...concave], [...concave, concave[0]], [...concave, { x: 900, y: 1 }],
      [...concave, { x: NaN, y: 1 }], points([0, 0], [50, 0], [100, 0]),
      points([0, 0], [200, 100], [200, 104], [0, 4]),
    ];
    for (const ring of invalid) expect(measureFrontSilhouette(ring, 800, 600).ok).toBe(false);
  });
});
