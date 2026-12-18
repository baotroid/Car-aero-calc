import { describe, expect, it } from 'vitest';
import { defaultParams } from '../src/core/vehicle';
import { decodeShareParams, encodeShareParams } from '../src/state/shareUrl';
import { findPreset, paramsFromPreset } from '../src/api/presets';

const toToken = (obj: unknown) => {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/=+$/, '');
};

describe('share link v2 (short tokens for QR/messengers)', () => {
  it('round-trips a full catalog car and is much shorter than the v1 long-key form', () => {
    const source = paramsFromPreset(findPreset('toyota-gr-yaris-xp210-2022-gb')!);
    const token = encodeShareParams(source);
    expect(token.length).toBeLessThan(320);
    expect(decodeShareParams(token)).toMatchObject({
      brand: source.brand, model: source.model, year: source.year,
      widthM: source.widthM, heightM: source.heightM, massKg: source.massKg,
      cd: source.cd, cdSource: source.cdSource, powertrain: source.powertrain,
      availablePowerKw: source.availablePowerKw, ratedPowerKw: source.ratedPowerKw,
    });
  });

  it('still decodes legacy v1 long-key links', () => {
    const base = defaultParams();
    const legacy = {
      v: 1, b: 'SEAT', m: 'León I', y: 2002, bt: 'hatchback', am: 'auto', pt: 'ice', f: 'diesel',
      widthM: 1.742, heightM: 1.439, massKg: 1248, clearanceM: 0.15,
      rollingResistance: 0.011, drivetrainEff: 0.92, engineEff: 0.34, evEff: 0.9,
      availablePowerKw: 77, speedKmh: 110, slopeDeg: 0, airTempC: 15, airPressureKPa: 101.325,
      roofBox: false, roofRack: false, openWindows: false, aeroKit: false, undertray: false, useStandardAir: true,
      cd: 0.32,
    };
    const decoded = decodeShareParams(toToken(legacy))!;
    expect(decoded).toMatchObject({ brand: 'SEAT', model: 'León I', fuel: 'diesel', cd: 0.32, cdSource: 'manufacturer' });
    expect(base.fuel).toBe('petrol');
  });

  it('rejects malformed v2 numeric fields', () => {
    expect(decodeShareParams(toToken({ v: 2, b: 'X', w: 'wide' }))).toBeNull();
    expect(decodeShareParams(toToken({ v: 3 }))).toBeNull();
  });
});
