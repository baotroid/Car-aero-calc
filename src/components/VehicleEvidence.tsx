import type { MouseEvent, ReactNode } from 'react';
import type { VehicleParams } from '../core/types';
import type { DocumentedField } from '../data/vehicleEvidence';
import { useI18n } from '../i18n/I18nProvider';
import { aeroText } from '../i18n/aeroGeometry';
import type { VehicleOrigin } from '../state/vehicleSelection';
import { presetTitle } from '../api/presetCore';

const recordId = 'vehicle-specification-record';

type DataField = 'widthM' | 'heightM' | 'massKg' | 'clearanceM' | 'availablePowerKw' | 'ratedPowerKw' | 'frontalAreaM2' | 'cd' | 'cdBaseOverride';

function openDetails(event: MouseEvent<HTMLAnchorElement>) {
  const details = document.getElementById(recordId);
  if (!(details instanceof HTMLDetailsElement)) return;
  event.preventDefault();
  details.open = true;
  details.querySelector('summary')?.focus({ preventScroll: true });
  details.scrollIntoView({ block: 'center', behavior: 'auto' });
}

export function FieldEvidence({ field, params, origin }: { field: DataField; params: VehicleParams; origin: VehicleOrigin }) {
  const { t } = useI18n();
  if (params[field] == null || params[field] === 0) return null;
  if (origin.kind === 'manual') return <span className="field-evidence">{t('confirm.userValue')}</span>;
  if (origin.kind === 'shared') return <span className="field-evidence">{t('confirm.sharedValue')}</span>;
  if (params[field] !== origin.original[field] ||
    (field === 'availablePowerKw' && params.drivetrainEff !== origin.original.drivetrainEff) ||
    (field === 'frontalAreaM2' && params.areaMode !== origin.original.areaMode)) {
    return <span className="field-evidence">{t('confirm.editedValue')}</span>;
  }
  const documentField: DocumentedField = field === 'availablePowerKw' || field === 'ratedPowerKw' ? 'powerKw' : field === 'cdBaseOverride' ? 'cd' : field;
  const doc = origin.record.documents?.find((item) => item.fields.includes(documentField));
  if (doc) {
    return <a className="field-evidence" href={doc.url} target="_blank" rel="noreferrer" title={doc.title}>
      {t(field === 'availablePowerKw' ? 'confirm.powerDocument' : 'confirm.valueDocument')}
    </a>;
  }
  return <a className="field-evidence" href={`#${recordId}`} onClick={openDetails}>{t('confirm.valueCatalog')}</a>;
}

export function InputsOrigin({ origin }: { origin: VehicleOrigin }) {
  const { t, n, locale } = useI18n();
  const l = aeroText[locale];
  // Render the live form separately; the record below is the original, not edited input.
  if (origin.kind !== 'catalog') {
    return <p className="hint">{t(origin.kind === 'shared' ? 'confirm.sharedNotice' : 'confirm.manualNotice')}</p>;
  }
  const car = origin.record;
  const documents = car.documents ?? [];
  const source = (field: DocumentedField): ReactNode => {
    const doc = documents.find((item) => item.fields.includes(field));
    return doc
      ? <a href={doc.url} target="_blank" rel="noreferrer">{doc.title} · {t(doc.type === 'secondary' ? 'confirm.secondarySource' : 'confirm.manufacturerSource')}</a>
      : t('confirm.noDocumentForValue');
  };
  const format = (value: number | null, unit: string, digits: number) => value ? `${n(value, digits)} ${unit}`.trim() : '—';
  const rows: Array<[DocumentedField, string, string]> = [
    ['widthM', t('confirm.width'), format(car.widthM, t('unit.m'), 3)],
    ['heightM', t('confirm.height'), format(car.heightM, t('unit.m'), 3)],
    ['lengthM', l.length, format(car.lengthM ?? null, t('unit.m'), 3)],
    ['wheelbaseM', l.wheelbase, format(car.wheelbaseM ?? null, t('unit.m'), 3)],
    ['massKg', t('confirm.mass'), car.massRangeKg ? `${n(car.massRangeKg[0], 0)}–${n(car.massRangeKg[1], 0)} ${t('unit.kg')}` : format(car.massKg, t('unit.kg'), 0)],
    ['clearanceM', t('confirm.clearance'), format(car.clearanceM, t('unit.m'), 3)],
    ['powerKw', t('confirm.enginePower'), format(car.powerKw, t('unit.kw'), 0)],
    ['frontalAreaM2', t('confirm.area'), format(car.frontalAreaM2, t('unit.m2'), 3)],
    ['cd', t('confirm.summaryCd'), format(car.cd, '', 3)],
  ];
  return <div className="inputs-origin">
    <p className="hint">{t(documents.length ? 'confirm.documentedNotice' : 'confirm.unsourcedNotice')}</p>
    <details id={recordId}>
      <summary>{t('confirm.originalRecord')}</summary>
      <div className="origin-record-content">
        <p><strong>{presetTitle(car)}</strong> <code>{car.id}</code></p>
        <dl>
          {rows.map(([field, label, value]) => <div key={field}>
            <dt>{label}</dt><dd>{value}{value !== '—' ? <small>{source(field)}</small> : null}</dd>
          </div>)}
        </dl>
        {origin.catalog === 'server' && <a href={`/api/models/${encodeURIComponent(car.id)}`} target="_blank" rel="noreferrer">{t('confirm.serverRecordLink')}</a>}
      </div>
    </details>
  </div>;
}
