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

  it('scenario uses entered shape: clearance, photo angles and traced area change the estimate (Dolphin case)', () => {
    const base = { ...defaultParams(), bodyType: 'hatchback' as const, widthM: 1.77, heightM: 1.587, clearanceM: 0.14, massKg: 1405 };
    const plain = estimateVehicleCd(base);
    expect(plain.cd).toBeCloseTo(0.319, 3);
    const shaped = estimateVehicleCd({
      ...base,
      geometry: { lengthM: 4.15, wheelbaseM: 2.7, windscreenDeg: 25.6, rearSlopeDeg: 38, anglesSource: 'photo' as const },
      areaMode: 'photo' as const, frontalAreaM2: 2.32,
    });
    expect(shaped.cd).toBeLessThan(plain.cd);
    expect(shaped.cd).toBeCloseTo(0.308, 3);
    const ids = shaped.contributions.map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(['clearance', 'windscreen', 'rearSlope', 'fill']));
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
