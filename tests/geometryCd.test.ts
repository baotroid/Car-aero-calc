import { describe, expect, it } from 'vitest';
import { trainGeometryModel, sanitizeGeometry, type GeometryReference } from '../src/core/geometryCd';
import { benchmarkReferences, geometryHoldout, geometryReferences } from '../src/data/geometryReference';
import { assessVehicleShape, closestShapeReferences, comparisonBand, estimateVehicleCd } from '../src/core/vehicleGeometry';
import { defaultParams, resolveCd } from '../src/core/vehicle';

// Synthetic observations test the estimator mechanics only. They are never used by the app.
const rows: GeometryReference[] = Array.from({ length: 16 }, (_, i) => {
  const heightM = 1.4 + (i % 3) * .03;
  const lengthM = 3.5 + .09 * i;
  return { id: `row-${i}`, family: `family-${i}`, bodyType: 'hatchback', cd: .27 + .008 * i, widthM: 1.75, heightM, lengthM };
});

describe('geometry C_d', () => {
  it('does not pass the gate by duplicating the same family', () => {
    const model = trainGeometryModel(rows.map((row) => ({ ...row, family: 'same' })));
    expect(model.validation.families).toBe(1);
    expect(model.validation.accepted).toBe(false);
    expect(model.predict(rows[8])).toBeNull();
  });

  it('reports held-out estimates without using any label from the held-out family', () => {
    const data = rows.map((row, i) => i < 2 ? { ...row, family: 'held-out' } : row);
    function predictions(reference: GeometryReference[]) {
      const output: number[][] = [];
      trainGeometryModel(reference, undefined, ({ record, baselineCd, interceptCd, geometryCd }) => {
        if (record.family === 'held-out') output.push([baselineCd, interceptCd, geometryCd]);
      });
      return output;
    }
    expect(predictions(data)).toHaveLength(2);
    expect(predictions(data.map((r) => r.family === 'held-out' ? { ...r, cd: .7 } : r))).toEqual(predictions(data));
  });

  it('does not pass from intercept improvement alone', () => {
    const model = trainGeometryModel(rows.map((row) => ({ ...row, cd: .35 })));
    expect(model.validation.geometryMae).toBeLessThan(.001);
    expect(model.validation.interceptMae).toBeLessThan(.001);
    expect(model.validation.accepted).toBe(false);
  });

  it('uses the geometry only after a grouped improvement test and rejects extrapolation', () => {
    const model = trainGeometryModel(rows);
    expect(model.validation.accepted).toBe(true);
    expect(model.validation.geometryMae).toBeLessThan(model.validation.baselineMae!);
    const shorter = model.predict(rows[4])!;
    const longer = model.predict(rows[11])!;
    expect(shorter.cd).toBeLessThan(longer.cd);
    expect(shorter.low).toBeLessThan(shorter.cd);
    expect(longer.high).toBeGreaterThan(longer.cd);
    expect(model.predict({ ...rows[4], lengthM: 7 })).toBeNull();
    expect(model.predict({ ...rows[4], bodyType: 'sedan' })).toBeNull();
  });

  it('keeps test families out of the training set', () => {
    const used = new Set(geometryReferences.map((r) => r.family));
    expect(geometryHoldout.some((r) => r.id.startsWith('toyota-gr-yaris') && r.cd === .352)).toBe(true);
    expect(geometryHoldout.some((r) => r.id === 'vw-golf-r-mk8-2022-us' && r.cd === .33)).toBe(true);
    expect(geometryHoldout.every((r) => !used.has(r.family))).toBe(true);
  });

  it('keeps manufacturer data ahead of the shape model and does not invent a missing angle', () => {
    const params = { ...defaultParams(), cd: .352, cdSource: 'manufacturer' as const, geometry: { lengthM: 3.99, windscreenDeg: 31 } };
    expect(resolveCd(params)).toMatchObject({ cd: .352, source: 'manufacturer', estimate: null });
    expect(sanitizeGeometry({ lengthM: 4, wheelbaseM: 4.1, rearSlopeDeg: 100, windscreenDeg: 31, anglesSource: 'photo' })).toEqual({ lengthM: 4, windscreenDeg: 31, anglesSource: 'photo' });
  });

  it('returns labelled body scenarios, not a purported prediction, when geometry is missing', () => {
    const params = { ...defaultParams(), bodyType: 'hatchback' as const };
    expect(assessVehicleShape(params)).toEqual({ status: 'notEnough' });
    const band = comparisonBand(params, estimateVehicleCd(params));
    expect(band.isPrediction).toBe(false);
    expect(band.low).toBeLessThan(band.high);
    const gr = benchmarkReferences.find((r) => r.id.startsWith('toyota-gr-yaris'))!;
    const [nearest] = closestShapeReferences({ ...params, widthM: gr.widthM, heightM: gr.heightM, geometry: { lengthM: gr.lengthM } });
    expect(nearest?.id).toBe(gr.id);
  });
});
