import { useMemo, useState } from 'react';
import { presetTitle, type CarPreset } from '../api/presetCore';
import { matchGenerationPhoto, matchingDocumentedCars } from '../data/vehicleEvidence';
import { matchesEngine } from '../api/presetCore';
import type { Identity, VehicleOrigin } from '../state/vehicleSelection';
import { frontalAreaFromDimensions, kFillFor } from '../core/area';
import { estimateVehicleCd } from '../core/vehicleGeometry';
import { aeroText } from '../i18n/aeroGeometry';
import { BODY_TYPE_LIST, FUEL_LIST, INPUT_LIMITS, type BodyTypeId } from '../core/constants';
import { kwToHp, metersFromInput } from '../core/format';
import type { CalcResult, VehicleParams } from '../core/types';
import type { CoreMessage } from '../core/messages';
import { useI18n } from '../i18n/I18nProvider';
import { AeroMark } from './AeroMark';
import { BrandBadge } from './BrandBadge';
import { FieldEvidence, InputsOrigin } from './VehicleEvidence';
import { CdBreakdown } from './CdBreakdown';
import { NumberField, PowerField, Segmented, SelectField, SourceBadge, TextField, Toggle } from './controls';
import { PhotoArea } from './PhotoArea';
import { GeometryPanel } from './GeometryPanel';

interface ConfirmStepProps {
  params: VehicleParams;
  origin: VehicleOrigin;
  onChange: (patch: Partial<VehicleParams>) => void;
  onIdentity: (patch: Partial<Identity>) => void;
  onPick: (record: CarPreset) => void;
  onBack: () => void;
  onCalculate: () => void;
  preview: CalcResult | null;
  errors: CoreMessage[];
}

type CdMode = 'estimate' | 'manufacturer' | 'manual';

