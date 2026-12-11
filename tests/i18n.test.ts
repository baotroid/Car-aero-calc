import { describe, expect, it } from 'vitest';
import { DICTIONARIES, INTL_LOCALES, LOCALES, type Locale } from '../src/i18n/dictionary';
import { CORE_MESSAGE_CODES, MESSAGE_FIELDS, MESSAGE_UNITS } from '../src/core/messages';

const locales = Object.keys(DICTIONARIES) as Locale[];

describe('локализация', () => {
  it('поддерживается три языка с русским по умолчанию', () => {
    expect(LOCALES.map((l) => l.id)).toEqual(['ru', 'en', 'es']);
    expect(locales).toEqual(['ru', 'en', 'es']);
    expect(INTL_LOCALES.ru).toBe('ru-RU');
  });

  it('английский и испанский содержат все ключи русского и не содержат лишних', () => {
    const ruKeys = new Set(Object.keys(DICTIONARIES.ru));
    for (const locale of ['en', 'es'] as const) {
      const keys = new Set(Object.keys(DICTIONARIES[locale]));
      const missing = [...ruKeys].filter((key) => !keys.has(key));
      const extra = [...keys].filter((key) => !ruKeys.has(key));
      expect(missing, `${locale}: отсутствуют ключи`).toEqual([]);
      expect(extra, `${locale}: лишние ключи`).toEqual([]);
    }
  });

  it('ни одно значение не пустое (кроме заведомо пустых единиц)', () => {
    for (const locale of locales) {
      for (const [key, value] of Object.entries(DICTIONARIES[locale])) {
        if (key === 'unitShort.none') continue;
        expect(value.trim().length, `${locale}/${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('все сообщения ядра имеют переводы и все поля/единицы описаны', () => {
    for (const code of CORE_MESSAGE_CODES) {
      for (const locale of locales) {
        expect(DICTIONARIES[locale][code], `${locale}/${code}`).toBeTruthy();
      }
    }
    for (const field of MESSAGE_FIELDS) {
      for (const locale of locales) {
        expect(DICTIONARIES[locale][`field.${field}`], `${locale}/field.${field}`).toBeTruthy();
      }
    }
    for (const unit of MESSAGE_UNITS) {
      for (const locale of locales) {
        expect(DICTIONARIES[locale][`unitShort.${unit}`], `${locale}/unitShort.${unit}`).toBeDefined();
      }
    }
  });

  it('все типы кузова и топлива переведены', () => {
    const bodies = ['sport', 'liftback', 'sedan', 'hatchback', 'wagon', 'suv', 'offroad', 'van'];
    const fuels = ['petrol', 'diesel', 'lpg'];
    for (const locale of locales) {
      for (const body of bodies) expect(DICTIONARIES[locale][`body.${body}`]).toBeTruthy();
      for (const fuel of fuels) expect(DICTIONARIES[locale][`fuel.${fuel}`]).toBeTruthy();
    }
  });

  it('подстановки в сообщениях используют одни и те же параметры во всех языках', () => {
    const extract = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const [key, ruValue] of Object.entries(DICTIONARIES.ru)) {
      const ruParams = extract(ruValue);
      if (ruParams.length === 0) continue;
      for (const locale of ['en', 'es'] as const) {
        const value = DICTIONARIES[locale][key];
        expect(extract(value), `${locale}/${key}`).toEqual(ruParams);
      }
    }
  });
});
