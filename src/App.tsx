import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AeroMark } from './components/AeroMark';
import { PageScroll } from './components/PageScroll';
import { clearDraft, pushRecent, saveDraft } from './state/localCars';
import { SearchStep } from './components/SearchStep';
import { computeVehicle, validateParams } from './core/vehicle';
import { paramsFromPreset, type CarPreset } from './api/presetCore';
import { identityChanged, manualParams, replaceIdentity, type Identity, type VehicleOrigin } from './state/vehicleSelection';
import type { CalcResult, VehicleParams } from './core/types';
import { useI18n } from './i18n/I18nProvider';
import { LOCALES, type Locale } from './i18n/dictionary';
import { readShareHash } from './state/shareUrl';
import { trackCalculation } from './state/analytics';
import { api } from './api/client';
import { useTheme } from './theme';

// T6.4: админка, методика и шаги проверки/результата — ленивые чанки,
// стартовый экран (поиск) их не тянет.
const AdminPage = lazy(() => import('./components/AdminPage').then((m) => ({ default: m.AdminPage })));
const MethodPage = lazy(() => import('./components/MethodPage').then((m) => ({ default: m.MethodPage })));
const ConfirmStep = lazy(() => import('./components/ConfirmStep').then((m) => ({ default: m.ConfirmStep })));
const ResultStep = lazy(() => import('./components/ResultStep').then((m) => ({ default: m.ResultStep })));
const LazyFallback = ({ label }: { label: string }) => <p className="hint" role="status">{label}</p>;

type View = 'calc' | 'method' | 'admin';
type Step = 'search' | 'confirm' | 'result';

