import { describe, expect, it } from 'vitest';
import { BODY_TYPES, CD_MAX, CD_MIN } from '../src/core/constants';
import { cdFormula, estimateCd } from '../src/core/cd';

describe('оценка C_d', () => {
  it('без поправок возвращает базовое значение типа кузова', () => {
    const result = estimateCd({ bodyType: 'sedan' });
    expect(result.base).toBe(0.31);
    expect(result.deltaSum).toBe(0);
    expect(result.cd).toBe(0.31);
    expect(result.clamped).toBe(false);
  });

  it('все базовые значения лежат внутри физического коридора', () => {
    for (const body of Object.values(BODY_TYPES)) {
      const result = estimateCd({ bodyType: body.id });
      expect(result.cd).toBeGreaterThanOrEqual(CD_MIN);
      expect(result.cd).toBeLessThanOrEqual(CD_MAX);
      expect(body.cdBase).toBeGreaterThanOrEqual(body.cdMin);
      expect(body.cdBase).toBeLessThanOrEqual(body.cdMax);
      expect(body.kFill).toBeGreaterThanOrEqual(0.78);
      expect(body.kFill).toBeLessThanOrEqual(0.85);
    }
  });

  it('складывает поправки (бокс на крыше, окна, обвес)', () => {
    const result = estimateCd({ bodyType: 'sedan', roofBox: true, openWindows: true, aeroKit: true });
    // 0.31 + 0.038 + 0.012 − 0.014
    expect(result.deltaSum).toBeCloseTo(0.036, 3);
    expect(result.cd).toBeCloseTo(0.346, 3);
    expect(result.contributions).toHaveLength(3);
  });

  it('поправка по клиренсу считается относительно эталона типа кузова', () => {
    const low = estimateCd({ bodyType: 'suv', clearanceM: 0.19 });
    expect(low.deltaSum).toBe(0);
    const high = estimateCd({ bodyType: 'suv', clearanceM: 0.29 });
    expect(high.deltaSum).toBeCloseTo(0.012, 3);
    const lower = estimateCd({ bodyType: 'suv', clearanceM: 0.14 });
    expect(lower.deltaSum).toBeLessThan(0);
  });

  it('ограничивает клиренсовую поправку сверху и снизу', () => {
    const huge = estimateCd({ bodyType: 'sedan', clearanceM: 0.6 });
    expect(huge.deltaSum).toBe(0.035);
    const tiny = estimateCd({ bodyType: 'sedan', clearanceM: 0.02 });
    expect(tiny.deltaSum).toBe(-0.012);
  });

  it('сценарные поправки по углам и заполнению силуэта: положе стойка/скат — меньше C_d', () => {
    const base = estimateCd({ bodyType: 'hatchback' });
    expect(base.cd).toBeCloseTo(0.32, 3);
    const raked = estimateCd({
      bodyType: 'hatchback',
      windscreen: { deg: 25.6, refDeg: 34 },
      rearSlope: { deg: 38, refDeg: 55 },
    });
    expect(raked.cd).toBeLessThan(base.cd);
    expect(raked.contributions.find((c) => c.id === 'windscreen')?.delta).toBeCloseTo(-0.005, 3);
    expect(raked.contributions.find((c) => c.id === 'rearSlope')?.delta).toBeCloseTo(-0.014, 3);
    const steeper = estimateCd({ bodyType: 'hatchback', rearSlope: { deg: 70, refDeg: 55 } });
    expect(steeper.cd).toBeGreaterThan(base.cd);
    // Ограничения сверху и снизу.
    expect(estimateCd({ bodyType: 'sedan', windscreen: { deg: 90, refDeg: 30 } }).deltaSum).toBe(0.02);
    expect(estimateCd({ bodyType: 'sedan', rearSlope: { deg: 1, refDeg: 60 } }).deltaSum).toBe(-0.03);
  });

  it('заполнение силуэта из фото сдвигает оценку относительно k_fill кузова', () => {
    const lean = estimateCd({ bodyType: 'hatchback', fill: { ratio: 0.78, ref: 0.81 } });
    const blunt = estimateCd({ bodyType: 'hatchback', fill: { ratio: 0.84, ref: 0.81 } });
    expect(lean.cd).toBeLessThan(0.32);
    expect(blunt.cd).toBeGreaterThan(0.32);
    expect(estimateCd({ bodyType: 'hatchback', fill: { ratio: 0.81, ref: 0.81 } }).contributions).toHaveLength(0);
  });

  it('ограничивает итоговый C_d коридором 0.18…0.75', () => {
    const low = estimateCd({ bodyType: 'liftback', baseOverride: 0.19, aeroKit: true, undertray: true });
    expect(low.raw).toBeLessThan(CD_MIN);
    expect(low.cd).toBe(CD_MIN);
    expect(low.clamped).toBe(true);

    const high = estimateCd({
      bodyType: 'van',
      baseOverride: 0.74,
      roofBox: true,
      roofRack: true,
      openWindows: true,
    });
    expect(high.raw).toBeGreaterThan(CD_MAX);
    expect(high.cd).toBe(CD_MAX);
    expect(high.clamped).toBe(true);
  });

  it('паспортное значение не меняется поправками (поправки только в оценке)', () => {
    const a = estimateCd({ bodyType: 'sedan' });
    const b = estimateCd({ bodyType: 'sedan', roofBox: true });
    expect(b.base).toBe(a.base);
    expect(b.cd).toBeGreaterThan(a.cd);
  });

  it('неизвестный тип кузова — ошибка', () => {
    // @ts-expect-error проверяем защиту от некорректного значения
    expect(() => estimateCd({ bodyType: 'spaceship' })).toThrow(RangeError);
  });

  it('некорректный базовый C_d — ошибка', () => {
    expect(() => estimateCd({ bodyType: 'sedan', baseOverride: 0 })).toThrow(RangeError);
    expect(() => estimateCd({ bodyType: 'sedan', baseOverride: Number.NaN })).toThrow(RangeError);
  });

  it('формула для интерфейса содержит итоговое значение и ограничение', () => {
    const estimate = estimateCd({ bodyType: 'suv', roofBox: true });
    const formula = cdFormula(estimate);
    expect(formula).toBe('C_d = 0.370 + 0.038 = 0.408');
    expect(formula).not.toContain('0.18…0.75');

    expect(cdFormula(estimateCd({ bodyType: 'sedan' }))).toBe('C_d = 0.310 = 0.310');

    const clamped = estimateCd({ bodyType: 'van', baseOverride: 0.74, roofBox: true });
    expect(cdFormula(clamped)).toContain('→ 0.18…0.75');
  });
});
