/** Форматирование чисел для интерфейса (русская локаль, неразрывные пробелы). */

export function fmt(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return value.toLocaleString('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtFixed(value: number | null | undefined, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

/** Вт → кВт */
export function toKw(watts: number | null | undefined): number | null {
  if (watts == null || !Number.isFinite(watts)) return null;
  return watts / 1000;
}

/** кВт → л.с. (метрическая) */
export function kwToHp(kw: number | null | undefined): number | null {
  if (kw == null || !Number.isFinite(kw)) return null;
  return kw * 1.35962;
}

export function signed(value: number | null | undefined, digits = 1, unit = ''): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  const body = fmt(Math.abs(value), digits);
  return `${sign}${body}${unit ? ` ${unit}` : ''}`;
}

export const cdSourceLabel = (source: 'manufacturer' | 'estimate' | 'manual'): string =>
  source === 'manufacturer' ? 'паспортное значение' : source === 'estimate' ? 'расчётная оценка' : 'задано вручную';

export const cdSourceShort = (source: 'manufacturer' | 'estimate' | 'manual'): string =>
  source === 'manufacturer' ? 'паспорт' : source === 'estimate' ? 'оценка' : 'вручную';
