import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DICTIONARIES, INTL_LOCALES, type Locale } from './dictionary';
import type { CoreMessage } from '../core/messages';

const LOCALE_KEY = 'caraero.locale';

type Params = Record<string, string | number | undefined>;

interface I18nValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, params?: Params) => string;
  /** Перевод структурированного сообщения ядра (код + параметры). */
  tm: (message: CoreMessage) => string;
  /** Форматирование числа в текущей локали. */
  n: (value: number | null | undefined, digits?: number) => string;
  intlLocale: string;
}

const I18nContext = createContext<I18nValue | null>(null);

function detectLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(LOCALE_KEY);
    if (saved === 'ru' || saved === 'en' || saved === 'es') return saved;
  } catch {
    /* приватный режим — просто игнорируем */
  }
  const languages = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
  for (const language of languages) {
    const code = (language ?? '').slice(0, 2).toLowerCase();
    if (code === 'ru') return 'ru';
    if (code === 'es') return 'es';
    if (code === 'en') return 'en';
  }
  return 'ru';
}

function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = params[name];
    return value == null ? '' : String(value);
  });
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_KEY, next);
    } catch {
      /* хранилище недоступно — не критично */
    }
  }, []);

  const t = useCallback(
    (key: string, params?: Params): string => {
      const dictionary = DICTIONARIES[locale];
      const template = dictionary[key] ?? DICTIONARIES.ru[key];
      if (template == null) return key;
      return interpolate(template, params).replace(/\s{2,}/g, ' ').trimEnd();
    },
    [locale],
  );

  const tm = useCallback(
    (message: CoreMessage): string => {
      const params: Params = { ...(message.params ?? {}) };
      if (typeof params.field === 'string') params.field = t(`field.${params.field}`);
      if (typeof params.unit === 'string') params.unit = t(`unitShort.${params.unit || 'none'}`);
      return t(message.code, params);
    },
    [t],
  );

  const intlLocale = INTL_LOCALES[locale];
  const n = useCallback(
    (value: number | null | undefined, digits = 1): string => {
      if (value == null || !Number.isFinite(value)) return '—';
      return new Intl.NumberFormat(intlLocale, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(value);
    },
    [intlLocale],
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t('app.title');
  }, [locale, t]);

  const value = useMemo<I18nValue>(() => ({ locale, setLocale, t, tm, n, intlLocale }), [locale, setLocale, t, tm, n, intlLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider');
  return context;
}
