/**
 * Сообщения расчётного ядра — только коды и параметры, без готового текста.
 * Текст подставляется в интерфейсе через i18n, поэтому ядро остаётся языково-нейтральным.
 */

export interface CoreMessage {
  code: string;
  params?: Record<string, string | number>;
}

export const coreMessage = (code: string, params?: Record<string, string | number>): CoreMessage =>
  params ? { code, params } : { code };

/** Все коды, которые формирует ядро (используется тестом полноты словарей). */
export const CORE_MESSAGE_CODES = [
  'err.unknownBody',
  'err.number',
  'err.range',
  'warn.cdEstimated',
  'warn.speedZero',
  'warn.engineEffHigh',
  'warn.areaOutOfRange',
  'warn.areaPhoto',
  'warn.powerLow',
  'warn.speedExceedsVmax',
  'vmax.zeroPower',
  'vmax.notReached',
] as const;

export type CoreMessageCode = (typeof CORE_MESSAGE_CODES)[number];

/** Ключи полей и единиц, которые подставляются в сообщения. */
export const MESSAGE_FIELDS = [
  'width',
  'height',
  'mass',
  'clearance',
  'speed',
  'slope',
  'power',
  'rolling',
  'cd',
  'cdOverride',
  'cdBase',
  'area',
  'engineEff',
  'drivetrainEff',
  'evEff',
  'temp',
  'pressure',
] as const;

export const MESSAGE_UNITS = ['m', 'kg', 'kmh', 'deg', 'kw', 'm2', 'c', 'kpa'] as const;
