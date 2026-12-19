import { describe, expect, it } from 'vitest';
import { HP_PER_KW, hpToKw, kwToHp, metersFromInput } from '../src/core/format';
import { findPreset, paramsFromPreset } from '../src/api/presets';
import { computeVehicle, validateParams } from '../src/core/vehicle';

describe('power input in metric horsepower (л.с.)', () => {
  it('converts kW <-> metric hp with the 1.35962 factor', () => {
    expect(HP_PER_KW).toBe(1.35962);
    expect(kwToHp(110)).toBeCloseTo(149.5582, 3);
    expect(hpToKw(150)).toBeCloseTo(110.3249, 3);
    expect(kwToHp(hpToKw(150))).toBeCloseTo(150, 8);
    expect(hpToKw(null)).toBeNull();
    expect(kwToHp(NaN)).toBeNull();
  });

  it('treats millimetre dimensions from spec sheets as metres (4150 → 4.15, 2070 → 2.07)', () => {
    expect(metersFromInput(4150)).toBe(4.15);
    expect(metersFromInput(2070)).toBe(2.07);
    expect(metersFromInput(4.15)).toBe(4.15);
    expect(metersFromInput(1.77)).toBe(1.77);
    expect(metersFromInput(1570)).toBe(1.57);
    expect(metersFromInput(0)).toBe(0);
  });

  it('150 л.с. entered for rated power produces the same calculation as 110.3 kW', () => {
    const car = findPreset('geely-coolray-sx11-2021')!;
    const base = { ...paramsFromPreset(car), ratedPowerKw: hpToKw(150)! };
    const kwTyped = { ...paramsFromPreset(car), ratedPowerKw: 110.32 };
    expect(validateParams(base).errors).toEqual([]);
    expect(computeVehicle(base).cd).toBeCloseTo(computeVehicle(kwTyped).cd, 6);
    expect(computeVehicle(base).forces.dragN).toBeCloseTo(computeVehicle(kwTyped).forces.dragN, 6);
  });
});
