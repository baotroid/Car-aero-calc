import type { BodyTypeId } from './constants';

/**
 * Параметрический боковой силуэт кузова (T6.2).
 * Чистая геометрия без DOM: шаблон по типу кузова растягивается под реальные
 * длину и высоту автомобиля, а лобовое/заднее стекло строятся от углов
 * к горизонту. Единицы — доли высоты кузова (высота схемы = 100).
 */
export interface SilhouettePoint { x: number; y: number }
export interface SilhouetteSegment { x1: number; y1: number; x2: number; y2: number }
export interface BodySilhouette {
  viewWidth: number;
  viewHeight: number;
  /** Контур кузова по часовой стрелке от переднего бампера. */
  points: SilhouettePoint[];
  windscreen: SilhouetteSegment;
  rearSlope: SilhouetteSegment;
  wheels: Array<{ x: number; y: number; r: number }>;
  /** Эффективные углы (заданные пользователем или типовые для кузова), градусы. */
  windscreenDeg: number;
  rearSlopeDeg: number;
}

interface Template {
  /** Доля длины: основание лобового стекла. */
  windscreenBaseFrac: number;
  /** Доля длины: задняя кромка крыши. */
  roofRearFrac: number;
  /** Высота крыши и поясной линии как доля высоты схемы (y вниз от верха). */
  roofY: number;
  beltY: number;
  /** Точка задней полки после заднего стекла, доля длины. */
  rearDeckFrac: number;
  /** Типовые углы, если пользователь не задал свои. */
  windscreenDeg: number;
  rearSlopeDeg: number;
  defaultWheelbaseFrac: number;
}

