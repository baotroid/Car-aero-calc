import { describe, expect, it } from 'vitest';
import { computeVehicle, defaultParams, resolveCd, validateParams } from '../src/core/vehicle';
import { solveTerminalSpeed } from '../src/core/speed';
import type { VehicleParams } from '../src/core/types';

const base = (): VehicleParams => defaultParams();

describe('расчёт автомобиля целиком', () => {
  it('для параметров по умолчанию C_d — расчётная оценка, паспорт не подставлен', () => {
    const result = computeVehicle(base());
    expect(result.cdSource).toBe('estimate');
    expect(result.cdEstimate).not.toBeNull();
    expect(result.cd).toBeGreaterThan(0.3);
    expect(result.cdEstimate!.typicalMin).toBeGreaterThan(0);
    expect(result.warnings.some((w) => w.code === 'warn.cdEstimated')).toBe(true);
  });

  it('F_d согласована с итоговыми C_d, A и ρ', () => {
    const p = base();
    const result = computeVehicle(p);
    const v = p.speedKmh / 3.6;
    const expected = 0.5 * result.rho * result.cd * result.areaM2 * v ** 2;
    expect(result.forces.dragN).toBeCloseTo(expected, 0);
    expect(result.forces.aeroPowerW).toBeCloseTo(expected * v, 0);
    expect(Math.abs(result.forces.wheelPowerW - result.forces.totalN * v)).toBeLessThan(2);
    expect(Math.abs(result.forces.requiredPowerW - result.forces.wheelPowerW / p.drivetrainEff)).toBeLessThan(2);
  });

  it('паспортный C_d используется без оценки', () => {
    const p = { ...base(), cd: 0.28 };
    const result = computeVehicle(p);
    expect(result.cd).toBe(0.28);
    expect(result.cdSource).toBe('manufacturer');
    expect(result.cdEstimate).toBeNull();
  });

  it('ручное значение C_d имеет приоритет над паспортом и оценкой', () => {
    const p = { ...base(), cd: 0.28, cdOverride: 0.33 };
    const result = computeVehicle(p);
    expect(result.cd).toBe(0.33);
    expect(result.cdSource).toBe('manual');
  });

  it('ручной мидель используется как есть', () => {
    const p = { ...base(), areaMode: 'manual' as const, frontalAreaM2: 2.05 };
    const result = computeVehicle(p);
    expect(result.areaM2).toBe(2.05);
  });

  it('при v = 0 силы и расход нулевые/неопределённые, без NaN', () => {
    const result = computeVehicle({ ...base(), speedKmh: 0 });
    expect(result.forces.dragN).toBe(0);
    expect(result.forces.aeroPowerW).toBe(0);
    expect(result.forces.wheelPowerW).toBe(0);
    expect(result.consumption.iceL100).toBeNull();
    expect(result.consumption.energyMj100).toBeNull();
    expect(result.shares.aeroPct).toBe(0);
    expect(result.warnings.some((w) => w.code === 'warn.speedZero')).toBe(true);
    expect(Number.isNaN(result.forces.rollingN)).toBe(false);
  });

  it('электромобиль считает кВт·ч/100 км, а не литры', () => {
    const result = computeVehicle({ ...base(), powertrain: 'ev', evEff: 0.9, availablePowerKw: 150 });
    expect(result.consumption.iceL100).toBeNull();
    expect(result.consumption.evKwh100).toBeGreaterThan(0);
    expect(result.consumption.energyMj100!).toBeCloseTo(result.consumption.evKwh100! * 3.6, 1);
  });

  it('стандартная плотность и плотность по T/p различаются предсказуемо', () => {
    const standard = computeVehicle(base());
    const cold = computeVehicle({ ...base(), useStandardAir: false, airTempC: -10, airPressureKPa: 101.325 });
    expect(standard.rho).toBe(1.225);
    expect(cold.rho).toBeGreaterThan(standard.rho);
    expect(cold.forces.dragN).toBeGreaterThan(standard.forces.dragN);
  });

  it('максимальная скорость: мощность на колёсах берётся без повторного КПД', () => {
    const p = { ...base(), availablePowerKw: 100, drivetrainEff: 0.5 };
    const result = computeVehicle(p);
    const expected = solveTerminalSpeed({
      availablePowerW: 100_000,
      rho: result.rho,
      cd: result.cd,
      areaM2: result.areaM2,
      rollingResistance: p.rollingResistance,
      massKg: p.massKg,
      slopeRad: 0,
    });
    expect(result.vmax.speedKmh!).toBeCloseTo(expected.speedKmh!, 3);
  });

  it('максимальная скорость найдена и превышает крейсерскую', () => {
    const result = computeVehicle({ ...base(), speedKmh: 90 });
    expect(result.vmax.solved).toBe(true);
    expect(result.vmax.speedKmh!).toBeGreaterThan(150);
  });

  it('при очень малой мощности предупреждает о недостижимой скорости', () => {
    const result = computeVehicle({ ...base(), availablePowerKw: 8, speedKmh: 200 });
    const exceeded = result.vmax.speedKmh == null || result.vmax.speedKmh < 200;
    expect(exceeded).toBe(true);
    expect(result.warnings.some((w) => w.code === 'warn.speedExceedsVmax')).toBe(true);
  });

  it('чувствительность: −10 % C_d уменьшает силу и увеличивает v_max', () => {
    const result = computeVehicle(base());
    expect(result.sensitivity.cdTarget).toBeCloseTo(result.cd * 0.9, 3);
    expect(result.sensitivity.dragDeltaN).toBeGreaterThan(0);
    expect(result.sensitivity.vmaxGainKmh!).toBeGreaterThan(0);
    expect(result.sensitivity.iceDeltaL100!).toBeLessThan(0);
  });

  it('доля аэродинамики на ровной дороге = F_d / (F_d + F_r)', () => {
    const result = computeVehicle(base());
    const expected =
      (result.forces.dragN / (result.forces.dragN + result.forces.rollingN)) * 100;
    expect(result.shares.aeroPct).toBeCloseTo(Number(expected.toFixed(1)), 1);
    expect(result.shares.aeroPct + result.shares.rollingPct).toBeCloseTo(100, 0);
  });

  it('уклон увеличивает суммарное сопротивление и расход', () => {
    const flat = computeVehicle(base());
    const uphill = computeVehicle({ ...base(), slopeDeg: 6 });
    expect(uphill.forces.totalN).toBeGreaterThan(flat.forces.totalN);
    expect(uphill.consumption.iceL100!).toBeGreaterThan(flat.consumption.iceL100!);
    expect(uphill.shares.slopePct).toBeGreaterThan(0);
  });

  it('ошибки валидации: габариты, масса, скорость, КПД', () => {
    const report = validateParams({ ...base(), widthM: 0.5, massKg: 50, speedKmh: 900, drivetrainEff: 1.4 });
    expect(report.errors.length).toBeGreaterThanOrEqual(4);
    expect(() => computeVehicle({ ...base(), widthM: 0.5 })).toThrow(RangeError);
    expect(() => computeVehicle({ ...base(), massKg: Number.NaN })).toThrow(RangeError);
  });

  it('нет C_d и нет габаритов — расчёт не выполняется', () => {
    expect(() => computeVehicle({ ...base(), heightM: 0 })).toThrow(RangeError);
  });

  it('resolveCd возвращает источник и оценку согласованно', () => {
    const estimated = resolveCd(base());
    expect(estimated.source).toBe('estimate');
    expect(estimated.estimate!.cd).toBe(estimated.cd);

    const manual = resolveCd({ ...base(), cdOverride: 0.25 });
    expect(manual.source).toBe('manual');
    expect(manual.cd).toBe(0.25);
  });

  it('оценка по фото помечается предупреждением', () => {
    const result = computeVehicle({ ...base(), areaMode: 'photo', frontalAreaM2: 2.1 });
    expect(result.areaMode).toBe('photo');
    expect(result.warnings.some((w) => w.code === 'warn.areaPhoto')).toBe(true);
  });
});
