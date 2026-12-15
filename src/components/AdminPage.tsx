import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, type AdminSession, type ModelRecord } from '../api/client';
import { BODY_TYPE_LIST, FUEL_LIST, INPUT_LIMITS } from '../core/constants';
import { useI18n } from '../i18n/I18nProvider';
import { AdminArchitecturePanel } from './AdminArchitecturePanel';
import { NumberField, SelectField, TextField, Toggle } from './controls';

const emptyDraft = (): Partial<ModelRecord> => ({
  brand: '',
  model: '',
  year: new Date().getFullYear(),
  bodyType: 'sedan',
  cd: null,
  cdSource: 'estimate',
  frontalAreaM2: null,
  widthM: 1.8,
  heightM: 1.45,
  massKg: 1400,
  clearanceM: 0.15,
  powertrain: 'ice',
  fuel: 'petrol',
  powerKw: 110,
  drivetrainEff: 0.92,
  engineEff: 0.35,
  evEff: 0.9,
  verified: false,
  imageUrl: null,
});

/**
 * Защищённая админ-панель. В клиенте нет ни пароля, ни правил проверки прав:
 * только запросы к API. Cookie сессии — HttpOnly, CSRF-токен приходит с /auth/me.
 */
export function AdminPage({ notify }: { notify: (message: string) => void }) {
  const { t, n } = useI18n();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [checking, setChecking] = useState(true);
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [models, setModels] = useState<ModelRecord[]>([]);
  const [filter, setFilter] = useState('');
  const [draft, setDraft] = useState<Partial<ModelRecord> | null>(null);

  const handleError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        setSession(null);
        setError(t('admin.sessionExpired'));
        return;
      }
      setError(err instanceof ApiError ? err.message || t('admin.unknownError') : t('admin.unknownError'));
    },
    [t],
  );

  useEffect(() => {
    api
      .me()
      .then(setSession)
      .catch(() => setSession(null))
      .finally(() => setChecking(false));
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const data = await api.listModels();
      setModels(data.items);
      setError(null);
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  }, [handleError]);

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  const login = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api.login(loginForm.username.trim(), loginForm.password);
      setSession(data);
      setLoginForm({ username: '', password: '' });
      notify(t('admin.toastLogin'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message || t('admin.loginFailed') : t('admin.loginFailed'));
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      /* сессия могла уже истечь */
    }
    setSession(null);
    setModels([]);
    notify(t('admin.toastLogout'));
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      if (draft.id) {
        await api.updateModel(draft.id, draft);
        notify(t('admin.toastUpdated'));
      } else {
        await api.createModel(draft);
        notify(t('admin.toastCreated'));
      }
      setDraft(null);
      await load();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.confirmDelete'))) return;
    setBusy(true);
    try {
      await api.deleteModel(id);
      notify(t('admin.toastDeleted'));
      await load();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const toggleVerified = async (item: ModelRecord) => {
    setBusy(true);
    try {
      const updated = await api.verifyModel(item.id, !item.verified);
      setModels((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      notify(updated.verified ? t('admin.toastVerified') : t('admin.toastUnverified'));
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const exportJson = async () => {
    setBusy(true);
    try {
      const data = await api.exportModels();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `models-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      notify(t('admin.toastExported'));
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const importJson = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { cars?: unknown[] };
      if (!Array.isArray(parsed.cars)) throw new ApiError(400, t('admin.noCarsArray'));
      const result = await api.importModels({ cars: parsed.cars, mode: 'merge' });
      notify(t('admin.toastImported', { count: result.imported, total: result.total }));
      await load();
    } catch (err) {
      handleError(err instanceof SyntaxError ? new ApiError(400, t('admin.badJsonFile')) : err);
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <div className="login-wrap panel">
        <span className="loading">
          <span className="spinner" /> {t('admin.checking')}
        </span>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="login-wrap panel">
        <div className="panel-head">
          <div>
            <h2>{t('admin.loginTitle')}</h2>
            <p>{t('admin.loginSub')}</p>
          </div>
        </div>
        <form onSubmit={login} className="grid" style={{ gap: 12 }}>
          <TextField
            label={t('admin.username')}
            value={loginForm.username}
            onChange={(value) => setLoginForm((f) => ({ ...f, username: value }))}
            autoComplete="username"
          />
          <TextField
            label={t('admin.password')}
            type="password"
            value={loginForm.password}
            onChange={(value) => setLoginForm((f) => ({ ...f, password: value }))}
            autoComplete="current-password"
          />
          {error ? <div className="banner danger">{error}</div> : null}
          <button className="btn btn-primary btn-block" type="submit" disabled={busy || !loginForm.password}>
            {busy ? t('admin.checking') : t('admin.login')}
          </button>
          <p className="hint">{t('admin.loginHint')}</p>
        </form>
      </div>
    );
  }

  const visible = models.filter((item) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return `${item.brand} ${item.model} ${item.year}`.toLowerCase().includes(q);
  });

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="flex-between">
        <div>
          <span className="section-label">{t('admin.eyebrow')}</span>
          <h1 style={{ fontSize: '1.35rem' }}>{t('admin.title')}</h1>
          <p className="hint">
            {session.user.username} · {t('admin.role')} {session.user.role} · {t('admin.sessionUntil')}{' '}
            {new Date(session.expiresAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
        <div className="btn-row">
          <button className="btn" type="button" onClick={exportJson} disabled={busy}>
            {t('admin.export')}
          </button>
          <label className="btn" style={{ cursor: 'pointer' }}>
            {t('admin.import')}
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => void importJson(e.target.files?.[0])}
            />
          </label>
          <button className="btn btn-ghost" type="button" onClick={logout}>
            {t('admin.logout')}
          </button>
        </div>
      </div>

      {error ? (
        <div className="banner danger">
          <span>{error}</span>
        </div>
      ) : null}

      {session.user.role === 'admin' && <AdminArchitecturePanel />}

      <div className="admin-toolbar">
        <input
          className="input"
          style={{ maxWidth: 320 }}
          placeholder={t('admin.filter')}
          value={filter}
          aria-label={t('admin.filter')}
          onChange={(e) => setFilter(e.target.value)}
        />
        <button className="btn btn-primary" type="button" onClick={() => setDraft(emptyDraft())}>
          {t('admin.newRecord')}
        </button>
        <span className="hint" style={{ marginLeft: 'auto' }}>
          {visible.length} {t('admin.of')} {models.length} · {busy ? t('admin.syncing') : t('admin.upToDate')}
        </span>
      </div>

      <div className="admin-grid">
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('admin.colCar')}</th>
                <th>{t('admin.colYear')}</th>
                <th>{t('admin.colBody')}</th>
                <th>{t('admin.colCd')}</th>
                <th>{t('admin.colArea')}</th>
                <th>{t('admin.colMass')}</th>
                <th>{t('admin.colPower')}</th>
                <th>{t('admin.colStatus')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.brand}</strong> {item.model}
                  </td>
                  <td>{item.year}</td>
                  <td>{t(`body.${item.bodyType}`)}</td>
                  <td>
                    {item.cd != null ? item.cd.toFixed(3) : '—'}{' '}
                    <span className="muted">
                      {item.cdSource === 'manufacturer' ? t('source.passportShort') : t('source.estimateShort')}
                    </span>
                  </td>
                  <td>{item.frontalAreaM2 != null ? n(item.frontalAreaM2, 2) : t('admin.calcArea')}</td>
                  <td>
                    {n(item.massKg, 0)} {t('unit.kg')}
                  </td>
                  <td>
                    {n(item.powerKw, 0)} {t('unit.kw')}
                  </td>
                  <td>
                    <span className={`badge ${item.verified ? 'badge-pass' : 'badge-neutral'}`}>
                      {item.verified ? t('admin.verified') : t('admin.notVerified')}
                    </span>
                  </td>
                  <td>
                    <div className="btn-row" style={{ gap: 6 }}>
                      <button className="btn btn-sm" type="button" onClick={() => setDraft({ ...item })}>
                        {t('admin.edit')}
                      </button>
                      <button className="btn btn-sm btn-ghost" type="button" onClick={() => void toggleVerified(item)}>
                        {item.verified ? t('admin.unverify') : t('admin.verify')}
                      </button>
                      <button className="btn btn-sm btn-danger" type="button" onClick={() => void remove(item.id)}>
                        {t('admin.delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={9} className="muted">
                    {t('admin.empty')}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {draft ? (
          <div className="drawer">
            <div className="flex-between">
              <h3 style={{ fontSize: '0.95rem' }}>{draft.id ? t('admin.editTitle') : t('admin.newTitle')}</h3>
              <button className="btn btn-sm btn-ghost" type="button" onClick={() => setDraft(null)}>
                {t('admin.close')}
              </button>
            </div>
            <div className="grid grid-2" style={{ gap: 10 }}>
              <TextField label={t('confirm.brand')} value={draft.brand ?? ''} onChange={(v) => setDraft({ ...draft, brand: v })} />
              <TextField label={t('confirm.model')} value={draft.model ?? ''} onChange={(v) => setDraft({ ...draft, model: v })} />
              <NumberField
                label={t('admin.colYear')}
                value={draft.year ?? 2024}
                min={INPUT_LIMITS.year[0]}
                max={INPUT_LIMITS.year[1]}
                step={1}
                onChange={(v) => setDraft({ ...draft, year: Math.round(v) })}
              />
              <SelectField
                label={t('confirm.bodyType')}
                value={(draft.bodyType ?? 'sedan') as string}
                options={BODY_TYPE_LIST.map((b) => ({ value: b.id, label: t(`body.${b.id}`) }))}
                onChange={(v) => setDraft({ ...draft, bodyType: v })}
              />
              <NumberField
                label={t('confirm.width')}
                unit={t('unit.m')}
                value={draft.widthM ?? 1.8}
                min={INPUT_LIMITS.widthM[0]}
                max={INPUT_LIMITS.widthM[1]}
                onChange={(v) => setDraft({ ...draft, widthM: v })}
              />
              <NumberField
                label={t('confirm.height')}
                unit={t('unit.m')}
                value={draft.heightM ?? 1.45}
                min={INPUT_LIMITS.heightM[0]}
                max={INPUT_LIMITS.heightM[1]}
                onChange={(v) => setDraft({ ...draft, heightM: v })}
              />
              <NumberField
                label={t('confirm.mass')}
                unit={t('unit.kg')}
                value={draft.massKg ?? 1400}
                min={INPUT_LIMITS.massKg[0]}
                max={INPUT_LIMITS.massKg[1]}
                step={10}
                onChange={(v) => setDraft({ ...draft, massKg: v })}
              />
              <NumberField
                label={t('confirm.clearance')}
                unit={t('unit.m')}
                value={draft.clearanceM ?? 0.15}
                min={INPUT_LIMITS.clearanceM[0]}
                max={INPUT_LIMITS.clearanceM[1]}
                step={0.005}
                onChange={(v) => setDraft({ ...draft, clearanceM: v })}
              />
              <NumberField
                label={t('admin.colCd')}
                value={draft.cd ?? 0}
                min={0}
                max={INPUT_LIMITS.cd[1]}
                step={0.001}
                hint={t('admin.cdHint')}
                onChange={(v) => setDraft({ ...draft, cd: v <= 0 ? null : v })}
              />
              <SelectField
                label={t('admin.cdSource')}
                value={(draft.cdSource ?? 'estimate') as 'manufacturer' | 'estimate'}
                options={[
                  { value: 'manufacturer', label: t('admin.cdSourcePassport') },
                  { value: 'estimate', label: t('admin.cdSourceEstimate') },
                ]}
                onChange={(v) => setDraft({ ...draft, cdSource: v as 'manufacturer' | 'estimate' })}
              />
              <NumberField
                label={t('confirm.area')}
                unit={t('unit.m2')}
                value={draft.frontalAreaM2 ?? 0}
                min={0}
                max={INPUT_LIMITS.frontalAreaM2[1]}
                step={0.01}
                hint={t('admin.areaHint')}
                onChange={(v) => setDraft({ ...draft, frontalAreaM2: v <= 0 ? null : v })}
              />
              <SelectField
                label={t('admin.powertrain')}
                value={(draft.powertrain ?? 'ice') as 'ice' | 'ev' | 'hybrid'}
                options={[
                  { value: 'ice', label: t('admin.ice') },
                  { value: 'hybrid', label: t('admin.hybrid') },
                  { value: 'ev', label: t('admin.ev') },
                ]}
                onChange={(v) => setDraft({ ...draft, powertrain: v as 'ice' | 'ev' | 'hybrid' })}
              />
              <SelectField
                label={t('admin.fuel')}
                value={(draft.fuel ?? 'petrol') as 'petrol' | 'diesel' | 'lpg'}
                options={FUEL_LIST.map((f) => ({ value: f.id, label: t(`fuel.${f.id}`) }))}
                onChange={(v) => setDraft({ ...draft, fuel: v as 'petrol' | 'diesel' | 'lpg' })}
              />
              <NumberField
                label={t('admin.power')}
                unit={t('unit.kw')}
                value={draft.powerKw ?? 110}
                min={INPUT_LIMITS.availablePowerKw[0]}
                max={2000}
                step={1}
                onChange={(v) => setDraft({ ...draft, powerKw: v })}
              />
              <NumberField
                label={t('admin.drivetrain')}
                value={draft.drivetrainEff ?? 0.92}
                min={0.5}
                max={1}
                step={0.01}
                onChange={(v) => setDraft({ ...draft, drivetrainEff: v })}
              />
              <NumberField
                label={t('admin.engineEff')}
                value={draft.engineEff ?? 0.35}
                min={0.2}
                max={1}
                step={0.01}
                onChange={(v) => setDraft({ ...draft, engineEff: v })}
              />
              <NumberField
                label={t('admin.evEff')}
                value={draft.evEff ?? 0.9}
                min={0.5}
                max={1}
                step={0.01}
                onChange={(v) => setDraft({ ...draft, evEff: v })}
              />
              <TextField
                label={t('admin.imageUrl')}
                value={draft.imageUrl ?? ''}
                placeholder="https://…"
                onChange={(v) => setDraft({ ...draft, imageUrl: v.trim() || null })}
                hint={t('admin.imageUrlHint')}
              />
            </div>
            <Toggle
              label={t('admin.verifiedFlag')}
              checked={Boolean(draft.verified)}
              onChange={(v) => setDraft({ ...draft, verified: v })}
            />
            {error ? <div className="banner danger">{error}</div> : null}
            <div className="btn-row">
              <button className="btn btn-primary" type="button" onClick={() => void save()} disabled={busy}>
                {t('admin.save')}
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => setDraft(null)}>
                {t('admin.cancel')}
              </button>
            </div>
            <p className="hint">{t('admin.formHint')}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
