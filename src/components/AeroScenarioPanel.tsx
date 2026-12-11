import { computeVehicle } from '../core/vehicle';
import type { CalcResult, VehicleParams } from '../core/types';
import { comparisonBand } from '../core/vehicleGeometry';
import { aeroText } from '../i18n/aeroGeometry';
import { useI18n } from '../i18n/I18nProvider';

export function AeroScenarioPanel({ params, result }: { params: VehicleParams; result: CalcResult }) {
  const { locale, t, n } = useI18n();
  const l = aeroText[locale];
  if (!result.cdEstimate) return null;
  const band = comparisonBand(params, result.cdEstimate);
  const lower = computeVehicle({ ...params, cdOverride: band.low });
  const upper = computeVehicle({ ...params, cdOverride: band.high });
  const energy = (r: CalcResult) => r.consumption.iceL100 != null ? `${n(r.consumption.iceL100, 2)} ${t('unit.l100')}` : r.consumption.evKwh100 != null ? `${n(r.consumption.evKwh100, 2)} ${t('unit.kwh100')}` : '—';
  return (
    <section className="panel" aria-label={l.scenarios}>
      <h3>{l.scenarios}</h3>
      <p className="hint" style={{ margin: '6px 0 12px' }}>{band.isPrediction ? l.supportedBand : l.scenarioBand}</p>
      <div className="grid grid-2">
        {([ [l.low, lower], [l.high, upper] ] as const).map(([label, row]) => (
          <div className="provenance-facts" key={label}>
            <div><strong>{label}</strong><span>C_d ≈ {n(row.cd, 2)}</span></div>
            <div><span className="hint">{l.cdA}</span><strong>{n(row.cd * row.areaM2, 2)}</strong></div>
            <div><span className="hint">F_d</span><strong>{n(row.forces.dragN, 0)} {t('unit.n')}</strong></div>
            <div><span className="hint">{l.consumption}</span><strong>{energy(row)}</strong></div>
          </div>
        ))}
      </div>
    </section>
  );
}
