import { KELVIN_OFFSET, RHO_DEFAULT, R_AIR } from './constants';

export interface AirConditions {
  tempC?: number | null;
  pressureKPa?: number | null;
  /** true (по умолчанию) — стандартная плотность 1.225 кг/м³ */
  useStandard?: boolean;
}

/**
 * Плотность воздуха.
 *
 * При стандартных условиях (15 °C, 101.325 кПа) ρ = 1.225 кг/м³.
 * Если заданы температура T (°C) и давление p (кПа), используется уравнение
 * состояния идеального газа: ρ = (1000 · p) / (R_air · (T + 273.15)).
 */
export function airDensity({ tempC = 15, pressureKPa = 101.325, useStandard = true }: AirConditions = {}): number {
  if (useStandard) return RHO_DEFAULT;
  const t = requireFinite(tempC, 'tempC');
  const p = requireFinite(pressureKPa, 'pressureKPa');
  if (t < -273.15) throw new RangeError('Температура ниже абсолютного нуля');
  if (p <= 0) throw new RangeError('Давление должно быть положительным');
  return (1000 * p) / (R_AIR * (t + KELVIN_OFFSET));
}

function requireFinite(value: number | null | undefined, name: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError(`Параметр ${name} должен быть числом`);
  }
  return value;
}
