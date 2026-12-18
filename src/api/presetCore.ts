import type { BodyTypeId, FuelId, PowertrainId } from '../core/constants';
import type { VehicleParams } from '../core/types';
import { T_STANDARD_C, P_STANDARD_KPA } from '../core/constants';

export type DocumentedField = 'widthM' | 'heightM' | 'lengthM' | 'wheelbaseM' | 'massKg' | 'clearanceM' | 'powerKw' | 'frontalAreaM2' | 'cd' | 'tireSize';
export interface VehicleDocument {
  title: string;
  url: string;
  type: 'manufacturer' | 'secondary';
  fields: DocumentedField[];
}

/**
 * Лёгкий интерфейс каталога: типы и чистые преобразования без JSON-данных.
 * Модуль с самими данными (`presets.ts`) импортируется лениво, чтобы
 * справочник не попадал в стартовый чанк калькулятора.
 */
export interface CarPreset {
  id: string;
  brand: string;
  model: string;
  year: number;
  /** Поколение/код кузова, если известно (например, XV70, Mk4, NX). */
  generation?: string;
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
  /** Типоразмер шин из документированного источника, например «225/55 R17». */
  tireSize?: string;
}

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

/**
 * Преобразование справочной записи в параметры расчёта.
 * Мощность на колёсах = заявленная мощность × КПД трансмиссии.
 * Если C_d в справочнике не подтверждён документом производителя именно
 * по полю `cd`, он передаётся как база для расчётной оценки (а не как
 * паспортное значение): поправки применяются, а источник честно
 * отображается как «расчётная оценка». Габариты при этом подставляются
 * в любом случае.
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
    tireSize: car.tireSize,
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
