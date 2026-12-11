import { describe, expect, it } from 'vitest';
import { airDensity } from '../src/core/air';
import { frontalAreaFromDimensions, frontalAreaFromPhoto, isTypicalArea } from '../src/core/area';
import { RHO_DEFAULT } from '../src/core/constants';

describe('плотность воздуха', () => {
  it('по умолчанию 1.225 кг/м³', () => {
    expect(airDensity()).toBe(RHO_DEFAULT);
  });

  it('формула ρ = 1000·p / (R·(T+273.15)) при 15 °C и 101.325 кПа даёт ≈1.225', () => {
    const rho = airDensity({ tempC: 15, pressureKPa: 101.325, useStandard: false });
    expect(rho).toBeCloseTo(1.2253, 3);
  });

  it('при нагреве плотность падает, при повышении давления растёт', () => {
    const base = airDensity({ tempC: 15, pressureKPa: 101.325, useStandard: false });
    const hot = airDensity({ tempC: 40, pressureKPa: 101.325, useStandard: false });
    const dense = airDensity({ tempC: 15, pressureKPa: 105, useStandard: false });
    expect(hot).toBeLessThan(base);
    expect(dense).toBeGreaterThan(base);
  });

  it('зимой воздух плотнее, чем летом (влияние на F_d)', () => {
    const winter = airDensity({ tempC: -20, pressureKPa: 101.325, useStandard: false });
    const summer = airDensity({ tempC: 30, pressureKPa: 101.325, useStandard: false });
    expect(winter / summer).toBeGreaterThan(1.15);
  });

  it('некорректные условия — ошибка', () => {
    expect(() => airDensity({ tempC: -300, pressureKPa: 100, useStandard: false })).toThrow(RangeError);
    expect(() => airDensity({ tempC: 20, pressureKPa: 0, useStandard: false })).toThrow(RangeError);
    expect(() => airDensity({ tempC: Number.NaN, pressureKPa: 100, useStandard: false })).toThrow(RangeError);
  });
});

describe('площадь миделя', () => {
  it('A = k_fill · W · H для седана', () => {
    const area = frontalAreaFromDimensions('sedan', 1.82, 1.47);
    expect(area).toBeCloseTo(0.8 * 1.82 * 1.47, 3); // 2.140
  });

  it('k_fill растёт от купе к фургону', () => {
    const w = 1.9;
    const h = 1.6;
    const sport = frontalAreaFromDimensions('sport', w, h);
    const van = frontalAreaFromDimensions('van', w, h);
    expect(van).toBeGreaterThan(sport);
  });

  it('типичные мидели попадают в разумный коридор', () => {
    expect(isTypicalArea(frontalAreaFromDimensions('sedan', 1.8, 1.45))).toBe(true);
    expect(isTypicalArea(frontalAreaFromDimensions('suv', 1.9, 1.7))).toBe(true);
    expect(isTypicalArea(0.4)).toBe(false);
    expect(isTypicalArea(9)).toBe(false);
  });

  it('некорректные габариты и k_fill — ошибка', () => {
    expect(() => frontalAreaFromDimensions('sedan', 0.5, 1.5)).toThrow(RangeError);
    expect(() => frontalAreaFromDimensions('sedan', 1.8, 9)).toThrow(RangeError);
    expect(() => frontalAreaFromDimensions('sedan', Number.NaN, 1.5)).toThrow(RangeError);
    expect(() => frontalAreaFromDimensions('sedan', 1.8, 1.5, 1.4)).toThrow(RangeError);
  });

  it('оценка по фото: масштаб по известной ширине', () => {
    // Авто шириной 1.8 м занимает 360 px; высота силуэта 290 px
    const result = frontalAreaFromPhoto({
      boxWidthPx: 360,
      boxHeightPx: 290,
      knownValueM: 1.8,
      knownAxis: 'width',
      kFill: 0.8,
    });
    expect(result.widthM).toBeCloseTo(1.8, 3);
    expect(result.heightM).toBeCloseTo(1.45, 2);
    expect(result.areaM2).toBeCloseTo(0.8 * 1.8 * 1.45, 2);
    expect(result.scaleMperPx).toBeCloseTo(0.005, 6);
  });

  it('оценка по фото: масштаб по известной высоте', () => {
    const result = frontalAreaFromPhoto({
      boxWidthPx: 400,
      boxHeightPx: 320,
      knownValueM: 1.6,
      knownAxis: 'height',
      kFill: 0.83,
    });
    expect(result.heightM).toBeCloseTo(1.6, 3);
    expect(result.widthM).toBeCloseTo(2.0, 3);
  });

  it('оценка по фото: некорректные входные данные — ошибка', () => {
    expect(() =>
      frontalAreaFromPhoto({ boxWidthPx: 0, boxHeightPx: 300, knownValueM: 1.8, knownAxis: 'width', kFill: 0.8 }),
    ).toThrow(RangeError);
    expect(() =>
      frontalAreaFromPhoto({ boxWidthPx: 360, boxHeightPx: 290, knownValueM: -1, knownAxis: 'width', kFill: 0.8 }),
    ).toThrow(RangeError);
  });
});
