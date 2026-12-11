// Diagnostic only. These rows are not imported by the application.
import { BODY_TYPES } from '../src/core/constants';
import { trainGeometryModel, type GeometryReference, type GeometryValidationFold } from '../src/core/geometryCd';
import { geometryReferences } from '../src/data/geometryReference';
import rows from './shape-body-types.json';

const newRows = rows.map(({ id, brand, bodyType, cd, mm: [l, w, h], strict }) => ({
  id, family: id, brand, bodyType: bodyType as GeometryReference['bodyType'], cd, lengthM: l / 1000, widthM: w / 1000, heightM: h / 1000, strict,
}));
const sedan = newRows.filter((r) => r.bodyType === 'sedan');
const suv = newRows.filter((r) => r.bodyType === 'suv');
const strict = newRows.filter((r) => r.strict);
const abs = Math.abs;
const cols = ['baselineCd', 'interceptCd', 'geometryCd'] as const;
const round = (x: number) => Number(x.toFixed(7));
function run(label: string, rows: GeometryReference[], detail = false) {
  const folds: GeometryValidationFold[] = [];
  const { validation } = trainGeometryModel(rows, undefined, (f) => folds.push(f));
  for (const [k, key] of cols.entries()) {
    const families = new Set(folds.map((f) => f.record.family));
    const mae = [...families].map((family) => {
      const test = folds.filter((f) => f.record.family === family);
      return test.reduce((s, f) => s + abs(f[key] - f.record.cd), 0) / test.length;
    }).reduce((s, x) => s + x, 0) / families.size;
    const metric = [validation.baselineMae, validation.interceptMae, validation.geometryMae][k];
    if (metric === null || abs(mae - metric) > 1e-12) throw new Error(`MAE mismatch: ${label} ${key}`);
  }
  console.log(label, JSON.stringify(validation));
  if (detail) {
    for (const f of folds) console.log([f.record.id, f.record.cd, ...cols.map((key) => round(f[key]))].join('\t'));
    for (const body of ['sedan', 'suv'] as const) {
      const test = folds.filter((f) => f.record.bodyType === body);
      console.log(`${body} n=${test.length} base=${BODY_TYPES[body].cdBase} MAE:`, cols.map((key) => round(test.reduce((s, f) => s + abs(f[key] - f.record.cd), 0) / test.length)));
    }
  }
}
run('Sedans, fit within type', sedan);
run('SUVs, fit within type', suv);
run('Sedans + SUVs, shared fit', newRows, true);
run('Strict documented width subset', strict);
const vwGroup = new Set(['Audi', 'Porsche', 'Volkswagen', 'Škoda']);
const hyundaiGroup = new Set(['Hyundai', 'Kia', 'Genesis']);
run('Hold out automaker groups rather than model families', newRows.map((r) => ({
  ...r, family: vwGroup.has(r.brand) ? 'Volkswagen Group' : hyundaiGroup.has(r.brand) ? 'Hyundai Motor Group' : r.brand,
})));
run('Expanded current calibration', [...geometryReferences, ...newRows]);
run('Existing calibration', [...geometryReferences]);