const TEMPLATES: Record<BodyTypeId, Template> = {
  sport:    { windscreenBaseFrac: 0.30, roofRearFrac: 0.60, roofY: 16, beltY: 46, rearDeckFrac: 0.94, windscreenDeg: 28, rearSlopeDeg: 20, defaultWheelbaseFrac: 0.62 },
  liftback: { windscreenBaseFrac: 0.26, roofRearFrac: 0.58, roofY: 14, beltY: 44, rearDeckFrac: 0.93, windscreenDeg: 30, rearSlopeDeg: 24, defaultWheelbaseFrac: 0.60 },
  sedan:    { windscreenBaseFrac: 0.28, roofRearFrac: 0.62, roofY: 13, beltY: 43, rearDeckFrac: 0.82, windscreenDeg: 32, rearSlopeDeg: 28, defaultWheelbaseFrac: 0.61 },
  hatchback:{ windscreenBaseFrac: 0.27, roofRearFrac: 0.66, roofY: 12, beltY: 42, rearDeckFrac: 0.96, windscreenDeg: 34, rearSlopeDeg: 55, defaultWheelbaseFrac: 0.60 },
  wagon:    { windscreenBaseFrac: 0.26, roofRearFrac: 0.82, roofY: 12, beltY: 42, rearDeckFrac: 0.97, windscreenDeg: 34, rearSlopeDeg: 70, defaultWheelbaseFrac: 0.62 },
  suv:      { windscreenBaseFrac: 0.24, roofRearFrac: 0.78, roofY: 10, beltY: 40, rearDeckFrac: 0.95, windscreenDeg: 38, rearSlopeDeg: 72, defaultWheelbaseFrac: 0.60 },
  offroad:  { windscreenBaseFrac: 0.22, roofRearFrac: 0.80, roofY: 10, beltY: 38, rearDeckFrac: 0.96, windscreenDeg: 45, rearSlopeDeg: 78, defaultWheelbaseFrac: 0.62 },
  van:      { windscreenBaseFrac: 0.16, roofRearFrac: 0.94, roofY: 10, beltY: 36, rearDeckFrac: 0.98, windscreenDeg: 58, rearSlopeDeg: 80, defaultWheelbaseFrac: 0.64 },
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface BodySilhouetteInput {
  bodyType: BodyTypeId;
  lengthM?: number;
  heightM: number;
  wheelbaseM?: number;
  clearanceM?: number;
  windscreenDeg?: number;
  rearSlopeDeg?: number;
}

export function defaultSilhouetteAngles(bodyType: BodyTypeId): { windscreenDeg: number; rearSlopeDeg: number } {
  const t = TEMPLATES[bodyType];
  return { windscreenDeg: t.windscreenDeg, rearSlopeDeg: t.rearSlopeDeg };
}

export function buildBodySilhouette(input: BodySilhouetteInput): BodySilhouette {
  const t = TEMPLATES[input.bodyType] ?? TEMPLATES.sedan;
  const heightM = input.heightM > 0 ? input.heightM : 1.5;
  const lengthM = input.lengthM && input.lengthM > 0 ? input.lengthM : heightM * 3;
  // Пропорции L/H: ширина схемы в единицах высоты (высота = 100).
  const viewWidth = clamp((lengthM / heightM) * 100, 180, 620);
  const viewHeight = 100;
  const groundY = 94;
  const clearance = input.clearanceM && input.clearanceM > 0 ? clamp((input.clearanceM / heightM) * 100, 2, 18) : 6;
  const bottomY = groundY - clearance;
  const windscreenDeg = clamp(input.windscreenDeg ?? t.windscreenDeg, 5, 85);
  const rearSlopeDeg = clamp(input.rearSlopeDeg ?? t.rearSlopeDeg, 5, 88);

  const beltY = t.beltY;
  const wsBase: SilhouettePoint = { x: t.windscreenBaseFrac * viewWidth, y: beltY + 2 };
  // Лобовое стекло: от основания вверх-назад (к корме, +x) под углом к горизонту
  // до высоты крыши. Пологая стойка (малый угол) уводит верхнюю точку дальше назад.
  const rise = wsBase.y - t.roofY;
  const roofFront: SilhouettePoint = {
    x: clamp(wsBase.x + rise / Math.tan((windscreenDeg * Math.PI) / 180), wsBase.x + 2, t.roofRearFrac * viewWidth - 4),
    y: t.roofY,
  };
  const roofRear: SilhouettePoint = { x: t.roofRearFrac * viewWidth, y: t.roofY };
  // Задний скат: от задней кромки крыши вниз-вперёд по ходу движения (вправо по схеме).
  const rearRun = (beltY + 2 - t.roofY) / Math.tan((rearSlopeDeg * Math.PI) / 180);
  const rearDeck: SilhouettePoint = {
    x: clamp(Math.max(roofRear.x + rearRun, t.rearDeckFrac * viewWidth), roofRear.x + 2, 0.995 * viewWidth),
    y: beltY + 2,
  };

  const wheelbaseFrac = input.wheelbaseM && input.wheelbaseM > 0 && input.wheelbaseM < lengthM
    ? input.wheelbaseM / lengthM
    : t.defaultWheelbaseFrac;
  const frontWheelX = (0.5 - wheelbaseFrac / 2 + 0.04) * viewWidth;
  const rearWheelX = frontWheelX + wheelbaseFrac * viewWidth;
  const wheelR = clamp((0.65 / heightM) * 50, 7, 16);
  const wheelY = groundY - wheelR;
  // Контур: округлый нос (нижний брус → кромка → капот с лёгким изломом),
  // крыша, скошенная корма и нижняя кромка с вырезами-абками над колёсами.
  const arch = (wx: number): SilhouettePoint[] => [
    { x: wx + wheelR * 1.3, y: bottomY },
    { x: wx + wheelR * 0.9, y: wheelY - wheelR * 0.75 },
    { x: wx, y: wheelY - wheelR * 1.15 },
    { x: wx - wheelR * 0.9, y: wheelY - wheelR * 0.75 },
    { x: wx - wheelR * 1.3, y: bottomY },
  ];
  // Современный передок: низкий капот, плавно поднимающийся к основанию
  // лобового стекла; округлый бампер с самым выступом на уровне решётки и
  // скосом от бампера к капоту — вместо высокой вертикальной стенки.
  const face = bottomY - beltY;
  const lift = 0.18 * face; // насколько кромка капота ниже основания стекла
  const hoodEdge: SilhouettePoint = { x: 0.034 * viewWidth, y: wsBase.y + lift };
  const hoodSpan = wsBase.x - hoodEdge.x;
  const hoodMid: SilhouettePoint = { x: hoodEdge.x + 0.45 * hoodSpan, y: wsBase.y + 0.55 * lift };
  const hoodCowl: SilhouettePoint = { x: hoodEdge.x + 0.78 * hoodSpan, y: wsBase.y + 0.15 * lift };
  // Плавный параболический нос: самый выступ — на 42% высоты передка,
  // ниже и выше бампер плавно уходит назад к нижнему брусу и кромке капота.
  const noseY = bottomY - hoodEdge.y;
  const noseMaxX = 0.004 * viewWidth;
  const noseK = (hoodEdge.x - noseMaxX) / (0.58 * 0.58);
  const nosePoint = (t: number): SilhouettePoint => ({
    x: noseMaxX + noseK * (t - 0.42) ** 2,
    y: bottomY - t * noseY,
  });
  const points: SilhouettePoint[] = [
    ...[0, 0.18, 0.36, 0.55, 0.75, 0.9].map(nosePoint),
    hoodEdge,
    hoodMid,
    hoodCowl,
    { x: wsBase.x, y: wsBase.y },
    roofFront,
    roofRear,
    rearDeck,
    { x: 0.978 * viewWidth, y: beltY + 4 },
    { x: 0.99 * viewWidth, y: beltY + 11 },
    { x: 0.986 * viewWidth, y: bottomY },
    ...arch(rearWheelX),
    ...arch(frontWheelX),
  ];

  return {
    viewWidth,
    viewHeight,
    points,
    windscreen: { x1: wsBase.x, y1: wsBase.y, x2: roofFront.x, y2: roofFront.y },
    rearSlope: { x1: roofRear.x, y1: roofRear.y, x2: rearDeck.x, y2: rearDeck.y },
    wheels: [
      { x: frontWheelX, y: groundY - wheelR, r: wheelR },
      { x: rearWheelX, y: groundY - wheelR, r: wheelR },
    ],
    windscreenDeg,
    rearSlopeDeg,
  };
}
