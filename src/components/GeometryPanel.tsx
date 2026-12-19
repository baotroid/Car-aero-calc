import { GEOMETRY_RANGES, sanitizeGeometry } from '../core/geometryCd';
import type { VehicleParams } from '../core/types';
import { assessVehicleShape, closestShapeReferences, validatedGeometryModels } from '../core/vehicleGeometry';
import { aeroText } from '../i18n/aeroGeometry';
import { useI18n } from '../i18n/I18nProvider';
import type { VehicleOrigin } from '../state/vehicleSelection';
import { NumberField } from './controls';
import { SideGeometryPhoto } from './SideGeometryPhoto';
import { metersFromInput } from '../core/format';
import { BodySilhouette } from './BodySilhouette';

export function GeometryPanel({ params, origin, onChange }: { params: VehicleParams; origin: VehicleOrigin; onChange: (patch: Partial<VehicleParams>) => void }) {
  const { locale, t, n } = useI18n();
  const l = aeroText[locale];
  const values = params.geometry ?? {};
  const outcome = assessVehicleShape(params);
  const clean = sanitizeGeometry(values);
  const invalid = (Object.keys(GEOMETRY_RANGES) as (keyof typeof GEOMETRY_RANGES)[]).some((key) => values[key] != null && clean?.[key] == null);
  const source = (key: 'lengthM' | 'wheelbaseM') => {
    if (!values[key] || origin.kind !== 'catalog' || values[key] !== origin.record[key]) return null;
    const doc = origin.record.documents?.find((item) => item.fields.includes(key));
    return doc ? <a href={doc.url} target="_blank" rel="noreferrer" className="field-evidence">{t('confirm.valueDocument')}</a> : null;
  };
  const validation = validatedGeometryModels();
  const analogues = closestShapeReferences(params);

  return (
    <section id="sec-shape" className="panel">
      <div className="panel-head"><div><h2>{l.geometry}</h2><p>{l.geometryIntro}</p></div></div>
      <div className="grid grid-2">
        <NumberField label={l.length} unit={t('unit.m')} value={values.lengthM ?? 0} step={.001} showZeroAsEmpty hint={l.optional} detail={source('lengthM')}
          onChange={(lengthM) => onChange({ geometry: { ...values, lengthM: metersFromInput(lengthM) || undefined } })} />
        <NumberField label={l.wheelbase} unit={t('unit.m')} value={values.wheelbaseM ?? 0} step={.001} showZeroAsEmpty hint={l.optional} detail={source('wheelbaseM')}
          onChange={(wheelbaseM) => onChange({ geometry: { ...values, wheelbaseM: metersFromInput(wheelbaseM) || undefined } })} />
      </div>
      <BodySilhouette
        bodyType={params.bodyType}
        lengthM={values.lengthM}
        heightM={params.heightM}
        wheelbaseM={values.wheelbaseM}
        clearanceM={params.clearanceM}
        windscreenDeg={values.windscreenDeg}
        rearSlopeDeg={values.rearSlopeDeg}
        caption={`${l.silhouette}. ${l.silhouetteHint}`}
        windscreenLabel={l.windscreen}
        rearLabel={l.rear}
        onAngleChange={(patch) => {
          const next = { ...values, anglesSource: 'manual' as const };
          if (patch.windscreenDeg != null) next.windscreenDeg = patch.windscreenDeg;
          if (patch.rearSlopeDeg != null) next.rearSlopeDeg = patch.rearSlopeDeg;
          onChange({ geometry: next });
        }}
      />
      {invalid && <p className="hint error" role="status">{l.invalid}</p>}
      {values.anglesSource && (values.windscreenDeg || values.rearSlopeDeg) ? <p className="hint">{values.anglesSource === 'photo' ? l.anglePhoto : l.angleManual}</p> : null}
      <details style={{ marginTop: 12 }}>
        <summary style={{ cursor: 'pointer' }}>{l.angles}</summary>
        <SideGeometryPhoto onApply={(angles) => onChange({ geometry: { ...values, ...angles, anglesSource: 'photo' } })} />
      </details>
      <div className="banner info" style={{ marginTop: 12 }}>
        {params.cd != null && params.cdOverride == null ? l.factory : outcome.status === 'prediction' ? l.predicted : l[outcome.status]}
      </div>
      {(values.windscreenDeg || values.rearSlopeDeg) && !(outcome.status === 'prediction' && outcome.prediction.terms.some((term) => term.feature === 'windscreenAngle')) ? <p className="hint">{l.unused}</p> : null}
      {analogues.length ? <details style={{ marginTop: 12 }}>
        <summary style={{ cursor: 'pointer' }}>{l.referenceShapes}</summary>
        <ul className="soft list">{analogues.map((a) => <li key={a.id}><a href={a.document} target="_blank" rel="noreferrer">{a.name}</a> · C_d {n(a.cd, 3)}</li>)}</ul>
      </details> : null}
      <details style={{ marginTop: 12 }}>
        <summary style={{ cursor: 'pointer' }}>{l.validation}</summary>
        <ul className="soft list">
          {validation.map(({ features, validation: v }) => <li key={features.join(',')}>
            <strong>{features.map((feature) => l[feature]).join(' · ')}</strong><br />
            {v.families} {l.familyCount} · {l.baseError}: {v.baselineMae == null ? '—' : n(v.baselineMae, 3)} · {l.geometryError}: {v.geometryMae == null ? '—' : n(v.geometryMae, 3)} · {v.accepted ? l.accepted : l.rejected}
          </li>)}
        </ul>
      </details>
    </section>
  );
}
