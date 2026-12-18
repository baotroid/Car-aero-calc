import { describe, expect, it } from 'vitest';
import { buildBodySilhouette, defaultSilhouetteAngles } from '../src/core/bodySilhouette';
import { BODY_TYPE_LIST } from '../src/core/constants';

describe('body silhouette by real L/H (T6.2)', () => {
  it('stretches width with length/height ratio', () => {
    const sedan = buildBodySilhouette({ bodyType: 'sedan', lengthM: 4.8, heightM: 1.45 });
    const van = buildBodySilhouette({ bodyType: 'van', lengthM: 5.0, heightM: 2.0 });
    expect(sedan.viewWidth).toBeGreaterThan(van.viewWidth);
    expect(sedan.viewHeight).toBe(100);
  });

  it('windscreen top is rearward of its base; shallower angle moves it further back', () => {
    const shallow = buildBodySilhouette({ bodyType: 'sedan', lengthM: 4.8, heightM: 1.45, windscreenDeg: 25 });
    const steep = buildBodySilhouette({ bodyType: 'sedan', lengthM: 4.8, heightM: 1.45, windscreenDeg: 50 });
    // Передок слева: верхняя точка стойки должна быть позади основания (больше x),
    // а пологая стойка уводит её ещё дальше к корме.
    expect(shallow.windscreen.x2).toBeGreaterThan(shallow.windscreen.x1);
    expect(steep.windscreen.x2).toBeGreaterThan(steep.windscreen.x1);
    expect(shallow.windscreen.x2).toBeGreaterThan(steep.windscreen.x2);
    expect(shallow.windscreenDeg).toBe(25);
  });

  it('modern low nose: bonnet edge sits below the cowl and the bumper protrudes below it', () => {
    for (const bodyType of ['sedan', 'suv', 'hatchback', 'van'] as const) {
      const s = buildBodySilhouette({ bodyType, lengthM: 4.5, heightM: 1.6 });
      const minX = Math.min(...s.points.map((p) => p.x));
      const frontmost = s.points.find((p) => p.x === minX)!;
      // Самая передняя точка — бампер, ниже кромки капота.
      const cowl = s.points.find((p) => Math.abs(p.x - s.windscreen.x1) < 0.01 && Math.abs(p.y - s.windscreen.y1) < 0.01)!;
      expect(frontmost.y).toBeGreaterThan(cowl.y);
      // Капот поднимается к основанию стекла монотонно: все точки передка
      // (от носа до основания стекла) лежат ниже кромки стекла (y больше).
      const cowlIndex = s.points.findIndex((p) => Math.abs(p.x - cowl.x) < 0.01 && Math.abs(p.y - cowl.y) < 0.01);
      expect(cowlIndex).toBeGreaterThan(0);
      for (const p of s.points.slice(0, cowlIndex)) expect(p.y).toBeGreaterThan(cowl.y);
    }
  });

  it('contour has a shaped nose and wheel-arch cutouts above the wheels', () => {
    const s = buildBodySilhouette({ bodyType: 'sedan', lengthM: 4.8, heightM: 1.45 });
    expect(s.points.length).toBeGreaterThanOrEqual(18);
    for (const w of s.wheels) {
      const archTop = s.points.find((p) => Math.abs(p.x - w.x) < 0.01 && p.y < w.y);
      expect(archTop, `arch over wheel at ${w.x}`).toBeTruthy();
    }
  });

  it('shallower rear slope extends the rear deck point backwards', () => {
    const shallow = buildBodySilhouette({ bodyType: 'sedan', lengthM: 4.8, heightM: 1.45, rearSlopeDeg: 20 });
    const steep = buildBodySilhouette({ bodyType: 'sedan', lengthM: 4.8, heightM: 1.45, rearSlopeDeg: 60 });
    expect(shallow.rearSlope.x2).toBeGreaterThan(steep.rearSlope.x2);
  });

  it('produces a bounded contour and two wheels for every body type, with template defaults', () => {
    for (const body of BODY_TYPE_LIST) {
      const s = buildBodySilhouette({ bodyType: body.id, heightM: 1.6 });
      expect(s.points.length).toBeGreaterThanOrEqual(8);
      expect(s.wheels).toHaveLength(2);
      expect(s.wheels[1].x).toBeGreaterThan(s.wheels[0].x);
      for (const p of s.points) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(s.viewWidth);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(100);
      }
      const d = defaultSilhouetteAngles(body.id);
      expect(s.windscreenDeg).toBe(d.windscreenDeg);
      expect(s.rearSlopeDeg).toBe(d.rearSlopeDeg);
    }
  });

  it('wheelbase from params positions the wheels', () => {
    const a = buildBodySilhouette({ bodyType: 'suv', lengthM: 4.7, heightM: 1.7, wheelbaseM: 2.7 });
    const b = buildBodySilhouette({ bodyType: 'suv', lengthM: 4.7, heightM: 1.7, wheelbaseM: 2.4 });
    expect(a.wheels[1].x - a.wheels[0].x).toBeGreaterThan(b.wheels[1].x - b.wheels[0].x);
  });
});
