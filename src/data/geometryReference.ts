import raw from './aeroBenchmarks.json';
import extra from './aeroBenchmarksExtra.json';
import { BODY_TYPES, type BodyTypeId } from '../core/constants';
import type { GeometryReference } from '../core/geometryCd';

// Keep both complete model families out of calibration for the GR Yaris vs Golf R comparison.
const demonstrationFamilies = new Set(['toyota-yaris', 'vw-golf']);
// These releases quote a best/conditional C_d; the dimension row does not establish that tested setup.
const unmatchedAeroSetups = new Set(['vw-id7-fastback-2023-eu', 'skoda-octavia-10-tsi-2020-eu']);

export interface SourcedGeometryReference extends GeometryReference { name: string; document: string }

export const benchmarkReferences: readonly SourcedGeometryReference[] = [...raw.vehicles, ...extra.vehicles].flatMap((row) => {
  if (unmatchedAeroSetups.has(row.id) || row.cdStatus !== 'published' || row.cdScope === 'body_style' || !row.docs.cd || !row.docs.geometry ||
    row.widthM == null || row.heightM == null || row.lengthM == null || !Object.hasOwn(BODY_TYPES, row.bodyType)) return [];
  return [{
    id: row.id, family: row.family, bodyType: row.bodyType as BodyTypeId, cd: row.cd,
    name: `${row.brand} ${row.model} ${row.generation} · ${row.year} ${row.market}${'variant' in row && row.variant ? ` · ${row.variant}` : ''}`,
    document: row.docs.cd,
    widthM: row.widthM, heightM: row.heightM, lengthM: row.lengthM,
    wheelbaseM: row.wheelbaseM ?? undefined, clearanceM: row.clearanceM ?? undefined,
    windscreenDeg: row.windscreenDeg ?? undefined, rearSlopeDeg: row.rearSlopeDeg ?? undefined,
  }];
});

export const geometryReferences = benchmarkReferences.filter((r) => !demonstrationFamilies.has(r.family));
export const geometryHoldout = benchmarkReferences.filter((r) => demonstrationFamilies.has(r.family));
