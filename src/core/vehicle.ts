import { airDensity } from './air';
import { frontalAreaFromDimensions, isTypicalArea, round } from './area';
import { estimateVehicleCd } from './vehicleGeometry';
import { energyMjPer100, evConsumptionKwh100, iceConsumptionL100, aeroSharePercent } from './consumption';
import { BODY_TYPES, INPUT_LIMITS, RHO_DEFAULT, T_STANDARD_C, P_STANDARD_KPA, type FuelId } from './constants';
import { degToRad, kmhToMs } from './forces';
import { coreMessage } from './messages';
import { solveTerminalSpeed } from './speed';
import type { CoreMessage } from './messages';
import type { CalcResult, CdEstimate, CdSource, ValidationReport, VehicleParams } from './types';

type Unit = 'm' | 'kg' | 'kmh' | 'deg' | 'kw' | 'm2' | 'c' | 'kpa' | '';

/** Проверка диапазонов ввода. Возвращает коды ошибок и предупреждений (текст — в i18n). */
export function validateParams(p: VehicleParams): ValidationReport {
  const errors: CoreMessage[] = [];
  const warnings: CoreMessage[] = [];

  if (!BODY_TYPES[p.bodyType]) errors.push(coreMessage('err.unknownBody'));
  checkRange(errors, 'width', p.widthM, INPUT_LIMITS.widthM, 'm');
  checkRange(errors, 'height', p.heightM, INPUT_LIMITS.heightM, 'm');
  checkRange(errors, 'mass', p.massKg, INPUT_LIMITS.massKg, 'kg');
  // 0 is the UI/share sentinel for unknown ground clearance, not a physical measurement.
  if (p.clearanceM !== 0) checkRange(errors, 'clearance', p.clearanceM, INPUT_LIMITS.clearanceM, 'm');
  checkRange(errors, 'speed', p.speedKmh, INPUT_LIMITS.speedKmh, 'kmh');
  checkRange(errors, 'slope', p.slopeDeg, INPUT_LIMITS.slopeDeg, 'deg');
  checkRange(errors, 'power', p.availablePowerKw, INPUT_LIMITS.availablePowerKw, 'kw');
  checkRange(errors, 'rolling', p.rollingResistance, INPUT_LIMITS.rollingResistance, '');

  if (p.cd != null) checkRange(errors, 'cd', p.cd, INPUT_LIMITS.cd, '');
  if (p.cdOverride != null) checkRange(errors, 'cdOverride', p.cdOverride, INPUT_LIMITS.cd, '');
  if (p.cdBaseOverride != null) checkRange(errors, 'cdBase', p.cdBaseOverride, INPUT_LIMITS.cd, '');
  if (p.areaMode !== 'auto') {
    checkRange(errors, 'area', p.frontalAreaM2 ?? NaN, INPUT_LIMITS.frontalAreaM2, 'm2');
  }
  // Гибрид расходует топливо, поэтому КПД двигателя относится к нему так же, как к ДВС.
  if (p.powertrain === 'ice' || p.powertrain === 'hybrid') {
    checkRange(errors, 'engineEff', p.engineEff, INPUT_LIMITS.efficiency, '');
  }
  checkRange(errors, 'drivetrainEff', p.drivetrainEff, INPUT_LIMITS.drivetrainEfficiency, '');
  if (p.powertrain === 'ev') checkRange(errors, 'evEff', p.evEff, INPUT_LIMITS.efficiency, '');

  if (!p.useStandardAir) {
    checkRange(errors, 'temp', p.airTempC, INPUT_LIMITS.airTempC, 'c');
    checkRange(errors, 'pressure', p.airPressureKPa, INPUT_LIMITS.airPressureKPa, 'kpa');
  }

  if (errors.length === 0) {
    if (p.cd == null && p.cdOverride == null) warnings.push(coreMessage('warn.cdEstimated'));
    if (p.speedKmh === 0) warnings.push(coreMessage('warn.speedZero'));
    if (p.powertrain !== 'ev' && p.engineEff > 0.42) warnings.push(coreMessage('warn.engineEffHigh'));
    if (p.areaMode === 'auto') {
      const area = frontalAreaFromDimensions(p.bodyType, p.widthM, p.heightM);
      if (!isTypicalArea(area)) warnings.push(coreMessage('warn.areaOutOfRange'));
    }
    if (p.areaMode === 'photo') warnings.push(coreMessage('warn.areaPhoto'));
    if (p.availablePowerKw < 5) warnings.push(coreMessage('warn.powerLow'));
  }

  return { errors, warnings };
}

