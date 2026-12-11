import { describe, expect, it } from 'vitest';
import { isSideGeometrySegmentMeasurable, measureSideGeometry } from '../src/core/sideGeometry';

const size = { width: 1200, height: 600 };
const points = [
  { x: 200, y: 380 }, { x: 1000, y: 380 },
  { x: 300, y: 250 }, { x: 450, y: 100 },
  { x: 750, y: 100 }, { x: 950, y: 100 + 200 / Math.sqrt(3) },
];

function expectReferenceAngles(markers: typeof points, imageSize = size) {
  const actual = measureSideGeometry(markers, imageSize);
  expect(actual?.windscreenDeg).toBeCloseTo(45, 10);
  expect(actual?.rearSlopeDeg).toBeCloseTo(30, 10);
}

// Deliberately use a landscape frame so calculations cannot use fractions of
// width and height as though they shared the same pixel scale.
describe('measureSideGeometry', () => {
  it('measures a 45° windscreen and a 30° rear slope against the reference', () => {
    expectReferenceAngles(points);
  });

  it('is independent of endpoint order and which way the car faces', () => {
    const reversed = [points[1], points[0], points[3], points[2], points[5], points[4]];
    expectReferenceAngles(reversed);
    expectReferenceAngles(reversed.map(({ x, y }) => ({ x: size.width - x, y })));
  });

  it('compensates in-plane camera roll and ignores uniform downscaling', () => {
    const radians = 0.18;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const transformed = points.map(({ x, y }) => ({
      x: (x * cos - y * sin + 60) / 2,
      y: (x * sin + y * cos) / 2,
    }));
    expectReferenceAngles(transformed, { width: size.width / 2, height: size.height / 2 });
  });

  it('accepts horizontal and vertical lines with values of 0° and 90°', () => {
    const axes = [...points.slice(0, 2), { x: 400, y: 0 }, { x: 600, y: 0 }, { x: 920, y: 600 }, { x: 920, y: 400 }];
    expect(measureSideGeometry(axes, size)).toEqual({ windscreenDeg: 0, rearSlopeDeg: 90 });
  });

  it('rejects missing points and short or coincident segments in any pair', () => {
    expect(measureSideGeometry(points.slice(0, 5), size)).toBeNull();
    for (const index of [0, 2, 4]) {
      const invalid = [...points];
      invalid[index + 1] = invalid[index];
      expect(measureSideGeometry(invalid, size)).toBeNull();
    }
    expect(isSideGeometrySegmentMeasurable({ x: 0, y: 0 }, { x: 5.99, y: 0 }, size)).toBe(false);
    expect(isSideGeometrySegmentMeasurable({ x: 0, y: 0 }, { x: 6, y: 0 }, size)).toBe(true);
  });

  it('rejects non-finite/out-of-frame coordinates and invalid image dimensions', () => {
    for (const x of [-1, 1201, NaN, Infinity]) {
      expect(measureSideGeometry([{ x, y: 200 }, ...points.slice(1)], size)).toBeNull();
    }
    expect(measureSideGeometry(points, { width: 0, height: 600 })).toBeNull();
    expect(measureSideGeometry(points, { width: 1200, height: Infinity })).toBeNull();
  });
});