export default function App() {
  const { t, locale, setLocale } = useI18n();
  const { preference, cycleTheme } = useTheme();
  const [view, setView] = useState<View>(() => (isAdminPath() ? 'admin' : 'calc'));
  const [step, setStep] = useState<Step>('search');
  const [selection, setSelection] = useState<{ params: VehicleParams; origin: VehicleOrigin } | null>(null);
  const params = selection?.params ?? null;
  const origin = selection?.origin;
  const [toast, setToast] = useState<string | null>(null);

  // Статическая публикация (GitHub Pages / Cloudflare Pages) работает без API:
  // без сервера админка и серверный справочник не нужны, поэтому пункт «Админка»
  // показываем только при живом API.
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    api
      .health()
      .then(() => { if (!cancelled) setApiOnline(true); })
      .catch(() => { if (!cancelled) setApiOnline(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const applyShareHash = () => {
      const shared = readShareHash();
      if (shared) {
        setSelection({ params: shared, origin: { kind: 'shared' } });
        setStep('result');
        setView('calc');
      }
    };
    applyShareHash();
    window.addEventListener('hashchange', applyShareHash);
    return () => window.removeEventListener('hashchange', applyShareHash);
  }, []);

  useEffect(() => {
    const onPop = () => setView(isAdminPath() ? 'admin' : 'calc');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // T6.4: автосохранение черновика (debounce), только локально в браузере.
  useEffect(() => {
    if (!params) return;
    const timer = window.setTimeout(() => saveDraft(params), 600);
    return () => window.clearTimeout(timer);
  }, [params]);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const validation = useMemo(
    () => (params ? validateParams(params) : { errors: [], warnings: [] }),
    [params],
  );

  const result = useMemo<CalcResult | null>(() => {
    if (!params) return null;
    if (validation.errors.length > 0) return null;
    try {
      return computeVehicle(params);
    } catch {
      return null;
    }
  }, [params, validation.errors.length]);

  // Обезличенная статистика (GoatCounter): событие «выполнен расчёт» при показе результата.
  useEffect(() => {
    if (step === 'result' && result) trackCalculation();
  }, [step, result]);

  const update = useCallback((patch: Partial<VehicleParams>) => {
    setSelection((prev) => {
      if (!prev) return prev;
      // Название модели остаётся каталожным, а двигатель — пользовательским:
      // если тип топлива/привода или мощность изменились, каталожный trim
      // (часто содержащий обозначение исходного мотора, напр. «1.6 16V»)
      // больше не описывает выбранную конфигурацию — убираем его.
      const engineChanged =
        (patch.powertrain !== undefined && patch.powertrain !== prev.params.powertrain) ||
        (patch.fuel !== undefined && patch.fuel !== prev.params.fuel) ||
        (patch.ratedPowerKw !== undefined && patch.ratedPowerKw !== prev.params.ratedPowerKw) ||
        (patch.availablePowerKw !== undefined && patch.availablePowerKw !== prev.params.availablePowerKw);
      const params = { ...prev.params, ...patch, ...(engineChanged ? { trim: undefined } : {}) };
      return { ...prev, params };
    });
  }, []);

  const updateIdentity = useCallback((patch: Partial<Identity>) => {
    setSelection((prev) => {
      if (!prev) return prev;
      const identity = { brand: prev.params.brand, model: prev.params.model, year: prev.params.year, ...patch };
      return identityChanged(prev.params, identity)
        ? { params: replaceIdentity(prev.params, identity), origin: { kind: 'manual' } }
        : { ...prev, params: { ...prev.params, ...identity } };
    });
  }, []);

  const startWith = (next: VehicleParams, source: VehicleOrigin) => {
    pushRecent(next);
    setSelection({ params: next, origin: source });
    setStep('confirm');
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const pickCar = (record: CarPreset, catalog: 'local' | 'server') => {
    const next = paramsFromPreset(record);
    startWith(next, { kind: 'catalog', catalog, record, original: next });
  };

  const restart = () => {
    clearDraft();
    setSelection(null);
    setStep('search');
    history.replaceState(null, '', location.pathname);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const goView = (next: View) => {
    setView(next);
    if (next === 'admin') history.pushState({ view: next }, '', 'admin');
    else history.pushState({ view: next }, '', './');
    window.scrollTo({ top: 0 });
  };

  const goStep = (next: Step) => {
    if (next !== 'search' && !params) return;
    if (next === 'result' && !result) return;
    setStep(next);
    if (next !== 'result' && window.location.hash) history.replaceState(null, '', location.pathname);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const canResult = Boolean(result && validation.errors.length === 0);
  const showActionBar = view === 'calc' && step === 'confirm' && Boolean(params);

  return (
    <div className={`app${showActionBar ? ' has-action-bar' : ''}`}>
      <header className="topbar">
        <div className="wrap topbar-inner">
          <button className="brand" type="button" onClick={() => goView('calc')}>
            <AeroMark width={112} height={44} className="brand-mark" decorative />
            <span className="brand-text">
              {t('app.name')}
              <small>{t('app.tagline')}</small>
            </span>
          </button>

          <nav className="nav" aria-label={t('nav.aria')}>
            <button type="button" className={view === 'calc' ? 'active' : ''} onClick={() => goView('calc')}>
              {t('nav.calc')}
            </button>
            <button type="button" className={view === 'method' ? 'active' : ''} onClick={() => goView('method')}>
              {t('nav.method')}
            </button>
          </nav>

          <div className="top-tools">
            <div className="lang-switch" role="group" aria-label={t('lang.label')}>
              {LOCALES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={item.id === locale ? 'active' : ''}
                  aria-pressed={item.id === locale}
                  title={item.label}
                  onClick={() => setLocale(item.id as Locale)}
                >
                  {item.short}
                </button>
              ))}
            </div>
            {apiOnline ? <button
              className="icon-btn admin-link"
              type="button"
              onClick={() => goView('admin')}
              aria-label={t('nav.admin')}
              aria-current={view === 'admin' ? 'page' : undefined}
              title={t('nav.admin')}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 0 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 0 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 0 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.05a1.7 1.7 0 0 0 1.55 1H21a2 2 0 0 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z" />
              </svg>
            </button> : null}
            <button
              className="icon-btn"
              type="button"
              onClick={cycleTheme}
              aria-label={t('theme.current', { theme: t(`theme.${preference}`) })}
              title={t('theme.current', { theme: t(`theme.${preference}`) })}
            >
              {preference === 'system' ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="13" rx="2" />
                  <path d="M8 21h8M12 17v4M12 8.5a3.5 3.5 0 0 1 0 7Z" strokeLinejoin="round" />
                </svg>
              ) : preference === 'dark' ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="12" cy="12" r="4.2" />
                  <path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" strokeLinecap="round" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M20 14.6A8.5 8.5 0 0 1 9.4 4a8.5 8.5 0 1 0 10.6 10.6Z" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>

      <main>
        <div className="wrap">
          {view === 'calc' ? (
            <>
              <div className="stepper" aria-label={t('steps.title')}>
                <button
                  className={`step ${step === 'search' ? 'active' : step === 'confirm' || step === 'result' ? 'done' : ''}`}
                  type="button"
                  onClick={() => goStep('search')}
                >
                  <span className="num">1</span> {t('steps.car')}
                </button>
                <span className="step-sep" />
                <button
                  className={`step ${step === 'confirm' ? 'active' : step === 'result' ? 'done' : ''}`}
                  type="button"
                  disabled={!params}
                  onClick={() => goStep('confirm')}
                >
                  <span className="num">2</span> {t('steps.check')}
                </button>
                <span className="step-sep" />
                <button
                  className={`step ${step === 'result' ? 'active' : ''}`}
                  type="button"
                  disabled={!canResult}
                  onClick={() => goStep('result')}
                >
                  <span className="num">3</span> {t('steps.result')}
                </button>
              </div>

              {step === 'search' || !params ? (
                <SearchStep onPick={pickCar} onResume={(resumed) => startWith(resumed, { kind: 'manual' })} onManual={(identity, engine) => {
                  const value = manualParams(identity);
                  if (engine.kind === 'ev') value.powertrain = 'ev';
                  else if (engine.kind === 'hybrid') value.powertrain = 'hybrid';
                  else if (engine.kind) value.fuel = engine.kind;
                  if (engine.ratedPowerKw && engine.ratedPowerKw >= 1 && engine.ratedPowerKw <= 3000) value.ratedPowerKw = engine.ratedPowerKw;
                  startWith(value, { kind: 'manual' });
                }} />
              ) : step === 'result' && result ? (
                <Suspense fallback={<LazyFallback label={t('app.loading')} />}>
                  <ResultStep
                    params={params}
                    result={result}
                    onEdit={() => goStep('confirm')}
                    onRestart={restart}
                    notify={notify}
                  />
                </Suspense>
              ) : (
                <Suspense fallback={<LazyFallback label={t('app.loading')} />}>
                  <ConfirmStep
                    params={params}
                    origin={origin!}
                    onChange={update}
                    onIdentity={updateIdentity}
                    onPick={(car) => pickCar(car, 'local')}
                    onBack={() => goStep('search')}
                    onCalculate={() => goStep('result')}
                    preview={result}
                    errors={validation.errors}
                  />
                </Suspense>
              )}
            </>
          ) : view === 'method' ? (
            <Suspense fallback={<LazyFallback label={t('app.loading')} />}><MethodPage /></Suspense>
          ) : apiOnline === null ? (
            <LazyFallback label={t('search.apiChecking')} />
          ) : apiOnline ? (
            <Suspense fallback={<LazyFallback label={t('app.loading')} />}><AdminPage notify={notify} /></Suspense>
          ) : (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>{t('admin.unavailableTitle')}</h2>
                  <p>{t('admin.unavailableText')}</p>
                </div>
              </div>
              <div className="btn-row">
                <button className="btn btn-primary" type="button" onClick={() => goView('calc')}>
                  {t('admin.backToCalc')}
                </button>
              </div>
            </section>
          )}
        </div>
      </main>

      <footer className="footer">
        <div className="wrap footer-inner">
          <span>{t('app.footerLeft')}</span>
        </div>
      </footer>

      <PageScroll />
      {toast ? <div className="toast" role="status">{toast}</div> : null}
    </div>
  );
}

function isAdminPath(): boolean {
  return /\/admin\/?$/.test(window.location.pathname);
}
