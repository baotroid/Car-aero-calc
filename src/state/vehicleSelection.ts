import type { CarPreset } from '../api/presetCore';
import type { VehicleParams } from '../core/types';
import { defaultParams } from '../core/vehicle';

export type Identity = Pick<VehicleParams, 'brand' | 'model' | 'year'>;
export type VehicleOrigin =
  | { kind: 'manual' }
  | { kind: 'shared' }
  | { kind: 'catalog'; catalog: 'local' | 'server'; record: CarPreset; original: VehicleParams };

export function manualParams(identity?: Identity): VehicleParams {
  // Calculation inputs are non-nullable; zero is outside the valid range for each
  // of these fields and is displayed as empty. Keep the physics example separate.
  return {
    ...defaultParams(),
    ...(identity ?? {}),
    widthM: 0,
    heightM: 0,
    massKg: 0,
    clearanceM: 0,
    availablePowerKw: 0,
  };
}

export const normalizeVehicleName = (value: string): string =>
  value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');

export const normalizeVehicleQuery = (value: string): string => normalizeVehicleName(value)
  .replace(/\p{P}+/gu, ' ')
  .replace(/(^|\s)(?:фольксваген|фольцваген|vw)(?=\s|$)/g, '$1volkswagen')
  .replace(/(^|\s)сеат(?=\s|$)/g, '$1seat')
  .replace(/(^|\s)гольф(?=\s|$)/g, '$1golf')
  .replace(/(^|\s)леон(?=\s|$)/g, '$1leon')
  .trim().replace(/\s+/g, ' ');

export function identityChanged(previous: Identity, next: Identity): boolean {
  return normalizeVehicleQuery(previous.brand) !== normalizeVehicleQuery(next.brand) ||
    normalizeVehicleQuery(previous.model) !== normalizeVehicleQuery(next.model) || previous.year !== next.year;
}

export function replaceIdentity(previous: VehicleParams, identity: Identity): VehicleParams {
  if (!identityChanged(previous, identity)) return { ...previous, ...identity };
  return {
    ...manualParams(identity),
    // These describe the trip, not either vehicle.
    speedKmh: previous.speedKmh,
    slopeDeg: previous.slopeDeg,
    airTempC: previous.airTempC,
    airPressureKPa: previous.airPressureKPa,
    useStandardAir: previous.useStandardAir,
  };
}

export function identityFromQuery(query: string): Identity {
  const tokens = query.trim().split(/\s+/).filter(Boolean);
  const yearIndex = tokens.findIndex((value) => /^(?:19|20)\d{2}$/.test(value));
  const year = yearIndex >= 0 ? Number(tokens.splice(yearIndex, 1)[0]) : null;
  const brand = tokens.shift() ?? '';
  return { brand, model: tokens.join(' '), year };
}
