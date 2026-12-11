import { describe, expect, it } from 'vitest';
import { findPreset, paramsFromPreset, presetTitle, presets, searchPresets } from '../src/api/presets';
import { computeVehicle, validateParams } from '../src/core/vehicle';
import { documentedCars, matchingDocumentedCars } from '../src/data/vehicleEvidence';
import { BODY_TYPES } from '../src/core/constants';

describe('справочник пресетов', () => {
  it('все записи корректны по типам кузова и диапазонам', () => {
    expect(presets.cars.length).toBeGreaterThan(10);
    for (const car of presets.cars) {
      expect(BODY_TYPES[car.bodyType], car.id).toBeDefined();
      expect(car.widthM).toBeGreaterThanOrEqual(1);
      expect(car.widthM).toBeLessThanOrEqual(3);
      expect(car.heightM).toBeGreaterThanOrEqual(0.8);
      expect(car.heightM).toBeLessThanOrEqual(3.5);
      expect(car.massKg).toBeGreaterThanOrEqual(200);
      expect(car.powerKw).toBeGreaterThan(0);
      if (car.cd != null) {
        expect(car.cd).toBeGreaterThanOrEqual(0.18);
        expect(car.cd).toBeLessThanOrEqual(0.75);
      }
    }
  });

  it('ids уникальны', () => {
    const ids = [...presets.cars, ...documentedCars].map((car) => car.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('пометка manufacturer без первичного документа не выдаёт C_d за паспортный', () => {
    const car = findPreset('tesla-model-3-2021')!;
    const params = paramsFromPreset(car);
    expect(params.cd).toBeNull();
    expect(params.cdSource).toBe('estimate');
    expect(params.cdBaseOverride).toBe(0.23);
    expect(params.areaMode).toBe('manual');
    expect(params.availablePowerKw).toBe(Math.round(208 * 0.94));
    const documented = paramsFromPreset({ ...car, documents: [
      { url: 'https://example.test/spec', title: 'Specification', fields: ['cd'], type: 'manufacturer' },
    ] });
    expect(documented.cd).toBe(0.23);
    expect(documented.cdSource).toBe('manufacturer');
  });

  it('оценочный C_d уходит в оценку, а не подставляется как паспорт', () => {
    const car = findPreset('hyundai-solaris-hc-2020');
    expect(car).toBeDefined();
    const params = paramsFromPreset(car!);
    expect(params.cd).toBeNull();
    expect(params.cdBaseOverride).toBe(0.3);
    expect(params.cdSource).toBe('estimate');
    expect(params.areaMode).toBe('auto');

    const result = computeVehicle(params);
    expect(result.cdSource).toBe('estimate');
    expect(result.cdEstimate).not.toBeNull();
    expect(result.cdEstimate!.base).toBe(0.3);
    expect(result.cdEstimate!.contributions.some((c) => c.id === 'clearance')).toBe(true);
  });

  it('электромобиль получает powertrain = ev', () => {
    const params = paramsFromPreset(findPreset('tesla-model-y-2022')!);
    expect(params.powertrain).toBe('ev');
  });

  it('поиск находит по марке, модели и году', () => {
    expect(searchPresets('toyota').length).toBeGreaterThan(0);
    expect(searchPresets('camry')[0].model).toContain('Camry');
    expect(searchPresets('2022').some((car) => car.year === 2022)).toBe(true);
    expect(searchPresets('несуществующаямарка')).toHaveLength(0);
  });

  it('пустой запрос возвращает начало справочника', () => {
    expect(searchPresets('', 5)).toHaveLength(5);
  });

  it('заголовок содержит марку, модель и год', () => {
    const car = presets.cars[0];
    expect(presetTitle(car)).toBe(`${car.brand} ${car.model}, ${car.year}`);
  });

  it('выбор León 2002 и Golf IV MY04 применяет разные записи; совпадающие высоты не меняются искусственно', () => {
    const [leon] = matchingDocumentedCars({ brand: 'SEAT', model: 'Leon', year: 2002 });
    const [golf] = matchingDocumentedCars({ brand: 'Volkswagen', model: 'Golf', year: 2004 });
    expect(searchPresets('Фольксваген Гольф 2004')[0]).toBe(golf);
    expect(searchPresets('SEAT Leon 2002')[0]).toBe(leon);
    expect(leon.documents?.[0].fields).not.toContain('clearanceM');
    expect(golf.documents?.[0]).toMatchObject({ type: 'secondary' });
    expect(paramsFromPreset(leon)).toMatchObject({ widthM: 1.742, heightM: 1.439, massKg: 1150, clearanceM: 0, availablePowerKw: 71, cd: 0.32 });
    expect(paramsFromPreset(golf)).toMatchObject({ widthM: 1.735, heightM: 1.439, massKg: 1151, clearanceM: 0.12, availablePowerKw: 69, cd: null });
    expect(matchingDocumentedCars({ brand: 'Volkswagen', model: 'Golf V', year: 2004 })).toEqual([]);
  });

  it('заводская мощность, топливо и поколение отделяют GR, Golf R и другие версии', () => {
    const [gr] = searchPresets('Toyota GR Yaris 2022', 8, { kind: 'petrol', ratedPowerKw: 192 });
    const [golf] = searchPresets('Volkswagen Golf R Mk8 2022', 8, { kind: 'petrol', ratedPowerKw: 235 });
    expect(gr?.id).toBe('toyota-gr-yaris-xp210-2022-gb');
    expect(golf?.id).toBe('vw-golf-r-mk8-my22-us');
    expect(paramsFromPreset(gr)).toMatchObject({ ratedPowerKw: 192, cd: .352, geometry: { lengthM: 3.995 } });
    expect(paramsFromPreset(golf)).toMatchObject({ ratedPowerKw: 234.9, cd: .33, geometry: { lengthM: 4.29 } });
    expect(searchPresets('Toyota GR Yaris 2022', 8, { kind: 'diesel' })).toHaveLength(0);
    expect(searchPresets('Volkswagen Golf R Mk8 2022', 8, { ratedPowerKw: 180 })).toHaveLength(0);
  });

  it('записи с известной массой дают корректный расчёт; неизвестная масса остаётся пустой', () => {
    for (const car of [...presets.cars, ...documentedCars]) {
      const params = paramsFromPreset(car);
      if (car.massKg === 0) {
        expect(validateParams(params).errors.map((e) => e.params?.field), car.id).toEqual(['mass']);
        continue;
      }
      const result = computeVehicle(params);
      expect(result.cd).toBeGreaterThan(0.15);
      expect(result.forces.dragN).toBeGreaterThan(0);
      expect(Number.isFinite(result.consumption.iceL100 ?? result.consumption.evKwh100)).toBe(true);
    }
  });
});