export function ConfirmStep({ params, origin, onChange, onIdentity, onPick, onBack, onCalculate, preview, errors }: ConfirmStepProps) {
  const { t, n, tm, locale } = useI18n();
  const l = aeroText[locale];

  const cdMode: CdMode = params.cdOverride != null ? 'manual' : params.cd != null ? 'manufacturer' : 'estimate';
  const candidates = origin.kind !== 'catalog' ? matchingDocumentedCars(params).filter((car) => matchesEngine(car, {
    kind: params.powertrain === 'ev' ? 'ev' : params.powertrain === 'hybrid' ? 'hybrid' : (params.ratedPowerKw || params.fuel !== 'petrol' ? params.fuel : undefined),
    ratedPowerKw: params.ratedPowerKw,
  })) : [];
  const photo = matchGenerationPhoto(params);
  const carTitle = [params.brand, params.model, params.trim, params.year].filter(Boolean).join(' ') || t('result.defaultTitle');
  const estimate = useMemo(() => estimateVehicleCd(params), [params]);

  const validDimensions = params.widthM >= INPUT_LIMITS.widthM[0] && params.widthM <= INPUT_LIMITS.widthM[1] &&
    params.heightM >= INPUT_LIMITS.heightM[0] && params.heightM <= INPUT_LIMITS.heightM[1];
  const autoArea = validDimensions ? frontalAreaFromDimensions(params.bodyType, params.widthM, params.heightM) : null;

  const bodyOptions = BODY_TYPE_LIST.map((body) => ({ value: body.id, label: t(`body.${body.id}`) }));
  const fuelOptions = FUEL_LIST.map((fuel) => ({ value: fuel.id, label: t(`fuel.${fuel.id}`) }));

  const fieldError = (field: string): string | undefined => {
    const issue = errors.find((error) => error.params?.field === field);
    return issue ? tm(issue) : undefined;
  };

  // В режиме «По фото» без применённой оценки ошибка «требуется значение A»
  // непонятна: поля A там нет, надо нажать «Применить к расчёту» под фото.
  const errorText = (error: CoreMessage): string =>
    error.params?.field === 'area' && params.areaMode === 'photo' && params.frontalAreaM2 == null
      ? t('confirm.areaPhotoPending')
      : tm(error);

  const setCdMode = (mode: CdMode) => {
    if (mode === 'estimate') onChange({ cd: null, cdOverride: null, cdSource: 'estimate' });
    if (mode === 'manufacturer') onChange({ cdOverride: null, cd: params.cd ?? (origin.kind === 'catalog' ? origin.original.cd : null) ?? 0, cdSource: 'manufacturer' });
    if (mode === 'manual') onChange({ cdOverride: params.cdOverride ?? params.cd ?? estimate.cd, cdSource: 'manual' });
  };

  const cdValue = cdMode === 'estimate' ? estimate.cd : ((cdMode === 'manual' ? params.cdOverride : params.cd) ?? estimate.cd);
  const areaValue = params.areaMode === 'auto' ? autoArea : params.frontalAreaM2;
  const areaText = areaValue ? `${n(areaValue, 2)} ${t('unit.m2')}` : '—';
  const cdText = cdValue ? (cdMode === 'estimate' ? `≈ ${n(cdValue, 2)}` : n(cdValue, 3)) : '—';
  const areaSourceLabel =
    params.areaMode === 'auto'
      ? t('source.areaAuto')
      : params.areaMode === 'photo'
        ? params.photoAreaMethod === 'outline' ? l.outline : params.photoAreaMethod === 'box' ? l.box : t('source.areaPhoto')
        : t('source.areaManual');

  const consumptionText =
    preview?.consumption.iceL100 != null
      ? `${n(preview.consumption.iceL100, 2)} ${t('unit.l100')}`
      : preview?.consumption.evKwh100 != null
        ? `${n(preview.consumption.evKwh100, 1)} ${t('unit.kwh100')}`
        : '—';

  return (
    <>
      <div className="layout-split">
        <div>
          {/* ── Навигация по разделам ── */}
          <nav className="section-nav" aria-label={t('confirm.navLabel')}>
            {[
              { id: 'sec-source', label: t('confirm.dataTitle') },
              { id: 'sec-car', label: t('confirm.navCar') },
              { id: 'sec-dims', label: t('confirm.navDims') },
              { id: 'sec-shape', label: l.geometry },
              { id: 'sec-cd', label: t('confirm.navCd') },
              { id: 'sec-power', label: t('confirm.navPower') },
              { id: 'sec-conditions', label: t('confirm.navConditions') },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className="section-nav-btn"
                onClick={(event) => {
                  const section = document.getElementById(item.id);
                  const navHeight = event.currentTarget.closest('nav')?.offsetHeight ?? 0;
                  const header = document.querySelector<HTMLElement>('.topbar');
                  const headerHeight = header && getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0;
                  if (section) window.scrollBy({ top: section.getBoundingClientRect().top - navHeight - headerHeight - 8, behavior: 'instant' });
                }}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* ── Происхождение данных ── */}
          <section className="panel provenance" id="sec-source">
            <div className="panel-head">
              <div>
                <h2>{t('confirm.dataTitle')}</h2>
                <p>{t('confirm.dataSub')}</p>
              </div>
            </div>
            <div className="provenance-title">
              {params.brand && <BrandBadge brand={params.brand} size={38} decorative />}
              <span>{carTitle}</span>
            </div>
            <div className="provenance-grid">
              <div className="provenance-photo">
                <VehiclePhoto key={photo?.url ?? 'none'} photo={photo} brand={params.brand} />
              </div>

              <div className="provenance-info">
                <div className="provenance-source">
                  <span className={"badge " + (origin.kind === 'catalog' ? 'badge-neutral' : 'badge-manual')}>
                    {t(origin.kind === 'catalog' ? (origin.catalog === 'local' ? 'search.sourceLocal' : 'search.sourceServer') :
                      origin.kind === 'shared' ? 'confirm.sharedEntry' : 'confirm.manualEntry')}
                  </span>
                  <SourceBadge source={cdMode} />
                  <span className="badge badge-neutral">{areaSourceLabel}</span>
                </div>

                <dl className="provenance-facts">
                  <div>
                    <dt>{t('confirm.summaryCd')}</dt>
                    <dd>{cdText}</dd>
                  </div>
                  <div>
                    <dt>{t('confirm.area')}</dt>
                    <dd>
                      {areaText}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('confirm.mass')}</dt>
                    <dd>
                      {params.massKg ? `${n(params.massKg, 0)} ${t('unit.kg')}` : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('confirm.power')}</dt>
                    <dd>
                      {params.availablePowerKw ? `${n(params.availablePowerKw, 0)} ${t('unit.kw')}` : '—'}
                    </dd>
                  </div>
                </dl>

                <InputsOrigin key={origin.kind === 'catalog' ? origin.record.id : origin.kind} origin={origin} />
                {candidates.length > 0 && <div className="candidate-list">
                  <p className="hint">{t('confirm.chooseVersion')}</p>
                  {candidates.map((car) => <button key={car.id} type="button" className="btn btn-sm" onClick={() => onPick(car)}>
                    {presetTitle(car)}
                  </button>)}
                </div>}
                <div className="btn-row">
                  <button className="btn btn-sm" type="button" onClick={onBack}>
                    {t('confirm.openCatalog')}
                  </button>
                  <button className="btn btn-sm btn-primary" type="button" onClick={onCalculate} disabled={errors.length > 0}>
                    {t('confirm.showResult')}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* ── Идентификация ── */}
          <section className="panel" id="sec-car">
            <div className="panel-head">
              <div>
                <h2>{t('confirm.fieldsTitle')}</h2>
                <p>{t('confirm.fieldsSub')}</p>
              </div>
              <span className="spacer" />
              <span className="badge badge-neutral">C_d: {cdText}</span>
            </div>
            <div className="grid grid-2">
              <TextField
                label={t('confirm.brand')}
                value={params.brand}
                placeholder={t('confirm.brandPlaceholder')}
                onChange={(value) => onIdentity({ brand: value })}
              />
              <TextField
                label={t('confirm.model')}
                value={params.model}
                placeholder={t('confirm.modelPlaceholder')}
                onChange={(value) => onIdentity({ model: value })}
              />
              <NumberField
                label={t('confirm.year')}
                value={params.year ?? 0}
                min={INPUT_LIMITS.year[0]}
                max={INPUT_LIMITS.year[1]}
                step={1}
                hint={t('confirm.yearOptional')}
                showZeroAsEmpty
                onChange={(value) => onIdentity({ year: value > 0 ? Math.round(value) : null })}
              />
              <SelectField
                label={t('confirm.bodyType')}
                value={params.bodyType}
                options={bodyOptions}
                onChange={(value) => onChange({ bodyType: value as BodyTypeId, ...(params.areaMode === 'photo' ? { areaMode: 'auto', frontalAreaM2: null } : {}) })}
                hint={t('confirm.kfillHint', { k: n(kFillFor(params.bodyType), 2), base: estimate.base.toFixed(3) })}
              />
            </div>
          </section>

          {/* ── Габариты и мидель ── */}
          <section className="panel" id="sec-dims">
            <div className="panel-head">
              <div>
                <h2>{t('confirm.dimsTitle')}</h2>
                <p>{t('confirm.dimsSub')}</p>
              </div>
            </div>
            <div className="grid grid-3">
              <NumberField
                label={t('confirm.width')}
                unit={t('unit.m')}
                value={params.widthM}
                min={INPUT_LIMITS.widthM[0]}
                max={INPUT_LIMITS.widthM[1]}
                onChange={(value) => onChange({ widthM: metersFromInput(value), ...(params.areaMode === 'photo' ? { areaMode: 'auto', frontalAreaM2: null } : {}) })}
                showZeroAsEmpty
                error={fieldError('width')}
                detail={<FieldEvidence field="widthM" params={params} origin={origin} />}
              />
              <NumberField
                label={t('confirm.height')}
                unit={t('unit.m')}
                value={params.heightM}
                min={INPUT_LIMITS.heightM[0]}
                max={INPUT_LIMITS.heightM[1]}
                onChange={(value) => onChange({ heightM: metersFromInput(value), ...(params.areaMode === 'photo' ? { areaMode: 'auto', frontalAreaM2: null } : {}) })}
                showZeroAsEmpty
                error={fieldError('height')}
                detail={<FieldEvidence field="heightM" params={params} origin={origin} />}
              />
              <NumberField
                label={t('confirm.mass')}
                unit={t('unit.kg')}
                value={params.massKg}
                min={INPUT_LIMITS.massKg[0]}
                max={INPUT_LIMITS.massKg[1]}
                step={10}
                onChange={(value) => onChange({ massKg: value })}
                showZeroAsEmpty
                error={fieldError('mass')}
                detail={<FieldEvidence field="massKg" params={params} origin={origin} />}
              />
              <NumberField
                label={t('confirm.clearance')}
                unit={t('unit.m')}
                value={params.clearanceM}
                min={INPUT_LIMITS.clearanceM[0]}
                max={INPUT_LIMITS.clearanceM[1]}
                step={0.005}
                hint={t('confirm.clearanceHint')}
                onChange={(value) => onChange({ clearanceM: value })}
                showZeroAsEmpty
                error={fieldError('clearance')}
                detail={<FieldEvidence field="clearanceM" params={params} origin={origin} />}
              />
              <div className="field">
                <span className="field-label">
                  {t('confirm.area')} <span className="unit">, {t('unit.m2')}</span>
                </span>
                <div className="segmented">
                  <button
                    type="button"
                    className={params.areaMode === 'auto' ? 'active' : ''}
                    onClick={() => onChange({ areaMode: 'auto', frontalAreaM2: null })}
                  >
                    {t('confirm.areaAuto')}
                  </button>
                  <button
                    type="button"
                    className={params.areaMode === 'manual' ? 'active' : ''}
                    onClick={() => onChange({ areaMode: 'manual', frontalAreaM2: params.frontalAreaM2 ?? autoArea })}
                  >
                    {t('confirm.areaManual')}
                  </button>
                  <button
                    type="button"
                    className={params.areaMode === 'photo' ? 'active' : ''}
                    onClick={() => { if (params.areaMode !== 'photo') onChange({ areaMode: 'photo', frontalAreaM2: null }); }}
                  >
                    {t('confirm.areaPhoto')}
                  </button>
                </div>
                <span className="hint">
                  {params.areaMode === 'auto'
                    ? autoArea != null ? t('confirm.areaHintAuto', { area: n(autoArea, 2) }) : t('confirm.areaNeedsDimensions')
                    : params.areaMode === 'photo'
                      ? params.frontalAreaM2 == null ? t('confirm.areaPhotoPending') : t('confirm.areaHintPhoto')
                      : t('confirm.areaHintManual')}
                </span>
              </div>
              {params.areaMode === 'manual' ? (
                <NumberField
                  label={t('confirm.areaValue')}
                  unit={t('unit.m2')}
                  value={params.frontalAreaM2 ?? 0}
                  showZeroAsEmpty
                  detail={params.areaMode === 'manual' && <FieldEvidence field="frontalAreaM2" params={params} origin={origin} />}
                  min={INPUT_LIMITS.frontalAreaM2[0]}
                  max={INPUT_LIMITS.frontalAreaM2[1]}
                  step={0.01}
                  onChange={(value) => onChange({ frontalAreaM2: value, areaMode: 'manual' })}
                  error={fieldError('area')}
                />
              ) : null}
            </div>

            {params.areaMode === 'photo' ? (
              <div style={{ marginTop: 14 }}>
                <PhotoArea
                  key={JSON.stringify([params.brand, params.model, params.year])}
                  bodyType={params.bodyType}
                  widthM={params.widthM}
                  heightM={params.heightM}
                  onApply={(result) => {
                    const r3 = (v: number) => Math.round(v * 1000) / 1000;
                    onChange({
                      widthM: r3(result.widthM),
                      heightM: r3(result.heightM),
                      frontalAreaM2: r3(result.areaM2),
                      areaMode: 'photo',
                      photoAreaMethod: result.method,
                    });
                  }}
                  onCancel={() => onChange({ areaMode: 'auto', frontalAreaM2: null })}
                />
              </div>
            ) : null}
          </section>

          <GeometryPanel key={JSON.stringify([params.brand, params.model, params.year])} params={params} origin={origin} onChange={onChange} />

          {/* ── C_d ── */}
          <section className="panel" id="sec-cd">
            <div className="panel-head">
              <div>
                <h2>{t('confirm.cdTitle')}</h2>
                <p>{t('confirm.cdSub')}</p>
              </div>
              <span className="spacer" />
              <SourceBadge source={cdMode} />
            </div>

            <div className="grid" style={{ gap: 12 }}>
              <Segmented
                label={t('confirm.cdSource')}
                options={[
                  { value: 'estimate' as CdMode, label: t('confirm.cdEstimateOpt') },
                  { value: 'manufacturer' as CdMode, label: t('confirm.cdPassportOpt') },
                  { value: 'manual' as CdMode, label: t('confirm.cdManualOpt') },
                ]}
                value={cdMode}
                onChange={setCdMode}
              />

              {cdMode === 'estimate' ? (
                <div className="grid" style={{ gap: 12 }}>
                  <CdBreakdown estimate={estimate} />
                  <div className="grid grid-2">
                    <NumberField
                      label={t('confirm.cdBase')}
                      value={params.cdBaseOverride ?? 0}
                      showZeroAsEmpty
                      min={INPUT_LIMITS.cd[0]}
                      max={INPUT_LIMITS.cd[1]}
                      step={0.001}
                      hint={t('confirm.cdBaseHint')}
                      error={fieldError('cdBase')}
                      detail={<FieldEvidence field="cdBaseOverride" params={params} origin={origin} />}
                      onChange={(value) => onChange({ cdBaseOverride: value <= 0 ? null : value })}
                    />
                    <div className="field">
                      <span className="field-label">{t('confirm.cdResult')}</span>
                      <div className="input readonly">{estimate.cd.toFixed(3)}</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-2">
                  <NumberField
                    label={t('confirm.summaryCd')}
                    value={(cdMode === 'manual' ? params.cdOverride : params.cd) ?? 0}
                    showZeroAsEmpty
                    error={fieldError(cdMode === 'manual' ? 'cdOverride' : 'cd')}
                    detail={cdMode === 'manufacturer' && <FieldEvidence field="cd" params={params} origin={origin} />}
                    min={INPUT_LIMITS.cd[0]}
                    max={INPUT_LIMITS.cd[1]}
                    step={0.001}
                    hint={cdMode === 'manual' ? t('confirm.cdManualHint') : t('confirm.cdPassportHint')}
                    onChange={(value) => (cdMode === 'manual' ? onChange({ cdOverride: value }) : onChange({ cd: value }))}
                  />
                  <div className="field">
                    <span className="field-label">{t('confirm.cdCompare')}</span>
                    <div className="input readonly">
                      {estimate.cd.toFixed(3)}
                      <span className="muted"> {t('confirm.cdCompareSuffix')}</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="divider" />
              <span className="section-label" style={{ marginBottom: 0 }}>
                {t('confirm.factors')}
              </span>
              <div className="toggle-row">
                <Toggle label={t('confirm.factorRoofBox')} checked={params.roofBox} onChange={(v) => onChange({ roofBox: v })} />
                <Toggle
                  label={t('confirm.factorRoofRack')}
                  checked={params.roofRack}
                  onChange={(v) => onChange({ roofRack: v })}
                />
                <Toggle
                  label={t('confirm.factorOpenWindows')}
                  checked={params.openWindows}
                  onChange={(v) => onChange({ openWindows: v })}
                />
                <Toggle label={t('confirm.factorAeroKit')} checked={params.aeroKit} onChange={(v) => onChange({ aeroKit: v })} />
                <Toggle
                  label={t('confirm.factorUndertray')}
                  checked={params.undertray}
                  onChange={(v) => onChange({ undertray: v })}
                />
              </div>
              {cdMode !== 'estimate' ? <span className="hint">{t('confirm.factorNote')}</span> : null}
            </div>
          </section>

          {/* ── Силовая установка ── */}
          <section className="panel" id="sec-power">
            <div className="panel-head">
              <div>
                <h2>{t('confirm.powerTitle')}</h2>
                <p>{t('confirm.powerSub')}</p>
              </div>
            </div>
            <div className="grid grid-2">
              <Segmented
                label={t('confirm.powertrain')}
                options={[
                  { value: 'ice' as const, label: t('confirm.ice') },
                  { value: 'hybrid' as const, label: t('confirm.hybrid') },
                  { value: 'ev' as const, label: t('confirm.ev') },
                ]}
                value={params.powertrain}
                onChange={(value) => onChange({ powertrain: value })}
                hint={params.powertrain === 'ev' ? t('confirm.evHint') : params.powertrain === 'hybrid' ? t('confirm.hybridHint') : t('confirm.iceHint')}
              />
              {params.powertrain !== 'ev' ? (
                <SelectField
                  label={t('confirm.fuel')}
                  value={params.fuel}
                  options={fuelOptions}
                  onChange={(value) => onChange({ fuel: value })}
                  hint={t('confirm.fuelHint')}
                />
              ) : null}
              <NumberField
                label={t('confirm.cr')}
                value={params.rollingResistance}
                min={INPUT_LIMITS.rollingResistance[0]}
                max={INPUT_LIMITS.rollingResistance[1]}
                step={0.001}
                hint={t('confirm.crHint')}
                onChange={(value) => onChange({ rollingResistance: value })}
              />
              <NumberField
                label={t('confirm.drivetrain')}
                value={params.drivetrainEff}
                min={INPUT_LIMITS.drivetrainEfficiency[0]}
                max={INPUT_LIMITS.drivetrainEfficiency[1]}
                step={0.01}
                hint={t('confirm.drivetrainHint')}
                onChange={(value) => onChange({ drivetrainEff: value })}
              />
              {params.powertrain !== 'ev' ? (
                <NumberField
                  label={t('confirm.engineEff')}
                  value={params.engineEff}
                  min={0.2}
                  max={INPUT_LIMITS.efficiency[1]}
                  step={0.01}
                  hint={t('confirm.engineEffHint')}
                  onChange={(value) => onChange({ engineEff: value })}
                />
              ) : (
                <NumberField
                  label={t('confirm.evEff')}
                  value={params.evEff}
                  min={0.5}
                  max={1}
                  step={0.01}
                  hint={t('confirm.evEffHint')}
                  onChange={(value) => onChange({ evEff: value })}
                />
              )}
              <div className="field">
                <PowerField label={l.ratedPower} valueKw={params.ratedPowerKw ?? 0} minKw={1} maxKw={3000} stepKw={1} showZeroAsEmpty hint={l.optional}
                  onChangeKw={(kw) => onChange({ ratedPowerKw: kw > 0 && kw <= 3000 ? kw : undefined })}
                  detail={<FieldEvidence field="ratedPowerKw" params={params} origin={origin} />} />
                {params.ratedPowerKw && params.drivetrainEff > 0 && <button type="button" className="btn btn-sm" style={{ justifySelf: 'start' }}
                  onClick={() => onChange({ availablePowerKw: Math.round((params.ratedPowerKw ?? 0) * params.drivetrainEff) })}>
                  {t('confirm.power')}: {n(Math.round(params.ratedPowerKw * params.drivetrainEff), 0)} {t('unit.kw')} (P × η)
                </button>}
              </div>
              <PowerField
                label={t('confirm.power')}
                valueKw={params.availablePowerKw}
                minKw={INPUT_LIMITS.availablePowerKw[0]}
                maxKw={INPUT_LIMITS.availablePowerKw[1]}
                stepKw={1}
                hint={t('confirm.powerHint', {
                  hp: n(kwToHp(params.availablePowerKw / params.drivetrainEff) ?? 0, 0),
                })}
                onChangeKw={(kw) => onChange({ availablePowerKw: kw })}
                showZeroAsEmpty
                error={fieldError('power')}
                detail={<FieldEvidence field="availablePowerKw" params={params} origin={origin} />}
              />
            </div>
          </section>

          {/* ── Режим и атмосфера ── */}
          <section className="panel" id="sec-conditions">
            <div className="panel-head">
              <div>
                <h2>{t('confirm.condTitle')}</h2>
                <p>{t('confirm.condSub')}</p>
              </div>
            </div>
            <div className="grid grid-2">
              <NumberField
                label={t('confirm.speed')}
                unit={t('unit.kmh')}
                value={params.speedKmh}
                min={INPUT_LIMITS.speedKmh[0]}
                max={INPUT_LIMITS.speedKmh[1]}
                step={5}
                onChange={(value) => onChange({ speedKmh: value })}
              />
              <div className="field">
                <span className="field-label">
                  {t('confirm.speedQuick')} <span className="unit">{n(params.speedKmh, 0)} {t('unit.kmh')}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={250}
                  step={5}
                  value={params.speedKmh}
                  aria-label={t('confirm.speedQuick')}
                  onChange={(event) => onChange({ speedKmh: Number(event.target.value) })}
                />
              </div>
              <NumberField
                label={t('confirm.slope')}
                unit={t('unit.deg')}
                value={params.slopeDeg}
                min={INPUT_LIMITS.slopeDeg[0]}
                max={INPUT_LIMITS.slopeDeg[1]}
                step={0.5}
                hint={t('confirm.slopeHint')}
                onChange={(value) => onChange({ slopeDeg: value })}
              />
              <div className="field">
                <span className="field-label">{t('confirm.air')}</span>
                <Toggle
                  label={t('confirm.airStandard')}
                  checked={params.useStandardAir}
                  onChange={(value) => onChange({ useStandardAir: value })}
                />
                <span className="hint">{t('confirm.airHint')}</span>
              </div>
              {!params.useStandardAir ? (
                <>
                  <NumberField
                    label={t('confirm.temp')}
                    unit={t('unit.c')}
                    value={params.airTempC}
                    min={INPUT_LIMITS.airTempC[0]}
                    max={INPUT_LIMITS.airTempC[1]}
                    step={1}
                    onChange={(value) => onChange({ airTempC: value })}
                  />
                  <NumberField
                    label={t('confirm.pressure')}
                    unit={t('unit.kpa')}
                    value={params.airPressureKPa}
                    min={INPUT_LIMITS.airPressureKPa[0]}
                    max={INPUT_LIMITS.airPressureKPa[1]}
                    step={1}
                    onChange={(value) => onChange({ airPressureKPa: value })}
                  />
                </>
              ) : null}
            </div>
          </section>

          <div className="btn-row" style={{ marginTop: 18 }}>
            <button className="btn" type="button" onClick={onBack}>
              {t('confirm.toSearch')}
            </button>
            <button className="btn btn-primary" type="button" onClick={onCalculate} disabled={errors.length > 0}>
              {t('confirm.calculate')}
            </button>
          </div>
        </div>

        {/* ── Сводка ── */}
        <aside className="sticky-aside">
          <section className="panel">
            <div className="flex-between" style={{ marginBottom: 12 }}>
              <h3 style={{ fontSize: '0.95rem' }}>{t('confirm.summary')}</h3>
              <SourceBadge source={cdMode} />
            </div>
            <div className="grid grid-2" style={{ gap: 10 }}>
              <Summary label={t('confirm.summaryCd')} value={cdText} />
              <Summary label={t('confirm.summaryArea')} value={areaText} />
              <Summary label={t('confirm.summaryRho')} value={preview ? `${n(preview.rho, 3)} ${t('unit.kgm3')}` : '—'} />
              <Summary label={t('confirm.summaryDrag')} value={preview ? `${n(preview.forces.dragN, 0)} ${t('unit.n')}` : '—'} />
              <Summary
                label={t('confirm.summaryPower')}
                value={preview ? `${n(preview.forces.aeroPowerW / 1000, 1)} ${t('unit.kw')}` : '—'}
              />
              <Summary label={t('confirm.summaryCons')} value={consumptionText} />
            </div>

            {preview ? (
              <p className="hint" style={{ marginTop: 12 }}>
                {t('confirm.summaryNote', {
                  share: n(preview.shares.aeroPct, 0),
                  vmax: preview.vmax.speedKmh != null ? n(preview.vmax.speedKmh, 0) : '—',
                })}
              </p>
            ) : null}

            {errors.length > 0 ? (
              <div className="banner danger" style={{ marginTop: 12 }}>
                <span>
                  <strong>{t('confirm.summaryErrors')}</strong>
                  <ul>
                    {errors.slice(0, 6).map((error) => (
                      <li key={`${error.code}-${error.params?.field ?? ''}`}>{errorText(error)}</li>
                    ))}
                  </ul>
                </span>
              </div>
            ) : (
              <button className="btn btn-primary btn-block" type="button" style={{ marginTop: 14 }} onClick={onCalculate}>
                {t('confirm.calculate')}
              </button>
            )}
          </section>

          <div className="banner">
            <span>{t('confirm.formulaNote')}</span>
          </div>
          <div className="aside-mark" aria-hidden>
            <AeroMark width={340} height={125} decorative />
          </div>
        </aside>
      </div>

      {/* ── Закреплённая панель действий: доступна без прокрутки ── */}
      <div className="action-bar">
        <div className="action-bar-inner">
          <div className="action-chips">
            <span className="chip">
              <b>C_d</b> {cdText}
            </span>
            <span className="chip">
              <b>F_d</b> {preview ? `${n(preview.forces.dragN, 0)} ${t('unit.n')}` : '—'}
            </span>
            <span className="chip">
              <b>P_d</b> {preview ? `${n(preview.forces.aeroPowerW / 1000, 1)} ${t('unit.kw')}` : '—'}
            </span>
            {errors.length > 0 ? (
              <span className="chip chip-error">{t('confirm.summaryErrors')} {errors.length}</span>
            ) : null}
          </div>
          <button className="btn btn-primary" type="button" onClick={onCalculate} disabled={errors.length > 0}>
            {t('confirm.showResult')}
          </button>
        </div>
      </div>
    </>
  );
}

function VehiclePhoto({ photo, brand }: { photo: ReturnType<typeof matchGenerationPhoto>; brand: string }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  if (!photo || failed) return <div className="photo-placeholder muted">
    {brand && <BrandBadge brand={brand} size={66} />}
    <span>{t(failed ? 'confirm.imageUnavailable' : 'confirm.noMatchedPhoto')}</span>
  </div>;

  const description = photo.picturedYear
    ? t('confirm.photoExactExample', { model: photo.generation, year: photo.picturedYear })
    : t('confirm.photoGenerationExample', { model: photo.generation });
  const licenseUrl = photo.license === 'CC0 1.0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : 'https://creativecommons.org/licenses/by-sa/4.0/';
  return <figure className="vehicle-photo">
    <a href={photo.sourceUrl} target="_blank" rel="noreferrer" className="photo-link">
      <img src={photo.url} alt={description} onError={() => setFailed(true)} />
    </a>
    <figcaption className="photo-credit">
      {description}<br />
      <a href={photo.sourceUrl} target="_blank" rel="noreferrer">{photo.credit}</a>{' · '}
      <a href={licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a>
    </figcaption>
  </figure>;
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="kpi" style={{ padding: '10px 12px' }}>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value small">{value}</span>
    </div>
  );
}
