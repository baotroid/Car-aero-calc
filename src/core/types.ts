import type { AreaMode, BodyTypeId, FuelId, PowertrainId } from './constants';
import type { CoreMessage } from './messages';
import type { AeroGeometry, GeometryPrediction } from './geometryCd';

export type CdSource = 'manufacturer' | 'estimate' | 'manual';

/** Нормализованные параметры автомобиля (СИ) — вход расчётного ядра. */
export interface VehicleParams {
  /** Идентификация (для карточки и ссылки) */
  brand: string;
  model: string;
  trim?: string;
  year: number | null;
  bodyType: BodyTypeId;
  /** Optional shape features; mass and engine power are not geometry-model inputs. */
  geometry?: AeroGeometry;
  /** Documented nameplate power; separate from assumed wheel power. */
  ratedPowerKw?: number;
  /** Типоразмер шин из документированного источника, например «225/55 R17»; масштаб фото по колесу. */
  tireSize?: string;
  /** Photo tracing vs. legacy bounding-box approximation, when known. */
  photoAreaMethod?: 'outline' | 'box';

  /** Габариты, м */
  widthM: number;
  heightM: number;
  /** Снаряжённая масса, кг */
  massKg: number;
  /** Дорожный просвет, м; 0 — не задан, без поправки к C_d */
  clearanceM: number;

  /** Паспортный/известный C_d; null — неизвестен */
  cd: number | null;
  cdOverride: number | null;
  cdSource: CdSource;
  /** База для расчётной оценки C_d (по умолчанию — тип кузова) */
  cdBaseOverride: number | null;

  /** Мидель: задан вручную или вычислен */
  frontalAreaM2: number | null;
  areaMode: AreaMode;

  /** Эксплуатационные факторы */
  roofBox: boolean;
  roofRack: boolean;
  openWindows: boolean;
  aeroKit: boolean;
  undertray: boolean;

  /** Силовая установка */
  powertrain: PowertrainId;
  fuel: FuelId;
  /** Коэффициент сопротивления качению */
  rollingResistance: number;
  /** КПД трансмиссии */
  drivetrainEff: number;
  /** КПД ДВС (эффективный, на рассматриваемом режиме) */
  engineEff: number;
  /** КПД тягового тракта электромобиля (трансмиссия × мотор × инвертор) */
  evEff: number;
  /** Располагаемая мощность на колёсах, кВт (для поиска v_max) */
  availablePowerKw: number;

  /** Режим движения */
  speedKmh: number;
  /** Уклон дороги, градусы (плюс — подъём) */
  slopeDeg: number;

  /** Атмосфера */
  airTempC: number;
  airPressureKPa: number;
  /** true — использовать стандартные 1.225 кг/м³ вместо формулы по T и p */
  useStandardAir: boolean;
}

export interface CdContribution {
  id: string;
  /** Ключ перевода — текст формируется в интерфейсе */
  code: string;
  delta: number;
  params?: Record<string, string | number>;
}

export interface CdEstimate {
  bodyType: BodyTypeId;
  bodyLabel: string;
  /** Базовый C_d по типу кузова (или переопределённый) */
  base: number;
  contributions: CdContribution[];
  /** Сумма ΔC_d (до ограничения) */
  deltaSum: number;
  /** Значение после ограничения коридором 0.18…0.75 */
  cd: number;
  /** Значение без ограничения (для отображения формулы) */
  raw: number;
  clamped: boolean;
  min: number;
  max: number;
  typicalMin: number;
  typicalMax: number;
  geometryPrediction?: GeometryPrediction;
}

export interface ForceBreakdown {
  /** Сила аэродинамического сопротивления, Н */
  dragN: number;
  /** Сопротивление качению, Н */
  rollingN: number;
  /** Сопротивление подъёму, Н */
  slopeN: number;
  /** Суммарное сопротивление на колёсах, Н */
  totalN: number;
  /** Мощность сопротивления воздуха, Вт */
  aeroPowerW: number;
  /** Мощность на колёсах, Вт */
  wheelPowerW: number;
  /** Требуемая мощность на выходе силовой установки, Вт */
  requiredPowerW: number;
}

export interface ConsumptionResult {
  /** Расход ДВС, л/100 км (null для EV или при v = 0) */
  iceL100: number | null;
  /** Расход электромобиля, кВт·ч/100 км (null для ДВС или при v = 0) */
  evKwh100: number | null;
  /** Приведённый расход энергии, МДж/100 км */
  energyMj100: number | null;
}

export interface ShareBreakdown {
  aeroPct: number;
  rollingPct: number;
  slopePct: number;
}

export interface TerminalSpeed {
  solved: boolean;
  speedMs: number | null;
  speedKmh: number | null;
  iterations: number;
  residualW: number | null;
  message: CoreMessage | null;
  /** Верхняя граница поиска, км/ч — для текста сообщения */
  maxSearchKmh?: number;
}

export interface Sensitivity {
  /** Второй расчёт при C_d × (1 − 0.10) */
  cdTarget: number;
  dragDeltaN: number;
  vmaxGainKmh: number | null;
  iceDeltaL100: number | null;
  evDeltaKwh100: number | null;
}

export interface CalcResult {
  cd: number;
  cdSource: CdSource;
  cdEstimate: CdEstimate | null;
  areaM2: number;
  areaMode: AreaMode;
  rho: number;
  speedKmh: number;
  speedMs: number;
  slopeRad: number;
  forces: ForceBreakdown;
  consumption: ConsumptionResult;
  shares: ShareBreakdown;
  vmax: TerminalSpeed;
  sensitivity: Sensitivity;
  warnings: CoreMessage[];
}

export interface ValidationReport {
  errors: CoreMessage[];
  warnings: CoreMessage[];
}
