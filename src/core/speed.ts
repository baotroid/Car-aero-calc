import { G } from './constants';
import { coreMessage } from './messages';
import type { TerminalSpeed } from './types';

export interface TerminalSpeedInput {
  /** Располагаемая мощность на колёсах, Вт */
  availablePowerW: number;
  rho: number;
  cd: number;
  areaM2: number;
  rollingResistance: number;
  massKg: number;
  /** Уклон, рад (плюс — подъём) */
  slopeRad: number;
  /** Верхняя граница поиска, м/с (по умолчанию 150 м/с ≈ 540 км/ч) */
  maxSearchMs?: number;
  /** Допуск по скорости, м/с */
  tolerance?: number;
}

/** Сопротивление движению при постоянной скорости, Н. */
export function resistanceAtSpeed(
  speedMs: number,
  p: Pick<TerminalSpeedInput, 'rho' | 'cd' | 'areaM2' | 'rollingResistance' | 'massKg' | 'slopeRad'>,
): number {
  return (
    0.5 * p.rho * p.cd * p.areaM2 * speedMs ** 2 +
    p.rollingResistance * p.massKg * G * Math.cos(p.slopeRad) +
    p.massKg * G * Math.sin(p.slopeRad)
  );
}

/**
 * Установившаяся (максимальная) скорость из баланса мощностей:
 *
 *   P_avail(v) = v · ( ½·ρ·C_d·A·v² + C_r·m·g·cos α + m·g·sin α )
 *
 * Решается численно методом бисекции на отрезке [0; v_max] с расширением
 * верхней границы. Функция f(v) = P_avail − v·F(v) монотонно убывает при
 * постоянной P_avail, поэтому корень единственный.
 */
export function solveTerminalSpeed(input: TerminalSpeedInput): TerminalSpeed {
  const { availablePowerW, rho, cd, areaM2, rollingResistance, massKg } = input;
  const tolerance = input.tolerance ?? 1e-6;
  const maxSearchMs = input.maxSearchMs ?? 150;
  const maxSearchKmh = Math.round(maxSearchMs * 3.6);

  const numbers: Array<[number, string]> = [
    [availablePowerW, 'располагаемая мощность'],
    [rho, 'плотность воздуха'],
    [cd, 'C_d'],
    [areaM2, 'площадь миделя'],
    [rollingResistance, 'коэффициент сопротивления качению'],
    [massKg, 'масса'],
    [tolerance, 'допуск'],
    [maxSearchMs, 'верхняя граница поиска'],
  ];
  for (const [value, name] of numbers) {
    if (!Number.isFinite(value)) throw new RangeError(`Некорректный параметр: ${name}`);
  }
  if (availablePowerW <= 0) {
    return {
      solved: false,
      speedMs: null,
      speedKmh: null,
      iterations: 0,
      residualW: null,
      message: coreMessage('vmax.zeroPower'),
      maxSearchKmh,
    };
  }
  if (rollingResistance < 0) throw new RangeError('Сопротивление качению не может быть отрицательным');
  if (maxSearchMs <= 0) throw new RangeError('Верхняя граница поиска должна быть положительной');

  const balance = (v: number) => availablePowerW - v * resistanceAtSpeed(v, input);

  let lo = 0;
  let hi = 1;
  while (balance(hi) > 0 && hi < maxSearchMs) {
    hi = Math.min(hi * 1.7, maxSearchMs);
  }

  if (balance(hi) > 0) {
    return {
      solved: false,
      speedMs: null,
      speedKmh: null,
      iterations: 0,
      residualW: balance(hi),
      message: coreMessage('vmax.notReached', { maxKmh: maxSearchKmh }),
      maxSearchKmh,
    };
  }

  let iterations = 0;
  while (hi - lo > tolerance && iterations < 200) {
    const mid = (lo + hi) / 2;
    if (balance(mid) > 0) lo = mid;
    else hi = mid;
    iterations += 1;
  }

  const speedMs = (lo + hi) / 2;
  return {
    solved: true,
    speedMs,
    speedKmh: speedMs * 3.6,
    iterations,
    residualW: balance(speedMs),
    message: null,
    maxSearchKmh,
  };
}

/** Максимальная скорость по мощности на выходе силовой установки, кВт. */
export function terminalSpeedFromSourcePower(
  sourcePowerW: number,
  drivetrainEff: number,
  rest: Omit<TerminalSpeedInput, 'availablePowerW'>,
): TerminalSpeed {
  if (!Number.isFinite(drivetrainEff) || drivetrainEff <= 0 || drivetrainEff > 1) {
    throw new RangeError('КПД трансмиссии должен быть в диапазоне (0; 1]');
  }
  return solveTerminalSpeed({ ...rest, availablePowerW: sourcePowerW * drivetrainEff });
}
