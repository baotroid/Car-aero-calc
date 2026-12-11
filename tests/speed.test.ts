import { describe, expect, it } from 'vitest';
import { resistanceAtSpeed, solveTerminalSpeed, terminalSpeedFromSourcePower } from '../src/core/speed';
import { degToRad, kmhToMs } from '../src/core/forces';

const base = {
  rho: 1.225,
  cd: 0.3,
  areaM2: 2.2,
  rollingResistance: 0.011,
  massKg: 1500,
  slopeRad: 0,
};

describe('численный поиск установившейся скорости', () => {
  it('100 кВт на колёсах → ≈218 км/ч, остаток баланса близок к нулю', () => {
    const result = solveTerminalSpeed({ ...base, availablePowerW: 100000 });
    expect(result.solved).toBe(true);
    expect(result.speedMs!).toBeGreaterThan(60);
    expect(result.speedMs!).toBeLessThan(61);
    expect(result.speedKmh!).toBeCloseTo(result.speedMs! * 3.6, 9);
    expect(Math.abs(result.residualW!)).toBeLessThan(0.05);
  });

  it('решение удовлетворяет уравнению баланса мощностей', () => {
    const result = solveTerminalSpeed({ ...base, availablePowerW: 100000 });
    const v = result.speedMs!;
    const lhs = 100000;
    const rhs = v * resistanceAtSpeed(v, base);
    expect(lhs).toBeCloseTo(rhs, 2);
  });

  it('больше мощности → выше скорость (монотонность)', () => {
    const powers = [30000, 60000, 120000, 240000];
    const speeds = powers.map((p) => solveTerminalSpeed({ ...base, availablePowerW: p }).speedKmh!);
    for (let i = 1; i < speeds.length; i += 1) {
      expect(speeds[i]).toBeGreaterThan(speeds[i - 1]);
    }
  });

  it('рост C_d снижает максимальную скорость', () => {
    const low = solveTerminalSpeed({ ...base, availablePowerW: 100000 });
    const high = solveTerminalSpeed({ ...base, cd: 0.4, availablePowerW: 100000 });
    expect(high.speedKmh!).toBeLessThan(low.speedKmh!);
  });

  it('подъём снижает максимальную скорость', () => {
    const flat = solveTerminalSpeed({ ...base, availablePowerW: 100000 });
    const uphill = solveTerminalSpeed({ ...base, slopeRad: degToRad(5), availablePowerW: 100000 });
    expect(uphill.speedKmh!).toBeLessThan(flat.speedKmh!);
  });

  it('минимальная мощность всё ещё даёт решение (v → 0)', () => {
    const result = solveTerminalSpeed({ ...base, availablePowerW: 1 });
    expect(result.solved).toBe(true);
    expect(result.speedMs!).toBeGreaterThan(0);
    expect(result.speedMs!).toBeLessThan(0.01);
  });

  it('нулевая или отрицательная мощность — решения нет', () => {
    const zero = solveTerminalSpeed({ ...base, availablePowerW: 0 });
    expect(zero.solved).toBe(false);
    expect(zero.speedKmh).toBeNull();
    expect(zero.message?.code).toBe('vmax.zeroPower');

    const negative = solveTerminalSpeed({ ...base, availablePowerW: -1000 });
    expect(negative.solved).toBe(false);
  });

  it('слишком узкий диапазон поиска — честный отказ, а не ложный корень', () => {
    const result = solveTerminalSpeed({ ...base, availablePowerW: 1e6, maxSearchMs: 10 });
    expect(result.solved).toBe(false);
    expect(result.message?.code).toBe('vmax.notReached');
    expect(result.message?.params?.maxKmh).toBe(36);
  });

  it('некорректные данные — ошибка', () => {
    expect(() => solveTerminalSpeed({ ...base, availablePowerW: Number.NaN })).toThrow(RangeError);
    expect(() => solveTerminalSpeed({ ...base, availablePowerW: 1, rollingResistance: -0.01 })).toThrow(RangeError);
  });

  it('учитывает КПД трансмиссии при пересчёте мощности на выходе', () => {
    const viaWheels = solveTerminalSpeed({ ...base, availablePowerW: 92000 });
    const viaSource = terminalSpeedFromSourcePower(100000, 0.92, base);
    expect(viaSource.speedKmh!).toBeCloseTo(viaWheels.speedKmh!, 6);
    expect(() => terminalSpeedFromSourcePower(1000, 1.5, base)).toThrow(RangeError);
  });

  it('сходится и при высоких мощностях (спорткар)', () => {
    const result = solveTerminalSpeed({ ...base, cd: 0.26, areaM2: 2.0, availablePowerW: 400000 });
    expect(result.solved).toBe(true);
    expect(result.speedKmh!).toBeGreaterThan(250);
    expect(result.speedKmh!).toBeLessThan(400);
    expect(result.iterations).toBeLessThan(200);
  });

  it('проверка граничного случая v = 0 для сопротивления', () => {
    expect(resistanceAtSpeed(0, base)).toBeCloseTo(0.011 * 1500 * 9.80665, 6);
    expect(kmhToMs(0)).toBe(0);
  });
});
