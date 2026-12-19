/**
 * Физические и справочные константы.
 * Все расчёты — строго в единицах СИ: м, кг, с, Н, Вт, К, Па.
 */

/** Ускорение свободного падения, м/с² */
export const G = 9.80665;

/** Плотность воздуха по умолчанию (15 °C, 101.325 кПа, уровень моря), кг/м³ */
export const RHO_DEFAULT = 1.225;

/** Удельная газовая постоянная сухого воздуха, Дж/(кг·К) */
export const R_AIR = 287.058;

/** Смещение шкалы Цельсия → Кельвин */
export const KELVIN_OFFSET = 273.15;

/** Стандартное атмосферное давление, кПа */
export const P_STANDARD_KPA = 101.325;

/** Стандартная температура воздуха, °C */
export const T_STANDARD_C = 15;

/** Физически реалистичный коридор C_d, используемый для ограничения оценки */
export const CD_MIN = 0.18;
export const CD_MAX = 0.75;

/** Типичный коридор мощности сопротивления воздуха / сопротивления качению. */
export const TYPICAL_AREA_RANGE: readonly [number, number] = [1.0, 6.5];

export type BodyTypeId =
  | 'sport'
  | 'liftback'
  | 'sedan'
  | 'hatchback'
  | 'wagon'
  | 'suv'
  | 'offroad'
  | 'van';

export interface BodyType {
  id: BodyTypeId;
  label: string;
  /** Базовый C_d для оценки (середина типичного коридора) */
  cdBase: number;
  /** Типичный коридор C_d для данного типа кузова (для подсказок) */
  cdMin: number;
  cdMax: number;
  /** Коэффициент заполнения габаритного прямоугольника для оценки миделя */
  kFill: number;
  /** Эталонный дорожный просвет, м (нулевая точка поправки ΔC_d по клиренсу) */
  clearanceRef: number;
  hint: string;
}

export const BODY_TYPES: Record<BodyTypeId, BodyType> = {
  sport: {
    id: 'sport',
    label: 'Спорткар / купе',
    cdBase: 0.3,
    cdMin: 0.26,
    cdMax: 0.35,
    kFill: 0.78,
    clearanceRef: 0.12,
    hint: 'Низкий кузов, широкие шины, крупные воздухозаборники',
  },
  liftback: {
    id: 'liftback',
    label: 'Лифтбек / обтекаемый седан',
    cdBase: 0.27,
    cdMin: 0.25,
    cdMax: 0.29,
    kFill: 0.79,
    clearanceRef: 0.14,
    hint: 'Плавная корма, закрытое днище, оптимизированные стойки',
  },
  sedan: {
    id: 'sedan',
    label: 'Седан',
    cdBase: 0.31,
    cdMin: 0.29,
    cdMax: 0.34,
    kFill: 0.8,
    clearanceRef: 0.14,
    hint: 'Классический трёхобъёмный кузов',
  },
  hatchback: {
    id: 'hatchback',
    label: 'Хэтчбек',
    cdBase: 0.32,
    cdMin: 0.29,
    cdMax: 0.34,
    kFill: 0.81,
    clearanceRef: 0.15,
    hint: 'Короткая корма, срыв потока за задней дверью',
  },
  wagon: {
    id: 'wagon',
    label: 'Универсал / минивэн',
    cdBase: 0.35,
    cdMin: 0.33,
    cdMax: 0.38,
    kFill: 0.82,
    clearanceRef: 0.15,
    hint: 'Длинная крыша, вихревая дорожка за кормой',
  },
  suv: {
    id: 'suv',
    label: 'Кроссовер / SUV',
    cdBase: 0.37,
    cdMin: 0.33,
    cdMax: 0.4,
    kFill: 0.83,
    clearanceRef: 0.19,
    hint: 'Высокий кузов, большой мидель, открытые арки',
  },
  offroad: {
    id: 'offroad',
    label: 'Рамный внедорожник / пикап',
    cdBase: 0.46,
    cdMin: 0.38,
    cdMax: 0.55,
    kFill: 0.85,
    clearanceRef: 0.22,
    hint: 'Утилитарная аэродинамика, выступающие элементы',
  },
  van: {
    id: 'van',
    label: 'Фургон / микроавтобус',
    cdBase: 0.45,
    cdMin: 0.38,
    cdMax: 0.55,
    kFill: 0.85,
    clearanceRef: 0.23,
    hint: 'Прямоугольный кузов, плоский передок',
  },
};

export const BODY_TYPE_LIST: BodyType[] = Object.values(BODY_TYPES);

export type PowertrainId = 'ice' | 'ev' | 'hybrid';
export type FuelId = 'petrol' | 'diesel' | 'lpg';
export type AreaMode = 'auto' | 'manual' | 'photo';

export interface FuelType {
  id: FuelId;
  label: string;
  /** Низшая теплота сгорания, Дж/кг */
  energyJPerKg: number;
  /** Плотность топлива, кг/л */
  densityKgPerL: number;
}

export const FUEL_TYPES: Record<FuelId, FuelType> = {
  petrol: { id: 'petrol', label: 'Бензин АИ-95', energyJPerKg: 44.0e6, densityKgPerL: 0.745 },
  diesel: { id: 'diesel', label: 'Дизель', energyJPerKg: 42.7e6, densityKgPerL: 0.83 },
  lpg: { id: 'lpg', label: 'СУГ (пропан-бутан)', energyJPerKg: 46.4e6, densityKgPerL: 0.51 },
};

export const FUEL_LIST: FuelType[] = Object.values(FUEL_TYPES);

/** Поправки ΔC_d на геометрию и эксплуатационное состояние. */
export const CD_FACTORS = {
  /** Прирост C_d на каждый метр клиренса сверх эталонного */
  clearancePerM: 0.12,
  clearanceDeltaMin: -0.012,
  clearanceDeltaMax: 0.035,
  roofBox: 0.038,
  roofRack: 0.02,
  openWindows: 0.012,
  aeroKit: -0.014,
  undertray: -0.01,
  /**
   * Сценарные поправки по введённой форме (НЕ валидированная модель прогноза —
   * см. docs/AERO-VALIDATION.md). На 1° отклонения угла от типового для кузова:
   * более крутая стойка/скат — больше C_d, более пологая — меньше.
   */
  windscreenPerDeg: 0.0006,
  windscreenDeltaMin: -0.02,
  windscreenDeltaMax: 0.02,
  rearSlopePerDeg: 0.0008,
  rearSlopeDeltaMin: -0.03,
  rearSlopeDeltaMax: 0.03,
  /** Заполнение фронтального силуэта A/(W·H) относительно k_fill кузова: более «тупой» перед — больше C_d */
  fillPerUnit: 0.5,
  fillDeltaMin: -0.02,
  fillDeltaMax: 0.02,
} as const;

/** Допустимые диапазоны ввода (используются и в клиенте, и в валидации API). */
export const INPUT_LIMITS = {
  widthM: [1.0, 3.0],
  heightM: [0.8, 3.5],
  massKg: [200, 8000],
  cd: [0.15, 1.0],
  frontalAreaM2: [0.5, 10],
  clearanceM: [0.05, 0.6],
  rollingResistance: [0.004, 0.03],
  efficiency: [0.3, 1.0],
  drivetrainEfficiency: [0.5, 1.0],
  availablePowerKw: [1, 2000],
  speedKmh: [0, 400],
  slopeDeg: [-30, 30],
  airTempC: [-60, 60],
  airPressureKPa: [50, 110],
  year: [1900, 2100],
} as const satisfies Record<string, readonly [number, number]>;