/** Разрешение итогового C_d и его источника. */
export function resolveCd(p: VehicleParams): { cd: number; source: CdSource; estimate: CdEstimate | null } {
  if (p.cdOverride != null && Number.isFinite(p.cdOverride)) {
    return { cd: round(p.cdOverride, 3), source: 'manual', estimate: null };
  }
  if (p.cd != null && Number.isFinite(p.cd)) {
    return { cd: round(p.cd, 3), source: 'manufacturer', estimate: null };
  }
  const estimate = estimateVehicleCd(p);
  return { cd: estimate.cd, source: 'estimate', estimate };
}

/**
 * Полный расчёт: C_d → мидель → плотность воздуха → силы/мощности →
 * расход → баланс мощностей и максимальная скорость → чувствительность.
 */
export function computeVehicle(params: VehicleParams): CalcResult {
  const report = validateParams(params);
  if (report.errors.length > 0) {
    throw new RangeError(`invalid-params: ${report.errors.map((e) => e.code).join(', ')}`);
  }

  const resolved = resolveCd(params);
  const cd = resolved.cd;

  const areaM2 =
    params.areaMode === 'auto' || params.frontalAreaM2 == null
      ? frontalAreaFromDimensions(params.bodyType, params.widthM, params.heightM)
      : round(params.frontalAreaM2, 3);

  const rho = params.useStandardAir
    ? airDensity({ useStandard: true })
    : airDensity({ tempC: params.airTempC, pressureKPa: params.airPressureKPa, useStandard: false });

  const speedMs = kmhToMs(params.speedKmh);
  const slopeRad = degToRad(params.slopeDeg);

  const dragN = 0.5 * rho * cd * areaM2 * speedMs ** 2;
  const aeroPowerW = dragN * speedMs;
  const rollingN = params.rollingResistance * params.massKg * 9.80665 * Math.cos(slopeRad);
  const slopeN = params.massKg * 9.80665 * Math.sin(slopeRad);
  const totalN = dragN + rollingN + slopeN;
  const wheelPowerW = totalN * speedMs;
  const requiredPowerW = wheelPowerW / params.drivetrainEff;

  const iceL100 =
    params.powertrain !== 'ev'
      ? iceConsumptionL100({
          wheelPowerW,
          speedKmh: params.speedKmh,
          drivetrainEff: params.drivetrainEff,
          engineEff: params.engineEff,
          fuel: params.fuel,
        })
      : null;

  const evKwh100 =
    params.powertrain === 'ev'
      ? evConsumptionKwh100({ wheelPowerW, speedKmh: params.speedKmh, evEff: params.evEff })
      : null;

  const shares = {
    aeroPct: aeroSharePercent(dragN, rollingN, slopeN),
    rollingPct: totalN > 0 ? (rollingN / totalN) * 100 : 0,
    slopePct: totalN > 0 ? (slopeN / totalN) * 100 : 0,
  };

  // availablePowerKw — уже мощность НА КОЛЁСАХ, КПД трансмиссии повторно не применяется.
  const availablePowerW = params.availablePowerKw * 1000;
  const vmax = solveTerminalSpeed({
    availablePowerW,
    rho,
    cd,
    areaM2,
    rollingResistance: params.rollingResistance,
    massKg: params.massKg,
    slopeRad,
  });

  // Чувствительность: C_d −10 %
  const cdTarget = round(cd * 0.9, 3);
  const dragAtTarget = 0.5 * rho * cdTarget * areaM2 * speedMs ** 2;
  const vmaxTarget = solveTerminalSpeed({
    availablePowerW,
    rho,
    cd: cdTarget,
    areaM2,
    rollingResistance: params.rollingResistance,
    massKg: params.massKg,
    slopeRad,
  });
  const wheelPowerTarget = (dragAtTarget + rollingN + slopeN) * speedMs;
  const iceTarget =
    params.powertrain !== 'ev'
      ? iceConsumptionL100({
          wheelPowerW: wheelPowerTarget,
          speedKmh: params.speedKmh,
          drivetrainEff: params.drivetrainEff,
          engineEff: params.engineEff,
          fuel: params.fuel,
        })
      : null;
  const evTarget =
    params.powertrain === 'ev'
      ? evConsumptionKwh100({
          wheelPowerW: wheelPowerTarget,
          speedKmh: params.speedKmh,
          evEff: params.evEff,
        })
      : null;

  const warnings = [...report.warnings];
  if (!vmax.solved && vmax.message) warnings.push(vmax.message);
  if (params.speedKmh > 0 && params.speedKmh > (vmax.speedKmh ?? Infinity)) {
    warnings.push(coreMessage('warn.speedExceedsVmax'));
  }

  return {
    cd,
    cdSource: resolved.source,
    cdEstimate: resolved.estimate,
    areaM2,
    areaMode: params.areaMode,
    rho: round(rho, 4),
    speedKmh: params.speedKmh,
    speedMs,
    slopeRad,
    forces: {
      dragN: round(dragN, 1),
      rollingN: round(rollingN, 1),
      slopeN: round(slopeN, 1),
      totalN: round(totalN, 1),
      aeroPowerW: round(aeroPowerW, 0),
      wheelPowerW: round(wheelPowerW, 0),
      requiredPowerW: round(requiredPowerW, 0),
    },
    consumption: {
      iceL100: iceL100 == null ? null : round(iceL100, 2),
      evKwh100: evKwh100 == null ? null : round(evKwh100, 2),
      energyMj100:
        energyMjPer100({
          iceL100: iceL100,
          evKwh100: evKwh100,
          fuel: params.fuel as FuelId,
        }) === null
          ? null
          : round(
              energyMjPer100({ iceL100: iceL100, evKwh100: evKwh100, fuel: params.fuel as FuelId }) as number,
              2,
            ),
    },
    shares: {
      aeroPct: round(shares.aeroPct, 1),
      rollingPct: round(shares.rollingPct, 1),
      slopePct: round(shares.slopePct, 1),
    },
    vmax,
    sensitivity: {
      cdTarget,
      dragDeltaN: round(dragN - dragAtTarget, 1),
      vmaxGainKmh:
        vmax.solved && vmaxTarget.solved && vmax.speedKmh != null && vmaxTarget.speedKmh != null
          ? round(vmaxTarget.speedKmh - vmax.speedKmh, 1)
          : null,
      iceDeltaL100: iceL100 != null && iceTarget != null ? round(iceTarget - iceL100, 2) : null,
      evDeltaKwh100: evKwh100 != null && evTarget != null ? round(evTarget - evKwh100, 2) : null,
    },
    warnings,
  };
}

