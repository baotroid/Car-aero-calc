import type { BodyTypeId, FuelId, PowertrainId } from '../core/constants';
import type { VehicleParams } from '../core/types';
import { T_STANDARD_C, P_STANDARD_KPA } from '../core/constants';
import presetData from '../data/presets.json';
import { documentedCars, type VehicleDocument } from '../data/vehicleEvidence';
import { normalizeVehicleQuery } from '../state/vehicleSelection';

export interface CarPreset {
  id: string;
  brand: string;
  model: string;
  year: number;
  bodyType: BodyTypeId;
  cd: number | null;
  cdSource: 'manufacturer' | 'estimate';
  frontalAreaM2: number | null;
  widthM: number;
  heightM: number;
  lengthM?: number;
  wheelbaseM?: number;
  massKg: number;
  massRangeKg?: readonly [number, number];
  clearanceM: number;
  powertrain: PowertrainId;
  fuel: FuelId;
  /** Заявленная мощность двигателя/мотора, кВт */
  powerKw: number;
  drivetrainEff: number;
  engineEff: number;
  evEff: number;
  verified: boolean;
  /** Необязательное фото (только https, санитизируется на сервере) */
  imageUrl?: string | null;
  trim?: string;
  modelAliases?: string[];
  documents?: VehicleDocument[];
}

export interface PresetDataset {
  meta: { version: string; updatedAt: string; notice: string };
  cars: CarPreset[];
}

export const presets = presetData as PresetDataset;

export const catalogCount = presets.cars.length + documentedCars.length;

export function presetTitle(p: Pick<CarPreset, 'brand' | 'model' | 'year' | 'trim'>): string {
  return `${p.brand} ${p.model}${p.trim ? ` ${p.trim}` : ''}, ${p.year}`;
}

export interface EngineFilter {
  kind?: FuelId | 'ev' | 'hybrid';
  ratedPowerKw?: number;
}

export function matchesEngine(car: Pick<CarPreset, 'powertrain' | 'fuel' | 'powerKw'>, filter: EngineFilter = {}): boolean {
  const kind = car.powertrain === 'ev' ? 'ev' : car.powertrain === 'hybrid' ? 'hybrid' : car.fuel;
  if (filter.kind && kind !== filter.kind) return false;
  return filter.ratedPowerKw == null || Math.abs(car.powerKw - filter.ratedPowerKw) <= 1;
}

/** Поиск версий по тексту и заявленной мощности двигателя, не по мощности на колёсах. */
export function searchPresets(query: string, limit = 8, engine: EngineFilter = {}): CarPreset[] {
  const q = normalizeVehicleQuery(query);
  if (!q && !engine.kind && engine.ratedPowerKw == null) return presets.cars.slice(0, limit);
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = [...documentedCars, ...presets.cars]
    .filter((car) => matchesEngine(car, engine))
    .map((car) => {
      const haystack = normalizeVehicleQuery(`${car.brand} ${car.model} ${car.trim ?? ''} ${car.modelAliases?.join(' ') ?? ''} ${car.year} ${car.bodyType}`);
      const words = haystack.split(' ');
      if (!tokens.every((t) => t.length === 1 || /^\d{4}$/.test(t) ? words.includes(t) : words.some((word) => word.startsWith(t)))) return null;
      const brandMatch = tokens[0] && car.brand.toLowerCase().startsWith(tokens[0]) ? 2 : 0;
      return { car, score: brandMatch + (car.model.toLowerCase().includes(q) ? 1 : 0) };
    })
    .filter((x): x is { car: CarPreset; score: number } => x !== null)
    .sort((a, b) => b.score - a.score || a.car.brand.localeCompare(b.car.brand));
  return scored.slice(0, limit).map((x) => x.car);
}

export function findPreset(id: string): CarPreset | undefined {
  return documentedCars.find((c) => c.id === id) ?? presets.cars.find((c) => c.id === id);
}

/**
 * Преобразование справочной записи в параметры расчёта.
 * Мощность на колёсах = заявленная мощность × КПД трансмиссии.
 * Если C_d в справочнике помечен как оценка, он передаётся как база для расчётной
 * оценки (а не как паспортное значение): поправки применяются, а источник честно
 * отображается как «расчётная оценка».
 */
export function paramsFromPreset(car: CarPreset): VehicleParams {
  const hasManufacturerCd = car.cdSource === 'manufacturer' &&
    car.documents?.some((doc) => doc.type === 'manufacturer' && doc.fields.includes('cd'));
  const isEstimate = !hasManufacturerCd || car.cd == null;
  return {
    brand: car.brand,
    model: car.model,
    trim: car.trim,
    year: car.year,
    bodyType: car.bodyType,
    widthM: car.widthM,
    heightM: car.heightM,
    geometry: car.lengthM || car.wheelbaseM ? { lengthM: car.lengthM, wheelbaseM: car.wheelbaseM } : undefined,
    ratedPowerKw: car.powerKw,
    massKg: car.massKg,
    clearanceM: car.clearanceM,
    cd: isEstimate ? null : car.cd,
    cdOverride: null,
    cdSource: isEstimate ? 'estimate' : 'manufacturer',
    cdBaseOverride: isEstimate ? car.cd : null,
    frontalAreaM2: car.frontalAreaM2,
    areaMode: car.frontalAreaM2 != null ? 'manual' : 'auto',
    roofBox: false,
    roofRack: false,
    openWindows: false,
    aeroKit: false,
    undertray: false,
    powertrain: car.powertrain,
    fuel: car.fuel,
    rollingResistance: 0.011,
    drivetrainEff: car.drivetrainEff,
    engineEff: car.engineEff,
    evEff: car.evEff,
    availablePowerKw: Math.round(car.powerKw * car.drivetrainEff),
    speedKmh: 110,
    slopeDeg: 0,
    airTempC: T_STANDARD_C,
    airPressureKPa: P_STANDARD_KPA,
    useStandardAir: true,
  };
}
