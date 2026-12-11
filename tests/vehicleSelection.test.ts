import { describe, expect, it } from 'vitest';
import { findPreset, paramsFromPreset } from '../src/api/presets';
import { validateParams } from '../src/core/vehicle';
import { identityFromQuery, manualParams, replaceIdentity } from '../src/state/vehicleSelection';

const leon = { brand: 'SEAT', model: 'Leon', year: 2002 };
const golf = { brand: 'Volkswagen', model: 'Golf', year: 2004 };

describe('vehicle selection', () => {
  it('a manual identity is not a source of numeric values', () => {
    const p = manualParams(identityFromQuery('Volkswagen Golf 2004'));
    expect(p).toMatchObject({ ...golf, widthM: 0, heightM: 0, massKg: 0, clearanceM: 0, availablePowerKw: 0 });
    expect(validateParams(p).errors.map((error) => error.params?.field)).toEqual(['width', 'height', 'mass', 'power']);
  });

  it('replacing one vehicle releases every vehicle-specific input and retains the trip conditions', () => {
    const original = { ...paramsFromPreset(findPreset('tesla-model-3-2021')!), ...leon, speedKmh: 95, slopeDeg: 2, airTempC: 5,
      airPressureKPa: 98, useStandardAir: false, roofBox: true, cdOverride: 0.29 };
    const next = replaceIdentity(original, golf);
    expect(next).toMatchObject({ ...golf, widthM: 0, heightM: 0, massKg: 0, clearanceM: 0, availablePowerKw: 0,
      areaMode: 'auto', frontalAreaM2: null, cd: null, cdBaseOverride: null, cdOverride: null, roofBox: false, powertrain: 'ice',
      speedKmh: 95, slopeDeg: 2, airTempC: 5, airPressureKPa: 98, useStandardAir: false });
    expect(validateParams(next).errors).not.toHaveLength(0);
  });

  it('editing spelling/case keeps the input; changing or clearing the model year does not', () => {
    const v = { ...manualParams(golf), widthM: 1.75, massKg: 1150 };
    expect(replaceIdentity(v, { brand: ' Фольксваген ', model: 'golf', year: 2004 }).massKg).toBe(1150);
    expect(replaceIdentity(v, { ...golf, year: null }).massKg).toBe(0);
    expect(replaceIdentity(v, { ...golf, year: 2005 }).massKg).toBe(0);
  });
});
