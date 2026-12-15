import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

const THEME_KEY = 'caraero.theme';

/** Разрешённая тема, которая фактически применяется к документу. */
export type Theme = 'dark' | 'light';
/** Выбор пользователя: «системная» следует настройке ОС/браузера. */
export type ThemePreference = 'system' | 'light' | 'dark';

export function preferenceFromStorage(saved: string | null): ThemePreference {
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): Theme {
  if (preference === 'light' || preference === 'dark') return preference;
  return systemPrefersDark ? 'dark' : 'light';
}

export function nextThemePreference(preference: ThemePreference): ThemePreference {
  return preference === 'system' ? 'light' : preference === 'light' ? 'dark' : 'system';
}

interface ThemeValue {
  /** Что выбрал пользователь. */
  preference: ThemePreference;
  /** Какая тема применена сейчас (для системной — следует за ОС). */
  theme: Theme;
  setPreference: (preference: ThemePreference) => void;
  /** Переход по кругу: системная → светлая → тёмная → системная. */
  cycleTheme: () => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

function readPreference(): ThemePreference {
  try {
    return preferenceFromStorage(window.localStorage.getItem(THEME_KEY));
  } catch {
    return 'system';
  }
}

function systemPrefersDark(): boolean {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return true;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference);
  const [systemDark, setSystemDark] = useState<boolean>(systemPrefersDark);

  const theme = resolveTheme(preference, systemDark);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      /* не критично */
    }
  }, []);

  const cycleTheme = useCallback(() => {
    setPreferenceState((current) => {
      const next = nextThemePreference(current);
      try {
        window.localStorage.setItem(THEME_KEY, next);
      } catch {
        /* не критично */
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemDark(query.matches);
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b1120' : '#e8e5de');
  }, [theme]);

  const value = useMemo<ThemeValue>(
    () => ({ preference, theme, setPreference, cycleTheme, toggleTheme: cycleTheme }),
    [preference, theme, setPreference, cycleTheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}
