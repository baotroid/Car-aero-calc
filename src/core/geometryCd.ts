import { BODY_TYPES, CD_MAX, CD_MIN, type BodyTypeId } from './constants';

export interface AeroGeometry {
  lengthM?: number;
  wheelbaseM?: number;
  windscreenDeg?: number;
  rearSlopeDeg?: number;
  anglesSource?: 'manual' | 'photo';
}

export interface GeometryObservation extends AeroGeometry {
  bodyType: BodyTypeId;
  widthM: number;
  heightM: number;
  clearanceM?: number;
}

export interface GeometryReference extends GeometryObservation {
  id: string;
  /** Group nearby generations/editions together to prevent a duplicate in validation. */
  family: string;
  cd: number;
}

export type GeometryFeature = 'lengthToHeight' | 'widthToHeight' | 'wheelbaseToLength' | 'clearanceToHeight' | 'windscreenAngle' | 'rearSlopeAngle';
const BASE_FEATURES: GeometryFeature[] = ['lengthToHeight', 'widthToHeight'];
const SIDE_FEATURES: GeometryFeature[] = [...BASE_FEATURES, 'windscreenAngle', 'rearSlopeAngle'];
const DIMENSION_FEATURES: GeometryFeature[] = [...BASE_FEATURES, 'wheelbaseToLength', 'clearanceToHeight'];
export const GEOMETRY_RANGES = {
  lengthM: [1.8, 8], wheelbaseM: [1.2, 5], windscreenDeg: [1, 90], rearSlopeDeg: [1, 90],
} as const;

export interface GeometryValidation {
  families: number;
  count: number;
  baselineMae: number | null;
  geometryMae: number | null;
  interceptMae: number | null;
  error90: number | null;
  accepted: boolean;
}

interface Sample { input: number[]; record: GeometryReference }
interface Fit { means: number[]; scales: number[]; coefficients: number[]; offset: number }

export interface GeometryPrediction {
  cd: number;
  low: number;
  high: number;
  terms: Array<{ feature: GeometryFeature; delta: number }>;
  offset: number;
}

export interface GeometryModel {
  features: readonly GeometryFeature[];
  validation: GeometryValidation;
  predict(input: GeometryObservation): GeometryPrediction | null;
}

const range = (n: unknown, min: number, max: number): n is number => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
const limitCd = (x: number) => Math.min(CD_MAX, Math.max(CD_MIN, x));
const dot = (a: number[], b: number[]) => a.reduce((sum, v, k) => sum + v * b[k], 0);
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;

export function sanitizeGeometry(value: unknown): AeroGeometry | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const data = value as Record<string, unknown>;
  const clean: AeroGeometry = {};
  for (const key of Object.keys(GEOMETRY_RANGES) as (keyof typeof GEOMETRY_RANGES)[]) {
    const n = data[key];
    const [min, max] = GEOMETRY_RANGES[key];
    if (range(n, min, max)) clean[key] = n;
  }
  if (clean.lengthM && clean.wheelbaseM && clean.wheelbaseM >= clean.lengthM) delete clean.wheelbaseM;
  if ((clean.windscreenDeg || clean.rearSlopeDeg) && (data.anglesSource === 'manual' || data.anglesSource === 'photo')) clean.anglesSource = data.anglesSource;
  return Object.keys(clean).length ? clean : undefined;
}

function vector(input: GeometryObservation, features: readonly GeometryFeature[]): number[] | null {
  if (!Object.hasOwn(BODY_TYPES, input.bodyType) || !range(input.widthM, 1, 3) || !range(input.heightM, .8, 3.5)) return null;
  const shape = sanitizeGeometry(input);
  if (!shape?.lengthM) return null;
  const values: Record<GeometryFeature, number | undefined> = {
    lengthToHeight: shape.lengthM / input.heightM,
    widthToHeight: input.widthM / input.heightM,
    wheelbaseToLength: shape.wheelbaseM ? shape.wheelbaseM / shape.lengthM : undefined,
    clearanceToHeight: range(input.clearanceM, .05, .6) ? input.clearanceM / input.heightM : undefined,
    windscreenAngle: shape.windscreenDeg,
    rearSlopeAngle: shape.rearSlopeDeg,
  };
  const result = features.map((name) => values[name]);
  return result.every((x): x is number => x !== undefined) ? result : null;
}

function solve(matrix: number[][], rhs: number[]): number[] | null {
  const rows = matrix.map((row, i) => [...row, rhs[i]]);
  for (let i = 0; i < rows.length; i++) {
    let pivot = i;
    for (let j = i + 1; j < rows.length; j++) if (Math.abs(rows[j][i]) > Math.abs(rows[pivot][i])) pivot = j;
    [rows[pivot], rows[i]] = [rows[i], rows[pivot]];
    const d = rows[i][i];
    if (Math.abs(d) < 1e-10) return null;
    rows[i] = rows[i].map((n) => n / d);
    for (let j = 0; j < rows.length; j++) if (j !== i) {
      const a = rows[j][i];
      rows[j] = rows[j].map((n, k) => n - a * rows[i][k]);
    }
  }
  return rows.map((r) => r[rows.length]);
}

