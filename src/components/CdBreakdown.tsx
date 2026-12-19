import { cdFormula } from '../core/cd';
import type { CdEstimate } from '../core/types';
import { useI18n } from '../i18n/I18nProvider';
import { aeroText } from '../i18n/aeroGeometry';
import { SourceBadge } from './controls';

/** Пошаговая расшифровка расчётной оценки C_d с формулой и ограничением коридора. */
export function CdBreakdown({ estimate }: { estimate: CdEstimate }) {
  const { t, n, locale } = useI18n();
  const l = aeroText[locale];
  const prediction = estimate.geometryPrediction;
  if (prediction) {
    const terms = [{ key: 'offset', value: prediction.offset }, ...prediction.terms.map(({ feature, delta }) => ({ key: feature, value: delta }))] as const;
    return <div className="grid" style={{ gap: 10 }}>
      <h3>{l.predicted}</h3>
      <p className="hint">C_d ≈ {n(prediction.cd, 2)} · {n(prediction.low, 2)}–{n(prediction.high, 2)}. {l.supportedBand}</p>
      <div className="breakdown">
        <div className="breakdown-row"><span className="label">{t('cd.base', { body: t(`body.${estimate.bodyType}`).toLowerCase() })}</span><span className="value">{n(estimate.base, 2)}</span></div>
        {terms.map(({ key, value }) => <div className="breakdown-row" key={key}>
          <span className="label">{l[key]}</span><span className="value">{value >= 0 ? '+' : '−'}{n(Math.abs(value), 3)}</span>
        </div>)}
      </div>
    </div>;
  }

  return (
    <div className="grid" style={{ gap: 10 }}>
      <div className="flex-between">
        <span className="section-label" style={{ marginBottom: 0 }}>
          {t('cd.title')}
        </span>
        <SourceBadge source="estimate" />
      </div>

      <span className="hint">{l.baseScenario}</span>
      <div className="breakdown">
        <div className="breakdown-row">
          <span className="label">{t('cd.base', { body: t(`body.${estimate.bodyType}`).toLowerCase() })}</span>
          <span className="value">{estimate.base.toFixed(3)}</span>
        </div>
        {estimate.contributions.map((item) => {
          const direction = item.params?.direction;
          const params = typeof direction === 'string'
            ? { ...item.params, direction: t(`${item.code}.${direction}`) }
            : item.params;
          return (
          <div className="breakdown-row" key={item.id}>
            <span className="label">{t(item.code, params)}</span>
            <span className="value" style={{ color: item.delta > 0 ? 'var(--delta-plus)' : 'var(--delta-minus)' }}>
              {item.delta > 0 ? '+' : '−'}
              {Math.abs(item.delta).toFixed(3)}
            </span>
          </div>
          );
        })}
        {estimate.contributions.length === 0 ? (
          <div className="breakdown-row">
            <span className="label muted">{t('cd.noFactors')}</span>
            <span className="value">±0.000</span>
          </div>
        ) : null}
        <div className="breakdown-row total">
          <span className="label">
            {t('cd.total', {
              base: estimate.base.toFixed(3),
              sign: estimate.deltaSum >= 0 ? '+' : '−',
              delta: Math.abs(estimate.deltaSum).toFixed(3),
            })}
          </span>
          <span className="value">{estimate.raw.toFixed(3)}</span>
        </div>
        {estimate.clamped ? (
          <div className="breakdown-row clamp">
            <span className="label">{t('cd.clamp', { min: estimate.min.toFixed(2), max: estimate.max.toFixed(2) })}</span>
            <span className="value">{estimate.cd.toFixed(3)}</span>
          </div>
        ) : null}
      </div>

      <div className="formula">{cdFormula(estimate)}</div>
      <span className="hint">
        {t('cd.corridor', { min: n(estimate.typicalMin, 2), max: n(estimate.typicalMax, 2) })}
      </span>
    </div>
  );
}
