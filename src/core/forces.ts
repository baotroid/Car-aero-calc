import { G } from './constants';

/**
 * Сила аэродинамического сопротивления, Н:
 *   F_d = ½ · ρ · C_d · A · v²
 */
export function aeroDragForce(rho: number, cd: number, areaM2: number, speedMs: number): number {
  assertNonNegative(speedMs, 'скорость');
  assertPositive(rho, 'плотность воздуха');
  assertPositive(cd, 'C_d');
  assertPositive(areaM2, 'площадь миделя');
  return 0.5 * rho * cd * areaM2 * speedMs ** 2;
}

/**
 * Мощность сопротивления воздуха, Вт:
 *   P_d = F_d · v = ½ · ρ · C_d · A · v³
 */
export function aeroPower(rho: number, cd: number, areaM2: number, speedMs: number): number {
  assertNonNegative(speedMs, 'скорость');
  assertPositive(rho, 'плотность воздуха');
  assertPositive(cd, 'C_d');
  assertPositive(areaM2, 'площадь миделя');
  return 0.5 * rho * cd * areaM2 * speedMs ** 3;
}

/** Сопротивление качению, Н: F_r = C_r · m · g · cos α */
export function rollingResistanceForce(cr: number, massKg: number, slopeRad = 0): number {
  assertPositive(cr, 'коэффициент сопротивления качению');
  assertPositive(massKg, 'масса');
  return cr * massKg * G * Math.cos(slopeRad);
}

/** Сопротивление подъёму, Н: F_s = m · g · sin α */
export function slopeResistanceForce(massKg: number, slopeRad = 0): number {
  assertPositive(massKg, 'масса');
  return massKg * G * Math.sin(slopeRad);
}

/** Суммарная сила сопротивления на колёсах, Н */
export function totalResistanceForce(params: {
  dragN: number;
  rollingN: number;
  slopeN: number;
}): number {
  return params.dragN + params.rollingN + params.slopeN;
}

/** Мощность на колёсах, Вт: P_wheel = F_tot · v */
export function wheelPower(forceN: number, speedMs: number): number {
  assertNonNegative(speedMs, 'скорость');
  if (!Number.isFinite(forceN)) throw new RangeError('Некорректная сила');
  return forceN * speedMs;
}

/** Мощность на выходе силовой установки с учётом КПД трансмиссии, Вт */
export function requiredPower(sourcePowerW: number, drivetrainEff: number): number {
  assertPositive(drivetrainEff, 'КПД трансмиссии');
  if (drivetrainEff > 1) throw new RangeError('КПД трансмиссии не может превышать 1');
  if (!Number.isFinite(sourcePowerW) || sourcePowerW < 0) throw new RangeError('Некорректная мощность');
  return sourcePowerW / drivetrainEff;
}

export function degToRad(deg: number): number {
  if (!Number.isFinite(deg)) throw new RangeError('Некорректный угол');
  return (deg * Math.PI) / 180;
}

export function kmhToMs(kmh: number): number {
  if (!Number.isFinite(kmh) || kmh < 0) throw new RangeError('Некорректная скорость');
  return kmh / 3.6;
}

export function msToKmh(ms: number): number {
  if (!Number.isFinite(ms)) throw new RangeError('Некорректная скорость');
  return ms * 3.6;
}

function assertPositive(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`Параметр «${name}» должен быть положительным числом`);
  }
}

function assertNonNegative(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`Параметр «${name}» не может быть отрицательным`);
  }
}