/** Значения по умолчанию для ручного ввода. */
export function defaultParams(): VehicleParams {
  return {
    brand: '',
    model: '',
    year: null,
    bodyType: 'sedan',
    widthM: 1.82,
    heightM: 1.47,
    massKg: 1450,
    clearanceM: 0.15,
    cd: null,
    cdOverride: null,
    cdSource: 'estimate',
    cdBaseOverride: null,
    frontalAreaM2: null,
    areaMode: 'auto',
    roofBox: false,
    roofRack: false,
    openWindows: false,
    aeroKit: false,
    undertray: false,
    powertrain: 'ice',
    fuel: 'petrol',
    rollingResistance: 0.011,
    drivetrainEff: 0.92,
    engineEff: 0.34,
    evEff: 0.9,
    availablePowerKw: 110,
    speedKmh: 110,
    slopeDeg: 0,
    airTempC: T_STANDARD_C,
    airPressureKPa: P_STANDARD_KPA,
    useStandardAir: true,
  };
}

export const STANDARD_RHO = RHO_DEFAULT;

function checkRange(
  errors: CoreMessage[],
  field: string,
  value: number,
  range: readonly [number, number],
  unit: Unit,
): void {
  if (!Number.isFinite(value)) {
    errors.push(coreMessage('err.number', { field }));
    return;
  }
  if (value < range[0] || value > range[1]) {
    errors.push(coreMessage('err.range', { field, min: range[0], max: range[1], unit }));
  }
}
