import { FUEL_TYPES, type FuelId } from './constants';

/**
 * Расход ДВС, л/100 км:
 *
 *   Расход = (P_wheel[кВт] / (η_tr · η_eng · v[км/ч])) · (3.6e6 / (H_u · ρ_fuel)) · 100
 *
 * где P_wheel — мощность на колёсах, η_tr — КПД трансмиссии, η_eng — КПД двигателя,
 * H_u — низшая теплота сгорания топлива [Дж/кг], ρ_fuel — плотность топлива [кг/л].
 *
 * При v = 0 расход не определён (возвращается null).
 */
export function iceConsumptionL100(params: {
  wheelPowerW: number;
  speedKmh: number;
  drivetrainEff: number;
  engineEff: number;
  fuel: FuelId;
  fuelEnergyJPerKg?: number;
  fuelDensityKgPerL?: number;
}): number | null {
  const { wheelPowerW, speedKmh, drivetrainEff, engineEff, fuel } = params;
  if (!Number.isFinite(wheelPowerW) || wheelPowerW < 0) throw new RangeError('Некорректная мощность на колёсах');
  if (!Number.isFinite(speedKmh) || speedKmh < 0) throw new RangeError('Некорректная скорость');
  assertEff(drivetrainEff, 'КПД трансмиссии');
  assertEff(engineEff, 'КПД двигателя');

  const preset = FUEL_TYPES[fuel];
  if (!preset) throw new RangeError(`Неизвестное топливо: ${fuel}`);
  const Hu = params.fuelEnergyJPerKg ?? preset.energyJPerKg;
  const rhoFuel = params.fuelDensityKgPerL ?? preset.densityKgPerL;
  if (!(Hu > 0)) throw new RangeError('Теплота сгорания должна быть положительной');
  if (!(rhoFuel > 0)) throw new RangeError('Плотность топлива должна быть положительной');

  if (speedKmh === 0) return null;

  const powerKw = wheelPowerW / 1000;
  const litres = (powerKw / (drivetrainEff * engineEff * speedKmh)) * (3.6e6 / (Hu * rhoFuel)) * 100;
  return litres;
}

/**
 * Расход электромобиля, кВт·ч/100 км:
 *
 *   E = (P_wheel[Вт] / (η_ev · v[км/ч])) · 100   [Вт·ч/100 км]
 *   E[кВт·ч/100 км] = E[Вт·ч/100 км] / 1000
 *
 * При v = 0 расход не определён (возвращается null).
 */
export function evConsumptionKwh100(params: {
  wheelPowerW: number;
  speedKmh: number;
  evEff: number;
}): number | null {
  const { wheelPowerW, speedKmh, evEff } = params;
  if (!Number.isFinite(wheelPowerW) || wheelPowerW < 0) throw new RangeError('Некорректная мощность на колёсах');
  if (!Number.isFinite(speedKmh) || speedKmh < 0) throw new RangeError('Некорректная скорость');
  assertEff(evEff, 'КПД тягового тракта');
  if (speedKmh === 0) return null;
  const wh = (wheelPowerW / (evEff * speedKmh)) * 100;
  return wh / 1000;
}

/**
 * Аэродинамическая доля в сопротивлении на ровной дороге:
 *   Доля_aero = F_d / (F_d + F_r) · 100 %
 * На уклоне возвращается доля в полной силе сопротивления (F_d + F_r + F_s).
 */
export function aeroSharePercent(dragN: number, rollingN: number, slopeN = 0): number {
  const total = dragN + rollingN + slopeN;
  if (!Number.isFinite(total) || total <= 0) return 0;
  return (dragN / total) * 100;
}

/** Приведённая энергия топлива/электричества, МДж/100 км (для сравнения ДВС и EV). */
export function energyMjPer100(params: {
  iceL100: number | null;
  evKwh100: number | null;
  fuel: FuelId;
}): number | null {
  if (params.iceL100 != null) {
    const preset = FUEL_TYPES[params.fuel];
    return (params.iceL100 * preset.densityKgPerL * preset.energyJPerKg) / 1e6;
  }
  if (params.evKwh100 != null) return params.evKwh100 * 3.6;
  return null;
}

function assertEff(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0 || value > 1) {
    throw new RangeError(`${name} должен быть в диапазоне (0; 1]`);
  }
}
