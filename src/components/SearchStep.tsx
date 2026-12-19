import { useEffect, useMemo, useRef, useState } from 'react';
import { api, type ModelRecord } from '../api/client';
import { matchesEngine, presetTitle, type CarPreset, type EngineFilter } from '../api/presetCore';
import { generationBrandForQuery, generationBrands, loadGenerationBrand } from '../data/generationCatalog';

type CatalogModule = typeof import('../api/presets');
import { aeroText } from '../i18n/aeroGeometry';
import { PowerField, SelectField } from './controls';
import { BODY_TYPES } from '../core/constants';
import { useI18n } from '../i18n/I18nProvider';
import { identityFromQuery, type Identity } from '../state/vehicleSelection';
import { AeroMark } from './AeroMark';
import { BrandBadge } from './BrandBadge';
import type { VehicleParams } from '../core/types';
import { carKey, clearRecent, listRecent, loadDraft, type StoredCar } from '../state/localCars';

interface SearchStepProps {
  onPick: (record: CarPreset, catalog: 'local' | 'server') => void;
  onManual: (identity: Identity, engine: EngineFilter) => void;
  /** T6.4: возобновить черновик/недавний автомобиль из localStorage. */
  onResume?: (params: VehicleParams) => void;
}

export function SearchStep({ onPick, onManual, onResume }: SearchStepProps) {
  const { t, n, locale } = useI18n();
  const l = aeroText[locale];
  const [query, setQuery] = useState('');
  const [engine, setEngine] = useState<EngineFilter>({});
  const [open, setOpen] = useState(false);
  const [remoteResult, setRemote] = useState<{ query: string; items: ModelRecord[] } | null>(null);
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [catalog, setCatalog] = useState<CatalogModule | null>(null);
  const [genRecords, setGenRecords] = useState<CarPreset[]>([]);
  const [recent, setRecent] = useState<StoredCar[]>(() => listRecent());
  const [draft] = useState<StoredCar | null>(() => loadDraft());
  const draftEntry = draft && onResume && (recent.length === 0 || carKey(draft.params) !== carKey(recent[0].params) || draft.savedAt > recent[0].savedAt) ? draft : null;
  const boxRef = useRef<HTMLDivElement | null>(null);

  // Каталог (пресеты + документированные записи) — ленивый чанк, не в стартовой загрузке.
  useEffect(() => {
    let cancelled = false;
    import('../api/presets').then((m) => { if (!cancelled) setCatalog(m); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  // T6.1: файл поколения марки подгружается только при вводе марки.
  useEffect(() => {
    const brand = generationBrandForQuery(query);
    if (!brand) { setGenRecords([]); return; }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      loadGenerationBrand(brand.slug).then((records) => { if (!cancelled) setGenRecords(records); }).catch(() => undefined);
    }, 150);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [query]);

  const local = useMemo(() => (catalog ? catalog.searchPresets(query, 8, engine) : []), [catalog, query, engine]);
  const generations = useMemo(() => (catalog ? catalog.searchCars(genRecords, query, 8, engine).filter((car) => !local.some((c) => c.id === car.id)) : []), [catalog, genRecords, query, engine, local]);
  const suggestions = [...local, ...generations];
  const remote = remoteResult?.query === query ? remoteResult.items.filter((item) => matchesEngine(item, engine) && !suggestions.some((car) => car.id === item.id)) : [];
  const hasEngineFilter = !!engine.kind || engine.ratedPowerKw != null;

  useEffect(() => {
    let cancelled = false;
    api
      .health()
      .then(() => !cancelled && setServerOnline(true))
      .catch(() => !cancelled && setServerOnline(false));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!serverOnline || query.trim().length < 2) {
      setRemote(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api
        .searchModels(query, 8)
        .then((res) => !cancelled && setRemote({ query, items: res.items }))
        .catch(() => !cancelled && setRemote(null));
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, serverOnline]);

  useEffect(() => {
    const onDocClick = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const pickPreset = (preset: CarPreset) => {
    setOpen(false);
    onPick(preset, 'local');
  };

  const pickRemote = (item: ModelRecord) => {
    if (!Object.hasOwn(BODY_TYPES, item.bodyType)) return;
    setOpen(false);
    onPick({ ...item, bodyType: item.bodyType as CarPreset['bodyType'] }, 'server');
  };

  return (
    <div className="grid" style={{ gap: 20 }}>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">{t('search.eyebrow')}</span>
          <h1>{t('search.title')}</h1>
          <p>{t('search.lead')}</p>
        </div>
        <div className="hero-art" aria-hidden>
          <AeroMark width={440} height={162} decorative />
        </div>
      </section>

      <div className="panel">
        <div className="flex" style={{ marginBottom: 12 }}>
          <span className="section-label" style={{ marginBottom: 0 }}>
            {t('search.findTitle')}
          </span>
          <span className={`badge ${serverOnline ? 'badge-pass' : 'badge-neutral'} badge-status`}>
            {serverOnline === null
              ? t('search.apiChecking')
              : serverOnline
                ? t('search.badgeOnline')
                : t('search.badgeOffline')}
          </span>
        </div>

        <div className="search-box" ref={boxRef}>
          <span className="search-icon" aria-hidden>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
          </span>
          <input
            className="search-input"
            placeholder={t('search.placeholder')}
            value={query}
            aria-label={t('search.aria')}
            onFocus={() => setOpen(true)}
            onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
          />

          {open && (suggestions.length > 0 || remote.length > 0) ? (
            <div className="suggestions" role="listbox">
              {suggestions.map((car) => (
                <button
                  key={car.id}
                  className="suggestion"
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => pickPreset(car)}
                >
                  <BrandBadge brand={car.brand} size={34} decorative />
                  <span>
                    <strong>{presetTitle(car)}</strong>
                    <span className="suggestion-sub">
                      {t('search.bodyLine', {
                        body: t(`body.${car.bodyType}`),
                        cd: car.cd != null ? car.cd.toFixed(2) : t('source.estimateShort'),
                      })}
                    </span>
                    <span className="suggestion-sub">{l.engineKinds[car.powertrain === 'ev' ? 'ev' : car.powertrain === 'hybrid' ? 'hybrid' : car.fuel]} · {n(car.powerKw, 0)} {t('unit.kw')}</span>
                  </span>
                  <span className="meta">{t('search.sourceLocal')}</span>
                </button>
              ))}
              {remote.map((item) => (
                <button
                  key={`api-${item.id}`}
                  className="suggestion"
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => pickRemote(item)}
                >
                  <BrandBadge brand={item.brand} size={34} decorative />
                  <span>
                    <strong>{presetTitle(item)}</strong>
                    <span className="suggestion-sub">
                      {t('search.bodyLine', {
                        body: t(`body.${item.bodyType}`),
                        cd: item.cd != null ? item.cd.toFixed(2) : t('source.estimateShort'),
                      })}
                    </span>
                    <span className="suggestion-sub">{l.engineKinds[item.powertrain === 'ev' ? 'ev' : item.powertrain === 'hybrid' ? 'hybrid' : item.fuel]} · {n(item.powerKw, 0)} {t('unit.kw')}</span>
                  </span>
                  <span className="meta">{t('search.sourceServer')}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="grid grid-2" style={{ marginTop: 12 }}>
          <SelectField label={l.engineFilter} value={engine.kind ?? ''}
            options={[{ value: '', label: l.anyEngine }, ...Object.entries(l.engineKinds).map(([value, label]) => ({ value, label }))]}
            onChange={(kind) => { setEngine((prev) => ({ ...prev, kind: (kind || undefined) as EngineFilter['kind'] })); setOpen(true); }} />
          <PowerField label={l.ratedPower} valueKw={engine.ratedPowerKw ?? 0} minKw={1} maxKw={3000} stepKw={1} showZeroAsEmpty hint={l.optional}
            onChangeKw={(kw) => { setEngine((prev) => ({ ...prev, ratedPowerKw: kw > 0 ? kw : undefined })); setOpen(true); }} />
        </div>

        <p className="hint" style={{ marginTop: 10 }}>{l.searchExact}</p>
        {(hasEngineFilter || query.trim().length > 1) && !suggestions.length && !remote.length && <p className="hint" role="status">{l.noMatches}</p>}
        {query.trim().length > 2 && <p className="hint">
          <a href={`https://www.google.com/search?${new URLSearchParams({ q: `${query.trim()} ${engine.kind ? `${engine.kind} ` : ''}${engine.ratedPowerKw ? `${engine.ratedPowerKw} kW ` : ''}manufacturer technical specifications drag coefficient PDF` })}`}
            target="_blank" rel="noreferrer">{l.findDocuments}</a>
        </p>}
        {(hasEngineFilter || query.trim().length > 1) && !open && (suggestions.length || remote.length) ?
          <button type="button" className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => setOpen(true)}>{t('search.findTitle')}</button> : null}

        <div className="btn-row" style={{ marginTop: 14 }}>
          <button className="btn btn-primary" type="button" onClick={() => onManual(identityFromQuery(query), engine)}>
            {t('search.manualBtn')}
          </button>
          <button
            className="btn"
            type="button"
            disabled={!catalog?.presets.cars[0]}
            onClick={() => {
              const first = catalog?.presets.cars[0];
              if (first) pickPreset(first);
            }}
          >
            {t('search.exampleBtn', { car: catalog?.presets.cars[0] ? presetTitle(catalog.presets.cars[0]) : '…' })}
          </button>
        </div>

        {onResume && (draftEntry || recent.length > 0) ? (
          <div style={{ marginTop: 14 }}>
            <div className="flex-between">
              <span className="section-label" style={{ marginBottom: 0 }}>{t('search.recent')}</span>
              {recent.length > 0 ? (
                <button type="button" className="btn btn-ghost btn-sm"
                  onClick={() => { clearRecent(); setRecent([]); }}>{t('search.clearRecent')}</button>
              ) : null}
            </div>
            <div className="btn-row" style={{ marginTop: 8 }}>
              {draftEntry ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onResume(draftEntry.params)}>
                  {t('search.resumeDraft')}: {[draftEntry.params.brand, draftEntry.params.model, draftEntry.params.year].filter(Boolean).join(' ')}
                </button>
              ) : null}
              {recent.map((entry) => (
                <button key={`${carKey(entry.params)}-${entry.savedAt}`} type="button" className="btn btn-sm"
                  onClick={() => onResume(entry.params)}>
                  {[entry.params.brand, entry.params.model, entry.params.year].filter(Boolean).join(' ')}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div>
        <div className="flex-between" style={{ marginBottom: 12 }}>
          <span className="section-label" style={{ marginBottom: 0 }}>
            {t('search.popular')}
          </span>
          <span className="hint">
            {t('search.modelsCount', { count: catalog?.catalogCount ?? generationBrands.reduce((s, b) => s + b.count, 0) })} ·{' '}
            {serverOnline ? t('search.apiOnline') : t('search.apiOffline')}
          </span>
        </div>
        <div className="preset-grid">
          {(catalog?.presets.cars.slice(0, 12) ?? []).map((car) => (
            <button key={car.id} className="preset-card" type="button" onClick={() => pickPreset(car)}>
              <div className="flex-between">
                <span className="title">{car.brand}</span>
                <BrandBadge brand={car.brand} size={34} decorative />
              </div>
              <span className="sub">
                {car.model} · {car.year}
              </span>
              <span className="cdline">
                C_d {car.cd != null ? car.cd.toFixed(2) : '—'} · A{' '}
                {car.frontalAreaM2 != null ? n(car.frontalAreaM2, 2) : t('search.byDimensions')} ·{' '}
                {n(car.massKg, 0)} {t('unit.kg')}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="banner warn">
        <span aria-hidden>⚠</span>
        <span>{t('search.notice')}</span>
      </div>
    </div>
  );
}

export const BODY_TYPE_LABEL_KEYS = Object.keys(BODY_TYPES);
