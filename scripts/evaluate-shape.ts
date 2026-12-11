import { benchmarkReferences, geometryHoldout, geometryReferences } from '../src/data/geometryReference';
import { BODY_TYPES } from '../src/core/constants';
import { trainGeometryModels } from '../src/core/geometryCd';

const models = trainGeometryModels(geometryReferences);
console.log(`Published references: ${benchmarkReferences.length}; calibration: ${geometryReferences.length}; reserved Yaris/Golf families: ${geometryHoldout.length}.`);
for (const { features, validation } of models) console.log(features.join(', '), JSON.stringify(validation));
for (const row of geometryHoldout.filter(({ id }) => id.startsWith('toyota-gr-yaris') || id === 'vw-golf-r-mk8-2022-us')) {
  const prediction = models.map((m) => m.predict(row)).find((p) => p != null);
  console.log(`${row.id}: manufacturer ${row.cd}; body baseline ${BODY_TYPES[row.bodyType].cdBase}; geometry ${prediction ? prediction.cd.toFixed(3) : 'not released'}`);
}
