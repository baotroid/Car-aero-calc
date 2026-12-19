import { benchmarkReferences, geometryReferences } from '../data/geometryReference';
import { BODY_TYPES, CD_MAX, CD_MIN } from './constants';
import { estimateCd } from './cd';
import { defaultSilhouetteAngles } from './bodySilhouette';
import { observeGeometry, sanitizeGeometry, trainGeometryModels, type GeometryPrediction } from './geometryCd';
import type { CdEstimate, VehicleParams } from './types';

let models: ReturnType<typeof trainGeometryModels> | undefined;
export const validatedGeometryModels = () => models ??= trainGeometryModels(geometryReferences);

export type GeometryOutcome =
  | { status: 'prediction'; prediction: GeometryPrediction }
  | { status: 'notEnough' | 'notValidated' | 'outside' | 'modified' | 'overridden' };

export function assessVehicleShape(p: VehicleParams): GeometryOutcome {
  if (p.cdBaseOverride != null) return { status: 'overridden' };
  if ([p.roofBox, p.roofRack, p.openWindows, p.aeroKit, p.undertray].some(Boolean)) return { status: 'modified' };
  if (!p.geometry?.lengthM || !(p.widthM > 0) || !(p.heightM > 0)) return { status: 'notEnough' };
  const all = validatedGeometryModels();
  const input = observeGeometry(p);
  for (const model of all) {
    const prediction = model.predict(input);
    if (prediction) return { status: 'prediction', prediction };
  }
  return { status: all.some((m) => m.validation.accepted) ? 'outside' : 'notValidated' };
}

export function estimateVehicleCd(p: VehicleParams): CdEstimate {
  // Введённая пользователем форма ( длина/углы/площадь по фото ) учитывается
  // в сценарии: углы сравниваются с типовыми для кузова, заполнение силуэта —
  // с k_fill кузова. Это прозрачные сценарные поправки, не валидированная модель.
  const shape = sanitizeGeometry(p.geometry);
  const angles = defaultSilhouetteAngles(p.bodyType);
  const body = BODY_TYPES[p.bodyType];
  const fill = body && p.areaMode !== 'auto' && p.frontalAreaM2 != null && p.widthM > 0 && p.heightM > 0
    ? { ratio: p.frontalAreaM2 / (p.widthM * p.heightM), ref: body.kFill }
    : undefined;
  const legacy = estimateCd({
    bodyType: p.bodyType, clearanceM: p.clearanceM, roofBox: p.roofBox, roofRack: p.roofRack,
    openWindows: p.openWindows, aeroKit: p.aeroKit, undertray: p.undertray, baseOverride: p.cdBaseOverride,
    windscreen: shape?.windscreenDeg != null ? { deg: shape.windscreenDeg, refDeg: angles.windscreenDeg } : undefined,
    rearSlope: shape?.rearSlopeDeg != null ? { deg: shape.rearSlopeDeg, refDeg: angles.rearSlopeDeg } : undefined,
    fill,
  });
  const outcome = assessVehicleShape(p);
  if (outcome.status !== 'prediction') return legacy;
  // The model was validated as a complete stock-vehicle estimate. Do not layer the old clearance heuristic on top.
  const cd = Number(outcome.prediction.cd.toFixed(3));
  return { ...legacy, cd, raw: cd, contributions: [], deltaSum: cd - legacy.base, clamped: false,
    geometryPrediction: outcome.prediction };
}

/** Similar documented silhouettes are shown as examples, never substituted as the patient's coefficient. */
export function closestShapeReferences(p: VehicleParams) {
  const length = sanitizeGeometry(p.geometry)?.lengthM;
  if (!length || !(p.widthM >= 1 && p.widthM <= 3 && p.heightM >= .8 && p.heightM <= 3.5)) return [];
  return benchmarkReferences.filter((r) => r.bodyType === p.bodyType && r.lengthM != null).map((r) => ({
    r,
    distance: Math.hypot((length / p.heightM - r.lengthM! / r.heightM) / .35, (p.widthM / p.heightM - r.widthM / r.heightM) / .2),
  })).filter((item) => item.distance <= 1).sort((a, b) => a.distance - b.distance).slice(0, 3).map(({ r }) => r);
}

export function comparisonBand(p: VehicleParams, estimate: CdEstimate): { low: number; high: number; isPrediction: boolean } {
  if (estimate.geometryPrediction) return { low: estimate.geometryPrediction.low, high: estimate.geometryPrediction.high, isPrediction: true };
  const body = BODY_TYPES[p.bodyType];
  // These are comparison scenarios only. Cover the existing type envelope and documented same-type examples.
  const known = benchmarkReferences.filter((r) => r.bodyType === p.bodyType).map((r) => r.cd);
  const baseLow = Math.min(body.cdMin, ...known);
  const baseHigh = Math.max(body.cdMax, ...known);
  const shift = estimate.cd - body.cdBase;
  return { low: Math.max(CD_MIN, Math.min(estimate.cd, baseLow + shift)), high: Math.min(CD_MAX, Math.max(estimate.cd, baseHigh + shift)), isPrediction: false };
}
