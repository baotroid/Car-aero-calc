import { describe, expect, it } from 'vitest';
import {
  aeroDragForce,
  aeroPower,
  degToRad,
  kmhToMs,
  rollingResistanceForce,
  slopeResistanceForce,
  totalResistanceForce,
  wheelPower,
} from '../src/core/forces';
import { aeroSharePercent, evConsumptionKwh100, iceConsumptionL100 } from '../src/core/consumption';

const RHO = 1.225;
const CD = 0.3;
const AREA = 2.2;

describe('сила и мощность аэродинамического сопротивления', () => {
  it('F_d = ½ρC_dAv² при 100 км/ч', () => {
    const v = kmhToMs(100);
    expect(v).toBeCloseTo(27.7778, 4);
    expect(aeroDragForce(RHO, CD, AREA, v)).toBeCloseTo(311.92, 1);
  });

  it('P_d = F_d·v = ½ρC_dAv³ при 100 км/ч', () => {
    const v = kmhToMs(100);
    expect(aeroPower(RHO, CD, AREA, v)).toBeCloseTo(8664.5, 0);
    // согласованность P = F · v
    expect(aeroPower(RHO, CD, AREA, v)).toBeCloseTo(aeroDragForce(RHO, CD, AREA, v) * v, 6);
  });

  it('сила растёт как v², мощность как v³ (в 2 раза быстрее → ×4 и ×8)', () => {
    const f1 = aeroDragForce(RHO, CD, AREA, 20);
    const f2 = aeroDragForce(RHO, CD, AREA, 40);
    const p1 = aeroPower(RHO, CD, AREA, 20);
    const p2 = aeroPower(RHO, CD, AREA, 40);
    expect(f2 / f1).toBeCloseTo(4, 6);
    expect(p2 / p1).toBeCloseTo(8, 6);
  });

  it('при v = 0 сопротивление и мощность равны нулю', () => {
    expect(aeroDragForce(RHO, CD, AREA, 0)).toBe(0);
    expect(aeroPower(RHO, CD, AREA, 0)).toBe(0);
  });

  it('некорректные входные данные — ошибка', () => {
    expect(() => aeroDragForce(RHO, CD, AREA, -1)).toThrow(RangeError);
    expect(() => aeroDragForce(0, CD, AREA, 10)).toThrow(RangeError);
    expect(() => aeroDragForce(RHO, 0, AREA, 10)).toThrow(RangeError);
    expect(() => aeroPower(RHO, CD, -2, 10)).toThrow(RangeError);
    expect(() => aeroDragForce(Number.NaN, CD, AREA, 10)).toThrow(RangeError);
  });
});

describe('сопротивление качению и уклон', () => {
  it('F_r = C_r·m·g на ровной дороге', () => {
    expect(rollingResistanceForce(0.011, 1500, 0)).toBeCloseTo(0.011 * 1500 * 9.80665, 6);
  });

  it('cos α уменьшает качение на уклоне, sin α добавляет подъём', () => {
    const slope = degToRad(10);
    expect(rollingResistanceForce(0.011, 1500, slope)).toBeLessThan(rollingResistanceForce(0.011, 1500, 0));
    expect(slopeResistanceForce(1500, slope)).toBeCloseTo(1500 * 9.80665 * Math.sin(slope), 6);
    // спуск даёт отрицательную силу (помощь движению)
    expect(slopeResistanceForce(1500, degToRad(-10))).toBeLessThan(0);
  });

  it('суммарное сопротивление и мощность на колёсах', () => {
    const total = totalResistanceForce({ dragN: 300, rollingN: 150, slopeN: 0 });
    expect(total).toBe(450);
    expect(wheelPower(total, kmhToMs(100))).toBeCloseTo(450 * (100 / 3.6), 6);
  });

  it('угол в градусах переводится в радианы', () => {
    expect(degToRad(180)).toBeCloseTo(Math.PI, 12);
    expect(() => degToRad(Number.NaN)).toThrow(RangeError);
  });
});

describe('расход топлива и энергии', () => {
  it('ДВС: л/100 км по формуле плана', () => {
    const litres = iceConsumptionL100({
      wheelPowerW: 10000,
      speedKmh: 100,
      drivetrainEff: 0.92,
      engineEff: 0.34,
      fuel: 'petrol',
    });
    expect(litres).toBeCloseTo(3.51, 2);
  });

  it('EV: кВт·ч/100 км', () => {
    const kwh = evConsumptionKwh100({ wheelPowerW: 10000, speedKmh: 100, evEff: 0.9 });
    // 11111 Вт·ч/100 км = 11.11 кВт·ч/100 км
    expect(kwh).toBeCloseTo(11.11, 2);
  });

  it('расход пропорционален мощности и обратно пропорционален скорости', () => {
    const base = { speedKmh: 100, drivetrainEff: 0.92, engineEff: 0.34, fuel: 'petrol' as const };
    const a = iceConsumptionL100({ ...base, wheelPowerW: 20000 })!;
    const b = iceConsumptionL100({ ...base, wheelPowerW: 10000 })!;
    expect(a / b).toBeCloseTo(2, 6);

    const fast = iceConsumptionL100({ ...base, wheelPowerW: 10000, speedKmh: 200 })!;
    expect(fast).toBeCloseTo(b / 2, 6);
  });

  it('при v = 0 расход не определён (null), а не бесконечность', () => {
    expect(
      iceConsumptionL100({ wheelPowerW: 5000, speedKmh: 0, drivetrainEff: 0.92, engineEff: 0.34, fuel: 'petrol' }),
    ).toBeNull();
    expect(evConsumptionKwh100({ wheelPowerW: 5000, speedKmh: 0, evEff: 0.9 })).toBeNull();
  });

  it('нулевая мощность при движении — нулевой расход', () => {
    expect(
      iceConsumptionL100({ wheelPowerW: 0, speedKmh: 90, drivetrainEff: 0.92, engineEff: 0.34, fuel: 'petrol' }),
    ).toBe(0);
  });

  it('КПД вне (0; 1] — ошибка', () => {
    expect(() =>
      iceConsumptionL100({ wheelPowerW: 1, speedKmh: 100, drivetrainEff: 0, engineEff: 0.34, fuel: 'petrol' }),
    ).toThrow(RangeError);
    expect(() => evConsumptionKwh100({ wheelPowerW: 1, speedKmh: 100, evEff: 1.2 })).toThrow(RangeError);
    expect(() =>
      iceConsumptionL100({ wheelPowerW: 1, speedKmh: 100, drivetrainEff: 0.9, engineEff: 2, fuel: 'petrol' }),
    ).toThrow(RangeError);
  });

  it('дизель экономичнее бензина по объёму при одинаковой мощности', () => {
    const common = { wheelPowerW: 15000, speedKmh: 100, drivetrainEff: 0.92, engineEff: 0.36 };
    const petrol = iceConsumptionL100({ ...common, fuel: 'petrol' })!;
    const diesel = iceConsumptionL100({ ...common, fuel: 'diesel' })!;
    expect(diesel).toBeLessThan(petrol);
  });

  it('аэродинамическая доля на ровной дороге', () => {
    expect(aeroSharePercent(300, 150, 0)).toBeCloseTo((300 / 450) * 100, 6);
    expect(aeroSharePercent(0, 0, 0)).toBe(0);
  });
});
