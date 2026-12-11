import { BODY_TYPES, CD_FACTORS, CD_MAX, CD_MIN, type BodyTypeId } from './constants';
import type { CdContribution, CdEstimate } from './types';

export interface CdEstimatorInput {
  bodyType: BodyTypeId;
  /** Дорожный просвет, м (если известен) */
  clearanceM?: number | null;
  roofBox?: boolean;
  roofRack?: boolean;
  openWindows?: boolean;
  aeroKit?: boolean;
  undertray?: boolean;
  /** Переопределение базового C_d (например, если известен заводской) */
  baseOverride?: number | null;
}

export function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * Расчётная оценка C_d по типу кузова с аддитивными поправками:
 *
 *   C_d,est = clamp( C_d,base + Σ ΔC_d,i , 0.18 , 0.75 )
 *
 * Оценка всегда явно помечается как «расчётная» и никогда не подменяет
 * паспортное значение, если оно задано. Тексты поправок формируются в интерфейсе
 * по коду (code) — ядро не зависит от языка.
 */
export function estimateCd(input: CdEstimatorInput): CdEstimate {
  const body = BODY_TYPES[input.bodyType];
  if (!body) throw new RangeError(`Неизвестный тип кузова: ${input.bodyType}`);

  const contributions: CdContribution[] = [];

  const clearance = input.clearanceM;
  if (typeof clearance === 'number' && Number.isFinite(clearance) && clearance > 0) {
    const rawDelta = (clearance - body.clearanceRef) * CD_FACTORS.clearancePerM;
    const delta = clamp(rawDelta, CD_FACTORS.clearanceDeltaMin, CD_FACTORS.clearanceDeltaMax);
    if (Math.abs(delta) >= 0.0005) {
      contributions.push({
        id: 'clearance',
        code: 'factor.clearance',
        delta: round(delta, 3),
        params: {
          clearance: clearance.toFixed(2),
          ref: body.clearanceRef.toFixed(2),
          direction: clearance >= body.clearanceRef ? 'above' : 'below',
        },
      });
    }
  }

  if (input.roofBox) {
    contributions.push({ id: 'roofBox', code: 'factor.roofBox', delta: CD_FACTORS.roofBox });
  }
  if (input.roofRack) {
    contributions.push({ id: 'roofRack', code: 'factor.roofRack', delta: CD_FACTORS.roofRack });
  }
  if (input.openWindows) {
    contributions.push({ id: 'openWindows', code: 'factor.openWindows', delta: CD_FACTORS.openWindows });
  }
  if (input.aeroKit) {
    contributions.push({ id: 'aeroKit', code: 'factor.aeroKit', delta: CD_FACTORS.aeroKit });
  }
  if (input.undertray) {
    contributions.push({ id: 'undertray', code: 'factor.undertray', delta: CD_FACTORS.undertray });
  }

  const base = input.baseOverride ?? body.cdBase;
  if (!Number.isFinite(base) || base <= 0) throw new RangeError('Базовый C_d должен быть положительным числом');

  const deltaSum = round(
    contributions.reduce((acc, item) => acc + item.delta, 0),
    3,
  );
  const raw = round(base + deltaSum, 4);
  const cd = round(clamp(raw, CD_MIN, CD_MAX), 3);

  return {
    bodyType: body.id,
    bodyLabel: body.label,
    base,
    contributions,
    deltaSum,
    cd,
    raw,
    clamped: cd !== round(raw, 3),
    min: CD_MIN,
    max: CD_MAX,
    typicalMin: body.cdMin,
    typicalMax: body.cdMax,
  };
}

/**
 * Формула без слов: C_d = 0.310 + 0.036 = 0.346 → ограничение 0.18…0.75.
 * Локализуется только приписка об ограничении (в интерфейсе).
 */
export function cdFormula(estimate: CdEstimate): string {
  const base = estimate.base.toFixed(3);
  const sum = estimate.deltaSum;
  const sumText = sum === 0 ? '' : ` ${sum > 0 ? '+' : '−'} ${Math.abs(sum).toFixed(3)}`;
  const clampNote = estimate.clamped ? ` → ${CD_MIN}…${CD_MAX}` : '';
  return `C_d = ${base}${sumText} = ${estimate.cd.toFixed(3)}${clampNote}`;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
