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

/** кВт → л.с. (метрическая, 1 л.с. = 0.73549875 кВт) */
export const HP_PER_KW = 1.35962;

export function kwToHp(kw: number | null | undefined): number | null {
  if (kw == null || !Number.isFinite(kw)) return null;
  return kw * HP_PER_KW;
}

/** л.с. → кВт (метрическая) */
export function hpToKw(hp: number | null | undefined): number | null {
  if (hp == null || !Number.isFinite(hp)) return null;
  return hp / HP_PER_KW;
}

/**
 * Габариты часто копируют из техпаспорта в миллиметрах (4150, 2070).
 * В метрах значение > 20 невозможно (авто длиной до 8 м), поэтому такое число
 * трактуется как миллиметры: 4150 → 4.15 м.
 */
export function metersFromInput(value: number): number {
  if (!Number.isFinite(value)) return value;
  return value > 20 ? Math.round(value) / 1000 : value;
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
