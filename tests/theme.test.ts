import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nextThemePreference, preferenceFromStorage, resolveTheme } from '../src/theme';

describe('системная тема', () => {
  it('по умолчанию выбирается системная настройка', () => {
    expect(preferenceFromStorage(null)).toBe('system');
    expect(preferenceFromStorage('')).toBe('system');
    expect(preferenceFromStorage('неизвестно')).toBe('system');
  });

  it('сохраняет явный выбор пользователя', () => {
    expect(preferenceFromStorage('light')).toBe('light');
    expect(preferenceFromStorage('dark')).toBe('dark');
    expect(preferenceFromStorage('system')).toBe('system');
  });

  it('подхватывает системную настройку, пока пользователь не выбрал явно', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('кнопка циклически проходит системная → светлая → тёмная → системная', () => {
    expect(nextThemePreference('system')).toBe('light');
    expect(nextThemePreference('light')).toBe('dark');
    expect(nextThemePreference('dark')).toBe('system');
  });
});

function hexLuminanceVariants(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function luminance(hex: string): number {
  const [r, g, b] = hexLuminanceVariants(hex).map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('светлая тема', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  const block = /\[data-theme='light'\]\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
  const token = (name: string) => new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(block)?.[1].toLowerCase() ?? '';

  it('задаёт собственную мягкую палитру, а не белый фон', () => {
    expect(token('--bg')).toMatch(/^#[0-9a-f]{6}$/);
    expect(token('--panel-solid')).toMatch(/^#[0-9a-f]{6}$/);
    expect(luminance(token('--bg'))).toBeLessThan(0.85);
    expect(luminance(token('--bg'))).toBeLessThan(luminance(token('--panel-solid')));
    expect(contrast(token('--panel-solid'), token('--bg'))).toBeGreaterThan(1.03);
  });

  it('текст читается с запасом: основной ≥ 7, вторичный и акцент ≥ 4.5', () => {
    expect(contrast(token('--text'), token('--panel-solid'))).toBeGreaterThanOrEqual(7);
    expect(contrast(token('--muted'), token('--panel-solid'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('--accent'), token('--panel-solid'))).toBeGreaterThanOrEqual(4.5);
  });
});
