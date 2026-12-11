import { BODY_TYPES, TYPICAL_AREA_RANGE, type BodyTypeId } from './constants';

/**
 * Оценка площади миделя по габаритам:
 *   A ≈ k_fill · W · H
 * где W, H — ширина и высота кузова в метрах, k_fill — коэффициент заполнения
 * габаритного прямоугольника (≈ 0.78…0.85 в зависимости от типа кузова).
 */
export function frontalAreaFromDimensions(
  bodyType: BodyTypeId,
  widthM: number,
  heightM: number,
  kFillOverride?: number | null,
): number {
  const body = BODY_TYPES[bodyType];
  if (!body) throw new RangeError(`Неизвестный тип кузова: ${bodyType}`);
  assertDimension(widthM, 'ширина', 1.0, 3.0);
  assertDimension(heightM, 'высота', 0.8, 3.5);
  const k = kFillOverride ?? body.kFill;
  if (!Number.isFinite(k) || k <= 0 || k > 1) throw new RangeError('k_fill должен быть в диапазоне (0; 1]');
  return round(frontalAreaRaw(k, widthM, heightM), 3);
}

/** Доля силуэта (k_fill) — отдельно, чтобы показать в интерфейсе. */
export function kFillFor(bodyType: BodyTypeId): number {
  return BODY_TYPES[bodyType].kFill;
}

/**
 * Оценка габаритов и миделя по фронтальному фото.
 * Пользователь обводит прямоугольником силуэт автомобиля и указывает один
 * известный габарит (ширину или высоту). Масштаб px → м восстанавливается по нему.
 *
 * Возвращаемое значение всегда помечается в интерфейсе как «оценка по фото».
 */
export function frontalAreaFromPhoto(params: {
  boxWidthPx: number;
  boxHeightPx: number;
  knownValueM: number;
  knownAxis: 'width' | 'height';
  kFill: number;
}): { widthM: number; heightM: number; areaM2: number; scaleMperPx: number } {
  const { boxWidthPx, boxHeightPx, knownValueM, knownAxis, kFill } = params;
  for (const [value, name] of [
    [boxWidthPx, 'ширина рамки в пикселях'],
    [boxHeightPx, 'высота рамки в пикселях'],
    [knownValueM, 'известный размер'],
    [kFill, 'k_fill'],
  ] as const) {
    if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} должно быть положительным числом`);
  }
  const pixelsOnKnownAxis = knownAxis === 'width' ? boxWidthPx : boxHeightPx;
  const scaleMperPx = knownValueM / pixelsOnKnownAxis;
  const widthM = round(boxWidthPx * scaleMperPx, 3);
  const heightM = round(boxHeightPx * scaleMperPx, 3);
  assertDimension(widthM, 'ширина', 1.0, 3.2);
  assertDimension(heightM, 'высота', 0.8, 3.6);
  return { widthM, heightM, areaM2: round(frontalAreaRaw(kFill, widthM, heightM), 3), scaleMperPx };
}

/** Проверка, что мидель попадает в физически разумный коридор. */
export function isTypicalArea(areaM2: number): boolean {
  return areaM2 >= TYPICAL_AREA_RANGE[0] && areaM2 <= TYPICAL_AREA_RANGE[1];
}

function frontalAreaRaw(k: number, widthM: number, heightM: number): number {
  return k * widthM * heightM;
}

function assertDimension(value: number, name: string, min: number, max: number): void {
  if (!Number.isFinite(value)) throw new RangeError(`Некорректный параметр: ${name}`);
  if (value < min || value > max) {
    throw new RangeError(`${name.charAt(0).toUpperCase() + name.slice(1)} должна быть в диапазоне ${min}…${max} м`);
  }
}

export function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
