import { describe, expect, it } from 'vitest';
import { matchesEngine, searchPresets } from '../src/api/presets';
import { computeVehicle, defaultParams, validateParams } from '../src/core/vehicle';
import { decodeShareParams, encodeShareParams } from '../src/state/shareUrl';

const hybridCar = { powertrain: 'hybrid', fuel: 'petrol', powerKw: 90 } as const;

describe('гибридная силовая установка', () => {
  it('фильтр «Гибрид» не совпадает с обычным ДВС и с электромобилем', () => {
    expect(matchesEngine(hybridCar, { kind: 'hybrid' })).toBe(true);
    expect(matchesEngine(hybridCar, { kind: 'petrol' })).toBe(false);
    expect(matchesEngine({ powertrain: 'ice', fuel: 'petrol', powerKw: 90 }, { kind: 'hybrid' })).toBe(false);
    expect(matchesEngine({ powertrain: 'ev', fuel: 'petrol', powerKw: 90 }, { kind: 'hybrid' })).toBe(false);
    expect(matchesEngine(hybridCar, { kind: 'hybrid', ratedPowerKw: 90 })).toBe(true);
    expect(matchesEngine(hybridCar, { kind: 'hybrid', ratedPowerKw: 120 })).toBe(false);
  });

  it('в справочнике есть документированный гибрид, который находится фильтром', () => {
    const found = searchPresets('Toyota Prius', 8, { kind: 'hybrid' });
    expect(found.some((car) => car.id === 'toyota-prius-xw50-2016-eu' && car.powertrain === 'hybrid')).toBe(true);
    expect(searchPresets('Toyota Prius', 8, { kind: 'ev' })).toEqual([]);
  });

  it('гибрид считается как автомобиль на топливе: расход в л/100 км, а не кВт·ч/100 км', () => {
    const params = { ...defaultParams(), powertrain: 'hybrid' as const, fuel: 'petrol' as const };
    expect(validateParams(params).errors).toEqual([]);
    const result = computeVehicle(params);
    expect(result.consumption.iceL100).not.toBeNull();
    expect(result.consumption.evKwh100).toBeNull();
    expect(result.consumption.iceL100).toBeGreaterThan(0);
  });

  it('ссылка сохраняет гибридный тип привода', () => {
    const params = { ...defaultParams(), powertrain: 'hybrid' as const };
    expect(decodeShareParams(encodeShareParams(params))?.powertrain).toBe('hybrid');
  });
});