// Fit deviations from the existing body-type baseline. Fixed ridge penalty; no held-out labels enter a fold.
function fit(rows: Sample[]): Fit | null {
  if (rows.length < 3) return null;
  const counts = new Map<string, number>();
  for (const { record } of rows) counts.set(record.family, (counts.get(record.family) ?? 0) + 1);
  const weights = rows.map(({ record }) => 1 / counts.get(record.family)!);
  const weightSum = weights.reduce((s, w) => s + w, 0);
  const means = rows[0].input.map((_, j) => dot(rows.map(({ input }) => input[j]), weights) / weightSum);
  const scales = means.map((center, j) => Math.max(1e-4, Math.sqrt(dot(rows.map(({ input }) => (input[j] - center) ** 2), weights) / weightSum)));
  const x = rows.map(({ input }) => input.map((v, j) => (v - means[j]) / scales[j]));
  const y = rows.map(({ record }) => record.cd - BODY_TYPES[record.bodyType].cdBase);
  const offset = dot(y, weights) / weightSum;
  const gram = means.map((_, j) => means.map((_, k) => x.reduce((s, v, i) => s + weights[i] * v[j] * v[k], j === k ? 3 : 0)));
  const rhs = means.map((_, j) => x.reduce((s, v, i) => s + weights[i] * v[j] * (y[i] - offset), 0));
  const coefficients = solve(gram, rhs);
  return coefficients ? { means, scales, coefficients, offset } : null;
}

function estimate(model: Fit, input: number[], bodyType: BodyTypeId) {
  const terms = input.map((v, j) => model.coefficients[j] * (v - model.means[j]) / model.scales[j]);
  const cd = limitCd(BODY_TYPES[bodyType].cdBase + model.offset + terms.reduce((a, b) => a + b, 0));
  return { cd, terms };
}

export interface GeometryValidationFold {
  record: GeometryReference;
  baselineCd: number;
  interceptCd: number;
  geometryCd: number;
}

/** Grouped leave-family-out test. Promote only after improvement over the class baseline. */
export function trainGeometryModel(
  reference: readonly GeometryReference[],
  features = BASE_FEATURES,
  onFold?: (fold: GeometryValidationFold) => void,
): GeometryModel {
  const samples = reference.flatMap((record) => {
    const input = vector(record, features);
    return input && record.family && range(record.cd, CD_MIN, CD_MAX) ? [{ input, record }] : [];
  });
  const groups = [...new Set(samples.map(({ record }) => record.family))];
  const errors: Array<{ baseline: number; intercept: number; geometry: number; max: number }> = [];
  for (const group of groups) {
    const train = samples.filter(({ record }) => record.family !== group);
    const model = fit(train);
    if (!model) continue;
    const tests = samples.filter(({ record }) => record.family === group);
    const residuals = tests.map(({ input, record }) => {
      const geometryCd = estimate(model, input, record.bodyType).cd;
      if (onFold) {
        const baselineCd = BODY_TYPES[record.bodyType].cdBase;
        onFold({ record, baselineCd, interceptCd: limitCd(baselineCd + model.offset), geometryCd });
      }
      return Math.abs(record.cd - geometryCd);
    });
    errors.push({
      baseline: mean(tests.map(({ record }) => Math.abs(record.cd - BODY_TYPES[record.bodyType].cdBase))),
      intercept: mean(tests.map(({ record }) => Math.abs(record.cd - limitCd(BODY_TYPES[record.bodyType].cdBase + model.offset)))),
      geometry: mean(residuals),
      max: Math.max(...residuals),
    });
  }
  const baselineMae = errors.length ? mean(errors.map((e) => e.baseline)) : null;
  const geometryMae = errors.length ? mean(errors.map((e) => e.geometry)) : null;
  const interceptMae = errors.length ? mean(errors.map((e) => e.intercept)) : null;
  const sorted = errors.map((e) => e.max).sort((a, b) => a - b);
  const error90 = sorted[Math.ceil(sorted.length * .9) - 1] ?? null;
  const accepted = groups.length >= Math.max(12, 4 * features.length) && errors.length === groups.length &&
    baselineMae != null && interceptMae != null && geometryMae != null && geometryMae < baselineMae * .9 && geometryMae < interceptMae * .95;
  const trained = accepted ? fit(samples) : null;
  return {
    features,
    validation: { families: groups.length, count: samples.length, baselineMae, geometryMae, interceptMae, error90, accepted },
    predict(observation) {
      const input = vector(observation, features);
      if (!input || !trained || error90 == null) return null;
      const peers = samples.filter(({ record }) => record.bodyType === observation.bodyType);
      if (new Set(peers.map(({ record }) => record.family)).size < 4) return null;
      const scale = trained.scales;
      // Reject extrapolation: all coordinates must lie inside same-type support, with numerical tolerance only.
      if (input.some((value, j) => value < Math.min(...peers.map((s) => s.input[j])) - 1e-8 || value > Math.max(...peers.map((s) => s.input[j])) + 1e-8)) return null;
      const nearest = Math.min(...peers.map((s) => Math.sqrt(mean(input.map((v, j) => ((v - s.input[j]) / scale[j]) ** 2)))));
      if (nearest > 1.25) return null;
      const prediction = estimate(trained, input, observation.bodyType);
      const spread = Math.max(.02, error90);
      return { cd: prediction.cd, low: limitCd(prediction.cd - spread), high: limitCd(prediction.cd + spread), offset: trained.offset,
        terms: features.map((feature, j) => ({ feature, delta: prediction.terms[j] })) };
    },
  };
}

export function trainGeometryModels(references: readonly GeometryReference[]): GeometryModel[] {
  // Prefer a supported richer model; a model without validation never supplies result parameters.
  return [SIDE_FEATURES, DIMENSION_FEATURES, BASE_FEATURES].map((features) => trainGeometryModel(references, features));
}

export function observeGeometry(params: Pick<GeometryObservation, 'bodyType' | 'widthM' | 'heightM' | 'clearanceM'> & { geometry?: AeroGeometry }): GeometryObservation {
  const { bodyType, widthM, heightM, clearanceM, geometry } = params;
  return { ...geometry, bodyType, widthM, heightM, clearanceM };
}
