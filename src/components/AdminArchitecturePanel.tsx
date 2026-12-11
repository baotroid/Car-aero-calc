import { useEffect, useState } from 'react';
import { api, type AdminArchitecture } from '../api/client';
import { useI18n } from '../i18n/I18nProvider';

// AdminPage mounts this only for an authenticated admin; the API authorizes the read separately.
export function AdminArchitecturePanel() {
  const { locale, t } = useI18n();
  const [response, setResponse] = useState<{ locale: string; data: AdminArchitecture | null }>();

  useEffect(() => {
    const request = new AbortController();
    api.architecture(locale, request.signal).then(
      (data) => { if (!request.signal.aborted) setResponse({ locale, data }); },
      () => { if (!request.signal.aborted) setResponse({ locale, data: null }); },
    );
    return () => request.abort();
  }, [locale]);

  if (response?.locale !== locale) return null;
  if (!response.data) return <p className="hint" role="status">{t('admin.architectureUnavailable')}</p>;

  const { title, intro, points } = response.data;
  return (
    <details className="panel">
      <summary><strong>{title}</strong></summary>
      <p className="soft" style={{ marginTop: 12 }}>{intro}</p>
      <ul className="soft list">
        {points.map((point) => <li key={point}>{point}</li>)}
      </ul>
    </details>
  );
}
