import { useState } from 'react';
import { FUEL_TYPES, G } from '../core/constants';
import { kwToHp } from '../core/format';
import { useI18n } from '../i18n/I18nProvider';
import type { CalcResult, VehicleParams } from '../core/types';
import { CdBreakdown } from './CdBreakdown';
import { AeroScenarioPanel } from './AeroScenarioPanel';
import { aeroText } from '../i18n/aeroGeometry';
import { ForceChart } from './ForceChart';
import { ShareActions } from './ShareActions';
import { SourceBadge } from './controls';

interface ResultStepProps {
  params: VehicleParams;
  result: CalcResult;
  onEdit: () => void;
  onRestart: () => void;
  notify: (message: string) => void;
}

export function ResultStep({ params, result, onEdit, onRestart, notify }: ResultStepProps) {
  const { t, n, tm, locale } = useI18n();
  const l = aeroText[locale];
  const [chartMode, setChartMode] = useState<'force' | 'power'>('force');

  const title =
    [params.brand, params.model, params.trim, params.year].filter(Boolean).join(' ') || t('result.defaultTitle');
  const fuel = FUEL_TYPES[params.fuel];

  const sourceText = result.cdEstimate
    ? (result.cdEstimate.geometryPrediction ? l.predicted : l.baseScenario)
    : result.cdSource === 'manufacturer'
      ? t('source.passport')
      : t('source.manual');

  const consumptionCard =
    result.consumption.iceL100 != null
      ? {
          value: n(result.consumption.iceL100, 2),
          unit: t('unit.l100'),
          sub: t('kpi.iceSub', { fuel: t(`fuel.${params.fuel}`), hu: n(fuel.energyJPerKg / 1e6, 1) }),
        }
      : result.consumption.evKwh100 != null
        ? { value: n(result.consumption.evKwh100, 1), unit: t('unit.kwh100'), sub: t('kpi.evSub', { eff: n(params.evEff, 2) }) }
        : { value: '—', unit: '', sub: t('kpi.consZero') };

  const iceFormula =
    result.consumption.iceL100 != null
      ? `L/100km = (P_wheel[kW] / (η_tr · η_eng · v)) · (3,6·10⁶ / (H_u · ρ_fuel)) · 100
        = (${n(result.forces.wheelPowerW / 1000, 2)} / (${n(params.drivetrainEff, 2)} · ${n(params.engineEff, 2)} · ${n(result.speedKmh, 0)}))
          · (3,6·10⁶ / (${(fuel.energyJPerKg / 1e6).toFixed(1)}·10⁶ · ${n(fuel.densityKgPerL, 3)})) · 100
        = ${n(result.consumption.iceL100, 2)} ${t('unit.l100')}`
      : null;

  const evFormula =
    result.consumption.evKwh100 != null
      ? `E[kWh/100km] = (P_wheel[W] / (η_ev · v[km/h])) · 100 / 1000
        = (${n(result.forces.wheelPowerW, 0)} / (${n(params.evEff, 2)} · ${n(result.speedKmh, 0)})) · 100 / 1000
        = ${n(result.consumption.evKwh100, 2)} ${t('unit.kwh100')}`
      : null;

  return (
    <div className="grid" style={{ gap: 18 }}>
      <section className="panel">
        <div className="flex-between">
          <div>
            <span className="section-label">{t('result.eyebrow')}</span>
            <h1 style={{ fontSize: '1.5rem' }}>{title}</h1>
            <p className="soft" style={{ fontSize: '0.88rem', marginTop: 6 }}>
              {t('result.summary', {
                speed: n(result.speedKmh, 0),
                slope: n(params.slopeDeg, 1),
                mass: n(params.massKg, 0),
                powertrain: params.powertrain === 'ev' ? t('result.ev') : params.powertrain === 'hybrid' ? t('confirm.hybrid') : t('result.ice'),
              })}
            </p>
            <p className="soft" style={{ fontSize: '0.88rem', marginTop: 2 }}>
              {params.powertrain === 'ev'
                ? t('result.ev')
                : `${params.powertrain === 'hybrid' ? t('confirm.hybrid') : t('result.ice')} · ${t(`fuel.${params.fuel}`)}`}
              {params.ratedPowerKw ? ` · ${n(params.ratedPowerKw, 0)} ${t('unit.kw')}` : ''}
            </p>
          </div>
          <div className="btn-row">
            <button className="btn" type="button" onClick={onEdit}>
              {t('result.edit')}
            </button>
            <button className="btn btn-ghost" type="button" onClick={onRestart}>
              {t('result.restart')}
            </button>
            <ShareActions params={params} result={result} notify={notify} />
          </div>
        </div>
      </section>

      <div className="kpi-grid">
        <div className="kpi accent">
          <span className="kpi-label">{t('kpi.cd')}</span>
          <span className="kpi-value">{result.cdEstimate ? `≈ ${n(result.cd, 2)}` : n(result.cd, 3)}</span>
          <span className="kpi-sub">
            <SourceBadge source={result.cdSource} />
          </span>
          <span className="kpi-sub">{l.cdA}: {n(result.cd * result.areaM2, 2)}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{t('kpi.area')}</span>
          <span className="kpi-value">
            {n(result.areaM2, 2)}
            <span className="unit">{t('unit.m2')}</span>
          </span>
          <span className="kpi-sub">
            {result.areaMode === 'auto'
              ? t('source.areaAuto')
              : result.areaMode === 'photo'
                ? params.photoAreaMethod === 'outline' ? l.outline : params.photoAreaMethod === 'box' ? l.box : t('source.areaPhoto')
                : t('source.areaManual')}
          </span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{t('kpi.drag')}</span>
          <span className="kpi-value">
            {n(result.forces.dragN, 0)}
            <span className="unit">{t('unit.n')}</span>
          </span>
          <span className="kpi-sub">{t('kpi.dragSub', { speed: n(result.speedKmh, 0) })}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{t('kpi.aeroPower')}</span>
          <span className="kpi-value">
            {n(result.forces.aeroPowerW / 1000, 1)}
            <span className="unit">{t('unit.kw')}</span>
          </span>
          <span className="kpi-sub">
            {n(kwToHp(result.forces.aeroPowerW / 1000), 1)} {t('unit.hp')}
          </span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{t('kpi.consumption')}</span>
          <span className="kpi-value">
            {consumptionCard.value}
            {consumptionCard.unit ? <span className="unit">{consumptionCard.unit}</span> : null}
          </span>
          <span className="kpi-sub">{consumptionCard.sub}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{t('kpi.share')}</span>
          <span className="kpi-value">
            {n(result.shares.aeroPct, 0)}
            <span className="unit">%</span>
          </span>
          <span className="kpi-sub">{t('kpi.shareSub')}</span>
        </div>
        <div className={`kpi ${result.vmax.solved ? 'good' : ''}`}>
          <span className="kpi-label">{t('kpi.vmax')}</span>
          <span className="kpi-value">
            {result.vmax.speedKmh != null ? n(result.vmax.speedKmh, 0) : '—'}
            <span className="unit">{t('unit.kmh')}</span>
          </span>
          <span className="kpi-sub">
            {result.vmax.solved
              ? t('kpi.vmaxSub', { power: n(params.availablePowerKw, 0) })
              : result.vmax.message
                ? tm(result.vmax.message)
                : t('kpi.vmaxUnsolved')}
          </span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{t('kpi.rho')}</span>
          <span className="kpi-value">
            {n(result.rho, 3)}
            <span className="unit">{t('unit.kgm3')}</span>
          </span>
          <span className="kpi-sub">
            {params.useStandardAir
              ? t('kpi.rhoStandard')
              : t('kpi.rhoCustom', { t: n(params.airTempC, 0), p: n(params.airPressureKPa, 0) })}
          </span>
        </div>
      </div>

      <AeroScenarioPanel params={params} result={result} />

      <div className="grid grid-2 result-pairs">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{t('forces.title')}</h2>
              <p>{t('forces.sub')}</p>
            </div>
          </div>
          <div className="breakdown">
            <Row label={t('forces.drag')} value={`${n(result.forces.dragN, 1)} ${t('unit.n')}`} />
            <Row label={t('forces.rolling')} value={`${n(result.forces.rollingN, 1)} ${t('unit.n')}`} />
            <Row label={t('forces.slope')} value={`${n(result.forces.slopeN, 1)} ${t('unit.n')}`} />
            <Row label={t('forces.total')} value={`${n(result.forces.totalN, 1)} ${t('unit.n')}`} strong />
            <Row label={t('forces.wheel')} value={`${n(result.forces.wheelPowerW / 1000, 2)} ${t('unit.kw')}`} />
            <Row label={t('forces.req')} value={`${n(result.forces.requiredPowerW / 1000, 2)} ${t('unit.kw')}`} />
          </div>
          <div className="formula" style={{ marginTop: 12 }}>
            {`F_d = ½ · ${n(result.rho, 3)} · ${result.cd.toFixed(3)} · ${n(result.areaM2, 2)} · ${n(result.speedMs, 2)}² = ${n(result.forces.dragN, 1)} ${t('unit.n')}
P_d = F_d · v = ${n(result.forces.dragN, 1)} · ${n(result.speedMs, 2)} = ${n(result.forces.aeroPowerW, 0)} ${t('unit.w')}`}
          </div>
          <p className="hint" style={{ marginTop: 10 }}>
            {result.shares.slopePct !== 0
              ? t('forces.gSlope', {
                  g: G,
                  aero: n(result.shares.aeroPct, 1),
                  roll: n(result.shares.rollingPct, 1),
                  slope: n(result.shares.slopePct, 1),
                })
              : t('forces.g', { g: G, aero: n(result.shares.aeroPct, 1), roll: n(result.shares.rollingPct, 1) })}
          </p>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{t('cons.title')}</h2>
              <p>{params.powertrain === 'ev' ? t('cons.subEv') : t('cons.subIce')}</p>
            </div>
          </div>
          <div className="breakdown">
            <Row label={t('cons.speed')} value={`${n(result.speedKmh, 0)} ${t('unit.kmh')}`} />
            <Row label={t('cons.wheel')} value={`${n(result.forces.wheelPowerW / 1000, 2)} ${t('unit.kw')}`} />
            <Row
              label={params.powertrain === 'ev' ? t('cons.sourceEv') : t('cons.sourceIce')}
              value={`${n(result.forces.requiredPowerW / 1000, 2)} ${t('unit.kw')}`}
            />
            <Row label={t('cons.energy')} value={`${n(result.consumption.energyMj100, 1)} ${t('unit.mj100')}`} />
          </div>
          <div className="formula" style={{ marginTop: 12 }}>
            {iceFormula ?? evFormula ?? t('cons.zero')}
          </div>
          <p className="hint" style={{ marginTop: 10 }}>
            {t('cons.note')}
          </p>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{t('result.explainTitle')}</h2>
            <p>{t('result.explainIntro')}</p>
          </div>
        </div>
        <ul className="soft list">
          {(['result.explainCd', 'result.explainArea', 'result.explainCdA', 'result.explainForce', 'result.explainPower', 'result.explainCons', 'result.explainShare', 'result.explainVmax'] as const).map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
      </section>

      {result.cdEstimate ? (
        <section className="panel">
          <CdBreakdown estimate={result.cdEstimate} />
        </section>
      ) : (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{t('confirm.cdTitle')}</h2>
              <p>{t('confirm.factorNote')}</p>
            </div>
          </div>
          <div className="banner info">
            <span>
              C_d = <strong>{result.cd.toFixed(3)}</strong> — {sourceText}.
            </span>
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{t('chart.title')}</h2>
            <p>{t('chart.sub')}</p>
          </div>
          <span className="spacer" />
          <div className="segmented">
            <button type="button" className={chartMode === 'force' ? 'active' : ''} onClick={() => setChartMode('force')}>
              {t('chart.forces')}
            </button>
            <button type="button" className={chartMode === 'power' ? 'active' : ''} onClick={() => setChartMode('power')}>
              {t('chart.powers')}
            </button>
          </div>
        </div>
        <ForceChart
          cd={result.cd}
          areaM2={result.areaM2}
          rho={result.rho}
          rollingResistance={params.rollingResistance}
          massKg={params.massKg}
          slopeRad={result.slopeRad}
          speedKmh={result.speedKmh}
          availablePowerW={params.availablePowerKw * 1000}
          mode={chartMode}
        />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{t('sens.title')}</h2>
            <p>{t('sens.sub')}</p>
          </div>
        </div>
        <div className="kpi-grid">
          <div className="kpi">
            <span className="kpi-label">{t('sens.cd')}</span>
            <span className="kpi-value small">{result.sensitivity.cdTarget.toFixed(3)}</span>
            <span className="kpi-sub">{t('sens.cdSub', { cd: result.cd.toFixed(3) })}</span>
          </div>
          <div className="kpi">
            <span className="kpi-label">{t('sens.force')}</span>
            <span className="kpi-value small">
              −{n(result.sensitivity.dragDeltaN, 0)} {t('unit.n')}
            </span>
            <span className="kpi-sub">{t('sens.forceSub', { speed: n(result.speedKmh, 0) })}</span>
          </div>
          <div className="kpi">
            <span className="kpi-label">{t('sens.cons')}</span>
            <span className="kpi-value small">
              {result.sensitivity.iceDeltaL100 != null
                ? `${result.sensitivity.iceDeltaL100 > 0 ? '+' : '−'}${n(Math.abs(result.sensitivity.iceDeltaL100), 2)} ${t('unit.l100')}`
                : result.sensitivity.evDeltaKwh100 != null
                  ? `${result.sensitivity.evDeltaKwh100 > 0 ? '+' : '−'}${n(Math.abs(result.sensitivity.evDeltaKwh100), 2)} ${t('unit.kwh100')}`
                  : '—'}
            </span>
            <span className="kpi-sub">{t('sens.consSub')}</span>
          </div>
          <div className="kpi">
            <span className="kpi-label">{t('sens.vmax')}</span>
            <span className="kpi-value small">
              {result.sensitivity.vmaxGainKmh != null
                ? `${result.sensitivity.vmaxGainKmh > 0 ? '+' : '−'}${n(Math.abs(result.sensitivity.vmaxGainKmh), 1)} ${t('unit.kmh')}`
                : '—'}
            </span>
            <span className="kpi-sub">{t('sens.vmaxSub')}</span>
          </div>
        </div>
        <div className="formula" style={{ marginTop: 12 }}>
          {result.vmax.solved
            ? t('sens.formula', {
                speed: n(result.vmax.speedKmh ?? 0, 1),
                ms: n(result.vmax.speedMs ?? 0, 2),
                it: result.vmax.iterations,
                res: n(result.vmax.residualW ?? 0, 3),
              })
            : result.vmax.message
              ? tm(result.vmax.message)
              : t('kpi.vmaxUnsolved')}
        </div>
      </section>

      {result.warnings.length > 0 ? (
        <div className="banner warn">
          <span>
            <strong>{t('warnings.title')}</strong>
            <ul>
              {result.warnings.map((warning) => (
                <li key={warning.code}>{tm(warning)}</li>
              ))}
            </ul>
          </span>
        </div>
      ) : null}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`breakdown-row${strong ? ' total' : ''}`}>
      <span className="label">{label}</span>
      <span className="value" style={strong ? { fontSize: '0.9rem' } : undefined}>
        {value}
      </span>
    </div>
  );
}
